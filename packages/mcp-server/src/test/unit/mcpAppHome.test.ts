/// <reference lib="dom" />
// The sidebar home page end to end (openspec add-sidebar-home-page): the real
// server over stdio with and without the MCP Apps extension, then the page in a
// reference host (ext-apps' AppBridge in headless Chromium; skipped without a
// browser) that offers, or doesn't, OpenAI's message extension.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { findBrowser, HOME_FEATURED_EXAMPLES, HOME_STARTERS, HOME_TAB_TOOL, HOME_TOOL, MCP_APP_MIME_TYPE, MCP_APPS_EXTENSION_ID, PREVIEW_APP_URI, writeArtifactManifest } from '@feimacode/open-design-agent-kit-core';

const POSTER = '.open-design/jazz-night/index.html';

async function workspace(): Promise<{ root: string; home: string }> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-mcp-home-e2e-'));
  const home = await fs.mkdtemp(path.join(os.tmpdir(), 'od-mcp-home-config-'));
  await fs.mkdir(path.join(root, path.dirname(POSTER)), { recursive: true });
  await fs.writeFile(path.join(root, POSTER), '<!doctype html><html><head><title>Jazz night</title></head><body><h1>Jazz night</h1></body></html>');
  await writeArtifactManifest({ workspaceRoot: root, entryPath: POSTER, artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'Jazz night' } });
  return { root, home };
}

const withoutWorkspace = (env: NodeJS.ProcessEnv): NodeJS.ProcessEnv => Object.fromEntries(Object.entries(env).filter(([k]) => k !== 'OPEN_DESIGN_WORKSPACE_ROOT'));

/** root undefined: started in the home folder with no workspace set, as ChatGPT starts the server. */
const THREAD = '019b4a2e-7c1d-7f00-9a51-3c2b1e0d4f6a';

async function connect(root: string | undefined, home: string, withApps: boolean, name = withApps ? 'reference-host' : 'plain-host'): Promise<Client> {
  const capabilities = withApps ? { extensions: { [MCP_APPS_EXTENSION_ID]: { mimeTypes: [MCP_APP_MIME_TYPE] } } } : {};
  const client = new Client({ name, version: '1.0.0' }, { capabilities });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: ['--require', require.resolve('tsx/cjs'), path.join(__dirname, '..', '..', 'index.ts')],
      cwd: root ?? home,
      env: { ...withoutWorkspace(process.env), ...(root ? { OPEN_DESIGN_WORKSPACE_ROOT: root } : {}), OPEN_DESIGN_PREVIEW: 'off', OPEN_DESIGN_CONFIG_DIR: home, HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: path.join(home, '.config') } as Record<string, string>,
      stderr: 'ignore',
    }),
  );
  return client;
}

const until = async (cond: () => boolean | Promise<boolean>, what: string): Promise<void> => {
  for (let i = 0; i < 100; i++) {
    if (await cond()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`timed out waiting for ${what}`);
};

describe('sidebar home page over MCP', function () {
  this.timeout(90000);
  let root: string;
  let home: string;

  before(async () => {
    ({ root, home } = await workspace());
  });

  it('lists the global and thread entrypoints, app-only, to hosts with MCP Apps and to ChatGPT / Codex', async () => {
    const apps = await connect(root, home, true);
    const plain = await connect(root, home, false);
    try {
      const byName = new Map((await apps.listTools()).tools.map((t) => [t.name, t]));
      for (const [name, type] of [[HOME_TOOL, 'global'], [HOME_TAB_TOOL, 'thread']] as const) {
        const meta = byName.get(name)?._meta as { ui?: { resourceUri?: string; visibility?: string[] }; 'openai/ui'?: { entrypoints?: Array<{ type: string }> } } | undefined;
        assert.strictEqual(meta?.ui?.resourceUri, PREVIEW_APP_URI, name);
        assert.deepStrictEqual(meta?.ui?.visibility, ['app'], `${name} is hidden from the model`);
        assert.deepStrictEqual(meta?.['openai/ui']?.entrypoints, [{ type }], name);
        assert.strictEqual(byName.get(name)?.title, 'Feima Design');
      }
      const plainNames = (await plain.listTools()).tools.map((t) => t.name);
      assert.ok(!plainNames.includes(HOME_TOOL) && !plainNames.includes(HOME_TAB_TOOL), 'not listed without MCP Apps');
      // ChatGPT desktop / Codex build the sidebar from tools/list whatever they advertise.
      const codex = await connect(root, home, false, 'codex-mcp-client');
      try {
        const codexNames = (await codex.listTools()).tools.map((t) => t.name);
        assert.ok(codexNames.includes(HOME_TOOL) && codexNames.includes(HOME_TAB_TOOL), 'listed to Codex');
        assert.ok(!codexNames.includes('get_feima_design_preview_state'), 'other app-only tools still need MCP Apps');
        assert.ok((codex.getServerCapabilities() as { extensions?: Record<string, unknown> }).extensions?.[MCP_APPS_EXTENSION_ID], 'declares the MCP Apps extension');
        // The sidebar draws serverInfo.icons beside the page (as for the probe and Canva).
        const info = codex.getServerVersion() as { title?: string; icons?: Array<{ src: string; mimeType?: string }> };
        assert.strictEqual(info.title, 'Feima Design');
        assert.ok(info.icons?.[0]?.src.startsWith('data:image/svg+xml;base64,'), 'a data-URI icon');
      } finally {
        await codex.close();
      }
    } finally {
      await apps.close();
      await plain.close();
    }
  });

  it('offers remix, not the sandbox copy tool, on a local server', async () => {
    const codex = await connect(root, home, false, 'Codex Desktop');
    try {
      const names = (await codex.listTools()).tools.map((t) => t.name);
      assert.ok(names.includes('remix_feima_design_example'));
      assert.ok(!names.includes('get_feima_design_example_files'), 'a chat would copy the example by hand');
      // ChatGPT mode sorts the tools by name and drops all past ~100,000 characters.
      const listed = (await codex.listTools()).tools.sort((a, b) => (a.name < b.name ? -1 : 1));
      assert.ok(JSON.stringify(listed).length <= 80_000, `listing is ${JSON.stringify(listed).length} characters`);
      const remix = listed.find((t) => t.name === 'remix_feima_design_example');
      assert.ok(Object.keys((remix?.inputSchema as { properties?: object }).properties ?? {}).length > 0, 'remix keeps its arguments');
      const exportTool = listed.find((t) => t.name === 'export_feima_design_artifact');
      assert.match(exportTool?.description ?? '', /describe_feima_design_tool/);
      const described = await codex.callTool({ name: 'describe_feima_design_tool', arguments: { name: 'mcp__feima_design__export_feima_design_artifact' } });
      const full = JSON.parse((described.content as Array<{ text: string }>)[0].text) as { inputSchema: { properties: Record<string, unknown> } };
      assert.ok('entryPath' in full.inputSchema.properties || Object.keys(full.inputSchema.properties).length > 3);
    } finally {
      await codex.close();
    }
  });

  it('returns the whole home state; recent designs come from the library', async () => {
    const client = await connect(root, home, true);
    try {
      const before = (await client.callTool({ name: HOME_TOOL, arguments: {} })) as CallToolResult;
      const state = before.structuredContent as { view: string; entry: string; starters: unknown[]; recent?: unknown[]; docsUrl: string; issuesUrl: string };
      assert.strictEqual(state.view, 'home');
      assert.strictEqual(state.entry, 'global');
      assert.strictEqual(state.starters.length, HOME_STARTERS.length);
      assert.ok(state.docsUrl.startsWith('https://') && state.issuesUrl.startsWith('https://'));
      assert.strictEqual(state.recent, undefined, 'no library yet');
      const featured = (before.structuredContent as { featured?: Array<{ id: string }> }).featured ?? [];
      assert.deepStrictEqual(featured.map((f) => f.id), HOME_FEATURED_EXAMPLES.map((f) => f.id), 'every featured example exists');

      await client.callTool({ name: 'set_up_feima_design_library', arguments: {} });
      const after = (await client.callTool({ name: HOME_TAB_TOOL, arguments: {} })) as CallToolResult;
      const tab = after.structuredContent as { entry: string; recent?: Array<{ title: string; entryPath?: string }> };
      assert.strictEqual(tab.entry, 'thread');
      assert.ok(tab.recent?.some((r) => r.title === 'Jazz night' && r.entryPath === POSTER), JSON.stringify(tab.recent));
    } finally {
      await client.close();
    }
  });

  it('lists a design registered in a folder with no library, and previews it', async () => {
    const loose = await fs.mkdtemp(path.join(os.tmpdir(), 'od-mcp-home-loose-'));
    const entry = 'designs/flyer/index.html';
    await fs.mkdir(path.join(loose, path.dirname(entry)), { recursive: true });
    await fs.writeFile(path.join(loose, entry), '<!doctype html><html><body><h1>Loose flyer</h1></body></html>');
    const maker = await connect(loose, home, true);
    try {
      await maker.callTool({ name: 'register_feima_design_artifact', arguments: { entryPath: entry, kind: 'html', title: 'Loose flyer' } });
    } finally {
      await maker.close();
    }
    const elsewhere = await connect(undefined, home, true);
    try {
      const state = ((await elsewhere.callTool({ name: HOME_TOOL, arguments: {} })) as CallToolResult).structuredContent as { recent?: Array<{ title: string; path: string }> };
      const flyer = state.recent?.find((r) => r.title === 'Loose flyer');
      assert.ok(flyer, JSON.stringify(state.recent));
      const preview = ((await elsewhere.callTool({ name: 'get_feima_design_preview_state', arguments: { designPath: flyer!.path } })) as CallToolResult).structuredContent as { html?: string };
      assert.ok(preview.html?.includes('Loose flyer'));
      const again = ((await elsewhere.callTool({ name: 'get_feima_design_preview_state', arguments: { homeRecent: true } })) as CallToolResult).structuredContent as { recent: Array<{ title: string }> };
      assert.ok(again.recent.some((r) => r.title === 'Loose flyer'), 'the page reloads the same list');
    } finally {
      await elsewhere.close();
    }
  });

  it('previews a recent design in another library by its path, and nothing outside the libraries', async () => {
    // Started in the home folder with no workspace, as ChatGPT starts it: the folder guard must not refuse.
    const other = await fs.mkdtemp(path.join(os.tmpdir(), 'od-mcp-home-other-'));
    const elsewhere = await connect(undefined, home, true);
    try {
      const state = ((await elsewhere.callTool({ name: HOME_TOOL, arguments: {} })) as CallToolResult).structuredContent as { recent?: Array<{ title: string; entryPath?: string; path: string }> };
      const jazz = state.recent?.find((r) => r.title === 'Jazz night');
      assert.ok(jazz && !jazz.entryPath, `listed from the other library without an entryPath: ${JSON.stringify(state.recent)}`);
      const preview = ((await elsewhere.callTool({ name: 'get_feima_design_preview_state', arguments: { designPath: jazz!.path } })) as CallToolResult).structuredContent as { html?: string };
      assert.ok(preview.html?.includes('Jazz night'), 'the page, inlined');
      const outside = (await elsewhere.callTool({ name: 'get_feima_design_preview_state', arguments: { designPath: path.join(other, 'secret.html') } })) as CallToolResult;
      assert.ok(outside.isError, 'a file outside the libraries is refused');
    } finally {
      await elsewhere.close();
    }
  });

  describe('in a reference host page (real browser)', () => {
    let client: Client;
    let browser: import('puppeteer-core').Browser | undefined;
    let page: import('puppeteer-core').Page;
    let resource: string;
    const messages: Array<{ text: string; meta?: Record<string, unknown> }> = [];

    before(async function () {
      const found = await findBrowser();
      if (!found.ok) this.skip();
      client = await connect(root, home, true);
      const esbuild = await import('esbuild');
      const hostJs = (
        await esbuild.build({
          stdin: {
            contents: `
              import { AppBridge, PostMessageTransport } from '@modelcontextprotocol/ext-apps/app-bridge';
              // Raw ui/message params as the page posted them (the bridge's schema may drop _meta).
              window.addEventListener('message', (e) => { if (e.data && e.data.method === 'ui/message') window.rawMessage(JSON.stringify(e.data.params)); });
              window.startHost = async (html, toolResult, opts = {}) => {
                document.body.innerHTML = '';
                const frame = document.createElement('iframe');
                frame.setAttribute('sandbox', 'allow-scripts');
                frame.style.cssText = 'width:1000px;height:700px;border:0';
                document.body.appendChild(frame);
                const caps = { serverTools: {}, message: { text: {} }, openLinks: {} };
                if (opts.openaiMessage) caps.experimental = { 'openai/message': { draft: {} } };
                const bridge = new AppBridge(null, { name: 'chatgpt', version: '26.1218' }, caps);
                bridge.onopenlink = async (params) => { window.openedLink(JSON.stringify(params)); return {}; };
                bridge.oncalltool = (params) => window.hostCallTool(JSON.stringify(params)).then(JSON.parse);
                bridge.onmessage = async () => ({});
                bridge.setHostContext({ theme: 'light', displayMode: 'fullscreen', availableDisplayModes: ['fullscreen'] });
                const initialized = new Promise((resolve) => { bridge.oninitialized = resolve; });
                await bridge.connect(new PostMessageTransport(frame.contentWindow, frame.contentWindow));
                frame.srcdoc = html;
                await initialized;
                await bridge.sendToolInput({ arguments: {} });
                await bridge.sendToolResult(toolResult);
              };`,
            resolveDir: __dirname,
          },
          bundle: true,
          format: 'iife',
          platform: 'browser',
          write: false,
        })
      ).outputFiles[0].text;
      const puppeteer = (await import('puppeteer-core')).default;
      browser = await puppeteer.launch({ executablePath: found.executablePath, headless: true, args: process.getuid?.() === 0 ? ['--no-sandbox'] : [] });
      page = await browser.newPage();
      await page.setViewport({ width: 1100, height: 780 });
      await page.exposeFunction('hostCallTool', async (json: string) => JSON.stringify(await client.callTool(JSON.parse(json))));
      await page.exposeFunction('openedLink', async (json: string) => void links.push((JSON.parse(json) as { url: string }).url));
      await page.exposeFunction('rawMessage', async (json: string) => {
        const params = JSON.parse(json) as { content: Array<{ type: string; text?: string }>; _meta?: Record<string, unknown> };
        messages.push({ text: params.content.map((c) => c.text ?? '').join(''), meta: params._meta });
      });
      await page.setContent(`<!doctype html><html><body><script>${hostJs}</script></body></html>`);
      resource = ((await client.readResource({ uri: PREVIEW_APP_URI })).contents[0] as { text: string }).text;
    });

    after(async () => {
      await browser?.close();
      await client?.close();
    });

    const links: string[] = [];
    const appFrame = () => page.frames().find((f) => f !== page.mainFrame() && f.parentFrame() === page.mainFrame())!;
    async function open(tool: string, opts: { openaiMessage?: boolean }): Promise<void> {
      const result = await client.callTool({ name: tool, arguments: {} });
      await page.evaluate((html, r, o) => (window as unknown as { startHost(...a: unknown[]): Promise<void> }).startHost(html, r, o), resource, result as unknown as Record<string, unknown>, opts);
      await until(async () => !!(await appFrame()?.$('[data-starter]').catch(() => null)), 'the home page');
    }
    async function clickForMessage(selector: string): Promise<{ text: string; meta?: Record<string, unknown> }> {
      const before = messages.length;
      await appFrame().click(selector);
      await until(() => messages.length > before, `a message after ${selector}`);
      return messages[messages.length - 1];
    }

    it('sidebar: a starter opens a draft in a new chat; a remix from the examples starts a new chat', async () => {
      await open(HOME_TOOL, { openaiMessage: true });
      const app = appFrame();
      assert.ok((await app.$eval('h1', (el) => el.textContent)).includes('What will you design today?'));
      const draft = await clickForMessage('[data-starter="poster"]');
      assert.ok(draft.text.includes('poster'), draft.text);
      assert.deepStrictEqual(draft.meta?.['openai/message'], { target: 'new', send: false });

      // A few typical examples right on the page, each with a larger view and Remix this.
      await until(async () => !!(await app.$('[data-featured] iframe')), 'a featured example preview');
      assert.strictEqual((await app.$$('[data-featured]')).length, HOME_FEATURED_EXAMPLES.length);
      await app.click('[data-featured]');
      await until(async () => !!(await app.$('.od-lightbox iframe')), 'the featured example larger');
      await app.click('.od-lightbox [data-close]');
      await app.click('[data-browse="examples"]');
      await until(async () => !!(await app.$('#od-back')) && !!(await app.$('[data-remix]')), 'the examples view, with a back button to the home page');
      // A larger view of an example, with Remix this.
      await app.click('[data-enlarge]');
      await until(async () => !!(await app.$('.od-lightbox iframe')), 'the larger view');
      assert.ok(await app.$('.od-lightbox [data-action]'), 'Remix this in the larger view');
      await app.click('.od-lightbox [data-close]');
      await until(async () => !(await app.$('.od-lightbox')), 'the larger view closed');
      const remix = await clickForMessage('[data-remix]');
      assert.ok(remix.text.includes('remix_feima_design_example'), remix.text);
      assert.deepStrictEqual(remix.meta?.['openai/message'], { target: 'new' });
      await app.click('#od-back');
      await until(async () => !!(await app.$('[data-starter]')), 'back on the home page');
      // A design made while the page is open shows once the page is back in view.
      const next = 'designs/encore/index.html';
      await fs.mkdir(path.join(root, path.dirname(next)), { recursive: true });
      await fs.writeFile(path.join(root, next), '<!doctype html><html><body><h1>Encore</h1></body></html>');
      await client.callTool({ name: 'register_feima_design_artifact', arguments: { entryPath: next, kind: 'html', title: 'Encore' } });
      await app.evaluate(() => window.dispatchEvent(new Event('focus')));
      await until(async () => ((await app.$eval('.od-home-recent', (e) => e.textContent ?? '').catch(() => '')) as string).includes('Encore'), 'the new design on the open page');
    });

    it('recent designs: Continue names the design, and Open chat opens the chat that made it', async () => {
      await client.callTool({ name: 'set_up_feima_design_library', arguments: {} });
      // Registered from a ChatGPT desktop or Codex thread, which names itself in each call's _meta.
      await client.callTool({ name: 'register_feima_design_artifact', arguments: { entryPath: POSTER, kind: 'html', title: 'Jazz night' }, _meta: { 'x-codex-turn-metadata': { session_id: THREAD, turn_id: 't1' } } });
      await open(HOME_TOOL, { openaiMessage: true });
      await until(async () => !!(await appFrame().$('[data-continue]')), 'a recent design');
      const sent = await clickForMessage('[data-continue]');
      assert.ok(sent.text.includes(POSTER) && sent.text.includes('get_feima_design_artifact'), sent.text);
      await appFrame().click('[data-link^="codex://"]');
      await until(() => links.includes(`codex://threads/${THREAD}`), 'the chat link opened');
      // A register from a host that names no chat keeps the recorded one.
      await client.callTool({ name: 'register_feima_design_artifact', arguments: { entryPath: POSTER, kind: 'html', title: 'Jazz night' } });
      const again = (await client.callTool({ name: HOME_TOOL, arguments: {} })).structuredContent as { recent?: Array<{ chatUrl?: string }> };
      assert.strictEqual(again.recent?.[0]?.chatUrl, `codex://threads/${THREAD}`);
      // Its thumbnail, and a click opens the design here with Back to the home page.
      const app = appFrame();
      await until(async () => !!(await app.$('[data-open] iframe')), 'a thumbnail of the design');
      if (process.env.HOME_SHOT) { await page.setViewport({ width: 1100, height: 900, deviceScaleFactor: 2 }); await page.screenshot({ path: process.env.HOME_SHOT }); }
      await app.click('[data-open]');
      await until(async () => !!(await app.$('#od-preview')), 'the design opened');
      await app.click('#od-back');
      await until(async () => !!(await app.$('[data-starter]')), 'back on the home page');
    });

    it('thread tab: a starter drafts in this thread', async () => {
      await open(HOME_TAB_TOOL, { openaiMessage: true });
      const draft = await clickForMessage('[data-starter="slides"]');
      assert.deepStrictEqual(draft.meta?.['openai/message'], { target: 'active', send: false });
    });

    it('a host without the message extension: starters copy the prompt instead of sending', async () => {
      await open(HOME_TOOL, { openaiMessage: false });
      const before = messages.length;
      await appFrame().click('[data-starter="logo"]');
      await until(async () => /Copied|Couldn't copy/.test((await appFrame().$eval('.od-toast', (el) => el.textContent).catch(() => '')) ?? ''), 'the copy toast');
      assert.strictEqual(messages.length, before, 'nothing sent');
    });
  });
});
