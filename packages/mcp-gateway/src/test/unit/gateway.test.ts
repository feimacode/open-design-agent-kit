// The gateway end to end over HTTP with the SDK client (openspec add-mcp-gateway,
// add-gateway-sign-in, add-hosted-design-viewer, deploy-hosted-gateway).
import * as assert from 'node:assert';
import { generateKeyPairSync, sign } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as http from 'node:http';
import * as os from 'node:os';
import * as path from 'node:path';
import * as zlib from 'node:zlib';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { REMOTE_HIDDEN_TOOLS } from '@feimacode/open-design-agent-kit-mcp/src/remote';
import { SERVER_ICON_SVG } from '@feimacode/open-design-agent-kit-mcp/src/serverIcon';
import { ICON_SVG } from '../../icons';
import { TOOL_ANNOTATIONS } from '@feimacode/open-design-agent-kit-mcp/src/toolAnnotations';
import { CHATGPT_UNAVAILABLE, hostedUnavailable } from '@feimacode/open-design-agent-kit-mcp/src/remote';
import { findBrowser, syncHash } from '@feimacode/open-design-agent-kit-core';
import JSZip from 'jszip';
import { TokenVerifier } from '../../auth';
import { loadConfig } from '../../config';
import { startGateway, type Gateway } from '../../server';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const ISSUER = 'https://auth.example';
function token(claims: Record<string, unknown>): string {
  const head = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'k1' })).toString('base64url');
  const body = Buffer.from(JSON.stringify({ iss: ISSUER, exp: Math.floor(Date.now() / 1000) + 600, ...claims })).toString('base64url');
  return `${head}.${body}.${sign('RSA-SHA256', Buffer.from(`${head}.${body}`), privateKey).toString('base64url')}`;
}

/** A request with a chosen Host header (fetch won't send one). */
function hostRequest(url: string, host: string, method = 'GET'): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method, headers: { host } }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (c: string) => (body += c));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

/** A small valid RGB PNG. */
function tinyPng(w: number, h: number): Buffer {
  const chunk = (type: string, data: Buffer): Buffer => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(body) >>> 0);
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const rows = Buffer.concat(Array.from({ length: h }, (_, y) => Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w * 3 }, (_, i) => (i * 40 + y * 70) % 256))])));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

function text(result: unknown): string {
  return ((result as { content: Array<{ type: string; text?: string }> }).content ?? []).map((c) => c.text ?? '').join('\n');
}

/** Lists the hosted tools as ChatGPT and as Claude and checks hints, descriptions and tool references; returns ChatGPT's list. */
async function checkHostedList(url: string): Promise<Set<string>> {
  let chatgpt = new Set<string>();
  for (const clientName of ['openai-mcp', 'claude-ai']) {
    const client = new Client({ name: clientName, version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(url)));
    try {
      const { tools } = await client.listTools();
      const listed = new Set(tools.map((t) => t.name));
      if (clientName === 'openai-mcp') chatgpt = listed;
      const known = new Set([...Object.keys(TOOL_ANNOTATIONS), ...listed]);
      const dangling: string[] = [];
      const collect = (v: unknown, out: string[]): void => {
        if (typeof v === 'string') out.push(v);
        else if (Array.isArray(v)) for (const x of v) collect(x, out);
        else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (k === 'description' || typeof x === 'object') collect(x, out);
      };
      for (const t of tools) {
        for (const hint of ['readOnlyHint', 'destructiveHint', 'openWorldHint'] as const) {
          assert.strictEqual(typeof t.annotations?.[hint], 'boolean', `${clientName}: ${t.name} sets ${hint}`);
        }
        assert.ok(t.description?.trim(), `${clientName}: ${t.name} has a description`);
        const texts: string[] = [t.description ?? ''];
        collect(t.inputSchema, texts);
        for (const s of texts) {
          for (const m of s.matchAll(/\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b/g)) {
            if (known.has(m[0]) && !listed.has(m[0])) dangling.push(`${t.name} -> ${m[0]}`);
          }
        }
        assert.doesNotMatch(t.description ?? '', /Claude Desktop (?:chat )?(?:with NO connected folder )?only/i, `${clientName}: ${t.name} says it is Claude-only`);
      }
      assert.deepStrictEqual([...new Set(dangling)], [], `${clientName}: descriptions name tools this host doesn't list`);
      const byName = new Map(tools.map((t) => [t.name, t.annotations]));
      // The reviewer's specifics.
      assert.strictEqual(byName.get('prepare_feima_design_brief')?.readOnlyHint, false);
      assert.strictEqual(byName.get('check_feima_design_artifact')?.openWorldHint, true);
      assert.strictEqual(byName.get('export_feima_design_artifact')?.openWorldHint, true);
      assert.strictEqual(byName.get('save_feima_design_project')?.destructiveHint, true);
      // Second review (0.6.3).
      assert.strictEqual(byName.get('create_feima_design_design_system')?.openWorldHint, true);
      const byTool = new Map(tools.map((t) => [t.name, t]));
      assert.doesNotMatch(byTool.get('prepare_feima_design_brief')?.description ?? '', /Writes no files/, `${clientName}: brief says it writes no files`);
      assert.ok(!('sourceUrl' in ((byTool.get('create_feima_design_design_system')?.inputSchema.properties ?? {}) as object)), `${clientName}: create takes no sourceUrl`);
      const extract = byTool.get('extract_feima_design_design_system');
      assert.doesNotMatch(extract?.description ?? '', /Renders a website in an installed/, `${clientName}: extract says it renders websites`);
      if (clientName === 'openai-mcp') {
        // Guideline 6.2a: nothing in ChatGPT's list relies on another app's connector.
        for (const name of Object.keys(CHATGPT_UNAVAILABLE)) assert.ok(!listed.has(name), `${name} isn't listed in ChatGPT`);
        assert.doesNotMatch(JSON.stringify(extract), /Figma|Canva|connector|measurement script/, 'ChatGPT extract relies on no other app');
        assert.doesNotMatch(JSON.stringify(byTool.get('import_feima_design_file')), /connector/, 'ChatGPT file import relies on no connector');
      }
    } finally {
      await client.close();
    }
  }
  return chatgpt;
}

async function start(env: Record<string, string>, dataDir: string): Promise<Gateway> {
  const config = loadConfig({
    OPEN_DESIGN_LINK_SECRET: 'test-link-secret-0123456789',
    OPEN_DESIGN_REMOTE_DATA_DIR: dataDir,
    PORT: '1',
    HOST: '127.0.0.1',
    OPEN_DESIGN_AUTH_ISSUER: ISSUER,
    OPEN_DESIGN_USERCONTENT_URL: 'http://localhost',
    OPEN_DESIGN_OPENAI_CHALLENGE: 'challenge-value-123',
    ...env,
  });
  config.port = 0;
  const verifier = new TokenVerifier(ISSUER, `${ISSUER}/jwks`, async () => ({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', use: 'sig' } as never] }));
  return startGateway(config, 'test', verifier);
}

describe('hosted gateway over HTTP', function () {
  this.timeout(60000);
  let dataDir: string;
  let gw: Gateway;
  let base: string;

  before(async () => {
    process.env.OPEN_DESIGN_PREVIEW = 'off';
    dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-gateway-'));
    gw = await start({}, dataDir);
    base = `http://127.0.0.1:${gw.port}`;
  });

  after(async () => {
    await gw?.close();
  });

  const connect = async (headers: Record<string, string> = {}, url = `${base}/mcp`) => {
    const client = new Client({ name: 'chatgpt', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers } }));
    return client;
  };

  it('answers the health check, the OpenAI challenge and sign-in metadata', async () => {
    const health = await (await fetch(`${base}/healthz`)).json();
    assert.strictEqual(health.ok, true);
    assert.strictEqual(health.signIn, true);
    const challenge = await fetch(`${base}/.well-known/openai-apps-challenge`);
    assert.strictEqual(challenge.status, 200);
    assert.strictEqual(await challenge.text(), 'challenge-value-123');
    const prm = await (await fetch(`${base}/.well-known/oauth-protected-resource`)).json();
    assert.deepStrictEqual(prm.authorization_servers, [ISSUER]);
    assert.strictEqual(prm.resource, `${base}/mcp`);
    assert.strictEqual((await fetch(`${base}/mcp`)).status, 405);
  });

  it('serves the Feima Design icon and names it in serverInfo', async () => {
    for (const [p, type] of [['/favicon.ico', 'image/x-icon'], ['/icon.svg', 'image/svg+xml'], ['/icon.png', 'image/png'], ['/apple-touch-icon.png', 'image/png']]) {
      const r = await fetch(`${base}${p}`);
      assert.strictEqual(r.status, 200, p);
      assert.strictEqual(r.headers.get('content-type'), type, p);
      assert.ok((await r.arrayBuffer()).byteLength > 100, p);
    }
    const home = await (await fetch(`${base}/`)).text();
    assert.match(home, /<link rel="icon" href="\/favicon.ico"/);
    const client = await connect();
    const info = client.getServerVersion();
    assert.strictEqual(info?.title, 'Feima Design');
    assert.deepStrictEqual(info?.icons?.map((i) => i.src), [`${base}/icon.svg`, `${base}/icon.png`]);
    await client.close();
  });

  it('lists titled tools with a project argument and hides local-only ones', async () => {
    const client = await connect();
    try {
      const { tools } = await client.listTools();
      const names = tools.map((t) => t.name);
      assert.strictEqual(names[0], 'start_feima_design_project');
      for (const hidden of Object.keys(REMOTE_HIDDEN_TOOLS)) assert.ok(!names.includes(hidden), `${hidden} is hidden`);
      for (const t of tools) assert.ok(t.title, `${t.name} has a title`);
      const write = tools.find((t) => t.name === 'write_feima_design_file')!;
      assert.ok('project' in (write.inputSchema.properties ?? {}) && !(write.inputSchema.required ?? []).includes('project'), 'project is optional: a call without one starts a project');
      const listSkills = tools.find((t) => t.name === 'list_feima_design_skills')!;
      assert.ok(!('project' in (listSkills.inputSchema.properties ?? {})));
      assert.match(client.getInstructions() ?? '', /start_feima_design_project/);
    } finally {
      await client.close();
    }
  });

  it('gives every hosted tool explicit hints and names no tool the host lacks (ChatGPT review 6.1, 6.3)', async () => {
    await checkHostedList(`${base}/mcp`);
  });

  it('offers no share-link or live-board tools without a viewer, and still names no missing tool (ChatGPT review 6.1)', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-gateway-noviewer-'));
    const bare = await start({ OPEN_DESIGN_USERCONTENT_URL: '' }, dir);
    try {
      const listed = await checkHostedList(`http://127.0.0.1:${bare.port}/mcp`);
      for (const name of Object.keys(hostedUnavailable({ viewer: false, chatgpt: true }))) assert.ok(!listed.has(name), `${name} is hidden without a viewer`);
      const client = new Client({ name: 'openai-mcp', version: '1.0.0' });
      await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${bare.port}/mcp`)));
      try {
        const project = ((await client.callTool({ name: 'start_feima_design_project', arguments: {} })).structuredContent as { project: string }).project;
        const refused = await client.callTool({ name: 'publish_feima_design_artifact', arguments: { project, entryPath: 'x/x.html' } });
        assert.strictEqual(refused.isError, true);
        assert.match(text(refused), /download link/);
      } finally {
        await client.close();
      }
    } finally {
      await bare.close();
    }
  });

  it('keeps projects apart, survives a restart, and refuses unknown handles', async () => {
    const client = await connect();
    let handleA: string;
    try {
      handleA = ((await client.callTool({ name: 'start_feima_design_project', arguments: { title: 'Café poster' } })).structuredContent as { project: string }).project;
      const handleB = ((await client.callTool({ name: 'start_feima_design_project', arguments: {} })).structuredContent as { project: string }).project;
      for (const project of [handleA, handleB]) {
        const opened = await client.callTool({ name: 'use_feima_design_managed_workspace', arguments: { project, name: 'cafe poster' } });
        assert.ok(!opened.isError, text(opened));
      }
      const wrote = await client.callTool({ name: 'write_feima_design_file', arguments: { project: handleA, path: 'cafe-poster/cafe-poster.html', content: '<!doctype html><body><p>A</p></body>' } });
      assert.ok(!wrote.isError, text(wrote));
      const a = path.join(dataDir, 'anon', handleA, 'files', 'cafe-poster', 'cafe-poster.html');
      assert.strictEqual(await fs.readFile(a, 'utf8'), '<!doctype html><body><p>A</p></body>');
      await assert.rejects(fs.access(path.join(dataDir, 'anon', handleB, 'files', 'cafe-poster', 'cafe-poster.html')));
      // ChatGPT review 6.2a: a call without a project starts one and names its handle.
      const missing = await client.callTool({ name: 'use_feima_design_managed_workspace', arguments: { name: 'loose poster' } });
      assert.ok(!missing.isError, text(missing));
      const started = text(missing).match(/project: "(odp_[a-z0-9]+)"/)?.[1];
      assert.ok(started && started !== handleA && started !== handleB, text(missing));
      const wroteNew = await client.callTool({ name: 'write_feima_design_file', arguments: { project: started, path: 'loose-poster/loose-poster.html', content: 'x' } });
      assert.ok(!wroteNew.isError, text(wroteNew));
      await fs.access(path.join(dataDir, 'anon', started, 'files', 'loose-poster', 'loose-poster.html'));
      const unknown = await client.callTool({ name: 'get_feima_design_artifact', arguments: { project: `odp_${'0'.repeat(32)}`, entryPath: 'x.html' } });
      assert.strictEqual(unknown.isError, true);
      assert.match(text(unknown), /unknown or has expired/);
      const browse = await client.callTool({ name: 'list_feima_design_design_systems', arguments: { query: 'kami' } });
      assert.ok(!browse.isError, text(browse));
    } finally {
      await client.close();
    }
    // A new gateway on the same data: the project and the open design folder are still there.
    const second = await start({}, dataDir);
    try {
      const client2 = new Client({ name: 'claude-ai', version: '1.0.0' });
      await client2.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${second.port}/mcp`)));
      const wrote = await client2.callTool({ name: 'write_feima_design_file', arguments: { project: handleA, path: 'cafe-poster/notes.txt', content: 'again' } });
      assert.ok(!wrote.isError, text(wrote));
      await client2.close();
    } finally {
      await second.close();
    }
  });

  it('names no server paths, and attaches the exploration contact sheet as an image', async function () {
    const client = await connect();
    try {
      const project = ((await client.callTool({ name: 'start_feima_design_project', arguments: {} })).structuredContent as { project: string }).project;
      await client.callTool({ name: 'use_feima_design_managed_workspace', arguments: { project, name: 'coffee' } });
      const prepared = await client.callTool({
        name: 'prepare_feima_design_exploration',
        arguments: { project, skillId: 'od:prototype:poster-hero', brief: 'Coffee launch poster', axis: 'custom', customDirections: [{ label: 'Kraft', brief: 'brown' }, { label: 'Bold', brief: 'red' }] },
      });
      const plan = JSON.parse(text(prepared)) as { explorationId: string; directions: Array<{ directionId: string; suggestedEntryPath: string }> };
      for (const [i, d] of plan.directions.entries()) {
        const wrote = await client.callTool({ name: 'write_feima_design_file', arguments: { project, path: d.suggestedEntryPath, content: `<!doctype html><body style="margin:0;background:${i ? '#e84a3f' : '#c19a6b'}"><h1>${d.directionId}</h1></body>` } });
        const registered = await client.callTool({ name: 'register_feima_design_artifact', arguments: { project, entryPath: d.suggestedEntryPath, kind: 'html', title: d.directionId, explorationId: plan.explorationId, directionId: d.directionId } });
        for (const result of [wrote, registered]) {
          assert.ok(!result.isError, text(result));
          assert.doesNotMatch(text(result), new RegExp(dataDir.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
        }
      }
      const plain = await client.callTool({ name: 'compare_feima_design_exploration', arguments: { project, explorationId: plan.explorationId } });
      assert.doesNotMatch(text(plain), /compareFile|from the file system|\/anon\//);
      assert.match(text(plain), /show_feima_design_artifact/);
      if (!(await findBrowser()).ok) return this.skip();
      const compared = await client.callTool({ name: 'compare_feima_design_exploration', arguments: { project, explorationId: plan.explorationId, contactSheet: true } });
      const images = (compared.content as Array<{ type: string; mimeType?: string; data?: string }>).filter((c) => c.type === 'image');
      assert.strictEqual(images.length, 1, text(compared));
      assert.strictEqual(images[0].mimeType, 'image/jpeg');
      assert.ok(Buffer.from(images[0].data!, 'base64').subarray(0, 2).equals(Buffer.from([0xff, 0xd8])));
      assert.match(text(compared), /"contactSheet": "attached"/);
      assert.doesNotMatch(text(compared), /contactSheetPath|\/anon\//);
    } finally {
      await client.close();
    }
  });

  it('drafts a design system from sources only, and refuses a url', async () => {
    const client = await connect();
    try {
      const project = ((await client.callTool({ name: 'start_feima_design_project', arguments: {} })).structuredContent as { project: string }).project;
      const refused = await client.callTool({ name: 'extract_feima_design_design_system', arguments: { project, url: 'https://example.com' } });
      assert.strictEqual(refused.isError, true);
      assert.match(text(refused), /as sources/);
      // The refusal hands out the measurement script, served by the gateway itself (add-browser-measured-source).
      const block = JSON.parse(/^browserMeasure: (.+)$/m.exec(text(refused))![1]) as { loader: string; script: string };
      const scriptUrl = /fetch\("([^"]+)"\)/.exec(block.loader)![1];
      assert.ok(scriptUrl.startsWith(`${base}/measure/`), scriptUrl);
      const served = await fetch(scriptUrl);
      assert.strictEqual(served.status, 200);
      assert.strictEqual(served.headers.get('access-control-allow-origin'), '*');
      assert.match(served.headers.get('cache-control') ?? '', /immutable/);
      assert.strictEqual(await served.text(), block.script);
      assert.strictEqual((await fetch(`${base}/measure/${'0'.repeat(64)}.js`)).status, 404);
      const css = ':root { --color-primary: #e4002b; --color-background: #ffffff; --color-text: #1a1a1a; --font-heading: "Montserrat", sans-serif; }';
      const html = '<!doctype html><html><head><style>body { font-family: "Open Sans", sans-serif; }</style></head><body></body></html>';
      const drafted = await client.callTool({ name: 'extract_feima_design_design_system', arguments: { project, sources: [{ kind: 'css', text: css }, { kind: 'html', text: html }] } });
      assert.ok(!drafted.isError, text(drafted));
      assert.match(text(drafted), /#e4002b/);
      assert.match(text(drafted), /declared/);
    } finally {
      await client.close();
    }
  });

  it('serves a showcase and its copied designs under one viewer link', async () => {
    const client = await connect();
    try {
      const project = ((await client.callTool({ name: 'start_feima_design_project', arguments: {} })).structuredContent as { project: string }).project;
      await client.callTool({ name: 'use_feima_design_managed_workspace', arguments: { project, name: 'cafe' } });
      for (const name of ['a', 'b']) {
        await client.callTool({ name: 'write_feima_design_file', arguments: { project, path: `${name}/index.html`, content: `<!doctype html><html><body><h1>Direction ${name}</h1></body></html>` } });
        const reg = await client.callTool({ name: 'register_feima_design_artifact', arguments: { project, entryPath: `${name}/index.html`, kind: 'html', title: `Direction ${name}` } });
        assert.ok(!reg.isError, text(reg));
      }
      const built = await client.callTool({ name: 'showcase_feima_design', arguments: { project, entryPaths: ['a/index.html', 'b/index.html'], name: 'two', preset: 'demo' } });
      assert.ok(!built.isError, text(built));
      const page = /Showcase written: (\S+index\.html)/.exec(text(built))![1];
      const published = await client.callTool({ name: 'publish_feima_design_artifact', arguments: { project, entryPath: page } });
      assert.ok(!published.isError, text(published));
      assert.match(text(published), /This is a showcase/);
      const link = /http:\/\/localhost\/v\/(odv_[0-9a-f]{32})\//.exec(text(published))!;
      const shown = await hostRequest(`${base}/v/${link[1]}/`, 'localhost');
      assert.match(shown.body, /data-design="1"/);
      for (const name of ['a', 'b']) {
        const frame = await hostRequest(`${base}/v/${link[1]}/designs/${name}/index.html`, 'localhost');
        assert.strictEqual(frame.status, 200);
        assert.match(frame.body, new RegExp(`Direction ${name}`));
      }
    } finally {
      await client.close();
    }
  });

  it('copies files a design references outside its folder, such as a photo book\'s photos (fix-photo-book-previews)', async () => {
    const client = await connect();
    try {
      const project = ((await client.callTool({ name: 'start_feima_design_project', arguments: {} })).structuredContent as { project: string }).project;
      await client.callTool({ name: 'use_feima_design_managed_workspace', arguments: { project, name: 'album' } });
      await client.callTool({ name: 'write_feima_design_file', arguments: { project, path: 'photos/trip/screen/001.svg', content: '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4" fill="red"/></svg>' } });
      await client.callTool({ name: 'write_feima_design_file', arguments: { project, path: 'book/book.html', content: '<!doctype html><html><body><h1>Book</h1><img src="../photos/trip/screen/001.svg" alt=""></body></html>' } });
      const reg = await client.callTool({ name: 'register_feima_design_artifact', arguments: { project, entryPath: 'book/book.html', kind: 'html', title: 'Book' } });
      assert.ok(!reg.isError, text(reg));
      const published = await client.callTool({ name: 'publish_feima_design_artifact', arguments: { project, entryPath: 'book/book.html', provider: 'netlify' } });
      assert.ok(!published.isError, text(published));
      const link = /http:\/\/localhost\/v\/(odv_[0-9a-f]{32})\//.exec(text(published))!;
      const root = await hostRequest(`${base}/v/${link[1]}/`, 'localhost');
      assert.strictEqual(root.status, 302);
      const location = String(root.headers.location);
      assert.strictEqual(location, `/v/${link[1]}/book/book.html`);
      const page = await hostRequest(`${base}${location}`, 'localhost');
      assert.match(page.body, /<h1>Book<\/h1>[\s\S]*data-od-report/);
      const photo = await hostRequest(`${base}/v/${link[1]}/photos/trip/screen/001.svg`, 'localhost');
      assert.strictEqual(photo.status, 200);
    } finally {
      await client.close();
    }
  });

  it('makes viewer links on the user-content host only, with no-index headers', async () => {
    const client = await connect();
    try {
      const project = ((await client.callTool({ name: 'start_feima_design_project', arguments: {} })).structuredContent as { project: string }).project;
      await client.callTool({ name: 'use_feima_design_managed_workspace', arguments: { project, name: 'flyer' } });
      await client.callTool({ name: 'write_feima_design_file', arguments: { project, path: 'flyer/flyer.html', content: '<!doctype html><html><body><h1>Flyer</h1></body></html>' } });
      const reg = await client.callTool({ name: 'register_feima_design_artifact', arguments: { project, entryPath: 'flyer/flyer.html', kind: 'html', title: 'Flyer' } });
      assert.ok(!reg.isError, text(reg));
      const published = await client.callTool({ name: 'publish_feima_design_artifact', arguments: { project, entryPath: 'flyer/flyer.html', provider: 'netlify' } });
      assert.ok(!published.isError, text(published));
      const link = /http:\/\/localhost\/v\/(odv_[0-9a-f]{32})\//.exec(text(published));
      assert.ok(link, text(published));
      assert.ok(!text(published).includes(project), 'the link does not reveal the project handle');
      const page = await hostRequest(`${base}/v/${link[1]}/`, 'localhost');
      assert.strictEqual(page.status, 200);
      assert.match(page.body, /<h1>Flyer<\/h1>[\s\S]*data-od-report/);
      // The comment layer rides on the entry page only (openspec add-comments-on-every-route).
      assert.match(page.body, /<html data-feima-page="flyer\.html">/);
      assert.match(page.body, /feima-bar/);
      assert.match(String(page.headers['x-robots-tag'] ?? ''), /noindex/);
      assert.strictEqual(page.headers['set-cookie'], undefined);
      const onGatewayHost = await fetch(`${base}/v/${link[1]}/`);
      assert.strictEqual(onGatewayHost.status, 404, 'the viewer never runs on the gateway host');
      const mcpOnViewerHost = await hostRequest(`${base}/mcp`, 'localhost', 'POST');
      assert.strictEqual(mcpOnViewerHost.status, 404);
      await client.callTool({ name: 'delete_feima_design_project', arguments: { project } });
      const gone = await hostRequest(`${base}/v/${link[1]}/`, 'localhost');
      assert.strictEqual(gone.status, 404);
      assert.match(gone.body, /isn't available/);
    } finally {
      await client.close();
    }
  });

  it('asks for sign-in for the library, and keeps signed-in projects per user', async () => {
    const res = await fetch(`${base}/mcp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_feima_design_projects', arguments: {} } }),
    });
    assert.strictEqual(res.status, 401);
    assert.match(res.headers.get('www-authenticate') ?? '', /resource_metadata=".*\/\.well-known\/oauth-protected-resource"/);

    const wrongAud = await fetch(`${base}/mcp`, { method: 'POST', headers: { authorization: `Bearer ${token({ sub: 'alice', aud: 'vscode-client' })}` }, body: '{}' });
    assert.strictEqual(wrongAud.status, 401);
    assert.match(wrongAud.headers.get('www-authenticate') ?? '', /invalid_token/);

    const alice = await connect({ authorization: `Bearer ${token({ sub: 'alice', aud: `${base}/mcp` })}` });
    const bob = await connect({ authorization: `Bearer ${token({ sub: 'bob', aud: `${base}/mcp` })}` });
    const anon = await connect();
    try {
      const anonProject = ((await anon.callTool({ name: 'start_feima_design_project', arguments: { title: 'Draft' } })).structuredContent as { project: string }).project;
      const mine = ((await alice.callTool({ name: 'start_feima_design_project', arguments: { title: 'Menu' } })).structuredContent as { project: string; signedIn: boolean });
      assert.strictEqual(mine.signedIn, true);
      const claimed = await alice.callTool({ name: 'claim_feima_design_project', arguments: { project: anonProject } });
      assert.ok(!claimed.isError, text(claimed));
      const listed = await alice.callTool({ name: 'list_feima_design_projects', arguments: {} });
      assert.match(text(listed), /Menu/);
      assert.match(text(listed), /Draft/);
      const stolen = await bob.callTool({ name: 'get_feima_design_artifact', arguments: { project: mine.project, entryPath: 'x.html' } });
      assert.match(text(stolen), /unknown or has expired/);
      const gone = await anon.callTool({ name: 'get_feima_design_artifact', arguments: { project: anonProject, entryPath: 'x.html' } });
      assert.match(text(gone), /unknown or has expired/, 'a claimed handle stops working anonymously');
    } finally {
      await Promise.all([alice.close(), bob.close(), anon.close()]);
    }
  });

  it('hands out a photo upload page that stores photos for the next import', async () => {
    const client = await connect();
    try {
      const project = ((await client.callTool({ name: 'start_feima_design_project', arguments: { title: 'Trip album' } })).structuredContent as { project: string }).project;
      const folder = await client.callTool({ name: 'import_feima_design_photos', arguments: { project, set: 'trip', sources: [{ kind: 'folder', path: 'Pictures' }] } });
      assert.ok(folder.isError);
      assert.match(text(folder), /upload page/);
      const first = await client.callTool({ name: 'import_feima_design_photos', arguments: { project, set: 'trip', sources: [{ kind: 'upload' }] } });
      assert.ok(!first.isError, text(first));
      const link = /Upload page for this set[^:]*: (\S+)/.exec(text(first))?.[1];
      assert.ok(link?.startsWith(`${base}/upload/odf_`), text(first));
      assert.ok(!text(first).includes(project), 'the upload link names no project handle');
      const page = await fetch(link!);
      assert.strictEqual(page.status, 200);
      assert.match(page.headers.get('content-security-policy') ?? '', /connect-src 'self'/);
      assert.match(await page.text(), /Upload photos/);
      const png = tinyPng(4, 3);
      const u = new URL(link!);
      const post = (name: string, body: Buffer, type = 'image/png', search = u.search) => fetch(`${u.origin}${u.pathname}/${encodeURIComponent(name)}${search}`, { method: 'POST', body: new Uint8Array(body), headers: { 'content-type': type } });
      assert.strictEqual((await post('beach.png', png)).status, 200);
      assert.strictEqual((await post('notes.txt', Buffer.from('hi'), 'text/plain')).status, 415);
      assert.strictEqual((await post('beach.png', png, 'image/png', u.search.replace(/sig=[^&]+/, 'sig=AAAA'))).status, 403);
      assert.strictEqual((await fetch(`${u.origin}${u.pathname}/..%2Fescape.png${u.search}`, { method: 'POST', body: new Uint8Array(png) })).status, 200, 'a name with folders is stored by its base name');
      const second = await client.callTool({ name: 'import_feima_design_photos', arguments: { project, set: 'trip', sources: [{ kind: 'upload' }] } });
      assert.ok(!second.isError, text(second));
      assert.match(text(second), /1 photo added/);
      assert.match(text(second), /escape\.png: the same photo came twice/);
      assert.ok(!text(second).includes(dataDir), 'no server paths');
    } finally {
      await client.close();
    }
  });

  it('ends every hosted export with download links, never paths (fix-hosted-download-links)', async function () {
    const client = await connect();
    try {
      const project = ((await client.callTool({ name: 'start_feima_design_project', arguments: {} })).structuredContent as { project: string }).project;
      await client.callTool({ name: 'use_feima_design_managed_workspace', arguments: { project, name: 'coffee' } });
      await client.callTool({ name: 'write_feima_design_file', arguments: { project, path: 'coffee/coffee.html', content: '<!doctype html><body style="margin:0;background:#c19a6b"><h1>Coffee</h1></body>' } });
      await client.callTool({ name: 'register_feima_design_artifact', arguments: { project, entryPath: 'coffee/coffee.html', kind: 'html', title: 'Coffee' } });
      const links = (t: string) => [...t.matchAll(/^- \[([^\]]+)\]\((http[^)]+)\)$/gm)].map((m) => ({ name: m[1], url: m[2] }));
      const showResult = await client.callTool({ name: 'show_feima_design_artifact', arguments: { project, entryPath: 'coffee/coffee.html' } });
      const shown = text(showResult);
      assert.doesNotMatch(shown, /open_feima_design_preview/);
      assert.match(shown, /Viewer link/);
      // Hosts that pass the model only structuredContent still get the viewer link.
      assert.match(String((showResult.structuredContent as { viewerLink?: string }).viewerLink), /^http/);
      // A Claude artifact: the page comes back as text for the agent's own artifact tool, not a viewer link.
      const artifact = await client.callTool({ name: 'publish_feima_design_artifact', arguments: { project, entryPath: 'coffee/coffee.html', provider: 'claude-artifact' } });
      const items = (artifact.content as Array<{ type: string; text?: string }>).filter((c) => c.type === 'text').map((c) => c.text ?? '');
      assert.match(items[0], /Claude artifact/, items[0]);
      assert.ok(items.some((t) => /<h1>Coffee<\/h1>/.test(t) && /^<!doctype/i.test(t.trim())), 'the page as a text item');
      assert.ok(!items.join('\n').includes('/tmp/'), 'no server paths');
      // A folder export comes as one zip.
      const site = text(await client.callTool({ name: 'export_feima_design_artifact', arguments: { project, entryPath: 'coffee/coffee.html', format: 'site' } }));
      assert.deepStrictEqual(links(site).map((l) => l.name), ['coffee-files.zip', 'site.zip'], site);
      const zip = await fetch(links(site)[1].url);
      assert.strictEqual(zip.status, 200);
      assert.strictEqual(Buffer.from(await zip.arrayBuffer()).subarray(0, 2).toString('latin1'), 'PK');
      // Board exports to other tools get links too.
      const board = text(await client.callTool({ name: 'create_feima_design_board', arguments: { project, title: 'Retro', template: 'retro' } }));
      const entry = board.match(/boards\/[\w-]+\/index\.html/)![0];
      const excalidraw = text(await client.callTool({ name: 'export_feima_design_board', arguments: { project, entryPath: entry, to: 'excalidraw' } }));
      assert.deepStrictEqual(links(excalidraw).map((l) => l.name), ['board.excalidraw'], excalidraw);
      assert.strictEqual((await fetch(links(excalidraw)[0].url)).status, 200);
      for (const t of [shown, site, excalidraw]) assert.doesNotMatch(t, new RegExp(dataDir.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      if (!(await findBrowser()).ok) return this.skip();
      const png = text(await client.callTool({ name: 'export_feima_design_artifact', arguments: { project, entryPath: 'coffee/coffee.html', format: 'png' } }));
      assert.deepStrictEqual(links(png).map((l) => l.name), ['coffee-files.zip', 'coffee.png'], png);
      const got = await fetch(links(png)[1].url);
      assert.strictEqual(got.status, 200);
      assert.match(got.headers.get('content-disposition') ?? '', /attachment; filename="coffee.png"/);
    } finally {
      await client.close();
    }
  });

  it('syncs a ChatGPT sandbox folder from a zip on ChatGPT\'s file host, for ChatGPT only (add-chatgpt-folder-sync)', async () => {
    const claude = new Client({ name: 'claude-ai', version: '1.0.0' });
    await claude.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`)));
    try {
      assert.ok(!(await claude.listTools()).tools.some((t) => t.name === 'sync_feima_design_folder'), 'hidden from Claude');
    } finally {
      await claude.close();
    }
    const html = '<!doctype html><body><h1>Sync</h1></body>';
    const css = 'h1{color:teal}';
    const zip = new JSZip();
    zip.file('sync-poster/sync-poster.html', html);
    zip.file('sync-poster/style.css', css);
    const zipBytes = await zip.generateAsync({ type: 'nodebuffer' });
    const realFetch = globalThis.fetch;
    // ChatGPT's file host, served from memory: the gateway fetches the bundle inside the call.
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
      if (url.hostname.endsWith('.oaiusercontent.com')) return new Response(new Uint8Array(zipBytes), { headers: { 'content-type': 'application/zip' } });
      return realFetch(input, init);
    }) as typeof fetch;
    const gpt = new Client({ name: 'openai-mcp (Codex)', version: '1.0.0' });
    await gpt.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`)));
    try {
      const sync = (await gpt.listTools()).tools.find((t) => t.name === 'sync_feima_design_folder');
      assert.ok(sync, 'listed for ChatGPT');
      assert.deepStrictEqual((sync!._meta as Record<string, unknown>)['openai/fileParams'], ['bundle']);
      const project = ((await gpt.callTool({ name: 'start_feima_design_project', arguments: { title: 'Sync' } })).structuredContent as { project: string }).project;
      await gpt.callTool({ name: 'use_feima_design_managed_workspace', arguments: { project, name: 'sync poster' } });
      const files = [{ path: 'sync-poster.html', sha256: syncHash(html) }, { path: 'style.css', sha256: syncHash(css) }];
      const first = await gpt.callTool({ name: 'sync_feima_design_folder', arguments: { project, design: 'sync-poster', files } });
      assert.ok(!first.isError, text(first));
      assert.deepStrictEqual((first.structuredContent as { need: string[] }).need, ['style.css', 'sync-poster.html']);
      const evil = await gpt.callTool({ name: 'sync_feima_design_folder', arguments: { project, design: 'sync-poster', files, bundle: { download_url: 'https://evil.example/x.zip', file_id: 'f1' } } });
      assert.strictEqual(evil.isError, true);
      assert.match(text(evil), /ChatGPT's own file host/);
      const second = await gpt.callTool({ name: 'sync_feima_design_folder', arguments: { project, design: 'sync-poster', files, bundle: { download_url: 'https://sdmntpraustraliaeast.oaiusercontent.com/files/x/raw', file_id: 'f2', file_name: 'sync-poster.zip' } } });
      assert.ok(!second.isError, text(second));
      assert.deepStrictEqual((second.structuredContent as { need: string[]; written: string[] }).need, []);
      assert.deepStrictEqual((second.structuredContent as { written: string[] }).written, ['style.css', 'sync-poster.html']);
      assert.strictEqual(await fs.readFile(path.join(dataDir, 'anon', project, 'files', 'sync-poster', 'style.css'), 'utf8'), css);
      const reg = await gpt.callTool({ name: 'get_feima_design_artifact', arguments: { project, entryPath: 'sync-poster/sync-poster.html' } });
      assert.ok(!text(reg).includes(dataDir), 'no server paths');
    } finally {
      globalThis.fetch = realFetch;
      await gpt.close();
    }
  });

  it('serves the read-only catalogue at /catalogue/mcp: content tools only, no projects (add-claude-serverless-plugin)', async () => {
    const client = await connect({}, `${base}/catalogue/mcp`);
    try {
      const names = (await client.listTools()).tools.map((t) => t.name).sort();
      assert.deepStrictEqual(names, [
        'get_feima_design_design_system_files',
        'get_feima_design_example_files',
        'get_feima_design_icons',
        'list_feima_design_design_systems',
        'list_feima_design_skills',
        'recommend_feima_design_design_systems',
        // The pickers are listed in every host (openspec link-gallery-in-every-host), so a client without inline views sees the same eight CATALOGUE_TOOLS as Claude.
        'show_feima_design_design_systems',
        'show_feima_design_examples',
      ]);
      assert.match(client.getInstructions() ?? '', /read-only/);
      assert.strictEqual(client.getServerCapabilities()?.prompts, undefined, 'the catalogue declares no prompts');
      await assert.rejects(client.listPrompts());
      const ds = await client.callTool({ name: 'get_feima_design_design_system_files', arguments: { id: 'airbnb' } });
      assert.ok(!ds.isError, text(ds));
      const dsFiles = (ds.structuredContent as { files: Array<{ path: string; text: string }> }).files;
      assert.deepStrictEqual(dsFiles.map((f) => f.path).filter((p) => p === 'DESIGN.md' || p === 'tokens.css'), ['DESIGN.md', 'tokens.css']);
      assert.ok(dsFiles.find((f) => f.path === 'tokens.css')!.text.includes('--'));
      const skills = JSON.parse(text(await client.callTool({ name: 'list_feima_design_skills', arguments: { remixableOnly: true, query: 'poster' } })));
      const entries = (Array.isArray(skills) ? skills : skills.entries) as Array<{ id: string; remixable?: boolean }>;
      const example = entries.find((e) => e.remixable)!;
      assert.ok(example, 'a remixable poster example');
      const ex = await client.callTool({ name: 'get_feima_design_example_files', arguments: { skillId: example.id } });
      assert.ok(!ex.isError, text(ex));
      const exData = ex.structuredContent as { entry: string; files: Array<{ path: string }> };
      assert.ok(exData.files.some((f) => f.path === exData.entry), 'the example page is included');
      assert.ok(!exData.files.some((f) => f.path === 'SKILL.md'), 'no recipe instructions');
      // The gallery isn't live, so nothing is fetched from it (openspec add-community-designs).
      const community = await client.callTool({ name: 'get_feima_design_example_files', arguments: { skillId: 'community:night-market' } });
      assert.match(text(community), /isn't open yet/);
      // The pickers' in-chat view loads its pages through the unlisted state tool, for catalogue views only.
      const page = await client.callTool({ name: 'get_feima_design_preview_state', arguments: { view: 'examples' } });
      assert.ok(!page.isError, text(page));
      assert.ok(page.structuredContent, 'a page of examples');
      const design = await client.callTool({ name: 'get_feima_design_preview_state', arguments: { entryPath: 'a/a.html' } });
      assert.strictEqual(design.isError, true);
      assert.match(text(design), /read-only catalogue/);
      for (const name of ['write_feima_design_file', 'start_feima_design_project', 'export_feima_design_artifact']) {
        const refused = await client.callTool({ name, arguments: {} });
        assert.strictEqual(refused.isError, true, name);
        assert.match(text(refused), /read-only catalogue/);
      }
      await assert.rejects(fs.access(path.join(dataDir, 'anon', '.no-project')));
    } finally {
      await client.close();
    }
  });

  it('refuses download links with a bad signature', async () => {
    const res = await fetch(`${base}/files/odf_${'0'.repeat(32)}/x.pdf?exp=99999999999&sig=nope`);
    assert.strictEqual(res.status, 403);
  });
});

describe('read-only gateway', function () {
  this.timeout(60000);
  it('answers write tools with the maintenance notice and keeps browsing', async () => {
    const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-gateway-ro-'));
    const gw = await start({ OPEN_DESIGN_GATEWAY_READONLY: '1' }, dataDir);
    const client = new Client({ name: 'chatgpt', version: '1.0.0' });
    try {
      await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${gw.port}/mcp`)));
      const started = await client.callTool({ name: 'start_feima_design_project', arguments: {} });
      assert.strictEqual(started.isError, true);
      assert.match(text(started), /maintenance/);
      const browse = await client.callTool({ name: 'list_feima_design_skills', arguments: { query: 'poster' } });
      assert.ok(!browse.isError);
      assert.deepStrictEqual(await fs.readdir(path.join(dataDir, 'anon')), []);
    } finally {
      await client.close();
      await gw.close();
    }
  });
});

describe('server icon', () => {
  it('the local server sends the same mark the gateway serves', () => {
    assert.strictEqual(SERVER_ICON_SVG, ICON_SVG);
  });
});
