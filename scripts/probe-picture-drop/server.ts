// Picture drop probe (openspec add-image-intake, follow-up): can a person drop
// a picture into the kit's in-chat view, so it reaches the server without a
// second upload outside the chat? A tiny MCP server with one view, run over
// stdio (Claude Desktop, ChatGPT desktop) or HTTP (claude.ai and ChatGPT web,
// through a tunnel). The view tries a file picker, drag and drop, paste, and
// ChatGPT's window.openai.uploadFile; sends what it gets in chunks through
// app-only tools; and the server checks the bytes (sha256, size, PNG or JPEG
// dimensions) and saves them. Everything is logged as JSON lines to
// probe-log.jsonl beside server.js (or OPEN_DESIGN_PROBE_LOG).
//
//   node server.js            stdio
//   node server.js --http 8787   streamable HTTP at http://localhost:8787/mcp
import { createHash, randomUUID } from 'node:crypto';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import * as path from 'node:path';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { CallToolRequestSchema, ListResourcesRequestSchema, ListToolsRequestSchema, ReadResourceRequestSchema } from '@modelcontextprotocol/sdk/types.js';

declare const VIEW_HTML: string;

const URI = 'ui://od-drop-probe/view.html';
const MIME = 'text/html;profile=mcp-app';
const HERE = typeof __dirname === 'string' ? __dirname : process.cwd();
const LOG = process.env.OPEN_DESIGN_PROBE_LOG || path.join(HERE, 'probe-log.jsonl');
const SAVE_DIR = path.join(path.dirname(LOG), 'received');
const MAX_BYTES = 25 * 1024 * 1024;

function log(event: string, data: unknown): void {
  appendFileSync(LOG, `${JSON.stringify({ at: new Date().toISOString(), event, data })}\n`);
}

const app = (extra: Record<string, unknown> = {}) => ({ ui: { resourceUri: URI, visibility: ['app'] }, ...extra });
const TOOLS = [
  {
    name: 'probe_picture_drop',
    description: 'Shows the Feima Design picture drop probe. Call it once when the user asks to run the picture drop probe. The user then drops or picks a picture in the view.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: { ui: { resourceUri: URI }, 'ui/resourceUri': URI, 'openai/outputTemplate': URI, 'openai/widgetAccessible': true, 'openai/toolInvocation/invoking': 'Opening the drop probe…', 'openai/toolInvocation/invoked': 'Drop probe ready' },
  },
  {
    name: 'probe_drop_chunk',
    description: 'Called by the probe view only. Receives one base64 chunk of a dropped picture.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' }, index: { type: 'number' }, total: { type: 'number' }, data: { type: 'string' } }, required: ['id', 'index', 'total', 'data'] },
    annotations: { readOnlyHint: false, openWorldHint: false },
    _meta: app(),
  },
  {
    name: 'probe_drop_finish',
    description: 'Called by the probe view only. Joins the chunks, checks them against the view\'s sha256 and saves the picture.',
    inputSchema: { type: 'object', properties: { id: { type: 'string' }, name: { type: 'string' }, mime: { type: 'string' }, size: { type: 'number' }, sha256: { type: 'string' }, via: { type: 'string' } }, required: ['id', 'sha256', 'size'] },
    annotations: { readOnlyHint: false, openWorldHint: false },
    _meta: app(),
  },
  {
    name: 'probe_drop_url',
    description: 'Called by the probe view only. Downloads a picture from a host-provided URL (ChatGPT uploadFile then getFileDownloadUrl) and checks it.',
    inputSchema: { type: 'object', properties: { url: { type: 'string' }, name: { type: 'string' }, sha256: { type: 'string' }, size: { type: 'number' } }, required: ['url'] },
    annotations: { readOnlyHint: false, openWorldHint: true },
    _meta: app(),
  },
  {
    name: 'probe_drop_report',
    description: 'Called by the probe view only. Records what the view found.',
    inputSchema: { type: 'object', properties: { report: { type: 'object' } }, required: ['report'] },
    annotations: { readOnlyHint: false, openWorldHint: false },
    _meta: app(),
  },
];

const chunks = new Map<string, string[]>();

function dimensions(buf: Buffer): { type: string; width?: number; height?: number } {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) return { type: 'png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length && buf[i] === 0xff) {
      const m = buf[i + 1]!;
      const len = buf.readUInt16BE(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { type: 'jpeg', height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      i += 2 + len;
    }
    return { type: 'jpeg' };
  }
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return { type: 'webp' };
  return { type: 'unknown' };
}

function save(buf: Buffer, name: string | undefined, expect: { sha256?: string; size?: number }, via: string) {
  const sha256 = createHash('sha256').update(buf).digest('hex');
  const dims = dimensions(buf);
  mkdirSync(SAVE_DIR, { recursive: true });
  const file = path.join(SAVE_DIR, `${Date.now()}-${(name || 'picture').replace(/[^\w.-]+/g, '_').slice(0, 60)}`);
  writeFileSync(file, buf);
  const result = { via, bytes: buf.length, sha256, matches: expect.sha256 ? expect.sha256 === sha256 && (!expect.size || expect.size === buf.length) : undefined, ...dims, savedTo: file };
  log('received', result);
  return result;
}

function makeServer(transportKind: string): Server {
  const server = new Server({ name: 'od-picture-drop-probe', version: '0.1.0' }, { capabilities: { tools: {}, resources: {} } });
  server.oninitialized = () => log('initialize', { transport: transportKind, clientInfo: server.getClientVersion(), capabilities: server.getClientCapabilities() });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));
  server.setRequestHandler(ListResourcesRequestSchema, async () => ({ resources: [{ uri: URI, name: 'Feima Design picture drop probe', mimeType: MIME }] }));
  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    log('resources/read', { uri: request.params.uri });
    return { contents: [{ uri: URI, mimeType: MIME, text: VIEW_HTML, _meta: { ui: { csp: { resourceDomains: [], connectDomains: [] }, prefersBorder: true }, 'openai/widgetCSP': { connect_domains: [], resource_domains: [] } } }] };
  });
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name } = request.params;
    const args = (request.params.arguments ?? {}) as Record<string, unknown>;
    const text = (t: string, structured?: Record<string, unknown>) => ({ content: [{ type: 'text' as const, text: t }], ...(structured ? { structuredContent: structured } : {}) });
    if (name !== 'probe_drop_chunk') log('tools/call', { name, args: name === 'probe_drop_report' ? undefined : args });
    try {
      if (name === 'probe_picture_drop') return text('The picture drop probe is open. Ask the user to drop, paste or pick a picture in it (try dragging a picture from this chat too), then to press "Save report" and tell you what the view says.', { started: true });
      if (name === 'probe_drop_chunk') {
        const id = String(args.id);
        const list = chunks.get(id) ?? [];
        list[Number(args.index)] = String(args.data);
        chunks.set(id, list);
        if (Number(args.index) === 0) log('chunk-0', { id, total: args.total, chars: String(args.data).length });
        return text('ok', { received: Number(args.index) });
      }
      if (name === 'probe_drop_finish') {
        const list = chunks.get(String(args.id)) ?? [];
        chunks.delete(String(args.id));
        const buf = Buffer.from(list.join(''), 'base64');
        if (buf.length > MAX_BYTES) throw new Error(`over ${MAX_BYTES} bytes`);
        const r = save(buf, args.name as string | undefined, { sha256: args.sha256 as string, size: Number(args.size) }, String(args.via ?? 'bridge'));
        return text(`Received ${r.bytes} bytes (${r.type}${r.width ? ` ${r.width}×${r.height}` : ''}), sha256 ${r.matches ? 'matches' : 'DOES NOT match'}.`, r);
      }
      if (name === 'probe_drop_url') {
        const url = String(args.url);
        if (!/^https:\/\//.test(url)) throw new Error('not an https URL');
        const res = await fetch(url);
        if (!res.ok) throw new Error(`download failed: HTTP ${res.status}`);
        const buf = Buffer.from(await res.arrayBuffer());
        const r = save(buf, args.name as string | undefined, { sha256: args.sha256 as string | undefined, size: Number(args.size) || undefined }, 'openai-uploadFile');
        return text(`Downloaded ${r.bytes} bytes (${r.type}${r.width ? ` ${r.width}×${r.height}` : ''})${r.matches === undefined ? '' : `, sha256 ${r.matches ? 'matches' : 'DOES NOT match'}`}.`, { ...r, host: new URL(url).host });
      }
      if (name === 'probe_drop_report') {
        log('view-report', args.report);
        return text(`Saved to ${LOG}`);
      }
      return { ...text(`Unknown tool ${name}`), isError: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      log('error', { name, message });
      return { ...text(message), isError: true };
    }
  });
  return server;
}

const httpIndex = process.argv.indexOf('--http');
if (httpIndex >= 0) {
  const port = Number(process.argv[httpIndex + 1]) || 8787;
  createServer(async (req, res) => {
    // Browser-based hosts and the stand-in host in check.mjs call from another origin.
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'content-type, accept, authorization, mcp-session-id, mcp-protocol-version, last-event-id');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Expose-Headers', 'mcp-session-id');
    if (req.method === 'OPTIONS') {
      res.writeHead(204).end();
      return;
    }
    if (!req.url?.startsWith('/mcp')) {
      res.writeHead(404).end('MCP endpoint is /mcp');
      return;
    }
    const body: Buffer[] = [];
    for await (const c of req) body.push(c as Buffer);
    const raw = Buffer.concat(body).toString('utf8');
    const server = makeServer('http');
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, raw ? JSON.parse(raw) : undefined);
  }).listen(port, () => {
    log('start', { transport: 'http', port, pid: process.pid });
    console.log(`Picture drop probe on http://localhost:${port}/mcp (log: ${LOG})`);
  });
} else {
  log('start', { transport: 'stdio', pid: process.pid, id: randomUUID() });
  makeServer('stdio').connect(new StdioServerTransport()).catch((err) => log('error', String(err)));
}
