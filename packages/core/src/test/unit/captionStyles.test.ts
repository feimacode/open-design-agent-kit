import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { findBrowser } from '../../export/browserDiscovery';
import { exportArtifact } from '../../export/exportArtifact';
import { parseCaptionFile, parseCaptions, parseTranscriptJson, toVtt } from '../../export/motion/captions';
import { findFfmpeg } from '../../export/motion/ffmpeg';
import { validateMotionOptions, type MotionExportResult } from '../../export/motion/motionExport';
import { writeArtifactManifest } from '../../vendored/artifactCreate';

// openspec add-caption-styles
describe('caption styles: pure parts', () => {
  it('reads word times from WebVTT inline timestamps, and writes them back', () => {
    const cues = parseCaptions('WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nLaunching <00:00:01.600>next <00:00:02.100>Tuesday\n');
    assert.deepStrictEqual(cues[0].words, [{ startMs: 1000, text: 'Launching' }, { startMs: 1600, text: 'next' }, { startMs: 2100, text: 'Tuesday' }]);
    assert.strictEqual(cues[0].text, 'Launching next Tuesday');
    assert.match(toVtt(cues), /Launching <00:00:01.600>next <00:00:02.100>Tuesday/);
    assert.strictEqual(parseCaptions('1\n00:00:01,000 --> 00:00:02,000\nNo word times\n')[0].words, undefined);
  });

  it('reads JSON transcripts: Whisper segments with words, bare segments, and words alone', () => {
    const whisper = parseTranscriptJson(JSON.stringify({ segments: [{ start: 0.5, end: 2, text: ' Hello there', words: [{ word: 'Hello', start: 0.5, end: 0.9 }, { word: 'there', start: 1.1, end: 1.6 }] }] }));
    assert.deepStrictEqual(whisper, [{ startMs: 500, endMs: 2000, text: 'Hello there', words: [{ startMs: 500, text: 'Hello' }, { startMs: 1100, text: 'there' }] }]);
    assert.deepStrictEqual(parseTranscriptJson('[{"startMs": 0, "endMs": 1500, "text": "Hi"}]'), [{ startMs: 0, endMs: 1500, text: 'Hi' }]);
    const words = parseTranscriptJson(JSON.stringify({ words: Array.from({ length: 9 }, (_, i) => ({ text: `w${i}`, start: i * 0.4, end: i * 0.4 + 0.3 })) }));
    assert.deepStrictEqual(words.map((c) => c.words!.length), [7, 2]);
    assert.strictEqual(parseCaptionFile('talk.json', '{"segments": []}').length, 0);
    assert.strictEqual(parseCaptionFile('talk.srt', '1\n00:00:00,000 --> 00:00:01,000\nx\n').length, 1);
  });

  it('checks caption style, position, size and language options', () => {
    assert.strictEqual(validateMotionOptions({ captionStyle: 'karaoke', captionPosition: 'top', captionSize: 'l' }), undefined);
    assert.match(validateMotionOptions({ captionStyle: 'wobbly' as never })!, /captionStyle is one of plain, boxed/);
    assert.match(validateMotionOptions({ captionsByLanguage: { english: 'en.vtt' } })!, /language tag/);
    assert.match(validateMotionOptions({ captionsByLanguage: { en: 'en.vtt' }, captions: 'x.vtt' })!, /not both/);
    assert.strictEqual(validateMotionOptions({ captionsByLanguage: { en: 'en.vtt', 'pt-BR': 'pt.vtt' } }), undefined);
  });
});

describe('caption styles (real browser and ffmpeg; skipped when either is missing)', function () {
  this.timeout(240000);
  let browserPath: string | undefined;
  before(async function () {
    const browser = await findBrowser();
    const ff = await findFfmpeg('mp4');
    if (!browser.ok || !ff.ok) this.skip();
    else browserPath = browser.executablePath;
  });

  const ENTRY = '.open-design/talk/talk.html';
  async function workspace(html: string, files: Record<string, string>): Promise<string> {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-captions-test-'));
    await fs.mkdir(path.join(root, '.open-design', 'talk'), { recursive: true });
    await fs.writeFile(path.join(root, ENTRY), html);
    for (const [name, text] of Object.entries(files)) await fs.writeFile(path.join(root, name), text);
    await writeArtifactManifest({ workspaceRoot: root, entryPath: ENTRY, artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'Talk' } });
    return root;
  }
  const run = (root: string, extra: Record<string, unknown>) =>
    exportArtifact({ workspaceRoot: root, entryPath: ENTRY, browserPath, settleMs: 0, width: 320, height: 180, format: 'mp4', fps: 5, duration: 2, ...extra } as Parameters<typeof exportArtifact>[0]) as Promise<MotionExportResult>;
  const light = '<!doctype html><html><head><style>:root{--bg:#ffffff;--fg:#111111;--surface:#f4f4f4;--accent:#2a5bd7}body{margin:0;background:#fff}</style></head><body><div data-od-focus style="position:absolute;left:0;right:0;bottom:0;height:60px;background:#eee"></div></body></html>';

  it('falls back to plain captions without word times, and warns about low contrast and covered focus', async () => {
    const root = await workspace(light, { 'c.srt': '1\n00:00:00,000 --> 00:00:01,800\nLaunching Tuesday\n' });
    const r = await run(root, { captions: 'c.srt', captionStyle: 'karaoke' });
    assert.ok(r.ok, JSON.stringify(r));
    assert.ok(r.warnings.some((w) => w.startsWith('caption-no-word-times')), JSON.stringify(r.warnings));
    assert.ok(r.warnings.some((w) => w.startsWith('caption-covers-focus')), JSON.stringify(r.warnings));
    const outline = await run(root, { captions: 'c.srt', captionStyle: 'outline', captionPosition: 'top' });
    assert.ok(outline.ok, JSON.stringify(outline));
    // White text with a thin outline on a white frame.
    assert.ok(outline.warnings.some((w) => w.startsWith('caption-low-contrast')), JSON.stringify(outline.warnings));
    assert.ok(!outline.warnings.some((w) => w.startsWith('caption-covers-focus')), JSON.stringify(outline.warnings));
    const boxed = await run(root, { captions: 'c.srt', captionStyle: 'boxed', captionPosition: 'top' });
    assert.ok(boxed.ok && !boxed.warnings.some((w) => w.startsWith('caption-low-contrast')), JSON.stringify(boxed));
  });

  it('writes one video and .vtt per language', async () => {
    const root = await workspace(light, { 'en.vtt': 'WEBVTT\n\n00:00:00.000 --> 00:00:01.500\nHello <00:00:00.700>there\n', 'es.vtt': 'WEBVTT\n\n00:00:00.000 --> 00:00:01.500\nHola <00:00:00.700>amigos\n' });
    const r = await run(root, { captionsByLanguage: { en: 'en.vtt', es: 'es.vtt' }, captionStyle: 'pop' });
    assert.ok(r.ok, JSON.stringify(r));
    assert.deepStrictEqual(r.languages!.map((l) => [l.lang, path.basename(l.video), path.basename(l.vtt!)]), [['en', 'talk-en.mp4', 'talk-en.vtt'], ['es', 'talk-es.mp4', 'talk-es.vtt']]);
    assert.match(await fs.readFile(path.join(root, r.languages![1].vtt!), 'utf8'), /Hola <00:00:00.700>amigos/);
    assert.ok(!r.warnings.some((w) => w.startsWith('caption-no-word-times')));
  });
});
