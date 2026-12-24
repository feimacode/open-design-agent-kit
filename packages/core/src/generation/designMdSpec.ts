// Reads the design tokens of a DESIGN.md written to Google's DESIGN.md spec
// (https://github.com/google-labs-code/design.md, version "alpha"): YAML front
// matter and fenced ```yaml blocks with `colors`, `typography`, `rounded`,
// `spacing`, `motion` and `components`, merged into one tree, with
// `{path.to.token}` references resolved. The tokens are mapped onto the kit's
// token contract through a fixed name table (openspec read-design-md-spec).
//
// The same tables drive `designMdFrontMatter` (workspace/projectContext.ts), so
// a file the kit writes reads back to the tokens it was written from.

import matter from 'gray-matter';
import { isSafeCssValue } from './designSystemTokens';

export type DesignMdProblemCode =
  | 'design-md-yaml-invalid'
  | 'design-md-duplicate-key'
  | 'design-md-missing-reference'
  | 'design-md-bad-value';

export interface DesignMdProblem {
  code: DesignMdProblemCode;
  message: string;
  /** 1-based line in the DESIGN.md, where known. */
  line?: number;
}

export interface DesignMdComponentRecipe {
  name: string;
  /** Property → resolved value (a typography reference becomes "family size/line-height weight"). */
  props: Record<string, string>;
}

export interface DesignMdSpecTokens {
  /** True when the file has spec YAML (front matter or blocks) with at least one token group. */
  isSpec: boolean;
  name?: string;
  description?: string;
  /** Contract and `--color-<name>` tokens from top-level (mode-agnostic) values. */
  tokens: Map<string, string>;
  /** Tokens from `colors.light` / `colors.dark` groups, mapped the same way. */
  schemes: { light?: Map<string, string>; dark?: Map<string, string> };
  components: DesignMdComponentRecipe[];
  /** Colour names that aren't in the name table, kept as `--color-<name>`. */
  unmapped: string[];
  problems: DesignMdProblem[];
}

const TOKEN_GROUPS = ['colors', 'typography', 'rounded', 'spacing', 'motion', 'components'] as const;
const SPEC_KEYS = new Set<string>(['version', 'name', 'description', 'omitted', ...TOKEN_GROUPS]);

/**
 * Colour name table: contract token → spec names, first match wins. The first
 * name of each row is the one `designMdFrontMatter` writes.
 */
export const SPEC_COLOUR_NAMES: ReadonlyArray<[string, readonly string[]]> = [
  ['--accent', ['primary', 'accent', 'brand', 'brand-primary']],
  ['--accent-on', ['on-primary', 'on-accent', 'accent-on', 'primary-on']],
  ['--accent-hover', ['primary-hover', 'accent-hover']],
  ['--accent-active', ['primary-active', 'primary-press', 'primary-pressed', 'accent-active']],
  ['--bg', ['background', 'canvas', 'bg', 'page', 'surface']],
  ['--surface', ['surface', 'surface-card', 'card', 'surface-raised', 'surface-1', 'canvas-soft', 'surface-container-low', 'surface-container']],
  ['--fg', ['text', 'on-background', 'on-surface', 'ink', 'text-primary', 'foreground', 'fg']],
  ['--fg-2', ['text-secondary', 'ink-secondary', 'fg-2', 'on-surface-secondary']],
  ['--muted', ['muted', 'text-muted', 'ink-mute', 'ink-muted', 'text-tertiary', 'on-surface-variant', 'subtle']],
  ['--border', ['border', 'hairline', 'outline', 'divider', 'stroke']],
  ['--border-soft', ['border-soft', 'hairline-soft', 'outline-variant', 'divider-soft']],
  ['--success', ['success', 'positive']],
  ['--warn', ['warning', 'warn', 'caution']],
  ['--danger', ['danger', 'error', 'destructive', 'negative']],
];

/** Typography roles: spec names (first written by designMdFrontMatter) → which contract tokens they fill. */
export const SPEC_TYPE_ROLES: ReadonlyArray<{
  names: readonly string[];
  family?: string;
  size?: string;
  leading?: string;
  tracking?: string;
}> = [
  { names: ['display', 'display-xl', 'display-lg', 'display-xxl', 'h1', 'headline-xl', 'heading-xl'], family: '--font-display', size: '--text-4xl', leading: '--leading-tight', tracking: '--tracking-display' },
  { names: ['headline', 'headline-lg', 'heading-lg', 'h2', 'display-md', 'display-sm'], family: '--font-display', size: '--text-2xl', leading: '--leading-tight', tracking: '--tracking-display' },
  { names: ['title', 'title-lg', 'heading-md', 'headline-md', 'h3'], family: '--font-display', size: '--text-xl' },
  { names: ['body', 'body-md', 'body-base', 'body-regular', 'body-lg'], family: '--font-body', size: '--text-base', leading: '--leading-body' },
  { names: ['label', 'body-sm', 'label-md', 'caption', 'small'], family: '--font-body', size: '--text-sm' },
  { names: ['code', 'code-md', 'mono', 'code-sm', 'monospace'], family: '--font-mono' },
];

export const SPEC_ROUNDED_NAMES: ReadonlyArray<[string, readonly string[]]> = [
  ['--radius-sm', ['sm', 'small', 'xs']],
  ['--radius-md', ['md', 'medium', 'base', 'DEFAULT']],
  ['--radius-lg', ['lg', 'large', 'xl']],
  ['--radius-pill', ['full', 'pill', 'round']],
];

export const SPEC_SPACING_NAMES: ReadonlyArray<[string, readonly string[]]> = [
  ['--space-1', ['xs', 'xxs', '2xs']],
  ['--space-2', ['sm']],
  ['--space-4', ['md', 'base']],
  ['--space-6', ['lg']],
  ['--space-8', ['xl']],
  ['--space-12', ['xxl', '2xl', 'section']],
];

const FRONT_MATTER = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
const YAML_BLOCK = /^```ya?ml[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/gm;
const DIMENSION = /^-?\d+(?:\.\d+)?(?:px|rem|em|%)$/;

/** The DESIGN.md without its YAML front matter, for readers that treat the file as prose. */
export function designMdBody(designMd: string): string {
  const m = FRONT_MATTER.exec(designMd);
  return m ? designMd.slice(m[0].length).replace(/^\s*\n/, '') : designMd;
}

/** Whether the DESIGN.md starts with YAML front matter. */
export function hasDesignMdFrontMatter(designMd: string): boolean {
  return FRONT_MATTER.test(designMd);
}

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split('\n').length;
}

function parseYaml(yaml: string, startLine: number, problems: DesignMdProblem[]): Record<string, unknown> | undefined {
  try {
    // gray-matter's YAML engine (js-yaml, safe schema); options disable its cache.
    const data = matter(`---\n${yaml}\n---\n`, { excerpt: false }).data as unknown;
    return data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : {};
  } catch (err) {
    const mark = (err as { mark?: { line?: number } }).mark;
    const reason = (err as { reason?: string }).reason ?? (err as Error).message.split('\n')[0];
    problems.push({ code: 'design-md-yaml-invalid', message: `YAML could not be read: ${reason}`, line: mark?.line !== undefined ? startLine + mark.line : startLine });
    return undefined;
  }
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date);
}

/** Every spec YAML tree in the file, merged; a token group defined twice is a problem (the first one wins). */
function collectTree(designMd: string, problems: DesignMdProblem[]): { tree: Record<string, unknown>; found: boolean } {
  const tree: Record<string, unknown> = {};
  let found = false;
  const merge = (data: Record<string, unknown>, line: number) => {
    for (const [key, value] of Object.entries(data)) {
      if (!SPEC_KEYS.has(key)) continue;
      if (key in tree) {
        problems.push({ code: 'design-md-duplicate-key', message: `\`${key}\` is defined in more than one YAML block; the first one is used.`, line });
        continue;
      }
      tree[key] = value;
    }
  };
  const fm = FRONT_MATTER.exec(designMd);
  if (fm) {
    found = true;
    const data = parseYaml(fm[1], 2, problems);
    if (data) merge(data, 1);
  }
  const body = fm ? designMd.slice(fm[0].length) : designMd;
  const offset = fm ? lineOf(designMd, fm[0].length) - 1 : 0;
  for (const m of body.matchAll(YAML_BLOCK)) {
    const line = offset + lineOf(body, m.index ?? 0);
    const quiet: DesignMdProblem[] = [];
    const data = parseYaml(m[1], line + 1, quiet);
    // Only blocks whose top-level keys are all spec keys and include a token group are tokens; others are examples.
    if (!data) {
      if (/^\s*(colors|typography|rounded|spacing|components)\s*:/m.test(m[1])) problems.push(...quiet);
      continue;
    }
    const keys = Object.keys(data);
    if (keys.length === 0 || !keys.every((k) => SPEC_KEYS.has(k)) || !keys.some((k) => (TOKEN_GROUPS as readonly string[]).includes(k))) continue;
    found = true;
    merge(data, line);
  }
  return { tree, found };
}

/** Flatten a token group: nested maps become dot paths; a leaf is anything that isn't a plain map (or, for typography, a map with a font property). */
function flatten(group: unknown, isLeaf: (v: unknown) => boolean, prefix = '', out = new Map<string, unknown>(), depth = 0): Map<string, unknown> {
  if (!isPlainObject(group) || depth > 20) return out;
  for (const [key, value] of Object.entries(group)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (isLeaf(value)) out.set(path, value);
    else flatten(value, isLeaf, path, out, depth + 1);
  }
  return out;
}

const TYPE_PROPS = new Set(['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'fontFeature', 'fontVariation']);
const isTypeLeaf = (v: unknown) => isPlainObject(v) && Object.keys(v).some((k) => TYPE_PROPS.has(k));
const isScalar = (v: unknown) => !isPlainObject(v);

function makeResolver(tree: Record<string, unknown>, problems: DesignMdProblem[]) {
  const lookup = (path: string): unknown => {
    let node: unknown = tree;
    for (const part of path.split('.')) {
      if (!isPlainObject(node) || !(part in node)) return undefined;
      node = node[part];
    }
    return node;
  };
  const reported = new Set<string>();
  const resolve = (value: unknown, depth = 0): unknown => {
    if (typeof value !== 'string') return value;
    const whole = /^\{([A-Za-z0-9_.-]+)\}$/.exec(value.trim());
    if (whole) {
      const target = lookup(whole[1]);
      if (target === undefined || depth > 8) {
        if (!reported.has(whole[1])) {
          reported.add(whole[1]);
          problems.push({ code: 'design-md-missing-reference', message: `\`{${whole[1]}}\` doesn't name a token.` });
        }
        return undefined;
      }
      return resolve(target, depth + 1);
    }
    return value.replace(/\{([A-Za-z0-9_.-]+)\}/g, (all, path: string) => {
      const target = resolve(lookup(path), depth + 1);
      return typeof target === 'string' || typeof target === 'number' ? String(target) : all;
    });
  };
  return resolve;
}

function dimension(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value === 0 ? '0px' : `${value}px`;
  if (typeof value !== 'string') return undefined;
  const v = value.trim();
  if (v === '0') return '0px';
  return DIMENSION.test(v) ? v : undefined;
}

function unitless(value: unknown): string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value !== 'string') return undefined;
  const v = value.trim();
  return /^\d+(?:\.\d+)?$/.test(v) || DIMENSION.test(v) ? v : undefined;
}

/** A spec colour value as a CSS colour the kit can emit, or undefined. */
function colour(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const v = value.trim();
  if (!v || !isSafeCssValue(v)) return undefined;
  if (/^#[0-9a-fA-F]{3,8}$/.test(v)) return [4, 5, 7, 9].includes(v.length) ? v.toLowerCase() : undefined;
  if (/^(?:rgb|rgba|hsl|hsla|hwb|oklch|oklab|lch|lab|color-mix|color)\(.*\)$/i.test(v)) return v;
  if (/^[a-zA-Z]+$/.test(v)) return v.toLowerCase();
  return undefined;
}

const GENERIC_FAMILIES = /\b(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-sans-serif|ui-serif|ui-monospace|ui-rounded|emoji|math)\b/;

/** A spec fontFamily as a CSS font stack: a lone family gets quoted (when it has spaces) and a generic fallback. */
function fontStack(value: unknown, mono: boolean): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const v = value.trim().replace(/\s+/g, ' ');
  const parts = v.split(',').map((p) => p.trim()).filter(Boolean);
  const quoted = parts.map((p) => (/^["'].*["']$/.test(p) || !/\s/.test(p) || GENERIC_FAMILIES.test(p) ? p.replace(/^'(.*)'$/, '"$1"') : `"${p}"`));
  if (!quoted.some((p) => GENERIC_FAMILIES.test(p))) quoted.push(mono ? 'monospace' : 'sans-serif');
  const stack = quoted.join(', ');
  return isSafeCssValue(stack) ? stack : undefined;
}

function cssName(path: string): string {
  return path.replace(/\./g, '-').replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase();
}

/** Map one flat colour group onto contract tokens; unknown names become `--color-<name>`. */
function mapColours(flat: Map<string, string>, unmapped: string[] | undefined): Map<string, string> {
  const out = new Map<string, string>();
  const used = new Set<string>();
  for (const [token, names] of SPEC_COLOUR_NAMES) {
    for (const name of names) {
      const value = flat.get(name);
      if (value !== undefined) {
        out.set(token, value);
        used.add(name);
        break;
      }
    }
  }
  for (const [name, value] of flat) {
    out.set(`--color-${cssName(name)}`, value);
    if (!used.has(name) && unmapped) unmapped.push(name);
  }
  return out;
}

function typographySummary(t: Record<string, unknown>): string {
  const family = typeof t.fontFamily === 'string' ? t.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '') : undefined;
  const size = dimension(t.fontSize);
  const leading = unitless(t.lineHeight);
  const weight = t.fontWeight !== undefined ? String(t.fontWeight) : undefined;
  return [family, size && leading ? `${size}/${leading}` : size, weight].filter(Boolean).join(' ');
}

/** Read the spec tokens of a DESIGN.md. A file without spec YAML returns `isSpec: false` and empty maps. */
export function readDesignMdSpec(designMd: string): DesignMdSpecTokens {
  const problems: DesignMdProblem[] = [];
  const { tree, found } = collectTree(designMd, problems);
  const hasTokens = TOKEN_GROUPS.some((g) => isPlainObject(tree[g]));
  const result: DesignMdSpecTokens = {
    isSpec: found && hasTokens,
    name: typeof tree.name === 'string' ? tree.name : undefined,
    description: typeof tree.description === 'string' ? tree.description : undefined,
    tokens: new Map(),
    schemes: {},
    components: [],
    unmapped: [],
    problems,
  };
  if (!hasTokens) {
    // Front matter that isn't spec tokens (or doesn't parse) still counts as "this is a spec file" only when it failed to parse.
    result.isSpec = found && problems.some((p) => p.code === 'design-md-yaml-invalid');
    return result;
  }
  const resolve = makeResolver(tree, problems);
  const bad = (what: string, value: unknown) =>
    problems.push({ code: 'design-md-bad-value', message: `${what} has a value the kit can't use: ${JSON.stringify(value)?.slice(0, 80)}.` });

  // Colours: top-level, and light/dark groups as schemes.
  const colours = isPlainObject(tree.colors) ? tree.colors : {};
  const top = new Map<string, string>();
  const groups: Record<'light' | 'dark', Map<string, string>> = { light: new Map(), dark: new Map() };
  for (const [path, raw] of flatten(colours, isScalar)) {
    const value = colour(resolve(raw));
    if (value === undefined) {
      bad(`colors.${path}`, raw);
      continue;
    }
    const [head, ...rest] = path.split('.');
    if ((head === 'light' || head === 'dark') && rest.length > 0) groups[head].set(rest.join('-'), value);
    else top.set(path.replace(/\./g, '-'), value);
  }
  for (const [token, value] of mapColours(top, result.unmapped)) result.tokens.set(token, value);
  for (const mode of ['light', 'dark'] as const) {
    if (groups[mode].size > 0) result.schemes[mode] = mapColours(groups[mode], undefined);
  }
  // A file that puts surfaces and text only under light/dark: the base scheme takes the light group, else the dark one.
  const base = result.schemes.light ?? result.schemes.dark;
  if (base) for (const [token, value] of base) if (!result.tokens.has(token)) result.tokens.set(token, value);

  // Typography.
  const type = flatten(isPlainObject(tree.typography) ? tree.typography : {}, isTypeLeaf);
  const typeByName = new Map<string, Record<string, unknown>>();
  for (const [path, value] of type) {
    const resolved: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) resolved[k] = resolve(v);
    typeByName.set(path.replace(/\./g, '-'), resolved);
  }
  for (const role of SPEC_TYPE_ROLES) {
    const name = role.names.find((n) => typeByName.has(n));
    if (!name) continue;
    const t = typeByName.get(name)!;
    const set = (token: string | undefined, value: string | undefined) => {
      if (token && value !== undefined && !result.tokens.has(token)) result.tokens.set(token, value);
    };
    set(role.family, fontStack(t.fontFamily, role.family === '--font-mono'));
    set(role.size, dimension(t.fontSize));
    set(role.leading, unitless(t.lineHeight));
    if (role.tracking) {
      const tracking = dimension(t.letterSpacing);
      set(role.tracking, tracking === '0px' ? '0' : tracking);
    }
  }
  // A file with one font family for everything: display and mono fall back to what it has.
  if (!result.tokens.has('--font-display') && result.tokens.has('--font-body')) result.tokens.set('--font-display', result.tokens.get('--font-body')!);
  if (!result.tokens.has('--font-body') && result.tokens.has('--font-display')) result.tokens.set('--font-body', result.tokens.get('--font-display')!);

  // Rounded and spacing.
  const scale = (group: unknown, table: ReadonlyArray<[string, readonly string[]]>, label: string) => {
    const flat = flatten(isPlainObject(group) ? group : {}, isScalar);
    const byName = new Map<string, string>();
    for (const [path, raw] of flat) {
      const value = dimension(resolve(raw));
      if (value === undefined) {
        if (raw !== 'none' && raw !== null) bad(`${label}.${path}`, raw);
        continue;
      }
      byName.set(path.replace(/\./g, '-'), value);
    }
    for (const [token, names] of table) {
      const name = names.find((n) => byName.has(n));
      if (name) result.tokens.set(token, byName.get(name)!);
    }
  };
  scale(tree.rounded, SPEC_ROUNDED_NAMES, 'rounded');
  scale(tree.spacing, SPEC_SPACING_NAMES, 'spacing');

  // Components: resolved recipes for the brief.
  if (isPlainObject(tree.components)) {
    for (const [name, raw] of Object.entries(tree.components)) {
      if (!isPlainObject(raw)) continue;
      const props: Record<string, string> = {};
      for (const [prop, value] of Object.entries(raw)) {
        const v = resolve(value);
        if (isTypeLeaf(v)) props[prop] = typographySummary(v as Record<string, unknown>);
        else if (typeof v === 'string' || typeof v === 'number') props[prop] = String(v);
      }
      if (Object.keys(props).length > 0) result.components.push({ name, props });
    }
  }

  // Drop anything that isn't safe to emit into a <style> block.
  for (const map of [result.tokens, result.schemes.light, result.schemes.dark]) {
    if (!map) continue;
    for (const [k, v] of map) if (!isSafeCssValue(v)) map.delete(k);
  }
  return result;
}
