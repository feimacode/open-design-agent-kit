// The remote profile's tool classification and limits (openspec add-remote-mcp-server, add-mcp-gateway).
// The HTTP side is tested in packages/mcp-gateway.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import JSZip from 'jszip';
import { kitTools } from '../../session';
import {
  folderExportOf,
  HOSTED_FILE_TOOLS,
  hostedDesignSystemResult,
  hostedDownloadBlock,
  hostedTool,
  HOSTED_DESCRIPTIONS,
  staleHostedEdits,
  isRemoteProfile,
  MinuteRateLimiter,
  newDownloads,
  planDownloads,
  remoteArgRefusal,
  remoteLimits,
  REMOTE_AVAILABLE_TOOLS,
  REMOTE_HIDDEN_TOOLS,
  snapshotFiles,
  usageRefusal,
} from '../../remote';

describe('remote profile (add-remote-mcp-server)', () => {
  it('classifies every tool as available or hidden, never both', async () => {
    const source = await fs.readFile(path.join(__dirname, '..', '..', 'session.ts'), 'utf8');
    const names = [...source.matchAll(/^\s{6}name: '([a-z0-9_]+)',$/gm)].map((m) => m[1]);
    assert.ok(names.length > 40);
    const unclassified = names.filter((n) => !REMOTE_AVAILABLE_TOOLS.has(n) && !(n in REMOTE_HIDDEN_TOOLS));
    assert.deepStrictEqual(unclassified, [], 'tools with no remote classification');
    assert.deepStrictEqual([...REMOTE_AVAILABLE_TOOLS].filter((n) => n in REMOTE_HIDDEN_TOOLS), []);
    assert.deepStrictEqual([...REMOTE_AVAILABLE_TOOLS, ...Object.keys(REMOTE_HIDDEN_TOOLS)].filter((n) => !names.includes(n)), [], 'classified names that are no tool');
  });

  it('keeps hosted descriptions free of hidden tools, and every edit still matches (ChatGPT review 6.1)', () => {
    const tools = kitTools();
    assert.deepStrictEqual(staleHostedEdits(tools), [], 'hosted description edits that no longer match their tool');
    const hidden = Object.keys(REMOTE_HIDDEN_TOOLS);
    const named: string[] = [];
    for (const tool of tools.filter((t) => REMOTE_AVAILABLE_TOOLS.has(t.name))) {
      const text = JSON.stringify(hostedTool(tool));
      for (const h of hidden) if (new RegExp(`\\b${h}\\b`).test(text)) named.push(`${tool.name} -> ${h}`);
    }
    assert.deepStrictEqual(named, [], 'hosted tools whose descriptions name a hidden tool');
    const managed = hostedTool(tools.find((t) => t.name === 'use_feima_design_managed_workspace')!);
    assert.strictEqual(managed.description, HOSTED_DESCRIPTIONS.use_feima_design_managed_workspace);
    assert.doesNotMatch(managed.description ?? '', /Claude Desktop/);
    // The local tool is untouched.
    assert.match(tools.find((t) => t.name === 'show_feima_design_artifact')!.description ?? '', /open_feima_design_preview/);
  });

  it('turns on only for OPEN_DESIGN_PROFILE=remote', () => {
    assert.strictEqual(isRemoteProfile({ OPEN_DESIGN_PROFILE: 'remote' }), true);
    assert.strictEqual(isRemoteProfile({}), false);
    assert.strictEqual(isRemoteProfile({ OPEN_DESIGN_PROFILE: 'local' }), false);
  });

  it('refuses URL fetching and asset embedding', () => {
    assert.match(remoteArgRefusal('create_feima_design_design_system', { sourceUrl: 'http://169.254.169.254/' }) ?? '', /does not fetch websites/);
    assert.strictEqual(remoteArgRefusal('create_feima_design_design_system', { brief: 'calm' }), undefined);
    // ChatGPT review 0.6.3: ChatGPT's extract takes only material the user hands over.
    assert.match(remoteArgRefusal('extract_feima_design_design_system', { url: 'https://www.figma.com/design/abc/x' }, { chatgpt: true }) ?? '', /does not open websites or design-tool links/);
    assert.match(remoteArgRefusal('extract_feima_design_design_system', { sources: [{ kind: 'measured', data: '{}' }] }, { chatgpt: true }) ?? '', /screenshot/);
    assert.strictEqual(remoteArgRefusal('extract_feima_design_design_system', { sources: [{ kind: 'css', text: ':root{}' }] }, { chatgpt: true }), undefined);
    assert.match(remoteArgRefusal('import_feima_design_file', { fileUrl: 'https://export-download.canva.com/x' }, { chatgpt: true }) ?? '', /download the design/);
    assert.match(remoteArgRefusal('prepare_feima_design_brief', { baseScreen: 'http://localhost:3000/' }) ?? '', /baseScreen/);
    assert.strictEqual(remoteArgRefusal('prepare_feima_design_brief', { baseScreen: 'shots/home.png' }), undefined);
    assert.match(remoteArgRefusal('export_feima_design_artifact', { embedAssets: true }) ?? '', /embedAssets/);
    assert.strictEqual(remoteArgRefusal('export_feima_design_artifact', { format: 'pdf' }), undefined);
    // Photo intake (openspec add-photo-intake): no user folders on the server; links, data and the upload page are fine.
    assert.match(remoteArgRefusal('import_feima_design_photos', { set: 'trip', sources: [{ kind: 'folder', path: 'Photos' }] }) ?? '', /upload page/);
    assert.strictEqual(remoteArgRefusal('import_feima_design_photos', { set: 'trip', sources: [{ kind: 'url', url: 'https://example.com/a.jpg' }, { kind: 'upload' }] }), undefined);
    assert.strictEqual(remoteArgRefusal('publish_feima_design_artifact', { provider: 'netlify' }), undefined);
    assert.match(remoteArgRefusal('extract_feima_design_design_system', { url: 'https://example.com' }) ?? '', /pass its HTML and stylesheets as sources/);
    assert.match(remoteArgRefusal('extract_feima_design_design_system', { compareTo: 'user:acme', sources: [] }) ?? '', /does not fetch websites/);
    assert.strictEqual(remoteArgRefusal('extract_feima_design_design_system', { sources: [{ kind: 'css', text: ':root{--brand:#e4002b}' }], content: false }), undefined);
    // A Figma link is allowed: nothing is fetched, the agent reads the file through its own connector.
    assert.strictEqual(remoteArgRefusal('extract_feima_design_design_system', { url: 'https://www.figma.com/design/AbC123/Brand?node-id=1-2' }), undefined);
    assert.strictEqual(remoteArgRefusal('extract_feima_design_design_system', { url: 'https://www.figma.com/design/AbC123/Brand', sources: [{ kind: 'figma', figma: { kind: 'figma', file: 'AbC123', frames: [{ nodeId: '1:2', variables: {} }] } }] }), undefined);
    // Published styles need the local token, so the hosted server refuses that fallback.
    assert.match(remoteArgRefusal('extract_feima_design_design_system', { sources: [{ kind: 'figma', figma: { kind: 'figma', file: 'AbC123', styles: true } }] }) ?? '', /cannot use styles: true/);
    // Logo files are the user's own; the hosted server lists them as needed instead.
    assert.match(remoteArgRefusal('extract_feima_design_design_system', { sources: [{ kind: 'figma', figma: { kind: 'figma', file: 'AbC123', frames: [{ nodeId: '1:2', variables: {} }], logos: [{ role: 'logo', data: 'AAAA' }] } }] }) ?? '', /cannot store Figma logo exports/);
    assert.match(remoteArgRefusal('extract_feima_design_design_system', { sources: [{ kind: 'figma', figma: { kind: 'figma', file: 'AbC123', frames: [{ nodeId: '1:2', variables: {} }], logos: [{ role: 'logo', path: 'exports/logo.svg' }] } }] }) ?? '', /cannot store Figma logo exports/);
    assert.strictEqual(remoteArgRefusal('extract_feima_design_design_system', { sources: [{ kind: 'figma', figma: { kind: 'figma', file: 'AbC123', frames: [{ nodeId: '1:2', variables: {} }], logos: [{ role: 'logo', name: 'logo.svg' }], fonts: [{ family: 'Inter' }] } }] }), undefined);
    // A Canva link is never opened, and its export links come as fileUrl sources (openspec add-design-system-from-canva).
    assert.strictEqual(remoteArgRefusal('extract_feima_design_design_system', { url: 'https://www.canva.com/design/DAHXIhXhUfw/AbCd/edit' }), undefined);
    assert.strictEqual(remoteArgRefusal('extract_feima_design_design_system', { url: 'https://canva.link/abc123', sources: [{ kind: 'template', fileUrl: 'https://export-download.canva.com/a/b.pptx' }] }), undefined);
    assert.match(remoteArgRefusal('extract_feima_design_design_system', { url: 'https://www.canva.com/pricing/' }) ?? '', /does not fetch websites/);
  });

  it('hands out the measurement script when it refuses a website, and never asks for estimates (add-browser-measured-source)', () => {
    const refusal = remoteArgRefusal('extract_feima_design_design_system', { url: 'https://example.com/' }, { measureScriptUrl: 'https://od.example/measure/abc.js' }) ?? '';
    const block = JSON.parse(/^browserMeasure: (.+)$/m.exec(refusal)![1]) as { scriptVersion: string; loader: string; script: string; next: string };
    assert.match(block.scriptVersion, /^\d+-[0-9a-f]{12}$/);
    assert.match(block.loader, /od\.example\/measure\/abc\.js/);
    assert.ok(block.script.startsWith('(async () => {') && block.script.length < 60 * 1024);
    assert.match(block.next, /kind: "measured", url: "https:\/\/example\.com\/"/);
    assert.match(refusal, /browser tool/);
    assert.match(refusal, /Without a browser tool/);
    assert.match(refusal, /Never estimate/);
    // No gateway URL: the inline script only.
    assert.ok(!/"loader"/.test(remoteArgRefusal('extract_feima_design_design_system', { url: 'https://example.com/' }) ?? ''));
    // A measured source is fine on the hosted server.
    assert.strictEqual(remoteArgRefusal('extract_feima_design_design_system', { sources: [{ kind: 'measured', url: 'https://example.com/', data: '{}' }] }), undefined);
  });

  it('gives hosted design-system results links, never server paths (keep-hosted-extraction-honest)', async () => {
    const links = { download: (rel: string) => `https://od.example/files/odf_x/${rel}?sig=1`, view: async (entry: string) => `https://view.example/v/odv_1/#${entry}` };
    const exported = JSON.parse(
      await hostedDesignSystemResult(
        'export_feima_design_design_system',
        JSON.stringify({ dir: 'claude-design/acme', files: ['claude-design/acme/project/tokens.json'], brandPage: 'claude-design/acme/brand.html', zip: 'claude-design/acme/claude-design-project.zip', notes: ['n'], warnings: [], next: 'give the user the folder' }),
        links,
      ),
    );
    assert.deepStrictEqual(Object.keys(exported).sort(), ['brandPageLink', 'claudeDesignDownload', 'next', 'notes', 'warnings']);
    assert.match(exported.claudeDesignDownload, /claude-design-project\.zip/);
    assert.ok(!/\/data\/|give the user the folder/.test(JSON.stringify(exported)));
    assert.match(exported.next, /never show the user a file or folder path/);
    const created = JSON.parse(await hostedDesignSystemResult('create_feima_design_design_system', JSON.stringify({ instructions: 'x', suggestedEntryPath: 'design-systems/acme/DESIGN.md', id: 'user:acme', review: 'design-systems/acme/review.html' }), links));
    assert.match(created.next, /write_feima_design_file only/);
    assert.match(created.next, /show_feima_design_artifact with entryPath "design-systems\/acme\/review\.html"/);
    assert.match(created.next, /Not measured/);
    assert.strictEqual(await hostedDesignSystemResult('list_feima_design_skills', 'plain', links), 'plain');
  });

  it('reads limits from the environment, ignoring bad values', () => {
    const d = remoteLimits({});
    assert.deepStrictEqual(d, { maxFiles: 500, maxBytes: 200 * 1024 * 1024, maxExports: 50, callsPerMinute: 120, sessionDays: 7, accountProjectDays: 180, projectsPerHour: 20, linkHours: 24 });
    const l = remoteLimits({ OPEN_DESIGN_REMOTE_MAX_FILES: '3', OPEN_DESIGN_REMOTE_MAX_MB: '1', OPEN_DESIGN_REMOTE_CALLS_PER_MINUTE: 'lots' });
    assert.strictEqual(l.maxFiles, 3);
    assert.strictEqual(l.maxBytes, 1024 * 1024);
    assert.strictEqual(l.callsPerMinute, 120);
    assert.match(usageRefusal({ files: 3, bytes: 0 }, l) ?? '', /limit of 3 files/);
    assert.match(usageRefusal({ files: 0, bytes: 2 * 1024 * 1024 }, l) ?? '', /limit of 1 MB/);
    assert.strictEqual(usageRefusal({ files: 2, bytes: 10 }, l), undefined);
  });

  it('rate-limits calls per minute', () => {
    let now = 0;
    const limiter = new MinuteRateLimiter(2, () => now);
    assert.deepStrictEqual([limiter.take(), limiter.take(), limiter.take()], [true, true, false]);
    now = 60_000;
    assert.strictEqual(limiter.take(), true);
  });

  it('finds new export files, skipping hidden folders and sources', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-remote-snap-'));
    await fs.mkdir(path.join(root, 'p', '.open-design'), { recursive: true });
    await fs.writeFile(path.join(root, 'p', 'p.html'), '<p>');
    const before = await snapshotFiles(root);
    await fs.writeFile(path.join(root, 'p', 'p-A4.pdf'), 'pdf');
    await fs.writeFile(path.join(root, 'p', 'notes.md'), 'md');
    await fs.writeFile(path.join(root, 'p', '.open-design', 'shot.png'), 'png');
    assert.deepStrictEqual(newDownloads(before, await snapshotFiles(root)), ['p/p-A4.pdf']);
  });

  it('links any file an export writes in an exports/ folder, and board exports (fix-hosted-download-links)', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-remote-exports-'));
    await fs.mkdir(path.join(root, 'boards', 'retro', 'exports'), { recursive: true });
    const before = await snapshotFiles(root);
    await fs.writeFile(path.join(root, 'boards', 'retro', 'exports', 'board.md'), '# Retro');
    await fs.writeFile(path.join(root, 'boards', 'retro', 'exports', 'board.excalidraw'), '{}');
    await fs.writeFile(path.join(root, 'boards', 'retro', 'notes.md'), 'not an export');
    assert.deepStrictEqual(newDownloads(before, await snapshotFiles(root)), ['boards/retro/exports/board.excalidraw', 'boards/retro/exports/board.md']);
    assert.ok(HOSTED_FILE_TOOLS.has('export_feima_design_artifact') && HOSTED_FILE_TOOLS.has('export_feima_design_board'));
  });

  it('groups folder exports so each becomes one zip', () => {
    assert.strictEqual(folderExportOf('p/exports/site/index.html'), 'p/exports/site');
    assert.strictEqual(folderExportOf('p/exports/claude-design/project/canvas.json'), 'p/exports/claude-design');
    assert.strictEqual(folderExportOf('p/exports/p.html'), undefined);
    assert.strictEqual(folderExportOf('p/site/index.html'), undefined);
    assert.deepStrictEqual(planDownloads(['p/exports/site.zip', 'p/exports/site/a.png', 'p/exports/site/index.html', 'p/p.png']), { files: ['p/p.png'], folders: ['p/exports/site'] });
  });

  it('ends a hosted export with Markdown links named by file name, zipping folder exports, never a path', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-remote-block-'));
    await fs.mkdir(path.join(root, 'p', 'exports'), { recursive: true });
    await fs.writeFile(path.join(root, 'p', 'p.html'), '<p>');
    const before = await snapshotFiles(root);
    assert.strictEqual(await hostedDownloadBlock(root, before, () => 'x', 24), undefined);
    await fs.writeFile(path.join(root, 'p', 'p-A4.pdf'), 'pdf');
    await fs.mkdir(path.join(root, 'p', 'exports', 'site', 'assets'), { recursive: true });
    await fs.writeFile(path.join(root, 'p', 'exports', 'site', 'index.html'), '<h1>');
    await fs.writeFile(path.join(root, 'p', 'exports', 'site', 'assets', 'a.png'), 'png');
    const block = (await hostedDownloadBlock(root, before, (rel) => `https://gw.example/files/odf_1/${rel}?sig=s`, 24))!;
    const links = [...block.matchAll(/^- \[([^\]]+)\]\((https:[^)]+)\)$/gm)].map((m) => [m[1], m[2]]);
    assert.deepStrictEqual(links, [
      ['p-files.zip', 'https://gw.example/files/odf_1/p/p-files.zip?sig=s'],
      ['p-A4.pdf', 'https://gw.example/files/odf_1/p/p-A4.pdf?sig=s'],
      ['site.zip', 'https://gw.example/files/odf_1/p/exports/site.zip?sig=s'],
    ]);
    assert.match(block, /24 hours/);
    assert.match(block, /never a file or folder path/);
    const zip = await JSZip.loadAsync(await fs.readFile(path.join(root, 'p', 'exports', 'site.zip')));
    assert.deepStrictEqual(Object.keys(zip.files).filter((f) => !zip.files[f].dir).sort(), ['assets/a.png', 'index.html']);
    // The design's pack: its page and every export, a folder export only as its zip, no manifests.
    await fs.writeFile(path.join(root, 'p', 'p.html.artifact.json'), '{}');
    const again = (await hostedDownloadBlock(root, await snapshotFiles(root), () => 'x', 24));
    assert.strictEqual(again, undefined, 'nothing new, no block');
    const pack = await JSZip.loadAsync(await fs.readFile(path.join(root, 'p', 'p-files.zip')));
    assert.deepStrictEqual(Object.keys(pack.files).filter((f) => !pack.files[f].dir).sort(), ['p/exports/site.zip', 'p/p-A4.pdf', 'p/p.html']);
  });

  it('makes no pack for a design folder with one file', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-remote-pack-'));
    await fs.mkdir(path.join(root, 'q'), { recursive: true });
    const before = await snapshotFiles(root);
    await fs.writeFile(path.join(root, 'q', 'q.png'), 'png');
    const block = (await hostedDownloadBlock(root, before, (rel) => `https://gw.example/${rel}`, 24))!;
    assert.doesNotMatch(block, /files\.zip/);
  });
});
