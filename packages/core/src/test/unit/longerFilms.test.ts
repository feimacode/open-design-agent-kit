import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import { findBrowser } from '../../export/browserDiscovery';
import { exportArtifact } from '../../export/exportArtifact';
import { findFfmpeg, parseCapabilities } from '../../export/motion/ffmpeg';
import { describeFilmLengthCap, encodeArgs, filmFrames, filmLengthCap, resolveDurationMs, resolveFilmPart, segmentPlan, validateMotionOptions, type MotionExportResult } from '../../export/motion/motionExport';
import { atempoChain, audioFilterGraph, shiftTracks, type AudioTrack } from '../../export/motion/soundtrack';
import { writeArtifactManifest } from '../../vendored/artifactCreate';

// openspec add-longer-films-and-cut-exports
describe('longer films and cut exports: pure parts', () => {
  it('takes the film length cap from the setting, then the env var, then the remote profile, else 300 s', () => {
    assert.deepStrictEqual(filmLengthCap({ env: {} }), { seconds: 300, source: 'default' });
    assert.deepStrictEqual(filmLengthCap({ env: { OPEN_DESIGN_PROFILE: 'remote' } }), { seconds: 60, source: 'remote-default' });
    assert.deepStrictEqual(filmLengthCap({ env: { OPEN_DESIGN_PROFILE: 'remote', OPEN_DESIGN_MAX_FILM_SECONDS: '120' } }), { seconds: 120, source: 'env' });
    assert.deepStrictEqual(filmLengthCap({ setting: 90, env: { OPEN_DESIGN_MAX_FILM_SECONDS: '120' } }), { seconds: 90, source: 'setting' });
    assert.strictEqual(filmLengthCap({ env: { OPEN_DESIGN_MAX_FILM_SECONDS: '9000' } }).seconds, 300);
    assert.strictEqual(filmLengthCap({ env: { OPEN_DESIGN_MAX_FILM_SECONDS: 'lots' } }).source, 'default');
    assert.match(describeFilmLengthCap({ seconds: 60, source: 'remote-default' }), /hosted cap is 60s; a local run allows up to 300s/);
  });

  it('caps a three-minute film at 60 s on the hosted gateway and says where the cap is set', () => {
    const r = resolveDurationMs({ dataDurations: [60000, 60000, 60000], finiteAnimationEnds: [], infiniteAnimations: 0 }, filmLengthCap({ env: { OPEN_DESIGN_PROFILE: 'remote' } }));
    assert.strictEqual(r.ms, 60000);
    assert.match(r.note!, /capped at 60s.*hosted cap is 60s.*300s/);
    assert.match(validateMotionOptions({ duration: 90 }, { seconds: 60, source: 'remote-default' })!, /between 0.5 and 60 seconds.*hosted cap/);
    assert.strictEqual(validateMotionOptions({ duration: 240 }, { seconds: 300, source: 'default' }), undefined);
  });

  it('refuses a clear background for mp4 and gif, and checks scene and range', () => {
    assert.match(validateMotionOptions({ format: 'mp4', transparent: true })!, /mov .* or webm/);
    assert.match(validateMotionOptions({ format: 'gif', transparent: true })!, /no alpha/);
    assert.strictEqual(validateMotionOptions({ format: 'mov', transparent: true }), undefined);
    assert.strictEqual(validateMotionOptions({ format: 'webm', transparent: true }), undefined);
    assert.match(validateMotionOptions({ scene: 0 })!, /frame number from 1/);
    assert.match(validateMotionOptions({ range: [4, 4] })!, /at least 0.1 s/);
    assert.match(validateMotionOptions({ scene: 1, range: [0, 1] })!, /not both/);
  });

  it('finds a scene by number or data-od-id, and a range, in film time', () => {
    const frames = filmFrames([{ duration: 2000, id: 'hook' }, { duration: 0 }, { duration: 3000, id: 'proof' }, { duration: 1500 }]);
    assert.deepStrictEqual(frames.map((f) => [f.index, f.startMs, f.durationMs]), [[1, 0, 2000], [2, 2000, 3000], [3, 5000, 1500]]);
    assert.deepStrictEqual(resolveFilmPart({ scene: 2, frames, filmMs: 6500 }), { startMs: 2000, endMs: 5000, scene: 2 });
    assert.deepStrictEqual(resolveFilmPart({ scene: 'hook', frames, filmMs: 6500 }), { startMs: 0, endMs: 2000, scene: 1 });
    assert.deepStrictEqual(resolveFilmPart({ range: [1, 99], frames, filmMs: 6500 }), { startMs: 1000, endMs: 6500 });
    assert.match((resolveFilmPart({ scene: 9, frames, filmMs: 6500 }) as { error: string }).error, /3 frame\(s\).*hook, proof/);
    assert.match((resolveFilmPart({ scene: 1, frames: [], filmMs: 6500 }) as { error: string }).error, /Use range/);
  });

  it('moves sound to the start of a cut: later tracks earlier, a playing track from mid-source, ended tracks dropped', () => {
    const t = (o: Partial<AudioTrack>): AudioTrack => ({ src: 'a.wav', abs: '/a.wav', startS: 0, volume: 1, fadeInS: 0.2, fadeOutS: 0.5, ...o });
    const shifted = shiftTracks([t({ src: 'bed', startS: 0 }), t({ src: 'hit', startS: 5, durationS: 1 }), t({ src: 'early', startS: 0, durationS: 1 })], 3);
    assert.deepStrictEqual(shifted.map((x) => [x.src, x.startS, x.sourceOffsetS ?? 0, x.fadeInS]), [['bed', 0, 3, 0], ['hit', 2, 0, 0.2]]);
    const graph = audioFilterGraph(shifted, 4, [30, 1])!;
    assert.match(graph, /\[1:a\]atrim=3:7,asetpts/);
    assert.match(graph, /adelay=delays=2000:all=1/);
  });

  it('chains atempo for rates outside 0.5 to 2', () => {
    assert.deepStrictEqual(atempoChain(1.5), ['atempo=1.5']);
    assert.deepStrictEqual(atempoChain(4), ['atempo=2', 'atempo=2']);
    assert.deepStrictEqual(atempoChain(0.25), ['atempo=0.5', 'atempo=0.5']);
  });

  it('plans 30 s segments for films over 60 s, and one pass otherwise', () => {
    assert.deepStrictEqual(segmentPlan(300, 30, 10000), [{ first: 1, count: 300 }]);
    const plan = segmentPlan(240 * 30, 30, 240000);
    assert.strictEqual(plan.length, 8);
    assert.deepStrictEqual(plan[7], { first: 7 * 900 + 1, count: 900 });
    assert.deepStrictEqual(segmentPlan(91 * 10, 10, 91000).map((p) => p.count), [300, 300, 300, 10]);
  });

  it('builds ProRes and VP9 alpha encoder arguments, and reads prores_ks from ffmpeg', () => {
    const base = { ffmpegPath: 'ffmpeg', webmCodec: 'libvpx-vp9' as const, framesDir: '/f', frameExt: 'png' as const, fps: 30, width: 1280, loop: true, out: '/o/x' };
    assert.match(encodeArgs({ ...base, format: 'mov', transparent: true }).join(' '), /-c:v prores_ks -profile:v 4 -pix_fmt yuva444p10le/);
    assert.match(encodeArgs({ ...base, format: 'mov' }).join(' '), /-c:v prores_ks -profile:v 3 -pix_fmt yuv422p10le/);
    assert.match(encodeArgs({ ...base, format: 'webm', transparent: true }).join(' '), /-c:v libvpx-vp9 .*-pix_fmt yuva420p -auto-alt-ref 0/);
    assert.match(encodeArgs({ ...base, format: 'mp4', startNumber: 901, frameCount: 900 }).join(' '), /-start_number 901 -i \/f\/frame-%05d.png -frames:v 900/);
    assert.strictEqual(parseCapabilities({ encoders: ' V....D prores_ks            Apple ProRes (iCodec Pro) (codec prores)\n', filters: '' }).prores, true);
    assert.strictEqual(parseCapabilities({ encoders: ' V....D libx264   H.264\n', filters: '' }).prores, false);
  });
});

describe('longer films and cut exports (real browser and ffmpeg; skipped when either is missing)', function () {
  this.timeout(300000);
  let browserPath: string | undefined;
  let ffmpegPath: string | undefined;
  before(async function () {
    const browser = await findBrowser();
    const ff = await findFfmpeg('mov');
    if (!browser.ok || !ff.ok) this.skip();
    else {
      browserPath = browser.executablePath;
      ffmpegPath = ff.path;
    }
  });

  const ENTRY = '.open-design/film/film.html';
  async function workspace(html: string): Promise<string> {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-film-test-'));
    await fs.mkdir(path.join(root, '.open-design', 'film'), { recursive: true });
    await fs.writeFile(path.join(root, ENTRY), html);
    await writeArtifactManifest({ workspaceRoot: root, entryPath: ENTRY, artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'Film' } });
    return root;
  }
  const run = (root: string, extra: Record<string, unknown>) =>
    exportArtifact({ workspaceRoot: root, entryPath: ENTRY, browserPath, settleMs: 0, width: 160, height: 90, ...extra } as Parameters<typeof exportArtifact>[0]) as Promise<MotionExportResult>;
  const probe = (file: string, entries: string): string => execFileSync(ffmpegPath!.replace(/ffmpeg$/, 'ffprobe'), ['-v', 'error', '-select_streams', 'v:0', '-show_entries', entries, '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim();

  // Three beats, coloured by the virtual clock; captions in the page.
  const beats = `<!doctype html><html><head><style>body{margin:0}section{position:absolute;inset:0;opacity:0}</style></head><body>
    <section data-duration="1000" data-od-id="hook" style="background:#c00"></section>
    <section data-duration="1000" data-od-id="proof" style="background:#0a0"></section>
    <section data-duration="1000" data-od-id="ask" style="background:#00c"></section>
    <p data-od-caption data-start="1.2" data-duration="0.5" hidden>Proof</p>
    <script>const s=[...document.querySelectorAll('section')];(function f(){const t=performance.now();s.forEach((el,i)=>el.style.opacity=t>=i*1000&&t<(i+1)*1000?1:0);requestAnimationFrame(f)})();</script></body></html>`;

  it('exports only the second scene, with its captions starting at 0', async () => {
    const root = await workspace(beats);
    const r = await run(root, { format: 'mp4', fps: 10, scene: 'proof' });
    assert.ok(r.ok, JSON.stringify(r));
    assert.deepStrictEqual([r.durationMs, r.frames, r.part], [1000, 10, { startMs: 1000, endMs: 2000, scene: 2 }]);
    assert.ok(r.files[0].path.endsWith('film-scene-2.mp4'));
    const vtt = await fs.readFile(path.join(root, r.captions!.path), 'utf8');
    assert.match(vtt, /00:00:00\.200 --> 00:00:00\.700/);
    // The first frame is the green beat.
    const px = execFileSync(ffmpegPath!, ['-v', 'error', '-i', path.join(root, r.files[0].path), '-frames:v', '1', '-vf', 'scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
    assert.ok(px[1] > 100 && px[0] < 80 && px[2] < 80, `green first frame, got ${[...px].join(',')}`);
  });

  it('writes a clear-background MOV (ProRes 4444) and WebM (VP9 alpha)', async function () {
    const root = await workspace('<!doctype html><body style="margin:0;background:#fff"><div style="width:40px;height:40px;margin:20px;background:#f2aa4c"></div></body>');
    const mov = await run(root, { format: 'mov', fps: 5, duration: 0.6, transparent: true });
    assert.ok(mov.ok, JSON.stringify(mov));
    const file = path.join(root, mov.files[0].path);
    assert.strictEqual(probe(file, 'stream=codec_name,pix_fmt'), 'prores,yuva444p12le');
    // The corner pixel is fully transparent; the square is opaque.
    const rgba = execFileSync(ffmpegPath!, ['-v', 'error', '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-']);
    assert.strictEqual(rgba[3], 0, 'corner alpha');
    const at = (x: number, y: number) => rgba[(y * 160 + x) * 4 + 3];
    assert.strictEqual(at(40, 40), 255, 'square alpha');
    const ff = await findFfmpeg('webm', { transparent: true });
    if (!ff.ok) return;
    const webm = await run(root, { format: 'webm', fps: 5, duration: 0.6, transparent: true });
    assert.ok(webm.ok, JSON.stringify(webm));
    assert.match(execFileSync(ffmpegPath!.replace(/ffmpeg$/, 'ffprobe'), ['-v', 'error', '-show_entries', 'stream_tags=alpha_mode', '-of', 'csv=p=0', path.join(root, webm.files[0].path)], { encoding: 'utf8' }), /1/);
  });

  it('renders a 61 s film in segments with the same frames as one pass', async () => {
    const root = await workspace('<!doctype html><body style="margin:0;background:#123"><div id="n" style="color:#fff;font:20px monospace"></div><script>(function f(){document.getElementById("n").textContent=Math.floor(performance.now()/100);requestAnimationFrame(f)})()</script></body>');
    const r = await run(root, { format: 'mp4', fps: 2, duration: 61 });
    assert.ok(r.ok, JSON.stringify(r));
    assert.strictEqual(r.segments, 3);
    assert.strictEqual(r.frames, 122);
    assert.strictEqual(probe(path.join(root, r.files[0].path), 'stream=nb_frames'), '122');
  });
});
