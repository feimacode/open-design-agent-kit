// Libraries through the MCP tools (openspec add-library-lifecycle,
// add-library-versions): no question before the first design, one closing
// offer, "not now", the managed folder as My designs, status in the brief,
// and versions saved by register with history and restore.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { ContentIndex, findWorkspaceLibrary, listLibraries } from '@feimacode/open-design-agent-kit-core';
import * as library from '../../library';
import * as tools from '../../tools';
import { canonicalToolName } from '../../session';
import type { ToolContext } from '../../tools';
import { createFileActiveDesignSystemStore } from '../../store';

let savedEnv: NodeJS.ProcessEnv;

async function tmp(prefix: string): Promise<string> {
  return fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), prefix)));
}

async function makeContext(workspaceRoot?: string, extra: Partial<ToolContext> = {}): Promise<ToolContext> {
  const assetsRoot = await tmp('lib-mcp-assets-');
  await fs.mkdir(path.join(assetsRoot, 'skills', 'poster'), { recursive: true });
  await fs.writeFile(path.join(assetsRoot, 'skills', 'poster', 'SKILL.md'), ['---', 'name: poster', 'description: A poster.', 'od:', '  mode: prototype', '---', '', 'Body.'].join('\n'));
  await fs.mkdir(path.join(assetsRoot, 'craft'), { recursive: true });
  const root = workspaceRoot ?? (await tmp('lib-mcp-ws-'));
  return { contentIndex: new ContentIndex(assetsRoot), store: createFileActiveDesignSystemStore(root), workspaceRoot: root, outputDir: '.open-design', assetsRoot, ...extra };
}

async function writeAndRegister(ctx: ToolContext, slug: string, html = `<h1>${slug}</h1>`): Promise<string> {
  const entryPath = path.posix.join(ctx.outputDir === '.' ? '' : ctx.outputDir, slug, `${slug}.html`);
  await fs.mkdir(path.dirname(path.join(ctx.workspaceRoot, entryPath)), { recursive: true });
  await fs.writeFile(path.join(ctx.workspaceRoot, entryPath), html);
  return tools.registerArtifact(ctx, { entryPath, kind: 'html', title: slug });
}

describe('mcp-server libraries', function () {
  this.timeout(20000);
  beforeEach(async () => {
    savedEnv = { ...process.env };
    process.env.XDG_CONFIG_HOME = await tmp('lib-mcp-config-');
    process.env.HOME = await tmp('lib-mcp-home-');
    delete process.env.OPEN_DESIGN_DEFAULT_WORKSPACE;
    delete process.env.CLAUDE_CODE_REMOTE;
  });
  afterEach(() => {
    process.env = savedEnv;
  });

  it('gives every design an id and makes no library offer for the first design', async () => {
    const ctx = await makeContext();
    const reply = await writeAndRegister(ctx, 'poster');
    assert.ok(!/Library \(closing next step/.test(reply), reply);
    const manifest = JSON.parse(await fs.readFile(path.join(ctx.workspaceRoot, '.open-design/poster/poster.html.artifact.json'), 'utf8'));
    assert.match(manifest.id, /^[0-9A-Z]{26}$/);
    const again = await writeAndRegister(ctx, 'poster', '<h1>changed</h1>');
    assert.ok(again.includes('poster'));
    const manifest2 = JSON.parse(await fs.readFile(path.join(ctx.workspaceRoot, '.open-design/poster/poster.html.artifact.json'), 'utf8'));
    assert.strictEqual(manifest2.id, manifest.id);
    assert.strictEqual(manifest2.createdAt, manifest.createdAt);
  });

  it('offers a library once at the end of the second design, and "not now" silences it', async () => {
    const ctx = await makeContext();
    await writeAndRegister(ctx, 'one');
    const second = await writeAndRegister(ctx, 'two');
    assert.match(second, /Library \(closing next step/);
    const secondAgain = await writeAndRegister(ctx, 'two', '<h1>edit</h1>');
    assert.ok(!/closing next step/.test(secondAgain), 'at most one offer per design');
    await library.addToLibraryTool(ctx, { action: 'not-now' });
    const third = await writeAndRegister(ctx, 'three');
    assert.ok(!/closing next step/.test(third), third);
  });

  it('links this folder in place, then saves versions on register with history and restore', async () => {
    const ctx = await makeContext();
    await writeAndRegister(ctx, 'poster', '<h1>v1</h1>');
    const linked = await library.addToLibraryTool(ctx, { action: 'link', name: 'App designs' });
    assert.match(linked, /in place: no file moved/);
    const reply = await writeAndRegister(ctx, 'poster', '<h1>v2</h1>');
    assert.match(reply, /Saved version 2 of this design in the library App designs/);
    const history = JSON.parse(await library.historyTool(ctx, { entryPath: '.open-design/poster/poster.html' }));
    assert.deepStrictEqual(history.versions.map((v: { step: string }) => v.step), ['register', 'import']);
    const restored = await library.restoreVersionTool(ctx, { entryPath: '.open-design/poster/poster.html', version: '1' });
    assert.match(restored, /saved that as version 3/);
    assert.strictEqual(await fs.readFile(path.join(ctx.workspaceRoot, '.open-design/poster/poster.html'), 'utf8'), '<h1>v1</h1>');
  });

  it('returns library status in the brief and in get_feima_design_artifact', async () => {
    const home = await tmp('lib-mcp-mydesigns-');
    const mine = await makeContext(home, { outputDir: '.', managedWorkspace: true });
    process.env.OPEN_DESIGN_MANAGED_ROOT = home;
    await writeAndRegister(mine, 'first');
    const marker = await findWorkspaceLibrary(home, '.');
    assert.strictEqual(marker?.marker.name, 'My designs');
    const listed = await listLibraries(process.env.XDG_CONFIG_HOME + '/open-design');
    assert.strictEqual(listed[0].isDefault, true);

    const repo = await makeContext();
    const brief = JSON.parse(await tools.prepareBrief(repo, { skillId: 'od:prototype:poster', brief: 'a coffee poster' }));
    assert.strictEqual(brief.library.status, 'available');
    assert.strictEqual(brief.library.candidates[0].name, 'My designs');
    await writeAndRegister(repo, 'coffee');
    const artifact = await tools.getArtifact(repo, { entryPath: '.open-design/coffee/coffee.html' });
    assert.strictEqual(JSON.parse(artifact.text).library.status, 'available');
  });

  it('copies a design into My designs with "always" and only mentions it', async () => {
    const home = await tmp('lib-mcp-always-');
    process.env.OPEN_DESIGN_MANAGED_ROOT = home;
    const mine = await makeContext(home, { outputDir: '.', managedWorkspace: true });
    await writeAndRegister(mine, 'first');
    const repo = await makeContext();
    await library.addToLibraryTool(repo, { action: 'always', library: 'My designs' });
    const reply = await writeAndRegister(repo, 'flyer');
    assert.match(reply, /added a copy in My designs/);
    assert.ok(await fs.stat(path.join(home, 'flyer/flyer.html')));
  });

  it('places a design with a product under <product>/<group>/ in the brief', async () => {
    const ctx = await makeContext();
    const brief = JSON.parse(await tools.prepareBrief(ctx, { skillId: 'od:prototype:poster', brief: 'welcome screen', product: 'Bloom app', group: 'Onboarding' }));
    assert.strictEqual(brief.suggestedEntryPath, '.open-design/bloom-app/onboarding/welcome-screen/welcome-screen.html');
  });

  it('refuses a design inside a reserved library folder', async () => {
    const ctx = await makeContext();
    await library.addToLibraryTool(ctx, { action: 'link' });
    await fs.mkdir(path.join(ctx.workspaceRoot, '.open-design/sources/x'), { recursive: true });
    await fs.writeFile(path.join(ctx.workspaceRoot, '.open-design/sources/x/x.html'), 'x');
    const reply = await tools.registerArtifact(ctx, { entryPath: '.open-design/sources/x/x.html', kind: 'html', title: 'x' });
    assert.match(reply, /Failed to register artifact: .*sources\//);
  });
});

describe('mcp-server tool names', () => {
  it('maps the portfolio tool and pre-rename names to their current names', () => {
    assert.strictEqual(canonicalToolName('get_feima_design_library'), 'get_feima_design_portfolio');
    assert.strictEqual(canonicalToolName('get_open_design_library'), 'get_feima_design_portfolio');
    assert.strictEqual(canonicalToolName('list_feima_design_libraries'), 'list_feima_design_libraries');
  });
});

describe('mcp-server workspace review', function () {
  this.timeout(20000);
  beforeEach(async () => {
    process.env.XDG_CONFIG_HOME = await tmp('review-config-');
  });

  it('summarises every design here without rendering or writing anything', async () => {
    const ctx = await makeContext();
    await writeAndRegister(ctx, 'poster');
    await writeAndRegister(ctx, 'flyer');
    const before = (await fs.readdir(path.join(ctx.workspaceRoot, '.open-design'))).sort();
    const reply = JSON.parse(await library.reviewWorkspaceTool(ctx, {}));
    assert.strictEqual(reply.summary.designs, 2);
    assert.strictEqual(reply.summary.library, null);
    assert.strictEqual(reply.summary.neverChecked, 2);
    assert.deepStrictEqual(reply.designs.map((d: { title: string }) => d.title).sort(), ['flyer', 'poster']);
    assert.ok(reply.next.some((n: string) => /not a library/.test(n)));
    assert.deepStrictEqual((await fs.readdir(path.join(ctx.workspaceRoot, '.open-design'))).sort(), before, 'a plain folder gets no marker or index');
  });

  it('names the library when the folder is one', async () => {
    const ctx = await makeContext();
    await writeAndRegister(ctx, 'poster');
    await library.addToLibraryTool(ctx, { action: 'link', name: 'App designs' });
    const reply = JSON.parse(await library.reviewWorkspaceTool(ctx, {}));
    assert.strictEqual(reply.summary.library, 'App designs');
    assert.strictEqual(reply.summary.designs, 1);
  });
});
