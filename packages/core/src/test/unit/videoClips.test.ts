import * as assert from 'node:assert';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { findBrowser } from '../../export/browserDiscovery';
import { exportArtifact } from '../../export/exportArtifact';
import { clipFilmSeconds, clipFindings, clipFrameArgs, clipFrameAt, clipsInHtml } from '../../export/motion/clips';
import { findFfmpeg } from '../../export/motion/ffmpeg';
import type { MotionExportResult } from '../../export/motion/motionExport';
import { writeArtifactManifest } from '../../vendored/artifactCreate';

// openspec add-video-clips
describe('video clips: pure parts', () => {
  it('reads clips with their frame and timing', () => {
    const html = '<section data-duration="2000"></section><section data-duration="5000"><video data-od-clip src="rec.mp4" data-in="3" data-out="13" data-rate="2" muted></video></section>';
    const [c] = clipsInHtml(html);
    assert.deepStrictEqual(c, { src: 'rec.mp4', inS: 3, outS: 13, rate: 2, muted: true, volume: 1, startS: 2, frameS: 5 });
    assert.strictEqual(clipFilmSeconds(c), 5);
    assert.strictEqual(clipsInHtml('<video src="x.mp4"></video>').length, 0);
  });

  it('maps film time to clip frames, holding the first and last', () => {
    const clip = { startS: 2, frames: Array.from({ length: 10 }, (_, i) => `f${i}`) };
    assert.deepStrictEqual([0, 2000, 2100, 2350, 9000].map((ms) => clipFrameAt(clip, ms, 10)), [0, 0, 1, 3, 9]);
  });

  it('cuts the used part at the film rate', () => {
    assert.deepStrictEqual(clipFrameArgs({ abs: '/a.mp4', inS: 3, useS: 10, rate: 2, fps: 30, maxWidth: 1280, outPattern: '/f/%05d.jpg' }).join(' '), "-hide_banner -loglevel error -y -ss 3 -t 10 -i /a.mp4 -an -vf setpts=(PTS-STARTPTS)/2,fps=30,scale='min(1280,iw)':-2 -q:v 3 /f/%05d.jpg");
  });

  it('refuses links and missing files, limits clips, and warns on timing mismatch', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-clipcheck-'));
    await fs.mkdir(path.join(root, 'd'), { recursive: true });
    await fs.writeFile(path.join(root, 'd', 'ok.mp4'), '');
    const f = await clipFindings(root, 'd/d.html', '<section data-duration="4000"><video data-od-clip src="ok.mp4" data-in="0" data-out="10" data-rate="2"></video></section><section data-duration="1000"><video data-od-clip src="https://x.test/a.mp4"></video></section><section data-duration="1000"><video data-od-clip src="gone.mp4" data-out="70"></video></section>');
    assert.deepStrictEqual(f.map((x) => x.check), ['clip-timing-mismatch', 'clip-source', 'clip-missing', 'clip-limit', 'clip-timing-mismatch']);
    assert.match(f[1].message, /must be a file in the design's folder/);
    assert.match(f[0].message, /plays 5.00 s .* lasts 4.00 s/);
    const many = await clipFindings(root, 'd/d.html', '<video data-od-clip src="ok.mp4"></video>'.repeat(13));
    assert.ok(many.some((x) => x.check === 'clip-limit' && /at most 12/.test(x.message)));
  });
});

describe('video clips (real browser and ffmpeg; skipped when either is missing)', function () {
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

  const ENTRY = '.open-design/demo/demo.html';
  it('shows source seconds 3 to 13 over 5 s at double speed, the same frames twice, with the clip sound', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-clip-test-'));
    const dir = path.join(root, '.open-design', 'demo');
    await fs.mkdir(dir, { recursive: true });
    // A 20 s source whose frame number is burned in as a timecode, with a tone.
    execFileSync(ffmpegPath!, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=10:duration=20', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=20', '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', path.join(dir, 'rec.mp4')]);
    await fs.writeFile(path.join(root, ENTRY), '<!doctype html><body style="margin:0;background:#000"><section data-duration="5000"><video data-od-clip src="rec.mp4" data-in="3" data-out="13" data-rate="2" style="width:160px;height:90px;display:block"></video></section></body>');
    await writeArtifactManifest({ workspaceRoot: root, entryPath: ENTRY, artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'Demo' } });
    const run = () => exportArtifact({ workspaceRoot: root, entryPath: ENTRY, browserPath, settleMs: 0, width: 160, height: 90, format: 'mp4', fps: 10 } as Parameters<typeof exportArtifact>[0]) as Promise<MotionExportResult>;
    const a = await run();
    assert.ok(a.ok, JSON.stringify(a));
    assert.deepStrictEqual([a.durationMs, a.frames], [5000, 50]);
    assert.strictEqual(a.sound, 'supplied');
    assert.ok(!a.warnings.some((w) => /<video> element/.test(w)), JSON.stringify(a.warnings));
    const file = path.join(root, a.files[0].path);
    const frames = () => createHash('sha256').update(execFileSync(ffmpegPath!, ['-v', 'error', '-i', file, '-an', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 64 * 1024 * 1024 })).digest('hex');
    const first = frames();
    const b = await run();
    assert.ok(b.ok);
    assert.strictEqual(frames(), first, 'identical frames on every export');
    // The film's first frame matches source second 3, and its frame at 2.5 s matches source second 8.
    const still = (f: string, at: number) => execFileSync(ffmpegPath!, ['-v', 'error', '-ss', String(at), '-i', f, '-frames:v', '1', '-vf', 'scale=16:9', '-f', 'rawvideo', '-pix_fmt', 'gray', '-']);
    const diff = (x: Buffer, y: Buffer) => x.reduce((s, v, i) => s + Math.abs(v - y[i]), 0) / x.length;
    const src = path.join(dir, 'rec.mp4');
    assert.ok(diff(still(file, 0), still(src, 3)) < diff(still(file, 0), still(src, 6)), 'film 0 s is source 3 s');
    assert.ok(diff(still(file, 2.5), still(src, 8)) < diff(still(file, 2.5), still(src, 4)), 'film 2.5 s is source 8 s');
    const vol = spawnSync(ffmpegPath!, ['-hide_banner', '-i', file, '-vn', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    assert.ok(Number(/mean_volume:\s*(-?[\d.]+)/.exec(vol)?.[1] ?? -100) > -40, vol.slice(-300));
  });
});
