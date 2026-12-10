// Icons for designs (openspec add-logo-and-icon-designs): the bundled Lucide
// set (assets icons/lucide.json, ISC, built by content's build-icon-set.mjs)
// and a design system's own icons/ folder, returned as inline SVG with the
// stroke, cap, join and size the design system's icon tokens ask for:
//
//   --icon-set: lucide;  --icon-stroke: 1.5;  --icon-size: 24px;
//   --icon-radius: 2;    --icon-cap: round;   --icon-join: round;
//
// Host-agnostic: the MCP tool, the gateway and VS Code all call getIcons().
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { cleanSvgSource } from '../import/svgClean';

export interface IconSettings {
  set: string;
  /** Stroke width in 24-grid units. */
  stroke: number;
  cap: 'round' | 'square' | 'butt';
  join: 'round' | 'miter' | 'bevel';
  /** Rendered size in px. */
  size: number;
  /** Corner radius on rectangles that have one, in grid units. */
  radius?: number;
}

export const DEFAULT_ICON_SETTINGS: IconSettings = { set: 'lucide', stroke: 2, cap: 'round', join: 'round', size: 24 };
export const ICON_TOKENS = ['--icon-set', '--icon-stroke', '--icon-size', '--icon-radius', '--icon-cap', '--icon-join'] as const;
const MAX_ICONS = 40;
const DEFAULT_SEARCH_LIMIT = 12;

interface IconSetFile {
  set: string;
  version: string;
  license: string;
  source: string;
  grid: number;
  icons: Record<string, [string, string]>;
}

const cache = new Map<string, Promise<IconSetFile | undefined>>();

/** The bundled icon set `<assetsRoot>/icons/<set>.json`, or undefined when absent. */
export function loadIconSet(assetsRoot: string, set = 'lucide'): Promise<IconSetFile | undefined> {
  const key = path.join(assetsRoot, 'icons', `${set}.json`);
  let hit = cache.get(key);
  if (!hit) {
    hit = fs
      .readFile(key, 'utf8')
      .then((raw) => JSON.parse(raw) as IconSetFile)
      .catch(() => undefined);
    cache.set(key, hit);
  }
  return hit;
}

/** Icon settings from a design system's tokens.css (`:root` custom properties); defaults for what it doesn't say. */
export function iconSettingsFromTokens(tokensCss: string | undefined): IconSettings {
  const out: IconSettings = { ...DEFAULT_ICON_SETTINGS };
  if (!tokensCss) return out;
  const read = (name: string) => new RegExp(`${name}\\s*:\\s*([^;}{]+)`).exec(tokensCss)?.[1]?.trim().replace(/^["']|["']$/g, '');
  const set = read('--icon-set');
  if (set && /^[a-z0-9-]+$/i.test(set)) out.set = set.toLowerCase();
  const stroke = Number.parseFloat(read('--icon-stroke') ?? '');
  if (Number.isFinite(stroke) && stroke > 0 && stroke <= 4) out.stroke = stroke;
  const size = Number.parseFloat(read('--icon-size') ?? '');
  if (Number.isFinite(size) && size >= 8 && size <= 512) out.size = size;
  const radius = Number.parseFloat(read('--icon-radius') ?? '');
  if (Number.isFinite(radius) && radius >= 0 && radius <= 12) out.radius = radius;
  const cap = read('--icon-cap');
  if (cap === 'round' || cap === 'square' || cap === 'butt') out.cap = cap;
  const join = read('--icon-join');
  if (join === 'round' || join === 'miter' || join === 'bevel') out.join = join;
  return out;
}

/** Icon names for a query: exact name, then name parts, then tags; at most `limit`. */
export function searchIconSet(file: IconSetFile, query: string, limit = DEFAULT_SEARCH_LIMIT): string[] {
  const words = query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (!words.length) return [];
  const joined = words.join('-');
  const scored: Array<[string, number]> = [];
  for (const [name, [, tags]] of Object.entries(file.icons)) {
    let score = 0;
    if (name === joined) score += 100;
    const parts = name.split('-');
    const tagList = tags.split(',');
    for (const w of words) {
      if (parts.includes(w)) score += 10;
      else if (name.includes(w)) score += 4;
      if (tagList.includes(w)) score += 6;
      else if (tagList.some((t) => t.split(' ').includes(w))) score += 3;
    }
    // Shorter names first among equals: "mail" before "mail-check".
    if (score > 0) scored.push([name, score - parts.length * 0.1]);
  }
  return scored.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([n]) => n);
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/** One stroke icon as inline SVG, from inner markup on the 24 grid. */
export function renderStrokeIcon(name: string, inner: string, s: IconSettings, setName: string): string {
  let body = inner;
  if (s.radius !== undefined) body = body.replace(/(<rect\b[^>]*?\s)rx="[^"]*"/g, `$1rx="${s.radius}"`);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${s.size}" height="${s.size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
    `stroke-width="${s.stroke}" stroke-linecap="${s.cap}" stroke-linejoin="${s.join}" aria-hidden="true" focusable="false" class="icon icon-${esc(name)}" data-icon="${esc(setName)}:${esc(name)}">${body}</svg>`
  );
}

/** A design system's own icon, as drawn: cleaned, sized, aria-hidden. */
export function renderOwnIcon(name: string, svg: string, size: number, setName: string): string {
  const cleaned = cleanSvgSource(svg).svg;
  return cleaned.replace(/<svg\b([^>]*)>/i, (_m, attrs: string) => {
    const kept = attrs.replace(/\s(width|height|aria-hidden|focusable|class|data-icon)="[^"]*"/gi, '');
    return `<svg${kept} width="${size}" height="${size}" aria-hidden="true" focusable="false" class="icon icon-${esc(name)}" data-icon="${esc(setName)}:${esc(name)}">`;
  });
}

export interface GetIconsInput {
  names?: string[];
  search?: string;
  size?: number;
  /** Explicit stroke width, over the design system's. */
  stroke?: number;
}

export interface IconResult {
  name: string;
  /** Where it came from: the design system's icons/ folder, or the bundled set. */
  source: 'design-system' | string;
  svg: string;
}

export interface GetIconsResult {
  icons: IconResult[];
  missing: string[];
  /** For a search: the names that matched, in order (their markup is in icons). */
  matches?: string[];
  settings: IconSettings;
  designSystemId?: string;
  notes: string[];
}

/**
 * Icons by name or search. A design system's icons/ folder (ownIconsDir) is used first; then the bundled set.
 * tokensCss gives the settings (--icon-*). Throws on bad input.
 */
export async function getIcons(options: { assetsRoot: string; input: GetIconsInput; tokensCss?: string; ownIconsDir?: string; designSystemId?: string }): Promise<GetIconsResult> {
  const { input } = options;
  const names = input.names?.map((n) => String(n).trim().toLowerCase().replace(/\.svg$/, '').replace(/[\s_]+/g, '-')).filter(Boolean) ?? [];
  if (!names.length && !input.search?.trim()) throw new Error('Pass names (icon names such as "search", "arrow-right") or search (words such as "shopping cart").');
  if (names.length > MAX_ICONS) throw new Error(`Ask for at most ${MAX_ICONS} icons at a time.`);
  const settings = iconSettingsFromTokens(options.tokensCss);
  if (input.size !== undefined) {
    if (!(Number.isFinite(input.size) && input.size >= 8 && input.size <= 512)) throw new Error('size must be between 8 and 512 px.');
    settings.size = input.size;
  }
  if (input.stroke !== undefined) {
    if (!(Number.isFinite(input.stroke) && input.stroke > 0 && input.stroke <= 4)) throw new Error('stroke must be between 0 and 4 grid units.');
    settings.stroke = input.stroke;
  }
  const notes: string[] = [];
  const own = new Map<string, string>();
  if (options.ownIconsDir) {
    for (const file of await fs.readdir(options.ownIconsDir).catch(() => [] as string[])) {
      if (/\.svg$/i.test(file)) own.set(file.replace(/\.svg$/i, '').toLowerCase(), path.join(options.ownIconsDir, file));
    }
  }
  let bundled = await loadIconSet(options.assetsRoot, settings.set);
  if (!bundled && settings.set !== 'lucide') {
    notes.push(`The design system names the icon set "${settings.set}", which isn't bundled; Lucide was used.`);
    bundled = await loadIconSet(options.assetsRoot, 'lucide');
  }
  const setName = bundled?.set ?? 'lucide';
  let matches: string[] | undefined;
  const wanted = [...names];
  if (input.search?.trim()) {
    const ownHits = [...own.keys()].filter((n) => input.search!.toLowerCase().split(/\s+/).some((w) => w && n.includes(w)));
    matches = [...ownHits, ...(bundled ? searchIconSet(bundled, input.search, DEFAULT_SEARCH_LIMIT) : [])].filter((n, i, a) => a.indexOf(n) === i).slice(0, DEFAULT_SEARCH_LIMIT);
    for (const m of matches) if (!wanted.includes(m)) wanted.push(m);
  }
  const icons: IconResult[] = [];
  const missing: string[] = [];
  for (const name of wanted) {
    const ownFile = own.get(name);
    if (ownFile) {
      const svg = await fs.readFile(ownFile, 'utf8').catch(() => undefined);
      if (svg) {
        icons.push({ name, source: 'design-system', svg: renderOwnIcon(name, svg, settings.size, 'own') });
        continue;
      }
    }
    const entry = bundled?.icons[name];
    if (entry) icons.push({ name, source: setName, svg: renderStrokeIcon(name, entry[0], settings, setName) });
    else missing.push(name);
  }
  if (missing.length && bundled) {
    const near = missing.flatMap((m) => searchIconSet(bundled!, m.replace(/-/g, ' '), 3)).filter((n, i, a) => a.indexOf(n) === i).slice(0, 8);
    if (near.length) notes.push(`Not found: ${missing.join(', ')}. Close names: ${near.join(', ')}.`);
  }
  if (!bundled) notes.push('The bundled icon set is missing from this install.');
  return { icons, missing, matches, settings, designSystemId: options.designSystemId, notes };
}

export function formatIconsResult(r: GetIconsResult): string {
  const s = r.settings;
  const lines: string[] = [];
  lines.push(`${r.icons.length} icon(s), ${s.size} px, stroke ${s.stroke}, ${s.cap} caps${r.designSystemId ? ` (from ${r.designSystemId})` : ''}. Paste the markup inline; it draws in currentColor and is aria-hidden, so give the button or link its own label (aria-label or visible text).`);
  if (r.matches) lines.push(`Matches: ${r.matches.join(', ') || 'none'}.`);
  for (const n of r.notes) lines.push(n);
  for (const i of r.icons) lines.push('', `${i.name}${i.source === 'design-system' ? ' (design system)' : ''}:`, i.svg);
  lines.push('', 'Icons: Lucide (ISC licence), https://lucide.dev.');
  return lines.join('\n');
}
