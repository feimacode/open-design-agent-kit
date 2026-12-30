import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { motionDocDraft, motionDocFindings, motionDocSectionFor, pageBeats, parseMotionDoc, parseSeconds, parseTimeRange } from '../../generation/motionDoc';

// openspec add-film-motion-doc
const KIT_DOC = `# Pennyflow launch — MOTION.md

## Identity and provenance
- Version 0.1, made 2026-12-25 with Feima Design.

## Brand Kit
Product facts from the user. Colours, type and logo: see the design system.

## Design
Design system: Pennyflow (its DESIGN.md and tokens.css).

## Timing & motion
| Shot | Start (s) | Length (s) | Transition | Easing | Status |
| --- | --- | --- | --- | --- | --- |
| Hook | 0 | 4 | cut | --ease-enter | inferred |
| Product | 4 | 4 | match cut | --ease-standard | inferred |
| Proof | 8.0 | 4 | slide | --ease-standard | observed |
| Benefit | 12 | 4 | cut | --ease-enter | inferred |
| Logo | 16 | 4 | fade | --ease-exit | changed |

## Invariants
- Keep the final 2 second logo hold.
- Keep the problem → product → proof order.

## Replaceable inputs
- Headline (at most 28 characters).
- Two screenshots.
`;

// The shape of OpenMotion's own example (docs/examples/product-launch.MOTION.md): a Time column with ranges and
// an "Editable choices" table of Replace or adjust | Preserve.
const OPENMOTION_DOC = `# Motion MD — Product reveal

## Story & timing

| Time | Purpose | Picture & copy | Transition |
| --- | --- | --- | --- |
| 0–3 s | Establish a recognizable problem | Task cards. | Cards settle. |
| 3–8 s | Introduce the product | Logo and headline. | Short eased move. |
| 8–16 s | Make two benefits concrete | Two screenshots. | Move focus. |
| 16–20 s | Leave a clear action | Product name and CTA. | Settle. |

## Editable choices

| Replace or adjust | Preserve |
| --- | --- |
| Logo, headline, screenshots, benefits, palette and CTA | Problem → product → evidence → action structure |
| Scene timing when copy length changes | Readable holds and a clear closing frame |
`;

const film = (starts: number[]) => `<!doctype html><body>${starts.map((ms) => `<section data-duration="${ms}"></section>`).join('')}<audio src="a.wav" data-start="0" data-duration="20"></audio></body>`;

describe('film motion document', () => {
  it('reads times in the forms motion documents use', () => {
    assert.deepStrictEqual([parseSeconds('4'), parseSeconds('4.5 s'), parseSeconds('450ms'), parseSeconds('0:04'), parseSeconds('later')], [4, 4.5, 0.45, 4, undefined]);
    assert.deepStrictEqual(parseTimeRange('0.45–2.5 s'), [0.45, 2.5]);
    assert.deepStrictEqual(parseTimeRange('3-8s'), [3, 8]);
  });

  it("parses the kit's MOTION.md: shots, easing tokens, status, invariants and replaceable inputs", () => {
    const doc = parseMotionDoc(KIT_DOC);
    assert.strictEqual(doc.title, 'Pennyflow launch — MOTION.md');
    assert.ok(doc.sections.has('timing and motion'));
    assert.strictEqual(doc.shots?.length, 5);
    assert.deepStrictEqual(doc.shots!.map((s) => s.easing), ['--ease-enter', '--ease-standard', '--ease-standard', '--ease-enter', '--ease-exit']);
    assert.deepStrictEqual(doc.shots![2], { index: 3, label: 'Proof', startS: 8, lengthS: 4, transition: 'slide', easing: '--ease-standard', status: 'observed', line: 17 });
    assert.deepStrictEqual(doc.invariants, ['Keep the final 2 second logo hold.', 'Keep the problem → product → proof order.']);
    assert.deepStrictEqual(doc.replaceable, ['Headline (at most 28 characters).', 'Two screenshots.']);
  });

  it("parses OpenMotion's own Motion.md shape (time ranges, Editable choices table)", () => {
    const doc = parseMotionDoc(OPENMOTION_DOC);
    assert.deepStrictEqual(doc.shots!.map((s) => [s.startS, s.lengthS, s.label]), [[0, 3, 'Establish a recognizable problem'], [3, 5, 'Introduce the product'], [8, 8, 'Make two benefits concrete'], [16, 4, 'Leave a clear action']]);
    assert.strictEqual(doc.replaceable[0], 'Logo, headline, screenshots, benefits, palette and CTA');
    assert.strictEqual(doc.invariants[1], 'Readable holds and a clear closing frame');
  });

  it('reports motion-doc-drift for a retimed beat, with the difference', () => {
    assert.deepStrictEqual(motionDocFindings(film([4000, 4000, 4000, 4000, 4000]), KIT_DOC), []);
    const f = motionDocFindings(film([4000, 4000, 600, 4000, 3400]).replace('data-duration="600"', 'data-start="8600" data-duration="3400"'), KIT_DOC);
    const shot3 = f.find((x) => /^Shot 3/.test(x.message));
    assert.ok(shot3, JSON.stringify(f));
    assert.strictEqual(shot3!.check, 'motion-doc-drift');
    assert.match(shot3!.message, /starts at 8.6 s in the page and 8 s in MOTION.md \(0.6 s apart\)/);
  });

  it('reports motion-doc-missing for a film of three or more beats, and motion-doc-unreadable with the line', () => {
    assert.deepStrictEqual(motionDocFindings(film([3000, 3000, 3000]), undefined).map((x) => [x.check, x.severity]), [['motion-doc-missing', 'info']]);
    assert.deepStrictEqual(motionDocFindings(film([3000, 3000]), undefined), []);
    const bad = motionDocFindings(film([3000]), '# X\n\n## Timing and motion\n\n| Shot | Start (s) |\n| --- | --- |\n| Hook | soon |\n');
    assert.deepStrictEqual(bad.map((x) => x.check), ['motion-doc-unreadable']);
    assert.match(bad[0].message, /line 7: row 1 has no start time/);
  });

  it('reads beats from the page source, skipping sound and captions', () => {
    assert.deepStrictEqual(pageBeats('<section data-duration="1500"></section><p data-od-caption data-start="0" data-duration="2">x</p><div data-duration="500"></div>'), [{ startS: 0, lengthS: 1.5 }, { startS: 1.5, lengthS: 0.5 }]);
  });

  it('drafts MOTION.md from a reference: one observed shot per cut', () => {
    const md = motionDocDraft({ referenceId: 'promo', source: 'refs/promo.mp4', durationSec: 15, width: 1920, height: 1080, fps: 30, hasAudio: true, cuts: [4, 9.5] });
    const doc = parseMotionDoc(md);
    assert.deepStrictEqual(doc.shots!.map((s) => [s.startS, s.lengthS, s.status]), [[0, 4, 'observed'], [4, 5.5, 'observed'], [9.5, 5.5, 'observed']]);
    assert.ok(doc.sections.has('invariants') && doc.sections.has('replaceable inputs') && doc.sections.has('brand kit'));
  });

  it('puts MOTION.md in a brief with its invariants as rules and its replaceable inputs', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-motiondoc-'));
    await fs.mkdir(path.join(root, '.open-design', 'launch'), { recursive: true });
    await fs.writeFile(path.join(root, '.open-design', 'launch', 'MOTION.md'), KIT_DOC);
    const section = await motionDocSectionFor(root, ['.open-design/other/other.html', '.open-design/launch/launch.html']);
    assert.ok(section);
    assert.match(section!, /\*\*Keep \(invariants\):\*\*\n- Keep the final 2 second logo hold\./);
    assert.match(section!, /\*\*Change or ask for \(replaceable inputs\):\*\*\n- Headline/);
    assert.strictEqual(await motionDocSectionFor(root, ['.open-design/other/other.html']), undefined);
  });
});
