// Blind pairwise preference (openspec add-quality-scorecard). For each brief and
// repeat that produced a design in both arms, a judge model sees the brief and
// the two designs' first screenshots in random order, with no arm labels, and
// picks the better one, or "same". The kit arm's result is win, tie or loss.

import { promises as fs } from 'node:fs';
import { chatCompletion } from './apiAgent.mjs';

/** Kit and bare designs for the same brief and repeat, each with a screenshot. */
export function pairsToJudge(scores) {
  const pairs = [];
  for (const kit of scores.filter((s) => s.arm === 'kit')) {
    const bare = scores.find((s) => s.arm === 'bare' && s.brief === kit.brief && s.repeat === kit.repeat);
    const a = kit.designs.find((d) => d.screenshot);
    const b = bare?.designs.find((d) => d.screenshot);
    if (a && b) pairs.push({ brief: kit.brief, repeat: kit.repeat, kit: a.screenshot, bare: b.screenshot });
  }
  return pairs;
}

export const JUDGE_PROMPT =
  'You judge two designs made for the same brief. Look only at what is shown. Pick the one a demanding art director would rather ship for this brief: clear purpose and hierarchy, readable type and colour, sound layout, fit with the brief. If you honestly cannot tell them apart in quality, answer "same". Answer with JSON only: {"pick": "first" | "second" | "same", "why": "<one sentence>"}.';

/** The judge's answer as { pick, why }, or undefined when it can't be read. */
export function parseVerdict(text) {
  const json = /\{[\s\S]*\}/.exec(String(text ?? ''))?.[0];
  if (!json) return undefined;
  try {
    const v = JSON.parse(json);
    return ['first', 'second', 'same'].includes(v.pick) ? { pick: v.pick, why: String(v.why ?? '').slice(0, 300) } : undefined;
  } catch {
    return undefined;
  }
}

/** The kit arm's result for a pick, given whether the kit's design was shown first. */
export function kitResult(pick, kitFirst) {
  if (pick === 'same') return 'tie';
  return (pick === 'first') === kitFirst ? 'win' : 'loss';
}

async function imagePart(file) {
  const data = await fs.readFile(file);
  const mime = /\.png$/i.test(file) ? 'image/png' : 'image/jpeg';
  return { type: 'image_url', image_url: { url: `data:${mime};base64,${data.toString('base64')}` } };
}

/** Judges every pair; `random` decides the order (kit first when below 0.5). */
export async function judgePairs({ pairs, briefsById, endpoint, random = Math.random, call = chatCompletion }) {
  const out = [];
  for (const p of pairs) {
    const kitFirst = random() < 0.5;
    const [first, second] = kitFirst ? [p.kit, p.bare] : [p.bare, p.kit];
    const brief = briefsById.get(p.brief)?.request ?? p.brief;
    try {
      const res = await call({
        ...endpoint,
        messages: [
          { role: 'system', content: JUDGE_PROMPT },
          { role: 'user', content: [{ type: 'text', text: `Brief: ${brief}\n\nFirst design:` }, await imagePart(first), { type: 'text', text: 'Second design:' }, await imagePart(second)] },
        ],
      });
      const verdict = parseVerdict(res.choices[0].message.content);
      out.push(verdict ? { brief: p.brief, repeat: p.repeat, kitFirst, pick: verdict.pick, why: verdict.why, result: kitResult(verdict.pick, kitFirst) } : { brief: p.brief, repeat: p.repeat, kitFirst, result: 'error', why: 'unreadable answer' });
    } catch (err) {
      out.push({ brief: p.brief, repeat: p.repeat, kitFirst, result: 'error', why: err instanceof Error ? err.message.slice(0, 200) : String(err) });
    }
  }
  return out;
}
