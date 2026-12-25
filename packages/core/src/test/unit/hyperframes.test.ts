import * as assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import JSZip from 'jszip';
import { findBrowser } from '../../export/browserDiscovery';
import { exportArtifact } from '../../export/exportArtifact';
import { findFfmpeg } from '../../export/motion/ffmpeg';
import { HYPERFRAMES_RELEASE, isHyperframesComposition, isHyperframesProject, kitFilmSeconds, kitPageToComposition, readHyperframesProject, usesShaderTransitions } from '../../export/motion/hyperframes';
import type { MotionExportResult } from '../../export/motion/motionExport';
import { importDesignFile } from '../../import/designFile';
import { writeArtifactManifest } from '../../vendored/artifactCreate';

// openspec refresh-hyperframes
const KIT_FILM = '<!doctype html><html><head><style>section{width:160px;height:90px}</style></head><body style="margin:0"><section data-duration="1000" style="background:#123">One</section><section class="b" data-duration="500" style="background:#f80">Two</section></body></html>';

/** A HyperFrames composition with a stand-in for a paused GSAP timeline (seek moves a box). */
const COMPOSITION = `<!doctype html><html><body style="margin:0;background:#000">
<div id="root" data-composition-id="main" data-start="0" data-width="160" data-height="90" data-duration="2">
  <div id="box" style="position:absolute;left:0;top:30px;width:20px;height:20px;background:#0f0"></div>
  <div id="late" class="clip" data-start="1" data-duration="1" data-track-index="0" style="position:absolute;right:0;top:0;width:30px;height:30px;background:#f00"></div>
</div>
<script>
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = { t: 0, pause() {}, duration() { return 2; }, seek(t) { this.t = t; document.getElementById('box').style.left = Math.round(t * 60) + 'px'; } };
</script></body></html>`;

describe('HyperFrames interop: pure parts', () => {
  it('tells a composition from a kit film, and spots shader transitions', () => {
    assert.ok(isHyperframesComposition(COMPOSITION));
    assert.ok(!isHyperframesComposition(KIT_FILM));
    assert.ok(usesShaderTransitions('<script>HyperShader.init({ scenes: ["a", "b"] })</script>'));
    assert.strictEqual(kitFilmSeconds(KIT_FILM), 1.5);
    assert.match(HYPERFRAMES_RELEASE, /^\d+\.\d+\.\d+$/);
  });

  it('turns kit frames into clips one after another, in seconds', () => {
    const c = kitPageToComposition(KIT_FILM, { width: 160, height: 90 }, 1.5);
    assert.ok(isHyperframesComposition(c));
    assert.match(c, /data-composition-id="main" data-start="0" data-width="160" data-height="90" data-duration="1.5"/);
    assert.match(c, /<section data-duration="1" data-od-duration-ms="1000" style="background:#123" class="clip" data-start="0" data-track-index="0">/);
    assert.match(c, /<section class="b clip" data-duration="0.5" data-od-duration-ms="500" style="background:#f80" data-start="1" data-track-index="0">/);
  });

  it('knows a HyperFrames project by index.html plus a project file', () => {
    assert.ok(isHyperframesProject(['index.html', 'meta.json', 'assets/a.png']));
    assert.ok(isHyperframesProject(['index.html', 'hyperframes.json']));
    assert.ok(!isHyperframesProject(['index.html', 'assets/a.png']));
  });

  it('reads a project ZIP inside one top folder, keeping assets and MOTION.md', async () => {
    const zip = new JSZip();
    zip.file('promo/index.html', COMPOSITION);
    zip.file('promo/meta.json', JSON.stringify({ id: 'promo', name: 'Promo' }));
    zip.file('promo/assets/logo.svg', '<svg/>');
    zip.file('promo/MOTION.md', '# Promo\n');
    const read = await readHyperframesProject(await zip.generateAsync({ type: 'nodebuffer' }));
    assert.ok(!('error' in read));
    assert.strictEqual(read.origin, 'hyperframes');
    assert.strictEqual(read.name, 'Promo');
    assert.deepStrictEqual(read.assets.map((a) => a.path), ['assets/logo.svg']);
    assert.strictEqual(read.motionDoc, '# Promo\n');
  });
});

describe('HyperFrames interop (real browser and ffmpeg; skipped when either is missing)', function () {
  this.timeout(240000);
  let browserPath: string | undefined;
  let ffmpegPath: string | undefined;
  before(async function () {
    const browser = await findBrowser();
    const ff = await findFfmpeg('mp4');
    if (!browser.ok || !ff.ok) this.skip();
    else {
      browserPath = browser.executablePath;
      ffmpegPath = ff.path;
    }
  });

  const ENTRY = '.open-design/promo/promo.html';
  async function workspace(html: string): Promise<string> {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-hf-test-'));
    await fs.mkdir(path.join(root, '.open-design', 'promo', 'assets'), { recursive: true });
    await fs.writeFile(path.join(root, ENTRY), html);
    await fs.writeFile(path.join(root, '.open-design', 'promo', 'assets', 'logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
    await writeArtifactManifest({ workspaceRoot: root, entryPath: ENTRY, artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'Promo' } });
    return root;
  }
  const film = (root: string, entryPath: string, extra: Record<string, unknown> = {}) =>
    exportArtifact({ workspaceRoot: root, entryPath, browserPath, settleMs: 0, width: 160, height: 90, format: 'mp4', fps: 10, ...extra } as Parameters<typeof exportArtifact>[0]) as Promise<MotionExportResult>;
  const frameHashes = (file: string) => spawnSync(ffmpegPath!, ['-hide_banner', '-i', file, '-f', 'framemd5', '-'], { encoding: 'utf8' }).stdout.split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split(',').pop()!.trim());

  it('films a composition by seeking its timelines: length from data-duration in seconds, identical frames on two runs', async () => {
    const root = await workspace(COMPOSITION);
    const a = await film(root, ENTRY);
    assert.ok(a.ok, JSON.stringify(a));
    assert.strictEqual(a.durationMs, 2000);
    assert.strictEqual(a.durationSource, 'hyperframes');
    const first = frameHashes(path.join(root, a.files[0].path));
    const b = await film(root, ENTRY);
    assert.ok(b.ok);
    const second = frameHashes(path.join(root, b.files[0].path));
    assert.strictEqual(first.length, 20);
    assert.deepStrictEqual(first, second);
    assert.notStrictEqual(first[0], first[15], 'the timeline moved the box');
  });

  it('exports a kit film as a HyperFrames project and imports it back exactly', async () => {
    const root = await workspace(KIT_FILM);
    await fs.writeFile(path.join(root, '.open-design', 'promo', 'MOTION.md'), '# Promo\n');
    const r = (await exportArtifact({ workspaceRoot: root, entryPath: ENTRY, format: 'hyperframes', width: 160, height: 90 } as Parameters<typeof exportArtifact>[0])) as { ok: boolean; files: Array<{ path: string }>; contents: string[]; converted: boolean };
    assert.ok(r.ok, JSON.stringify(r));
    assert.strictEqual(r.files[0].path, '.open-design/promo/exports/promo-hyperframes.zip');
    assert.ok(r.converted);
    for (const f of ['index.html', 'meta.json', 'hyperframes.json', 'assets/logo.svg', 'MOTION.md', 'feima/promo.html', 'README.txt']) assert.ok(r.contents.includes(f), f);
    const zip = await JSZip.loadAsync(await fs.readFile(path.join(root, r.files[0].path)));
    assert.match(await zip.file('README.txt')!.async('string'), new RegExp(`hyperframes@${HYPERFRAMES_RELEASE.replace(/\./g, '\\.')} preview`));
    const imported = await importDesignFile({ workspaceRoot: root, path: r.files[0].path });
    assert.ok(imported.ok && imported.kind === 'hyperframes', JSON.stringify(imported));
    assert.strictEqual(imported.origin, 'kit');
    assert.strictEqual(await fs.readFile(path.join(root, imported.entryPath), 'utf8'), KIT_FILM);
    assert.deepStrictEqual(imported.files, ['assets/logo.svg']);
    const back = await film(root, imported.entryPath);
    const orig = await film(root, ENTRY);
    assert.ok(back.ok && orig.ok);
    assert.strictEqual(back.durationMs, orig.durationMs);
    assert.deepStrictEqual(frameHashes(path.join(root, back.files[0].path)), frameHashes(path.join(root, orig.files[0].path)));
  });

  it('imports a project made elsewhere (HyperFrames or OpenMotion) as a motion design that exports', async () => {
    const root = await workspace(KIT_FILM);
    const zip = new JSZip();
    zip.file('index.html', COMPOSITION);
    zip.file('hyperframes.json', '{}');
    zip.file('meta.json', JSON.stringify({ id: 'sting', name: 'Sting' }));
    await fs.writeFile(path.join(root, 'sting.zip'), await zip.generateAsync({ type: 'nodebuffer' }));
    const imported = await importDesignFile({ workspaceRoot: root, path: 'sting.zip' });
    assert.ok(imported.ok && imported.kind === 'hyperframes', JSON.stringify(imported));
    assert.strictEqual(imported.origin, 'hyperframes');
    assert.strictEqual(imported.title, 'Sting');
    const r = await film(root, imported.entryPath);
    assert.ok(r.ok, JSON.stringify(r));
    assert.strictEqual(r.durationMs, 2000);
  });
});
