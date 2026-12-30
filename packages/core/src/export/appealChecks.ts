// The measurable parts of visual appeal (openspec add-gallery-grade-bar):
// value-range (a clear light and a clear dark), palette-harmony (colours from
// the design system's hues) and missing-imagery (a picture that carries a
// visual design). All three are taste warnings and honour data-od-allow.
import { PNG } from 'pngjs';
import type { Page } from 'puppeteer-core';
import type { Finding } from '../poster/preflight';

/**
 * value-range: warn when the 2nd to 98th percentile of L* spans less than this. Tuned on the
 * 199 examples' first screens (23 December 2026): 5th to 95th flagged 118, most of them clean
 * light pages whose dark type covers under 5% of the pixels; 2nd to 98th at 45 flags 76, the
 * washed-out text-only pages and the all-dark dashboards.
 */
export const VALUE_RANGE_MIN_SPAN = 45;
export const VALUE_RANGE_LOW = 0.02;
export const VALUE_RANGE_HIGH = 0.98;
/** palette-harmony: a colour this many degrees of hue from every design-system hue is off-palette. */
export const PALETTE_HUE_TOLERANCE = 20;
/** palette-harmony: colours below this chroma (CIE LCh) count as neutrals. */
export const PALETTE_NEUTRAL_CHROMA = 10;
/** palette-harmony: only colours covering at least this share of the first screen or card. */
export const PALETTE_MIN_AREA = 0.02;
/** missing-imagery: a visual design's pictures cover at least this share of the first screen or card. */
export const IMAGERY_MIN_AREA = 0.15;

export { APPEAL_CHECK_CODES as APPEAL_CHECKS } from '../poster/preflight';

/** Kinds that should carry a picture: posters, social posts, landing pages and prototypes, menus. Not decks, documents or dashboards. */
const VISUAL_KIND = /\b(poster|flyer|social|carousel|story|thumbnail|instagram|xiaohongshu|youtube|card-twitter|card-xiaohongshu|landing|homepage|waitlist|saas|web-prototype|website|marketing-page|menu)\b/i;

export function isVisualKind(kind: string | undefined, sourceSkillId: string | undefined): boolean {
  if (kind && /^(poster|social|menu|landing)$/i.test(kind)) return true;
  return !!sourceSkillId && VISUAL_KIND.test(sourceSkillId.replace(/^od:[a-z-]+:/, '').replace(/:[a-z-]+$/, ''));
}

// ── Colour maths ──────────────────────────────────────────────────────────

function lin(v: number): number {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** CIE L* (0 to 100) of an sRGB colour. */
export function lightness(r: number, g: number, b: number): number {
  const y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return y > 216 / 24389 ? 116 * Math.cbrt(y) - 16 : (24389 / 27) * y;
}

/** CIE LCh (D65) of an sRGB colour. */
export function lch(r: number, g: number, b: number): { l: number; c: number; h: number } {
  const R = lin(r);
  const G = lin(g);
  const B = lin(b);
  const f = (t: number): number => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047);
  const y = f(0.2126 * R + 0.7152 * G + 0.0722 * B);
  const z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
  const L = 116 * y - 16;
  const a = 500 * (x - y);
  const bb = 200 * (y - z);
  let h = (Math.atan2(bb, a) * 180) / Math.PI;
  if (h < 0) h += 360;
  return { l: L, c: Math.sqrt(a * a + bb * bb), h };
}

export function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/** The 2nd and 98th percentile of L* (VALUE_RANGE_LOW, VALUE_RANGE_HIGH) over a PNG, sampling every `step`th pixel in each direction. */
export function lightnessSpread(png: Buffer, step = 4): { low: number; high: number } {
  const img = PNG.sync.read(png);
  const hist = new Array<number>(101).fill(0);
  let n = 0;
  for (let y = 0; y < img.height; y += step) {
    for (let x = 0; x < img.width; x += step) {
      const i = (y * img.width + x) * 4;
      hist[Math.round(lightness(img.data[i], img.data[i + 1], img.data[i + 2]))]++;
      n++;
    }
  }
  const at = (q: number): number => {
    let seen = 0;
    for (let l = 0; l <= 100; l++) {
      seen += hist[l];
      if (seen >= q * n) return l;
    }
    return 100;
  };
  return { low: at(VALUE_RANGE_LOW), high: at(VALUE_RANGE_HIGH) };
}

// ── In the page ───────────────────────────────────────────────────────────

interface PageColours {
  /** Painted colours by hex, with their area as a share of the region. */
  colours: Array<{ hex: string; r: number; g: number; b: number; area: number; selector: string }>;
  /** The design system's colour tokens, as sRGB. */
  tokens: Array<{ r: number; g: number; b: number }>;
  /** Share of the region covered by pictures (img, picture, video, canvas, large SVG, background images). */
  imagery: number;
  allow: { valueRange: boolean; imagery: boolean };
}

/** Runs in the page: colours, tokens and imagery within the region (the first card, or the first screen). */
function collectAppeal(cardSelector: string): PageColours {
  const card = document.querySelector(cardSelector);
  const box = card ? card.getBoundingClientRect() : { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight, width: window.innerWidth, height: window.innerHeight };
  const regionArea = Math.max(1, box.width * box.height);
  const allowedAt = (el: Element | null, code: string): boolean => {
    for (let a: Element | null = el; a; a = a.parentElement) {
      const v = a.getAttribute('data-od-allow');
      if (v && v.split(/[\s,]+/).indexOf(code) >= 0) return true;
    }
    return false;
  };
  const clipArea = (r: DOMRect): number => {
    const w = Math.min(r.right, box.right) - Math.max(r.left, box.left);
    const h = Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top);
    return w > 0 && h > 0 ? w * h : 0;
  };
  const probe = document.createElement('i');
  probe.style.display = 'none';
  document.body.appendChild(probe);
  const parse = (value: string): { r: number; g: number; b: number; a: number } | undefined => {
    const m = value.match(/rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+%?))?\)/);
    if (!m) return undefined;
    const alpha = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return { r: Math.round(+m[1]), g: Math.round(+m[2]), b: Math.round(+m[3]), a: alpha };
  };
  const resolve = (value: string): { r: number; g: number; b: number; a: number } | undefined => {
    if (!window.CSS || !window.CSS.supports('color', value)) return undefined;
    probe.style.color = '';
    probe.style.color = value;
    return parse(getComputedStyle(probe).color);
  };
  const tokens: PageColours['tokens'] = [];
  const rootStyle = getComputedStyle(document.documentElement);
  const names = new Set<string>();
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList | undefined;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules ?? [])) {
      const style = (rule as CSSStyleRule).style;
      if (!style) continue;
      for (let i = 0; i < style.length; i++) if (style[i].startsWith('--')) names.add(style[i]);
    }
  }
  for (const n of names) {
    const raw = rootStyle.getPropertyValue(n).trim();
    if (!raw || /^[\d.]+(px|rem|em|%)?$/.test(raw)) continue;
    const c = resolve(raw);
    if (c && c.a > 0.5) tokens.push({ r: c.r, g: c.g, b: c.b });
  }
  const byHex = new Map<string, PageColours['colours'][number]>();
  const hex = (c: { r: number; g: number; b: number }): string => '#' + [c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, '0')).join('');
  const describe = (el: Element): string => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/)[0] : '');
  const addColour = (c: { r: number; g: number; b: number; a: number } | undefined, area: number, el: Element): void => {
    if (!c || c.a < 0.5 || area <= 0) return;
    const key = hex(c);
    const prev = byHex.get(key);
    if (prev) prev.area += area / regionArea;
    else byHex.set(key, { hex: key, r: c.r, g: c.g, b: c.b, area: area / regionArea, selector: describe(el) });
  };
  let imagery = 0;
  const all = Array.from((card ?? document.body).querySelectorAll('*'));
  if (!card) all.unshift(document.body);
  for (const el of all) {
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) continue;
    const rect = el.getBoundingClientRect();
    const area = clipArea(rect);
    if (area <= 0) continue;
    const skipPalette = allowedAt(el, 'palette-harmony');
    if (!skipPalette) {
      addColour(parse(cs.backgroundColor), area, el);
      const hasText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 0);
      if (hasText) addColour(parse(cs.color), area * 0.25, el);
      const bw = parseFloat(cs.borderTopWidth) || 0;
      if (bw > 0 && cs.borderTopStyle !== 'none') addColour(parse(cs.borderTopColor), (rect.width + rect.height) * 2 * bw, el);
    }
    const tag = el.tagName.toLowerCase();
    const picture = tag === 'img' || tag === 'video' || tag === 'canvas' || (tag === 'svg' && rect.width >= 64 && rect.height >= 64 && !el.parentElement?.closest('svg')) || /url\(/.test(cs.backgroundImage);
    if (picture) imagery += area;
  }
  probe.remove();
  const root = document.documentElement;
  return {
    colours: [...byHex.values()],
    tokens,
    imagery: Math.min(1, imagery / regionArea),
    allow: { valueRange: allowedAt(root, 'value-range') || allowedAt(document.body, 'value-range') || (!!card && allowedAt(card, 'value-range')), imagery: allowedAt(root, 'missing-imagery') || allowedAt(document.body, 'missing-imagery') || (!!card && allowedAt(card, 'missing-imagery')) },
  };
}

/** The appeal findings from a screenshot of the region and the page's colours. Pure, for tests. */
export function appealFromMeasures(input: { spread?: { low: number; high: number }; page: PageColours; visual: boolean; where: string }): Finding[] {
  const findings: Finding[] = [];
  const { spread, page, visual, where } = input;
  if (spread && !page.allow.valueRange && spread.high - spread.low < VALUE_RANGE_MIN_SPAN) {
    const span = Math.round(spread.high - spread.low);
    const mood = spread.high < 60 ? 'all dark and muddy' : spread.low > 45 ? 'all light and washed out' : 'all mid-tones';
    findings.push({
      check: 'value-range',
      severity: 'warning',
      message: `${where} spans only ${span} points of lightness (L* ${spread.low} to ${spread.high}), so it reads ${mood}. Give it a clear light and a clear dark: a darker ground or deeper type, a brighter highlight, or more contrast in the photo.`,
    });
  }
  const dsHues = page.tokens.map((t) => lch(t.r, t.g, t.b)).filter((c) => c.c >= PALETTE_NEUTRAL_CHROMA).map((c) => c.h);
  if (dsHues.length > 0) {
    const off = page.colours
      .filter((c) => c.area >= PALETTE_MIN_AREA)
      .map((c) => ({ ...c, lch: lch(c.r, c.g, c.b) }))
      .filter((c) => c.lch.c >= PALETTE_NEUTRAL_CHROMA && dsHues.every((h) => hueDistance(h, c.lch.h) > PALETTE_HUE_TOLERANCE))
      .sort((a, b) => b.area - a.area);
    if (off.length > 0) {
      const list = off.slice(0, 3).map((c) => `${c.hex} (${Math.round(c.area * 100)}% of the area, on ${c.selector})`).join(', ');
      findings.push({
        check: 'palette-harmony',
        severity: 'warning',
        message: `${off.length === 1 ? 'A colour is' : `${off.length} colours are`} off the design system's palette: ${list}. Use the lead colour, its tints and shades, or a neutral, so the design reads as one palette.`,
        selector: off[0].selector,
      });
    }
  }
  if (visual && !page.allow.imagery && page.imagery < IMAGERY_MIN_AREA) {
    findings.push({
      check: 'missing-imagery',
      severity: 'warning',
      message: `Pictures cover ${Math.round(page.imagery * 100)}% of ${where.toLowerCase()}. A visual design needs a photo or illustration that carries it (at least ${Math.round(IMAGERY_MIN_AREA * 100)}%): add one from the brief's images or generate one, under the design system's image treatment.`,
    });
  }
  return findings;
}

/**
 * The three appeal checks on the first card, or the first screen of a page at its current viewport.
 * `visual` turns on missing-imagery (see isVisualKind).
 */
export async function appealPass(page: Page, options: { cardSelector: string; visual: boolean }): Promise<Finding[]> {
  const measures = (await page.evaluate(collectAppeal, options.cardSelector)) as PageColours;
  const card = await page.$(options.cardSelector);
  let png: Buffer | undefined;
  if (card) png = Buffer.from(await card.screenshot({ type: 'png' }));
  else png = Buffer.from(await page.screenshot({ type: 'png' }));
  const spread = png ? lightnessSpread(png) : undefined;
  return appealFromMeasures({ spread, page: measures, visual: options.visual, where: card ? 'The card' : 'The first screen' });
}
