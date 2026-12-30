// Display font checks (openspec add-display-fonts): measured on the built
// outlines in font units, no browser. Glyph set, shape consistency, spacing,
// and kerning suggestions. Text that falls back out of a kit font in a design
// is checked in the page (fontFallbackScript).
import type { Finding } from '../poster/preflight';
import { GOOGLE_FONT_FAMILIES } from '../import/importFonts';
import { glyphNameForCode, type FontSpec, type GlyphSource } from '../generation/fontGlyphs';
import { runsAt, type GlyphOutline } from '../generation/fontOutline';

/** Stems further than this share from the set's median are reported. */
export const STEM_TOLERANCE = 0.1;
/** Side bearings further than this share from their group's median are reported. */
export const SPACING_TOLERANCE = 0.25;
/** Pairs whose gap is this much wider than the typical gap get a kerning suggestion. */
export const KERN_GAP_SHARE = 0.25;
/** Font size in px at which counters and gaps must still be at least one pixel. */
export const SMALL_FONT_PX = 16;

const SYSTEM_FAMILIES = ['arial', 'helvetica', 'helvetica neue', 'times', 'times new roman', 'georgia', 'verdana', 'futura', 'gill sans', 'garamond', 'avenir', 'avenir next', 'segoe ui', 'san francisco', 'sf pro', 'calibri', 'cambria', 'courier', 'courier new', 'menlo', 'baskerville', 'didot', 'optima', 'frutiger', 'univers', 'din', 'akzidenz grotesk', 'proxima nova', 'gotham', 'circular'];

// Glyph groups by shape, for the metric, stem and spacing checks.
const BASE_ON_LINE = /^[A-IK-PR-Z0-9]$/; // sits on the baseline (no J, Q)
const CAP_TOP = /^[A-Z0-9]$/;
const X_HEIGHT_TOP = /^[acemnorsuvwxz]$/;
const STEM_CAPS = 'HILEFTPBDRKU';
const STEM_LOWER = 'lhnmiuk';
const LEFT_STRAIGHT = 'BDEFHIKLMNPRU';
const RIGHT_STRAIGHT = 'HIMNU';
const ROUND = 'COQG';
const KERN_PAIRS = ['AV', 'AW', 'AY', 'AT', 'AO', 'AC', 'AG', 'AQ', 'AU', 'FA', 'LT', 'LV', 'LW', 'LY', 'LO', 'PA', 'TA', 'TO', 'VA', 'VO', 'WA', 'WO', 'YA', 'YO', 'OA', 'OV', 'OT', 'OY', 'KO', 'RT', 'RV', 'RY', 'LJ', 'P.', 'T.', 'V.', 'W.', 'Y.', 'F.', 'T,', 'V,', 'Y,', 'L\'', 'T-', 'Av', 'Ta', 'Te', 'To', 'Va', 'Ve', 'Vo', 'Ya', 'Ye', 'Yo', 'av', 'ov', 'ow', 'oy', 'rv'];

const charOf = (o: GlyphOutline): string | undefined => (o.unicode !== undefined ? String.fromCodePoint(o.unicode) : undefined);
const median = (v: number[]): number => {
  const s = [...v].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2) : 0;
};
const label = (o: GlyphOutline): string => {
  const c = charOf(o);
  return c && c.trim() ? `"${c}" (${o.name})` : o.name;
};

/** The leftmost filled run's width at height y, or undefined. */
function stemAt(o: GlyphOutline, y: number): number | undefined {
  const runs = runsAt(o.polys, y);
  return runs.length ? runs[0]![1] - runs[0]![0] : undefined;
}

/** Leftmost and rightmost ink at height y. */
function edgesAt(o: GlyphOutline, y: number): [number, number] | undefined {
  const runs = runsAt(o.polys, y);
  return runs.length ? [runs[0]![0], runs[runs.length - 1]![1]] : undefined;
}

export interface FontFindingInput {
  spec: FontSpec;
  outlines: GlyphOutline[];
  sources: GlyphSource[];
  declared: string[];
  kerning: Record<string, number>;
}

export function fontFindings(input: FontFindingInput): Finding[] {
  const { spec, outlines, sources } = input;
  const out: Finding[] = [];
  const byChar = new Map<string, GlyphOutline>();
  for (const o of outlines) {
    const c = charOf(o);
    if (c) byChar.set(c, o);
  }

  // Glyph set.
  const missing = input.declared.filter((c) => !byChar.has(c) && c !== ' ');
  if (missing.length) out.push({ check: 'font-missing-glyph', severity: 'error', message: `The declared set has no glyph for ${missing.map((c) => `"${c}"`).join(', ')}. Draw ${missing.length === 1 ? 'it' : 'them'} in glyphs/, or take ${missing.length === 1 ? 'it' : 'them'} out of "characters" in font.json.` });
  for (const s of sources) {
    const o = outlines.find((x) => x.name === s.name);
    const empty = !o || o.polys.length === 0;
    if (s.invisible.length) out.push({ check: 'font-open-contour', severity: 'error', message: `glyphs/${s.name}.svg: ${s.invisible.length} ${s.invisible[0]} element(s) have no fill and no stroke, so they draw nothing. Give them a stroke (lines are outlined) or a fill.` });
    else if (empty && s.unicode !== 32 && s.parts.length === 0) out.push({ check: 'font-open-contour', severity: 'error', message: `glyphs/${s.name}.svg draws nothing. Draw the glyph as paths or shapes (filled, or lines with a stroke).` });
    else if (empty && s.unicode !== 32) out.push({ check: 'font-open-contour', severity: 'error', message: `glyphs/${s.name}.svg came out empty after outlining (zero-width strokes or degenerate paths).` });
  }
  const fam = spec.family.toLowerCase();
  if (GOOGLE_FONT_FAMILIES.has(fam) || SYSTEM_FAMILIES.includes(fam)) out.push({ check: 'font-name-clash', severity: 'error', message: `"${spec.family}" is already the name of a well-known font, so browsers and apps could load that one instead, and it may be someone's trademark. Pick an original name.` });

  // Metrics: baseline and cap or x-height, within the overshoot band (round shapes may use it).
  const band = spec.overshoot + 2;
  for (const o of outlines) {
    const c = charOf(o);
    if (!c || !o.bounds) continue;
    const bad: string[] = [];
    if (BASE_ON_LINE.test(c) && Math.abs(o.bounds.yMin) > band) bad.push(o.bounds.yMin < 0 ? `goes ${Math.round(-o.bounds.yMin)} units below the baseline` : `floats ${Math.round(o.bounds.yMin)} units above the baseline`);
    if (CAP_TOP.test(c) && Math.abs(o.bounds.yMax - spec.capHeight) > band) bad.push(`top is at ${Math.round(o.bounds.yMax)}, the cap height is ${spec.capHeight}`);
    if (X_HEIGHT_TOP.test(c) && Math.abs(o.bounds.yMax - spec.xHeight) > band) bad.push(`top is at ${Math.round(o.bounds.yMax)}, the x-height is ${spec.xHeight}`);
    if (o.bounds.xMin < -spec.unitsPerEm * 0.05 || o.bounds.xMax > o.advance + spec.unitsPerEm * 0.05) bad.push('reaches outside its advance width, so it will touch its neighbours');
    if (bad.length) out.push({ check: 'font-off-metrics', severity: 'warning', message: `${label(o)} ${bad.join('; ')} (overshoot allowed: ${spec.overshoot}).` });
  }

  // Stems: the leftmost run a quarter and three quarters up, for letters with a vertical stem.
  const stems: Array<{ o: GlyphOutline; w: number }> = [];
  for (const ch of STEM_CAPS) {
    const o = byChar.get(ch);
    if (!o?.polys.length) continue;
    const a = stemAt(o, spec.capHeight * 0.25);
    const b = stemAt(o, spec.capHeight * 0.75);
    const w = a !== undefined && b !== undefined ? Math.min(a, b) : (a ?? b);
    if (w !== undefined) stems.push({ o, w });
  }
  for (const ch of STEM_LOWER) {
    const o = byChar.get(ch);
    if (!o?.polys.length) continue;
    const w = stemAt(o, spec.xHeight * 0.3);
    if (w !== undefined) stems.push({ o, w: w });
  }
  if (stems.length >= 3) {
    const m = median(stems.map((s) => s.w));
    for (const s of stems) if (Math.abs(s.w - m) > m * STEM_TOLERANCE) out.push({ check: 'font-stem-mismatch', severity: 'warning', message: `${label(s.o)} has a ${Math.round(s.w)}-unit stem; the set's typical stem is ${Math.round(m)}. Make it ${Math.round(m)} so the weight looks even.` });
  }

  // Small sizes: a gap or counter under one pixel at 16 px closes up.
  const px = spec.unitsPerEm / SMALL_FONT_PX;
  for (const o of outlines) {
    const c = charOf(o);
    if (!c || !o.polys.length || !o.bounds) continue;
    const top = o.bounds.yMax;
    let narrow: number | undefined;
    for (const share of [0.2, 0.35, 0.5, 0.65, 0.8]) {
      const runs = runsAt(o.polys, o.bounds.yMin + (top - o.bounds.yMin) * share);
      for (let i = 0; i + 1 < runs.length; i++) {
        const gap = runs[i + 1]![0] - runs[i]![1];
        if (gap > 0 && gap < px * 0.8) narrow = Math.min(narrow ?? Infinity, gap);
      }
    }
    if (narrow !== undefined) out.push({ check: 'font-small-size', severity: 'info', message: `${label(o)} has a ${Math.round(narrow)}-unit gap, under a pixel at ${SMALL_FONT_PX} px, so it fills in at small sizes. Fine for a headline-only font; open it up if it will be used small.` });
  }

  // Spacing: straight sides together, round sides together.
  const sideGroup = (chars: string, side: 'l' | 'r'): Array<{ o: GlyphOutline; sb: number }> =>
    [...chars].map((ch) => byChar.get(ch)).filter((o): o is GlyphOutline => !!o?.bounds).map((o) => ({ o, sb: side === 'l' ? o.bounds!.xMin : o.advance - o.bounds!.xMax }));
  const checkGroup = (rows: Array<{ o: GlyphOutline; sb: number }>, side: string, kind: string): void => {
    if (rows.length < 3) return;
    const m = median(rows.map((r) => r.sb));
    const tol = Math.max(m * SPACING_TOLERANCE, spec.unitsPerEm * 0.01);
    for (const r of rows) if (Math.abs(r.sb - m) > tol) out.push({ check: 'font-spacing', severity: 'warning', message: `${label(r.o)} has a ${Math.round(r.sb)}-unit ${side} side bearing; other ${kind} sides have about ${Math.round(m)}. Set it to ${Math.round(m)} (move the drawing or change the viewBox width).` });
  };
  checkGroup(sideGroup(LEFT_STRAIGHT, 'l'), 'left', 'straight');
  checkGroup(sideGroup(RIGHT_STRAIGHT, 'r'), 'right', 'straight');
  checkGroup([...sideGroup(ROUND, 'l')], 'left', 'round');

  // Kerning suggestions for common pairs that aren't kerned yet.
  const kerned = new Set(Object.keys(input.kerning).map((k) => k.replace(/\s+/g, '')));
  for (const [pair, value] of Object.entries(suggestKerning(spec, outlines))) {
    if (kerned.has(pair.replace(/\s+/g, ''))) continue;
    out.push({ check: 'font-kerning-pair', severity: 'info', message: `"${pair.replace(' ', '')}" sets with a wider gap than the rest; try kerning ${value} ("${pair}": ${value} in font.json).` });
  }
  return out;
}

/** The mean horizontal gap between two glyphs set side by side, over their shared height. */
function pairGap(a: GlyphOutline, b: GlyphOutline, top: number): number | undefined {
  return pairGaps(a, b, top)?.score;
}

function pairGaps(a: GlyphOutline, b: GlyphOutline, top: number): { score: number; min: number } | undefined {
  const gaps: number[] = [];
  for (let i = 1; i < 12; i++) {
    const y = (top * i) / 12;
    const ea = edgesAt(a, y);
    const eb = edgesAt(b, y);
    if (!ea || !eb) continue;
    gaps.push(a.advance - ea[1] + eb[0]);
  }
  if (gaps.length < 3) return undefined;
  // The closest point matters most: weight the mean towards it.
  const min = Math.min(...gaps);
  const mean = gaps.reduce((s, g) => s + g, 0) / gaps.length;
  return { score: (min + mean) / 2, min };
}

/** Kerning for common pairs whose gap is much wider than "HH"'s, as font.json entries ("A V": -60). */
export function suggestKerning(spec: FontSpec, outlines: GlyphOutline[]): Record<string, number> {
  const byChar = new Map<string, GlyphOutline>();
  for (const o of outlines) {
    const c = charOf(o);
    if (c && o.polys.length) byChar.set(c, o);
  }
  const ref = byChar.get('H') ?? byChar.get('I') ?? byChar.get('N');
  if (!ref) return {};
  const typical = pairGap(ref, ref, spec.capHeight);
  if (!typical || typical <= 0) return {};
  const out: Record<string, number> = {};
  for (const pair of KERN_PAIRS) {
    const [l, r] = [...pair];
    const a = byChar.get(l!);
    const b = byChar.get(r!);
    if (!a || !b) continue;
    const top = /[a-z]/.test(pair) ? spec.xHeight : spec.capHeight;
    const measured = pairGaps(a, b, top);
    if (!measured) continue;
    const raw = measured.score;
    // Kerning already in font.json counts (keys by character or glyph name).
    const name = (c: string): string => glyphNameForCode(c.codePointAt(0)!);
    const kern = spec.kerning[`${l} ${r}`] ?? spec.kerning[`${name(l!)} ${name(r!)}`] ?? 0;
    const g = raw + kern;
    if (g <= typical * (1 + KERN_GAP_SHARE)) continue;
    // Enough to bring the gap near the typical one, so one round of suggestions settles.
    // Never closer than half the typical gap at the nearest point.
    const floor = -Math.floor((measured.min - typical * 0.5) / 10) * 10;
    const value = Math.max(floor, kern - Math.round((g - typical * 1.1) / 10) * 10);
    if (value <= kern - 10) out[`${l} ${r}`] = value;
  }
  return out;
}

/**
 * In a design: text set in a kit-built font (a stylesheet starting with the
 * kit's font.css marker) that uses characters outside the font's
 * unicode-range. Runs in the page; returns [{ family, chars, selector, text }].
 */
export const FONT_FALLBACK_SCRIPT = String.raw`(() => {
  const fonts = [];
  for (const sheet of [...document.styleSheets]) {
    let rules;
    try { rules = sheet.cssRules; } catch { continue; }
    const owner = sheet.ownerNode;
    const text = owner && owner.textContent ? owner.textContent : '';
    const fromKit = (sheet.href && /font\.css(\?|$)/.test(sheet.href)) || text.includes('feima-design-font');
    for (const r of [...rules]) {
      if (r.type !== 5) continue;
      const fam = (r.style.getPropertyValue('font-family') || '').replace(/["']/g, '').trim();
      const range = r.style.getPropertyValue('unicode-range') || '';
      const src = r.style.getPropertyValue('src') || '';
      if (!fam || !range || !(fromKit || /feima-design-font/.test(src))) continue;
      const spans = [];
      for (const part of range.split(',')) {
        const m = /U\+([0-9A-F]+)(?:-([0-9A-F]+))?/i.exec(part.trim());
        if (m) spans.push([parseInt(m[1], 16), parseInt(m[2] || m[1], 16)]);
      }
      fonts.push({ fam: fam.toLowerCase(), name: fam, spans });
    }
  }
  if (!fonts.length) return [];
  const out = [];
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const t = n.nodeValue || '';
    if (!t.trim()) continue;
    const el = n.parentElement;
    if (!el) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const first = (cs.fontFamily.split(',')[0] || '').replace(/["']/g, '').trim().toLowerCase();
    const f = fonts.find((x) => x.fam === first);
    if (!f) continue;
    const shown = cs.textTransform === 'uppercase' ? t.toUpperCase() : cs.textTransform === 'lowercase' ? t.toLowerCase() : t;
    const bad = new Set();
    for (const ch of shown) {
      const c = ch.codePointAt(0);
      if (c <= 32) continue;
      if (!f.spans.some(([a, b]) => c >= a && c <= b)) bad.add(ch);
    }
    if (!bad.size) continue;
    const key = f.name + [...bad].join('');
    if (seen.has(key)) continue;
    seen.add(key);
    const sel = el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : '');
    out.push({ family: f.name, chars: [...bad].join(''), selector: sel, text: t.trim().slice(0, 40) });
  }
  return out.slice(0, 8);
})()`;

export function fontFallbackFindings(rows: Array<{ family: string; chars: string; selector: string; text: string }>): Finding[] {
  return rows.map((r) => ({
    check: 'font-fallback-text',
    severity: 'warning' as const,
    selector: r.selector,
    message: `"${r.text}" is set in ${r.family}, which has no ${[...r.chars].map((c) => `"${c}"`).join(', ')}, so ${r.chars.length === 1 ? 'that character shows' : 'those characters show'} in the fallback font. Use characters the font has (for a capitals-only font, text-transform: uppercase), or add the glyphs and build again.`,
  }));
}
