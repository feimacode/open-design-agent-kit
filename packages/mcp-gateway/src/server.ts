// The gateway's HTTP side (openspec add-mcp-gateway, add-gateway-sign-in,
// add-hosted-design-viewer, deploy-hosted-gateway).
//
//   POST /mcp                                   MCP over streamable HTTP
//   GET  /healthz                               health check
//   GET  /, /favicon.ico, /icon.svg, /icon.png   the Feima Design icon, for connector screens and chat avatars
//   GET  /files/<ref>/<path>?exp&sig            signed export downloads
//   GET  /upload/<ref>/<set>?exp&sig             photo upload page (add-photo-intake)
//   POST /upload/<ref>/<set>/<name>?exp&sig      one uploaded photo
//   GET  /.well-known/openai-apps-challenge     OpenAI domain verification
//   GET  /.well-known/oauth-protected-resource  sign-in metadata (when sign-in is on)
//   GET  /v/<view id>/…                         read-only viewer, on the user-content host only
//   GET  /b/<link token>/…                      a shared board's room page, stream and posts, on the user-content host only
//   POST /rooms, GET|DELETE /rooms/<id>, POST /rooms/<id>/{ops,request,settings}   shared board rooms for the owner's agent (add-board-sharing)
//   GET  /measure/<sha256>.js                   the browser measurement script (add-browser-measured-source)
//
// MCP sessions hold only the client's capabilities (so MCP Apps views work);
// every durable thing lives in a project folder named by the handle the agent
// passes on each call. A lost session costs the client a new initialize, never
// a file. (MCP protocol 2026-07-28 drops sessions altogether; the SDK doesn't
// speak it yet, see openspec/changes/archive/2026-12-05-add-mcp-gateway/design.md.)
import { AsyncLocalStorage } from 'node:async_hooks';
import { storeUpload, uploadPage, uploadUrl, UPLOAD_LINK_MINUTES, verifyUpload } from './uploads';
import { randomUUID } from 'node:crypto';
import { createReadStream, promises as fs } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import * as path from 'node:path';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { BROWSER_LIMIT_ENV, browserMeasurePath, browserMeasureScript, browserSlots } from '@feimacode/open-design-agent-kit-core';
import { createSession, type RemoteProject, type RemoteSession } from '@feimacode/open-design-agent-kit-mcp/src/session';
import { challengeHeader, protectedResourceMetadata, TokenVerifier } from './auth';
import type { GatewayConfig } from './config';
import { ACCOUNT_TOOLS, gatewayTools, UNKNOWN_PROJECT, type CallContext } from './gatewayTools';
import { CATALOGUE_INSTRUCTIONS, GATEWAY_INSTRUCTIONS } from './guidance';
import { FAVICON_ICO, ICON_PNG_180, ICON_PNG_512, ICON_SVG } from './icons';
import { ExportJobs } from './jobs';
import { downloadUrl, verifyDownload } from './links';
import { ProjectStore, type GatewayUser, type ProjectRef } from './projects';
import { SessionTable } from './sessions';
import { Viewer, VIEWER_HEADERS } from './viewer';
import { RoomRefused, RoomStore, roomPageHtml } from './rooms';
import { PresentRefused, PresentRoomStore, presentPageHtml } from './presentRooms';
import { loadPreviewAssets } from '@feimacode/open-design-agent-kit-core';
import { canonicalToolName } from '@feimacode/open-design-agent-kit-mcp/src/session';
import { folderUsage } from '@feimacode/open-design-agent-kit-mcp/src/remote';

const MAX_BODY_BYTES = 8 * 1024 * 1024;
/** A shared board with its images (25 MB) in base64. */
const MAX_ROOM_BODY_BYTES = 36 * 1024 * 1024;
const SESSION_SWEEP_MS = 5 * 60 * 1000;
const STORE_SWEEP_MS = 60 * 60 * 1000;
export const READ_ONLY_MESSAGE = 'Feima Design is in maintenance for a short while, so nothing can be made or changed right now. Browsing still works. Please try again later.';

const DOWNLOAD_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.zip': 'application/zip',
  '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};

function send(res: ServerResponse, status: number, body: string, headers: Record<string, string> = {}): void {
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', ...headers });
  res.end(body);
}

const ICON_CACHE = 'public, max-age=86400';

/** Hosts show this for the connector: Claude and ChatGPT read MCP serverInfo icons, and fall back to the host's favicon. */
export function gatewayServerInfo(origin: string): NonNullable<RemoteSession['serverInfo']> {
  return {
    title: 'Feima Design',
    websiteUrl: 'https://github.com/feimacode/open-design-agent-kit',
    icons: [
      { src: `${origin}/icon.svg`, mimeType: 'image/svg+xml', sizes: ['any'] },
      { src: `${origin}/icon.png`, mimeType: 'image/png', sizes: ['512x512'] },
    ],
  };
}

/** A minimal home page, so favicon lookups that read the page's <link rel="icon"> find ours, not the parent domain's. */
const HOME_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Feima Design</title>
<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:36rem;margin:15vh auto;padding:0 16px;background:#fff;color:#202020}img{width:64px;height:64px}a{color:inherit}@media (prefers-color-scheme:dark){body{background:#151515;color:#eee}}</style></head>
<body><img src="/icon.svg" alt=""><h1>Feima Design</h1><p>This is the Feima Design MCP server. Add <code>/mcp</code> on this address as a connector in Claude or ChatGPT.</p><p><a href="https://github.com/feimacode/open-design-agent-kit">About Feima Design</a></p></body></html>`;

function sendIcon(res: ServerResponse, url: URL): boolean {
  const icons: Record<string, [string, string | Buffer]> = {
    '/favicon.ico': ['image/x-icon', FAVICON_ICO],
    '/icon.svg': ['image/svg+xml', ICON_SVG],
    '/favicon.svg': ['image/svg+xml', ICON_SVG],
    '/icon.png': ['image/png', ICON_PNG_512],
    '/apple-touch-icon.png': ['image/png', ICON_PNG_180],
    '/apple-touch-icon-precomposed.png': ['image/png', ICON_PNG_180],
  };
  const icon = icons[url.pathname];
  if (!icon) return false;
  res.writeHead(200, { 'content-type': icon[0], 'cache-control': ICON_CACHE, 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' });
  res.end(icon[1]);
  return true;
}

function sendJson(res: ServerResponse, status: number, value: unknown, headers: Record<string, string> = {}): void {
  res.writeHead(status, { 'content-type': 'application/json', ...headers });
  res.end(JSON.stringify(value));
}

function jsonRpcError(res: ServerResponse, status: number, message: string, headers: Record<string, string> = {}): void {
  sendJson(res, status, { jsonrpc: '2.0', error: { code: -32000, message }, id: null }, headers);
}

async function readJsonBody(req: IncomingMessage, max = MAX_BODY_BYTES): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > max) throw new Error('Request body too large');
    chunks.push(chunk as Buffer);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? JSON.parse(text) : undefined;
}

/** The client's IP: the proxy's header only when the gateway is told it sits behind one. */
export function clientIp(req: IncomingMessage, trustProxy: boolean): string {
  if (trustProxy) {
    const cf = req.headers['cf-connecting-ip'];
    if (typeof cf === 'string' && cf.trim()) return cf.trim();
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  }
  return req.socket.remoteAddress ?? 'unknown';
}

/** Tool names a JSON-RPC body calls (one message or a batch). */
export function calledTools(body: unknown): string[] {
  const messages = Array.isArray(body) ? body : [body];
  return messages
    .filter((m): m is { method: string; params?: { name?: unknown } } => typeof m === 'object' && m !== null && (m as { method?: unknown }).method === 'tools/call')
    .map((m) => (typeof m.params?.name === 'string' ? canonicalToolName(m.params.name) : ''))
    .filter(Boolean);
}

/**
 * Exited processes left to this process to reap (Linux only). When the gateway
 * runs as PID 1 without an init (deploy/Dockerfile uses tini), every closed
 * Chromium leaves some here that Node never reaps; once enough pile up, new
 * browsers fail to start.
 */
export async function countZombies(procDir = '/proc', parent = process.pid): Promise<number | undefined> {
  const entries = await fs.readdir(procDir).catch(() => undefined);
  if (!entries) return undefined;
  let zombies = 0;
  await Promise.all(
    entries
      .filter((e) => /^\d+$/.test(e))
      .map(async (pid) => {
        const stat = await fs.readFile(path.join(procDir, pid, 'stat'), 'utf8').catch(() => '');
        // "<pid> (<comm>) <state> <ppid> …": the fields after the last ")".
        const [state, ppid] = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
        if (state === 'Z' && Number(ppid) === parent) zombies += 1;
      }),
  );
  return zombies;
}

export interface Gateway {
  port: number;
  close(): Promise<void>;
  store: ProjectStore;
  rooms?: RoomStore;
}

export async function startGateway(config: GatewayConfig, serverVersion: string, verifier?: TokenVerifier): Promise<Gateway> {
  // Every browser the tools start (checks, comparisons, exports) shares these slots, so parallel calls queue
  // instead of starting a browser each on a small server.
  process.env[BROWSER_LIMIT_ENV] = String(config.browserLimit);
  const store = new ProjectStore(config.dataDir, config.limits);
  await store.init();
  const jobs = new ExportJobs(config.exportConcurrency, config.exportWaitMs);
  const reportEmail = process.env.OPEN_DESIGN_SUPPORT_EMAIL?.trim() || 'support@feimacode.com';
  const viewer = config.usercontentUrl ? new Viewer(store, config.usercontentUrl, reportEmail) : undefined;
  const rooms = config.usercontentUrl ? new RoomStore(config.dataDir, { baseUrl: config.usercontentUrl, days: config.roomDays }) : undefined;
  await rooms?.init();
  // Present rooms (openspec add-presenter-mode): phone remotes and follow-along links, in memory.
  const presentRooms = config.usercontentUrl ? new PresentRoomStore({ baseUrl: config.usercontentUrl }) : undefined;
  const auth = verifier ?? (config.authIssuer && config.authJwksUrl ? new TokenVerifier(config.authIssuer, config.authJwksUrl) : undefined);
  const callers = new AsyncLocalStorage<CallContext & { origin: string }>();
  const caller = (): CallContext & { origin: string } => callers.getStore() ?? { ip: 'unknown', origin: config.publicUrl ?? 'http://localhost' };
  const extraTools = gatewayTools({ store, jobs, signInEnabled: Boolean(auth), caller });

  const remoteProject = (ref: ProjectRef, origin: string): RemoteProject => ({
    id: ref.meta.id,
    root: store.filesRoot(ref),
    designSlug: ref.meta.designSlug,
    setDesignSlug: (slug) => store.update(ref, { designSlug: slug }),
    takeCall: () => store.takeCall(ref.meta.id),
    countExport: () => store.countExport(ref),
    downloadLink: (rel) => downloadUrl(origin, config.linkSecret, ref.meta.filesRef, rel, Math.floor(Date.now() / 1000) + config.limits.linkHours * 3600),
    ...(viewer ? { viewLink: (entryPath: string) => viewer.mint(ref, entryPath) } : {}),
    uploadLink: (set) => uploadUrl(origin, config.linkSecret, ref.meta.filesRef, set, Math.floor(Date.now() / 1000) + UPLOAD_LINK_MINUTES * 60),
    ...(rooms ? { rooms: rooms.transport(`project:${ref.meta.id}`), roomServer: origin } : {}),
  });

  const remote: RemoteSession = {
    limits: config.limits,
    instructions: GATEWAY_INSTRUCTIONS,
    extraTools,
    measureScriptUrl: () => `${caller().origin.replace(/\/+$/, '')}${browserMeasurePath(browserMeasureScript().hash)}`,
    ...(config.readOnly ? { readOnlyMessage: READ_ONLY_MESSAGE } : {}),
    // No user-content domain: no viewer, share links or shared boards, so those tools aren't offered.
    viewer: Boolean(viewer),
    openProject: async (handle) => {
      const { user, origin, ip } = caller();
      if (handle === undefined || handle === '') {
        // No handle: start a project, so every tool works on its own (ChatGPT review 6.2a); the result names the handle.
        if (!user && !store.allowNewProject(ip)) {
          return { ok: false, message: 'Too many new projects from this network in the last hour. Pass the project handle from an earlier call as "project", or try again later. Nothing was changed.' };
        }
        const ref = await store.create({ user });
        return { ok: true, project: remoteProject(ref, origin), started: true };
      }
      const ref = await store.find(handle, user);
      if (!ref) return { ok: false, message: UNKNOWN_PROJECT };
      await store.touch(ref);
      return { ok: true, project: remoteProject(ref, origin) };
    },
    runExport: async (project, args, run) => {
      const ref = await store.find(project.id, caller().user);
      if (!ref) return { result: { content: [{ type: 'text', text: UNKNOWN_PROJECT }], isError: true } };
      return jobs.start(ref.dir, args, run);
    },
  };

  const sessions = new SessionTable<StreamableHTTPServerTransport>(config.sessionIdleMs, config.maxSessions);
  const resource = (origin: string): string => `${origin}/mcp`;
  const metadataUrl = (origin: string): string => `${origin}/.well-known/oauth-protected-resource`;
  const publicOrigin = (req: IncomingMessage): string => {
    if (config.publicUrl) return config.publicUrl;
    const proto = String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim() || 'http';
    return `${proto}://${req.headers['x-forwarded-host'] ?? req.headers.host ?? 'localhost'}`;
  };

  const handleMcp = async (req: IncomingMessage, res: ServerResponse, origin: string, catalogue = false): Promise<void> => {
    if (req.method !== 'POST' && req.method !== 'DELETE') {
      res.writeHead(405, { allow: 'POST, DELETE' });
      res.end();
      return;
    }
    // Sign-in is optional: a token, when sent, must be valid; account tools need one.
    let user: GatewayUser | undefined;
    const authHeader = req.headers.authorization;
    if (typeof authHeader === 'string' && /^Bearer\s+/i.test(authHeader)) {
      if (!auth) return jsonRpcError(res, 401, 'This server has no sign-in.', {});
      const check = await auth.check(authHeader.replace(/^Bearer\s+/i, '').trim(), resource(origin));
      if (!check.ok) return jsonRpcError(res, 401, `Sign-in failed: ${check.reason}.`, { 'www-authenticate': challengeHeader(metadataUrl(origin), 'invalid_token') });
      user = check.user;
    }
    let body: unknown;
    if (req.method === 'POST') {
      try {
        body = await readJsonBody(req);
      } catch (err) {
        return jsonRpcError(res, 400, err instanceof Error ? err.message : 'Bad request body');
      }
      if (auth && !user && calledTools(body).some((name) => ACCOUNT_TOOLS.has(name))) {
        return jsonRpcError(res, 401, 'Sign in to use your Feima Design library.', { 'www-authenticate': challengeHeader(metadataUrl(origin)) });
      }
    }
    const context = { user, ip: clientIp(req, config.trustProxy), origin };
    const sessionId = typeof req.headers['mcp-session-id'] === 'string' ? (req.headers['mcp-session-id'] as string) : undefined;
    if (sessionId) {
      const session = sessions.get(sessionId);
      // An unknown session (the gateway restarted, or it idled out): 404 tells the client to initialize again.
      if (!session) return jsonRpcError(res, 404, 'Unknown or expired session. Initialize again; projects are kept.');
      await callers.run(context, () => session.handleRequest(req, res, body));
      return;
    }
    if (req.method !== 'POST' || !isInitializeRequest(body)) return jsonRpcError(res, 400, 'Start with an initialize request (no Mcp-Session-Id yet).');
    const id = randomUUID();
    // The catalogue: the same content, read-only, no projects or gateway tools (openspec add-claude-serverless-plugin).
    const server = createSession(catalogue ? { ...remote, catalogue: true, extraTools: [], instructions: CATALOGUE_INSTRUCTIONS, serverInfo: { ...gatewayServerInfo(origin), title: 'Feima Design catalogue' } } : { ...remote, serverInfo: gatewayServerInfo(origin) });
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: () => id,
      onsessioninitialized: (sid) => {
        sessions.add(sid, transport);
      },
    });
    transport.onclose = () => {
      sessions.delete(id);
    };
    await server.connect(transport);
    await callers.run(context, () => transport.handleRequest(req, res, body));
  };

  const handleDownload = async (url: URL, res: ServerResponse): Promise<void> => {
    const check = verifyDownload(config.linkSecret, url.pathname, url.searchParams);
    if (!check.ok) return send(res, check.status, check.message);
    const dir = await store.dirForFilesRef(check.ref);
    if (!dir) return send(res, 404, 'This file is gone: projects are deleted after a while. Ask for the export again.');
    const root = path.join(dir, 'files');
    const file = path.resolve(root, check.rel);
    if (!file.startsWith(root + path.sep)) return send(res, 400, 'Bad path');
    const stat = await fs.stat(file).catch(() => undefined);
    if (!stat?.isFile()) return send(res, 404, 'This file is gone: projects are deleted after a while. Ask for the export again.');
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      'content-type': DOWNLOAD_TYPES[ext] ?? 'application/octet-stream',
      'content-length': String(stat.size),
      'content-disposition': `attachment; filename="${path.basename(file).replace(/["\r\n]/g, '')}"`,
      'cache-control': 'private, max-age=3600',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; sandbox",
    });
    createReadStream(file).pipe(res);
  };

  const handleUpload = async (req: IncomingMessage, url: URL, res: ServerResponse): Promise<void> => {
    const check = verifyUpload(config.linkSecret, url.pathname, url.searchParams);
    if (!check.ok) return send(res, check.status, check.message);
    const dir = await store.dirForFilesRef(check.ref);
    if (!dir) return send(res, 404, 'This project is gone: projects are deleted after a while. Ask Claude for a new upload page.');
    const pageHeaders = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' };
    if (req.method === 'GET' || req.method === 'HEAD') {
      if (check.name) return send(res, 405, 'Method not allowed');
      const query = `?exp=${encodeURIComponent(url.searchParams.get('exp') ?? '')}&sig=${encodeURIComponent(url.searchParams.get('sig') ?? '')}`;
      return send(res, 200, uploadPage(check.set, query, Number(url.searchParams.get('exp'))), {
        ...pageHeaders,
        'content-type': 'text/html; charset=utf-8',
        'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      });
    }
    if (req.method !== 'POST' || !check.name) return send(res, 405, 'Method not allowed');
    const filesRoot = path.join(dir, 'files');
    const used = await folderUsage(filesRoot);
    if (used.files >= config.limits.maxFiles) return send(res, 409, 'This project is out of room for more files. Start a new project.', pageHeaders);
    const stored = await storeUpload(req, filesRoot, check.set, check.name, { projectBytesLeft: Math.max(0, config.limits.maxBytes - used.bytes) });
    if (!stored.ok) return send(res, stored.status, stored.message, pageHeaders);
    return sendJson(res, 200, { ok: true, name: stored.name, bytes: stored.bytes }, pageHeaders);
  };

  const roomError = (res: ServerResponse, err: unknown, page = false): void => {
    const status = err instanceof RoomRefused ? err.status : 500;
    const message = err instanceof Error ? err.message : 'Internal error';
    if (res.headersSent) return void res.end();
    if (page) {
      res.writeHead(status, { ...VIEWER_HEADERS, 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      res.end(
        '<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Board not available</title>' +
          '<body style="font:16px system-ui;margin:4rem auto;max-width:32rem;padding:0 1rem"><h1 style="font-size:1.4rem">This board isn\'t available</h1>' +
          `<p>${message.replace(/[<&]/g, '')} Shared boards stop working when their owner stops sharing, or after ${config.roomDays} days without use.</p></body>`,
      );
      return;
    }
    sendJson(res, status, { error: message }, { 'cache-control': 'no-store' });
  };

  /** The room page and its calls, on the user-content host: /b/<link token>/… */
  const handleRoomLink = async (req: IncomingMessage, url: URL, res: ServerResponse): Promise<void> => {
    if (!rooms) return send(res, 404, 'Not found');
    const match = /^\/b\/([^/]+)(\/.*)?$/.exec(url.pathname);
    if (!match) return send(res, 404, 'Not found');
    const linkToken = match[1];
    const rest = match[2];
    const base = `/b/${linkToken}/`;
    const json = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow' };
    try {
      if (rest === undefined) {
        res.writeHead(301, { location: base, ...VIEWER_HEADERS });
        return void res.end();
      }
      if (req.method === 'GET' || req.method === 'HEAD') {
        if (rest === '/') {
          const page = await rooms.page(linkToken);
          const body = Buffer.from(roomPageHtml(page.html, { role: page.role, base, title: page.title, reportEmail }));
          res.writeHead(200, { ...VIEWER_HEADERS, 'content-type': 'text/html; charset=utf-8', 'content-length': String(body.length), 'cache-control': 'no-store' });
          return void res.end(body);
        }
        if (rest === '/room.js') {
          await rooms.open(linkToken);
          const js = (await loadPreviewAssets()).roomJs;
          return send(res, 200, js, { ...VIEWER_HEADERS, 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-cache' });
        }
        if (rest === '/events') return await rooms.events(linkToken, url.searchParams, res);
        let rel: string;
        try {
          rel = decodeURIComponent(rest.slice(1));
        } catch {
          return send(res, 400, 'Bad path');
        }
        const file = await rooms.asset(linkToken, rel);
        if (!file) return send(res, 404, 'Not found', VIEWER_HEADERS);
        const stat = await fs.stat(file);
        const ext = path.extname(file).toLowerCase();
        res.writeHead(200, { ...VIEWER_HEADERS, 'content-type': DOWNLOAD_TYPES[ext] ?? (ext === '.avif' ? 'image/avif' : 'application/octet-stream'), 'content-length': String(stat.size), 'cache-control': 'public, max-age=300' });
        return void createReadStream(file).pipe(res);
      }
      if (req.method !== 'POST') return send(res, 405, 'Method not allowed');
      if (config.readOnly) return sendJson(res, 503, { error: READ_ONLY_MESSAGE }, json);
      const body = ((await readJsonBody(req, 256 * 1024)) ?? {}) as Record<string, unknown>;
      if (rest === '/api') return sendJson(res, 200, await rooms.request(linkToken, body), json);
      if (rest === '/presence') {
        await rooms.presence(linkToken, body);
        return sendJson(res, 200, { ok: true }, json);
      }
      return send(res, 404, 'Not found');
    } catch (err) {
      return roomError(res, err, rest === '/' || rest === undefined);
    }
  };

  /** The owner's agent: /rooms… on the gateway's own host, with the room's agent token. */
  const handleRoomApi = async (req: IncomingMessage, url: URL, res: ServerResponse): Promise<void> => {
    const headers = { 'cache-control': 'no-store' };
    if (!rooms) return sendJson(res, 404, { error: 'This Feima Design server has no shared boards.' }, headers);
    try {
      if (url.pathname === '/rooms') {
        if (req.method !== 'POST') return send(res, 405, 'Method not allowed');
        if (config.readOnly) return sendJson(res, 503, { error: READ_ONLY_MESSAGE }, headers);
        const body = ((await readJsonBody(req, MAX_ROOM_BODY_BYTES)) ?? {}) as Record<string, unknown>;
        return sendJson(res, 200, await rooms.create(body, clientIp(req, config.trustProxy)), headers);
      }
      const match = /^\/rooms\/([^/]+)(\/(ops|request|settings))?$/.exec(url.pathname);
      if (!match) return sendJson(res, 404, { error: 'Not found' }, headers);
      const id = match[1];
      const agentToken = String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, '').trim();
      const action = match[3];
      if (!action && req.method === 'GET') return sendJson(res, 200, await rooms.read(id, agentToken), headers);
      if (!action && req.method === 'DELETE') return sendJson(res, 200, await rooms.close(id, agentToken), headers);
      if (!action || req.method !== 'POST') return send(res, 405, 'Method not allowed');
      if (config.readOnly && action === 'ops') return sendJson(res, 503, { error: READ_ONLY_MESSAGE }, headers);
      const body = ((await readJsonBody(req)) ?? {}) as Record<string, unknown>;
      if (action === 'ops') return sendJson(res, 200, await rooms.ops(id, agentToken, body), headers);
      if (action === 'request') return sendJson(res, 200, await rooms.agentRequest(id, agentToken, body), headers);
      return sendJson(res, 200, await rooms.settings(id, agentToken, body), headers);
    } catch (err) {
      return roomError(res, err);
    }
  };

  const presentError = (res: ServerResponse, err: unknown, page = false): void => {
    const status = err instanceof PresentRefused ? err.status : 500;
    const message = err instanceof Error ? err.message : 'Internal error';
    if (res.headersSent) return void res.end();
    if (page) return send(res, status, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Presentation ended</title><body style="font:17px system-ui;margin:3rem 1.2rem">${message.replace(/[<&]/g, '')}</body>`, { ...VIEWER_HEADERS, 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    sendJson(res, status, { error: message }, { 'cache-control': 'no-store' });
  };

  /** A phone remote or follow-along page and its calls, on the user-content host: /p/<link token>/… */
  const handlePresentLink = async (req: IncomingMessage, url: URL, res: ServerResponse): Promise<void> => {
    if (!presentRooms) return send(res, 404, 'Not found');
    const match = /^\/p\/([^/]+)(\/.*)?$/.exec(url.pathname);
    if (!match) return send(res, 404, 'Not found');
    const link = match[1];
    const rest = match[2];
    const base = `/p/${link}/`;
    const json = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow' };
    try {
      if (rest === undefined) {
        res.writeHead(301, { location: base, ...VIEWER_HEADERS });
        return void res.end();
      }
      if (req.method === 'GET' && rest === '/') {
        const { room, role } = presentRooms.open(link);
        return send(res, 200, presentPageHtml({ role, base, title: room.title }), { ...VIEWER_HEADERS, 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      }
      if (req.method === 'GET' && rest === '/events') return presentRooms.linkEvents(link, res);
      if (req.method !== 'POST') return send(res, 405, 'Method not allowed');
      const body = ((await readJsonBody(req, 4 * 1024)) ?? {}) as Record<string, unknown>;
      if (rest === '/command') presentRooms.command(link, body);
      else if (rest === '/react') presentRooms.react(link, body);
      else return send(res, 404, 'Not found');
      return sendJson(res, 200, { ok: true }, json);
    } catch (err) {
      return presentError(res, err, rest === '/' || rest === undefined);
    }
  };

  /** The presenter's preview: /present… on the gateway's own host, with the room's owner token. */
  const handlePresentApi = async (req: IncomingMessage, url: URL, res: ServerResponse): Promise<void> => {
    const headers = { 'cache-control': 'no-store' };
    if (!presentRooms) return sendJson(res, 404, { error: 'This Feima Design server has no phone remotes.' }, headers);
    try {
      if (url.pathname === '/present') {
        if (req.method !== 'POST') return send(res, 405, 'Method not allowed');
        const body = ((await readJsonBody(req, 16 * 1024)) ?? {}) as Record<string, unknown>;
        return sendJson(res, 200, presentRooms.create(body, clientIp(req, config.trustProxy)), headers);
      }
      const match = /^\/present\/([^/]+)(\/(state|events))?$/.exec(url.pathname);
      if (!match) return sendJson(res, 404, { error: 'Not found' }, headers);
      const ownerToken = String(req.headers.authorization ?? '').replace(/^Bearer\s+/i, '').trim();
      const id = match[1];
      const action = match[3];
      if (!action && req.method === 'DELETE') {
        presentRooms.close(id, ownerToken);
        return sendJson(res, 200, { ok: true }, headers);
      }
      if (action === 'events' && req.method === 'GET') return presentRooms.ownerEvents(id, ownerToken, res);
      if (action === 'state' && req.method === 'POST') {
        presentRooms.state(id, ownerToken, ((await readJsonBody(req, 64 * 1024)) ?? {}) as Record<string, unknown>);
        return sendJson(res, 200, { ok: true }, headers);
      }
      return send(res, 405, 'Method not allowed');
    } catch (err) {
      return presentError(res, err);
    }
  };

  const usercontentHost = config.usercontentUrl ? new URL(config.usercontentUrl).host : undefined;

  const httpServer = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    void (async () => {
      try {
        // The user-content host serves the viewer and nothing else; the viewer never runs on the gateway's own host.
        const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '').split(',')[0].trim();
        if (usercontentHost && host === usercontentHost) {
          if (url.pathname === '/healthz') return send(res, 200, 'ok');
          if (url.pathname.startsWith('/b/')) return await handleRoomLink(req, url, res);
          if (url.pathname.startsWith('/p/')) return await handlePresentLink(req, url, res);
          if ((req.method === 'GET' || req.method === 'HEAD') && viewer) return await viewer.serve(url.pathname, res);
          return send(res, 404, 'Not found');
        }
        if (url.pathname === '/healthz') {
          return sendJson(res, 200, { ok: true, version: serverVersion, sessions: sessions.size, browsers: browserSlots.busy, zombies: await countZombies(), readOnly: config.readOnly, signIn: Boolean(auth), viewer: Boolean(viewer), rooms: Boolean(rooms) });
        }
        if ((req.method === 'GET' || req.method === 'HEAD') && sendIcon(res, url)) return;
        if (url.pathname === '/' && (req.method === 'GET' || req.method === 'HEAD')) {
          return send(res, 200, HOME_PAGE, { 'content-type': 'text/html; charset=utf-8', 'cache-control': ICON_CACHE });
        }
        if (url.pathname === '/.well-known/openai-apps-challenge') {
          if (!config.openaiChallenge) return send(res, 404, 'Not found');
          return send(res, 200, config.openaiChallenge, { 'cache-control': 'no-store' });
        }
        if (url.pathname === '/.well-known/oauth-protected-resource' || url.pathname === '/.well-known/oauth-protected-resource/mcp') {
          if (!auth || !config.authIssuer) return send(res, 404, 'Not found');
          return sendJson(res, 200, protectedResourceMetadata(resource(publicOrigin(req)), config.authIssuer), { 'cache-control': 'public, max-age=3600', 'access-control-allow-origin': '*' });
        }
        if (url.pathname.startsWith('/measure/') && (req.method === 'GET' || req.method === 'HEAD')) {
          // Content-addressed, so cached for good; any page may fetch it (the agent runs it in the user's browser).
          const script = browserMeasureScript();
          if (url.pathname !== browserMeasurePath(script.hash)) return send(res, 404, 'Not found: this script version is gone. Call extract_feima_design_design_system again for the current one.', { 'access-control-allow-origin': '*' });
          return send(res, 200, script.source, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=31536000, immutable', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' });
        }
        if (url.pathname.startsWith('/files/')) {
          if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
          return await handleDownload(url, res);
        }
        if (url.pathname.startsWith('/upload/')) {
          if (config.readOnly && req.method === 'POST') return send(res, 503, READ_ONLY_MESSAGE);
          return await handleUpload(req, url, res);
        }
        if (url.pathname === '/rooms' || url.pathname.startsWith('/rooms/')) return await handleRoomApi(req, url, res);
        if (url.pathname === '/present' || url.pathname.startsWith('/present/')) return await handlePresentApi(req, url, res);
        if (url.pathname === '/mcp') return await handleMcp(req, res, publicOrigin(req));
        if (url.pathname === '/catalogue/mcp') return await handleMcp(req, res, publicOrigin(req), true);
        return send(res, 404, 'Not found');
      } catch (err) {
        if (!res.headersSent) jsonRpcError(res, 500, err instanceof Error ? err.message : 'Internal error');
        else res.end();
      }
    })();
  });

  const sweepAll = () => {
    void store.sweep().catch(() => undefined);
    void rooms?.sweep().catch(() => undefined);
    presentRooms?.sweep();
  };
  const sweepTimer = setInterval(sweepAll, STORE_SWEEP_MS);
  sweepTimer.unref();
  sweepAll();
  const sessionTimer = setInterval(() => void sessions.sweep().catch(() => undefined), SESSION_SWEEP_MS);
  sessionTimer.unref();

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(config.port, config.host, () => resolve());
  });
  const address = httpServer.address();
  const port = typeof address === 'object' && address ? address.port : config.port;
  console.error(
    `open-design-gateway ${serverVersion} listening on port ${port} (data in ${config.dataDir}; sign-in ${auth ? 'on' : 'off'}; viewer ${viewer ? 'on' : 'off'}${config.readOnly ? '; READ-ONLY' : ''})`,
  );
  return {
    port,
    store,
    rooms,
    close: async () => {
      clearInterval(sweepTimer);
      clearInterval(sessionTimer);
      await sessions.closeAll();
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    },
  };
}
