import * as assert from 'node:assert';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { findBrowser } from '../../export/browserDiscovery';
import { exportArtifact } from '../../export/exportArtifact';
import { findFfmpeg } from '../../export/motion/ffmpeg';
import { filmSoundFindings } from '../../export/motion/filmChecks';
import { audioCuesInHtml, hasMadeSound, unknownCues, wavHeader } from '../../export/motion/madeSound';
import type { MotionExportResult } from '../../export/motion/motionExport';
import { writeArtifactManifest } from '../../vendored/artifactCreate';

// openspec add-film-sound-choice
describe('sound made in code: pure parts', () => {
  it('finds audio cues and sound scripts in the source, and names unknown cues', () => {
    const html = '<audio-cue data-cue="whoosh" data-start="4.2"></audio-cue><audio-cue data-cue="boing" data-start="1"></audio-cue>';
    assert.ok(hasMadeSound(html));
    assert.ok(hasMadeSound('<script type="text/od-sound" data-od-sound>out.gain.value = 1</script>'));
    assert.ok(!hasMadeSound('<audio src="a.wav"></audio>'));
    assert.deepStrictEqual(audioCuesInHtml(html), [{ cue: 'whoosh', startS: 4.2 }, { cue: 'boing', startS: 1 }]);
    assert.deepStrictEqual(unknownCues(audioCuesInHtml(html)), ['boing']);
  });

  it('checks made sound: required sound is met by cues, and unknown cues are reported', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-made-'));
    const html = '<meta name="od-motion-audio" content="required"><audio-cue data-cue="boing"></audio-cue>';
    const f = await filmSoundFindings(root, 'x/x.html', html);
    assert.deepStrictEqual(f.map((x) => x.check), ['audio-cue-unknown']);
  });

  it('writes a 16-bit stereo WAV header', () => {
    const h = wavHeader(48000 * 4);
    assert.strictEqual(h.toString('ascii', 0, 4), 'RIFF');
    assert.strictEqual(h.readUInt32LE(24), 48000);
    assert.strictEqual(h.readUInt16LE(22), 2);
  });
});

describe('sound made in code (real browser and ffmpeg; skipped when either is missing)', function () {
  this.timeout(240000);
  let browserPath: string | undefined;
  let ffmpegPath: string | undefined;
  before(async function () {
    const browser = await findBrowser();
    const ff = await findFfmpeg('mp4');
    if (!browser.ok || !ff.ok || !ff.capabilities.aac) this.skip();
    else {
      browserPath = browser.executablePath;
      ffmpegPath = ff.path;
    }
  });

  const ENTRY = '.open-design/sting/sting.html';
  async function workspace(html: string): Promise<string> {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-made-test-'));
    await fs.mkdir(path.join(root, '.open-design', 'sting'), { recursive: true });
    await fs.writeFile(path.join(root, ENTRY), html);
    await writeArtifactManifest({ workspaceRoot: root, entryPath: ENTRY, artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'Sting' } });
    return root;
  }
  const run = (root: string, extra: Record<string, unknown>) =>
    exportArtifact({ workspaceRoot: root, entryPath: ENTRY, browserPath, settleMs: 0, width: 160, height: 90, format: 'mp4', fps: 5, ...extra } as Parameters<typeof exportArtifact>[0]) as Promise<MotionExportResult>;
  /** Mean level (dB) of a window of the file's audio; ffmpeg prints it on stderr. */
  const levelOf = (file: string, from: number, len: number): number => {
    const r = spawnSync(ffmpegPath!, ['-hide_banner', '-ss', String(from), '-t', String(len), '-i', file, '-vn', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
    return Number(/mean_volume:\s*(-?[\d.]+)/.exec(r.stderr)?.[1] ?? -100);
  };

  it('puts a whoosh at its time, reports sound "made", and gives the same audio twice', async () => {
    const root = await workspace('<!doctype html><body style="margin:0;background:#123"><audio-cue data-cue="whoosh" data-start="1.5"></audio-cue></body>');
    const a = await run(root, { duration: 3 });
    assert.ok(a.ok, JSON.stringify(a));
    assert.strictEqual(a.sound, 'made');
    const file = path.join(root, a.files[0].path);
    const before = levelOf(file, 0.2, 1);
    const at = levelOf(file, 1.5, 0.8);
    assert.ok(at > before + 20, `whoosh at 1.5 s: before ${before} dB, at ${at} dB`);
    const pcm = () => createHash('sha256').update(execFileSync(ffmpegPath!, ['-v', 'error', '-i', file, '-vn', '-f', 's16le', '-'], { maxBuffer: 64 * 1024 * 1024 })).digest('hex');
    const first = pcm();
    const b = await run(root, { duration: 3 });
    assert.ok(b.ok);
    assert.strictEqual(pcm(), first, 'the same audio on every export');
  });

  it('mixes made sound with a supplied track and reports "both"', async () => {
    const root = await workspace('<!doctype html><body style="margin:0"><audio src="bed.wav" data-start="0" data-volume="0.3"></audio><audio-cue data-cue="pop" data-start="0.5"></audio-cue><script type="text/od-sound" data-od-sound>const o = ctx.createOscillator(); o.frequency.value = 440; o.connect(out); o.start(1); o.stop(1.4);</script></body>');
    execFileSync(ffmpegPath!, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=220:duration=3', path.join(root, '.open-design', 'sting', 'bed.wav')]);
    const r = await run(root, { duration: 2 });
    assert.ok(r.ok, JSON.stringify(r));
    assert.strictEqual(r.sound, 'both');
    assert.ok(r.audio && r.audio.tracks.length === 2, JSON.stringify(r.audio));
    assert.ok(r.warnings.some((w) => /bed.wav. Confirm with the user/.test(w)));
  });
});
