// Readable colour pairs and the other colour scheme (openspec add-readable-colour-pairs).
//
// Resolving a design system's tokens appends, for names still unset (or set
// but failing the bar):
//
//   --accent-on                       text on --accent, at least 4.5:1 (a failing
//                                     declared value is replaced and kept as
//                                     --accent-on-declared)
//   --success-on, --warn-on, --danger-on   text on each status fill, 4.5:1
//   --accent-text, --success-text, --warn-text, --danger-text
//                                     the colour as text (links, status words),
//                                     4.5:1 on both --bg and --surface
//
// A replaced or derived colour is the original moved in OKLCH lightness, hue
// kept, or white or near-black when either is closer to it. The vendored token
// files and schema are unchanged.
//
// The other scheme: a system's own dark (or light) block wins; otherwise the
// neutrals mirror their OKLCH lightness, the accent and status colours move
// to 3:1 against the new background, and every pair is derived again.

import { contrastRatio, deltaE2000, formatColor, oklabToRgb, parseColor, resolveColorValue, rgbToOklab } from './colorMix';

export const MIN_TEXT_CONTRAST = 4.5;
/** Fills, icons and chart marks on the background (WCAG 1.4.11). */
export const MIN_FILL_CONTRAST = 3;
export const NEAR_BLACK = '#111111';
export const WHITE = '#ffffff';

export const ON_PAIRS: ReadonlyArray<[on: string, fill: string]> = [
  ['--accent-on', '--accent'],
  ['--success-on', '--success'],
  ['--warn-on', '--warn'],
  ['--danger-on', '--danger'],
];
export const TEXT_COLOURS: ReadonlyArray<[text: string, from: string]> = [
  ['--accent-text', '--accent'],
  ['--success-text', '--success'],
  ['--warn-text', '--warn'],
  ['--danger-text', '--danger'],
];
export const COLOUR_PAIR_NAMES: readonly string[] = [...ON_PAIRS.map(([n]) => n), ...TEXT_COLOURS.map(([n]) => n)];

const DEFAULTS: Record<string, string> = {
  '--bg': '#ffffff',
  '--surface': '#ffffff',
  '--fg': '#111111',
  '--accent': '#2f6feb',
  '--success': '#16a34a',
  '--warn': '#eab308',
  '--danger': '#dc2626',
};

/** A token as an opaque literal colour, or undefined. */
export function literalColour(tokens: ReadonlyMap<string, string>, name: string): string | undefined {
  const raw = tokens.get(name);
  if (raw === undefined) return undefined;
  const value = resolveColorValue(raw, (n) => tokens.get(`--${n}`));
  const c = value ? parseColor(value) : undefined;
  return value && c && c.a >= 1 ? value : undefined;
}

const colourOr = (tokens: ReadonlyMap<string, string>, name: string): string => literalColour(tokens, name) ?? DEFAULTS[name] ?? WHITE;

type Lch = [number, number, number];

export function toLch(colour: string): Lch {
  const [L, a, b] = rgbToOklab(parseColor(colour)!);
  return [L, Math.hypot(a, b), ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360];
}

export function fromLch([L, C, h]: Lch): string {
  const H = (h * Math.PI) / 180;
  return formatColor(oklabToRgb(Math.min(1, Math.max(0, L)), C * Math.cos(H), C * Math.sin(H), 1));
}

const worst = (colour: string, backgrounds: readonly string[]): number => Math.min(...backgrounds.map((b) => contrastRatio(colour, b) ?? 0));

/** The colour's lightness stepped one way until it reaches `min` against every background, or undefined. */
function stepLightness(colour: string, backgrounds: readonly string[], min: number, direction: 1 | -1): string | undefined {
  const lch = toLch(colour);
  for (let i = 1; i <= 60; i++) {
    const L = lch[0] + direction * 0.015 * i;
    if (L < 0 || L > 1) break;
    // Chroma shrinks towards the ends so the colour stays in sRGB rather than clipping to another hue.
    const C = Math.min(lch[1], 0.4 * Math.min(L, 1 - L) + 0.02);
    const out = fromLch([L, C, lch[2]]);
    if (worst(out, backgrounds) >= min) return out;
  }
  return undefined;
}

/**
 * The closest colour to `colour` that reaches `min` contrast against every
 * background: itself if it already does, else its hue at another OKLCH
 * lightness, or white or near-black when either is closer.
 */
export function readableAgainst(colour: string, backgrounds: readonly string[], min: number = MIN_TEXT_CONTRAST): string {
  if (worst(colour, backgrounds) >= min) return colour;
  const candidates = [stepLightness(colour, backgrounds, min, -1), stepLightness(colour, backgrounds, min, 1), WHITE, NEAR_BLACK, '#000000'].filter(
    (c): c is string => c !== undefined && worst(c, backgrounds) >= min,
  );
  if (candidates.length === 0) return worst(WHITE, backgrounds) >= worst(NEAR_BLACK, backgrounds) ? WHITE : '#000000';
  return candidates.sort((a, b) => deltaE2000(a, colour) - deltaE2000(b, colour))[0];
}

/** Text for a fill with no declared partner: white or near-black, whichever reads better. */
export function textOn(fill: string, min: number = MIN_TEXT_CONTRAST): string {
  const white = contrastRatio(WHITE, fill) ?? 0;
  const black = contrastRatio(NEAR_BLACK, fill) ?? 0;
  if (white >= min && white >= black) return WHITE;
  if (black >= min) return NEAR_BLACK;
  if (white >= min) return WHITE;
  // A mid-tone fill: only pure black (or white) reaches the bar.
  return (contrastRatio('#000000', fill) ?? 0) >= white ? '#000000' : WHITE;
}

/**
 * The backgrounds a -text colour must read on: --bg and --surface, or only
 * --bg when they are on opposite sides (a black hero over white panels),
 * where no useful colour reads on both.
 */
export function textGrounds(tokens: ReadonlyMap<string, string>): string[] {
  const bg = colourOr(tokens, '--bg');
  const surface = literalColour(tokens, '--surface');
  if (!surface) return [bg];
  const light = (c: string) => toLch(c)[0] > 0.6;
  return light(bg) === light(surface) ? [bg, surface] : [bg];
}

export interface ColourPairs {
  /** Names to set, with their values (includes `--accent-on-declared` when the declared pair failed). */
  values: Map<string, string>;
  /** Declared names whose value was replaced because it failed the bar. */
  adjusted: string[];
  /** Pair names that were not declared and were derived. */
  derived: string[];
}

/** The readable pairs for a token set: derived where missing, replaced where a declared one fails. */
/** `declared` names the tokens the system set itself (not schema fallbacks); only those are reported as adjusted. */
export function deriveColourPairs(tokens: ReadonlyMap<string, string>, declared: ReadonlySet<string> = new Set(tokens.keys())): ColourPairs {
  const values = new Map<string, string>();
  const adjusted: string[] = [];
  const derived: string[] = [];
  const grounds = textGrounds(tokens);
  for (const [on, fillName] of ON_PAIRS) {
    const fill = colourOr(tokens, fillName);
    const current = literalColour(tokens, on);
    // A value that passes stays, declared or a schema fallback.
    if (current !== undefined && (contrastRatio(current, fill) ?? 0) >= MIN_TEXT_CONTRAST) continue;
    if (current !== undefined && declared.has(on)) {
      values.set(on, readableAgainst(current, [fill]));
      values.set(`${on}-declared`, tokens.get(on)!);
      adjusted.push(on);
    } else {
      values.set(on, textOn(fill));
      derived.push(on);
    }
  }
  for (const [text, from] of TEXT_COLOURS) {
    const current = literalColour(tokens, text);
    if (current !== undefined && worst(current, grounds) >= MIN_TEXT_CONTRAST) continue;
    if (current !== undefined && declared.has(text)) {
      values.set(text, readableAgainst(current, grounds));
      values.set(`${text}-declared`, tokens.get(text)!);
      adjusted.push(text);
    } else {
      values.set(text, readableAgainst(colourOr(tokens, from), grounds));
      derived.push(text);
    }
  }
  return { values, adjusted, derived };
}

// ── The other scheme ─────────────────────────────────────────────────────

export type ColourScheme = 'light' | 'dark';

/** Light when the background is light (OKLCH lightness above 0.6). */
export function schemeOf(tokens: ReadonlyMap<string, string>): ColourScheme {
  return toLch(colourOr(tokens, '--bg'))[0] > 0.6 ? 'light' : 'dark';
}

/** Neutral roles whose lightness mirrors between schemes; anything else keeps its value or is re-derived. */
export const NEUTRAL_ROLES: readonly string[] = ['--bg', '--surface', '--surface-warm', '--fg', '--fg-2', '--muted', '--meta', '--border', '--border-soft'];
/** Brand and status colours kept at 3:1 against the new background. */
export const FILL_ROLES: readonly string[] = ['--accent', '--success', '--warn', '--danger'];

function mirror(colour: string, name: string, to: ColourScheme): string {
  const [L, C, h] = toLch(colour);
  let next = 1 - L;
  // Backgrounds land clearly in the new scheme (a mid-tone base would otherwise mirror to another mid-tone);
  // dark ones aren't pure black, light ones aren't pure white.
  const ground = name === '--bg' || name.startsWith('--surface');
  if (ground && to === 'dark') next = Math.min(Math.max(next, name === '--bg' ? 0.17 : 0.22), name === '--bg' ? 0.24 : 0.3);
  if (ground && to === 'light') next = Math.max(Math.min(next, name === '--bg' ? 0.985 : 0.97), name === '--bg' ? 0.95 : 0.93);
  return fromLch([next, Math.min(C, 0.06), h]);
}

/**
 * The other scheme's colour tokens over `tokens`: neutrals mirrored in OKLCH
 * lightness, accent and status colours at 3:1 on the new background, hover
 * states and pairs derived again. Non-colour tokens are kept.
 */
export function deriveOtherSchemeTokens(tokens: ReadonlyMap<string, string>, to: ColourScheme): Map<string, string> {
  const out = new Map(tokens);
  for (const name of NEUTRAL_ROLES) {
    const c = literalColour(tokens, name);
    if (c) out.set(name, mirror(c, name, to));
  }
  const bg = colourOr(out, '--bg');
  const fg = literalColour(out, '--fg');
  if (fg) out.set('--fg', readableAgainst(fg, [bg, colourOr(out, '--surface')]));
  const muted = literalColour(out, '--muted');
  if (muted) out.set('--muted', readableAgainst(muted, [bg], MIN_TEXT_CONTRAST));
  for (const name of FILL_ROLES) {
    const c = literalColour(tokens, name);
    if (c) out.set(name, readableAgainst(c, [bg], MIN_FILL_CONTRAST));
  }
  if (tokens.has('--accent-hover')) out.set('--accent-hover', `color-mix(in oklab, var(--accent), ${to === 'dark' ? 'white' : 'black'} 10%)`);
  if (tokens.has('--accent-active')) out.set('--accent-active', `color-mix(in oklab, var(--accent), ${to === 'dark' ? 'white' : 'black'} 18%)`);
  // Pairs are derived again for the new fills: drop the old ones first.
  for (const name of COLOUR_PAIR_NAMES) {
    out.delete(name);
    out.delete(`${name}-declared`);
  }
  for (const [name, value] of deriveColourPairs(out, new Set()).values) out.set(name, value);
  return out;
}

/**
 * The other scheme from a block the system states, completed by derivation
 * (openspec add-stated-dark-values): roles the block leaves out are derived as
 * for a system with no block, then kept readable on the stated background, and
 * every pair is derived again with the block's names counted as declared.
 */
export function completeOtherSchemeTokens(tokens: ReadonlyMap<string, string>, to: ColourScheme, stated: ReadonlyMap<string, string>): Map<string, string> {
  const out = deriveOtherSchemeTokens(tokens, to);
  for (const [name, value] of stated) out.set(name, value);
  const bg = colourOr(out, '--bg');
  if (!stated.has('--fg')) {
    const fg = literalColour(out, '--fg');
    if (fg) out.set('--fg', readableAgainst(fg, [bg, colourOr(out, '--surface')]));
  }
  if (!stated.has('--muted')) {
    const muted = literalColour(out, '--muted');
    if (muted) out.set('--muted', readableAgainst(muted, [bg], MIN_TEXT_CONTRAST));
  }
  for (const name of FILL_ROLES) {
    if (stated.has(name)) continue;
    const c = literalColour(tokens, name);
    if (c) out.set(name, readableAgainst(c, [bg], MIN_FILL_CONTRAST));
  }
  for (const name of COLOUR_PAIR_NAMES) {
    if (stated.has(name)) continue;
    out.delete(name);
    out.delete(`${name}-declared`);
  }
  for (const [name, value] of deriveColourPairs(out, new Set(stated.keys())).values) out.set(name, value);
  return out;
}

/** Colour roles in a token map, for the brief and previews: `--name → literal`. */
export function colourRoles(tokens: ReadonlyMap<string, string>, names: readonly string[]): Array<[string, string]> {
  return names.map((n) => [n, literalColour(tokens, n)] as [string, string | undefined]).filter((e): e is [string, string] => e[1] !== undefined);
}
