import * as assert from 'node:assert';
import { execFileSync, spawnSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import JSZip from 'jszip';
import { findBrowser } from '../../export/browserDiscovery';
import { exportArtifact } from '../../export/exportArtifact';
import { toSrt } from '../../export/motion/captions';
import { findFfmpeg } from '../../export/motion/ffmpeg';
import type { MotionExportResult } from '../../export/motion/motionExport';
import { layersInHtml, packageReadme } from '../../export/motion/videoPackage';
import { formatIntegrations } from '../../integrations/format';
import { parseIntegrationRegistry } from '../../integrations/registry';
import { writeArtifactManifest } from '../../vendored/artifactCreate';

// openspec add-video-editor-handoff
describe('video hand-off package: pure parts', () => {
  it('names data-od-layer elements in page order', () => {
    assert.deepStrictEqual(layersInHtml('<div data-od-layer="logo"></div><p data-od-layer=\'lower third\'></p><span data-od-layer></span><i data-od-layer="logo"></i>'), ['logo', 'lower third', 'layer-3']);
    assert.deepStrictEqual(layersInHtml('<div data-od-id="x"></div>'), []);
  });

  it('writes SRT with comma times', () => {
    assert.strictEqual(toSrt([{ startMs: 200, endMs: 1400, text: 'Launch day' }]), '1\n00:00:00,200 --> 00:00:01,400\nLaunch day\n');
  });

  it('writes a README with specs, a timecoded cue list and five editors', () => {
    const r = packageReadme({ title: 'Launch', video: 'launch.mp4', width: 1920, height: 1080, fps: 30, durationMs: 4000, files: ['launch.mp4', 'README.txt'], captions: [{ startMs: 1500, endMs: 2000, text: 'Hi' }], soundCues: [{ cue: 'whoosh', at: 0.5 }] });
    assert.match(r, /1920×1080, 30 fps, 4\.00 s/);
    assert.match(r, /00:00:00:15 {2}sound {4}whoosh\n00:00:01:15 {2}caption {2}Hi/);
    for (const editor of ['Descript', 'CapCut', 'Premiere Pro', 'DaVinci Resolve', 'Final Cut Pro']) assert.ok(r.includes(`- ${editor}:`), editor);
  });

  it('lists video editors as file hand-offs in the integrations catalogue', () => {
    const { registry, errors } = parseIntegrationRegistry({ capabilities: {}, integrations: [], fileHandoffs: [{ id: 'capcut', displayName: 'CapCut', formats: ['video-package'], howTo: 'Unzip and import.' }] });
    assert.deepStrictEqual(errors, []);
    const text = formatIntegrations(registry, {}, 'claude-code');
    assert.match(text, /## File hand-offs \(no connector\)[\s\S]*### CapCut \(`capcut`\)\n- Export: `video-package`/);
  });
});

describe('video hand-off package (real browser and ffmpeg; skipped when either is missing)', function () {
  this.timeout(300000);
  let browserPath: string | undefined;
  let ffmpegPath: string | undefined;
  before(async function () {
    const browser = await findBrowser();
    const ff = await findFfmpeg('mov', { transparent: true });
    if (!browser.ok || !ff.ok || !ff.capabilities.aac || !ff.capabilities.h264) this.skip();
    else {
      browserPath = browser.executablePath;
      ffmpegPath = ff.path;
    }
  });

  const ENTRY = '.open-design/promo/promo.html';
  async function workspace(html: string): Promise<string> {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-package-test-'));
    await fs.mkdir(path.join(root, '.open-design', 'promo'), { recursive: true });
    await fs.writeFile(path.join(root, ENTRY), html);
    await writeArtifactManifest({ workspaceRoot: root, entryPath: ENTRY, artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'Promo' } });
    return root;
  }
  const run = (root: string, extra: Record<string, unknown>) =>
    exportArtifact({ workspaceRoot: root, entryPath: ENTRY, browserPath, settleMs: 0, width: 160, height: 90, format: 'video-package', fps: 5, ...extra } as Parameters<typeof exportArtifact>[0]) as Promise<MotionExportResult>;
  const open = async (root: string, r: MotionExportResult) => {
    assert.ok(r.ok, JSON.stringify(r));
    assert.ok(r.package, 'package recorded');
    return JSZip.loadAsync(await fs.readFile(path.join(root, r.package.path)));
  };

  it('packs only the film and README when there are no captions, sound or layers', async () => {
    const root = await workspace('<!doctype html><body style="margin:0;background:#123"><section data-duration="1000"></section></body>');
    const r = await run(root, {});
    const zip = await open(root, r);
    assert.ok(r.ok && r.package);
    assert.strictEqual(r.package.path, '.open-design/promo/exports/promo-package.zip');
    assert.deepStrictEqual(Object.keys(zip.files).sort(), ['README.txt', 'promo.mp4']);
    assert.match(await zip.file('README.txt')!.async('string'), /\(no captions or sound cues\)/);
  });

  it('packs captions as .vtt and .srt, a WAV stem per track, a clear MOV per layer and MOTION.md', async () => {
    const root = await workspace(
      '<!doctype html><body style="margin:0;background:#123"><section data-duration="1500"><h1 data-od-layer="title" style="color:#fff;margin:0">Hi</h1><div data-od-layer="logo" style="width:20px;height:20px;background:#f80"></div></section><audio-cue data-cue="pop" data-start="0.5"></audio-cue></body>',
    );
    execFileSync(ffmpegPath!, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=220:duration=3', path.join(root, '.open-design', 'promo', 'bed.wav')]);
    await fs.writeFile(path.join(root, 'captions.srt'), '1\n00:00:00,200 --> 00:00:01,000\nHello\n');
    await fs.writeFile(path.join(root, '.open-design', 'promo', 'MOTION.md'), '# Promo\n');
    const r = await run(root, { audio: '.open-design/promo/bed.wav', captions: 'captions.srt', burnCaptions: false });
    const zip = await open(root, r);
    const names = Object.keys(zip.files).filter((n) => !n.endsWith('/')).sort();
    assert.deepStrictEqual(names, ['MOTION.md', 'README.txt', 'layers/logo.mov', 'layers/title.mov', 'promo.mp4', 'promo.srt', 'promo.vtt', 'stems/01-bed.wav', 'stems/02-made-sound.wav']);
    assert.match(await zip.file('promo.srt')!.async('string'), /00:00:00,200 --> 00:00:01,000\nHello/);
    const readme = await zip.file('README.txt')!.async('string');
    assert.match(readme, /00:00:00:01 {2}caption {2}Hello/);
    assert.match(readme, /00:00:00:02 {2}sound {4}pop/);
    // The layer is a ProRes 4444 film with alpha, as long as the film.
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'od-package-out-'));
    await fs.writeFile(path.join(tmp, 'logo.mov'), await zip.file('layers/logo.mov')!.async('nodebuffer'));
    await fs.writeFile(path.join(tmp, 'bed.wav'), await zip.file('stems/01-bed.wav')!.async('nodebuffer'));
    const mov = spawnSync(ffmpegPath!, ['-hide_banner', '-i', path.join(tmp, 'logo.mov')], { encoding: 'utf8' }).stderr;
    assert.match(mov, /prores.*yuva444p/);
    assert.doesNotMatch(mov, /Audio:/, 'layers are silent');
    const wav = spawnSync(ffmpegPath!, ['-hide_banner', '-i', path.join(tmp, 'bed.wav')], { encoding: 'utf8' }).stderr;
    assert.match(wav, /Duration: 00:00:01\.5/);
    assert.match(wav, /pcm_s16le.*48000 Hz, (stereo|2 channels)/);
    // The layer films are not left beside the package, and only the package's MP4 is recorded.
    const left = await fs.readdir(path.join(root, '.open-design', 'promo', 'exports'));
    assert.ok(!left.some((f) => f.endsWith('.mov')), left.join(', '));
  });

  it('refuses transparent for a package', async () => {
    const root = await workspace('<!doctype html><body><section data-duration="500"></section></body>');
    const r = await run(root, { transparent: true });
    assert.ok(!r.ok && r.code === 'invalid-args', JSON.stringify(r));
  });
});
