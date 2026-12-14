// Stated other colour schemes for upstream design systems (openspec
// add-stated-dark-values). Upstream files are vendored and never edited, so a
// scheme a DESIGN.md states (GitHub's dark canvas, IBM's g100) is recorded as
// data in local/design-system-schemes.json, each value with the DESIGN.md line
// it came from, and generated as one `[data-theme="<mode>"]` block at the end
// of that system's tokens.override.css. Only reviewed entries are generated.
// The block sits after a marker, so the consistency audit's own `:root` part
// and this part can be regenerated independently.
//
// Kit-authored systems don't need this: their scheme block is written straight
// into their own tokens.css by `extract-ios-design-system.mjs --schemes --write`.

import { promises as fs } from 'node:fs';
import path from 'node:path';

export const SCHEMES_FILE = 'design-system-schemes.json';
export const TOKENS_OVERRIDE_FILE = 'tokens.override.css';
export const SCHEME_PART_MARKER = '/* scheme: generated from local/design-system-schemes.json by draft-design-system-schemes.mjs; do not edit. */';
/** Contract colour roles a scheme entry may set. */
export const SCHEME_NAMES = ['--bg', '--surface', '--fg', '--muted', '--border', '--accent', '--success', '--warn', '--danger'];
const HEX = /^#[0-9a-fA-F]{6}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

async function readOptional(file) {
  try {
    return await fs.readFile(file, 'utf8');
  } catch {
    return undefined;
  }
}

export async function readSchemes(localRoot) {
  const text = await readOptional(path.join(localRoot, SCHEMES_FILE));
  return text ? JSON.parse(text) : {};
}

export async function writeSchemes(schemes, localRoot) {
  const sorted = Object.fromEntries(Object.keys(schemes).sort().map((k) => [k, schemes[k]]));
  await fs.writeFile(path.join(localRoot, SCHEMES_FILE), JSON.stringify(sorted, null, 2) + '\n');
}

/** Problems with one entry; empty when it is well formed. */
export function validateSchemeEntry(id, entry) {
  const problems = [];
  if (!entry || typeof entry !== 'object') return [`${id}: not an object`];
  if (entry.mode !== 'dark' && entry.mode !== 'light') problems.push(`${id}: mode must be "dark" or "light"`);
  const values = entry.values ?? {};
  if (Object.keys(values).length === 0) problems.push(`${id}: no values`);
  for (const [name, value] of Object.entries(values)) {
    if (!SCHEME_NAMES.includes(name)) problems.push(`${id}: ${name} is not a contract colour role (${SCHEME_NAMES.join(', ')})`);
    if (!HEX.test(String(value))) problems.push(`${id}: ${name} must be a #rrggbb hex`);
    if (!entry.sources?.[name]) problems.push(`${id}: ${name} has no source line`);
  }
  if (entry.reviewed !== undefined && !DATE.test(String(entry.reviewed))) problems.push(`${id}: reviewed must be a YYYY-MM-DD date`);
  if (entry.reviewed === undefined && entry.status !== 'draft') problems.push(`${id}: an entry without a reviewed date must be marked "status": "draft"`);
  return problems;
}

/** The generated scheme part for a reviewed entry. */
export function schemeCss(entry) {
  const lines = SCHEME_NAMES.filter((n) => entry.values[n]).map((n) => `  ${n}: ${entry.values[n]}; /* ${String(entry.sources[n]).replace(/\*\//g, '* /')} */`);
  return `${SCHEME_PART_MARKER}\n[data-theme="${entry.mode}"] {\n${lines.join('\n')}\n}\n`;
}

/** A tokens.override.css split into the consistency audit's part and the scheme part (each undefined when absent). */
export function splitOverride(css) {
  if (css === undefined) return { root: undefined, scheme: undefined };
  const at = css.indexOf(SCHEME_PART_MARKER);
  if (at < 0) return { root: css, scheme: undefined };
  const root = css.slice(0, at).replace(/\s+$/, '');
  return { root: root && !/^:root \{\s*\}$/.test(root) ? `${root}\n` : undefined, scheme: css.slice(at) };
}

/**
 * The file for a root part and a scheme part. A scheme-only file keeps an
 * empty `:root` block, so readers that fall back to every declaration when a
 * file has no `:root` never take the scheme's values as light ones.
 */
export function joinOverride(root, scheme) {
  if (!scheme) return root;
  return `${root ? root.replace(/\s+$/, '') : ':root {}'}\n\n${scheme}`;
}

/** Whether a vendored tokens.css declares its own block for `mode`. */
export function declaresScheme(css, mode) {
  const text = (css ?? '').replace(/\/\*[\s\S]*?\*\//g, '');
  return new RegExp(`prefers-color-scheme\\s*:\\s*${mode}|\\.${mode}\\b|data-(?:mode|theme|color-scheme)\\s*=\\s*["']?${mode}\\b`, 'i').test(text);
}

/** Problems with a tokens.override.css's scheme part: at most one block, contract colour roles only. */
export function schemePartProblems(id, css) {
  const { scheme } = splitOverride(css);
  if (!scheme) return [];
  const blocks = [...scheme.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const problems = [];
  if (blocks.length !== 1) problems.push(`${id} (${TOKENS_OVERRIDE_FILE} scheme part must hold exactly one block, has ${blocks.length})`);
  for (const [, , body] of blocks) {
    for (const d of body.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)) if (!SCHEME_NAMES.includes(d[1])) problems.push(`${id} (${TOKENS_OVERRIDE_FILE} scheme part sets ${d[1]}, not a contract colour role)`);
  }
  return problems;
}

/** Upstream (vendored, unmarked) design system ids. */
async function upstreamIds(assetsRoot, marker) {
  const dir = path.join(assetsRoot, 'design-systems');
  const out = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    if ((await readOptional(path.join(dir, e.name, marker))) !== undefined) continue;
    if ((await readOptional(path.join(dir, e.name, 'DESIGN.md'))) === undefined) continue;
    out.push(e.name);
  }
  return out.sort();
}

/**
 * Drift for check-content-sync.mjs: bad entries, generated parts out of date
 * (`failures`), entries upstream has made redundant (`removable`), and drafts
 * still waiting for review (`drafts`, not a failure).
 */
export async function checkSchemes(assetsRoot, localRoot) {
  const schemes = await readSchemes(localRoot);
  const failures = [];
  const removable = [];
  const drafts = [];
  for (const [id, entry] of Object.entries(schemes)) {
    const problems = validateSchemeEntry(id, entry);
    if (problems.length) {
      failures.push(...problems);
      continue;
    }
    const tokensCss = await readOptional(path.join(assetsRoot, 'design-systems', id, 'tokens.css'));
    if (tokensCss === undefined) {
      failures.push(`${id}: ${SCHEMES_FILE} has an entry for a design system that isn't bundled`);
      continue;
    }
    if (entry.status === 'draft') drafts.push(id);
    if (declaresScheme(tokensCss, entry.mode)) removable.push(`${id} (upstream tokens.css now declares its own ${entry.mode} block)`);
  }
  const ids = new Set([...Object.keys(schemes), ...(await fs.readdir(path.join(localRoot, 'design-systems')).catch(() => []))]);
  for (const id of ids) {
    const current = await readOptional(path.join(localRoot, 'design-systems', id, TOKENS_OVERRIDE_FILE));
    const entry = schemes[id];
    const expected = entry && entry.reviewed && validateSchemeEntry(id, entry).length === 0 ? schemeCss(entry) : undefined;
    if ((splitOverride(current).scheme ?? undefined) !== expected) failures.push(`${id}: the scheme part of ${TOKENS_OVERRIDE_FILE} differs from ${SCHEMES_FILE}. Run \`npm run draft-design-system-schemes -- --write\` and \`npm run apply-overlay\`.`);
  }
  return { failures, removable, drafts };
}

/** Writes or removes each system's scheme part, keeping the audit's `:root` part. Returns what changed. */
export async function writeSchemeOverrides(localRoot) {
  const schemes = await readSchemes(localRoot);
  const changed = [];
  const ids = new Set([...Object.keys(schemes), ...(await fs.readdir(path.join(localRoot, 'design-systems')).catch(() => []))]);
  for (const id of [...ids].sort()) {
    const dir = path.join(localRoot, 'design-systems', id);
    const file = path.join(dir, TOKENS_OVERRIDE_FILE);
    const current = await readOptional(file);
    const entry = schemes[id];
    const scheme = entry && entry.reviewed && validateSchemeEntry(id, entry).length === 0 ? schemeCss(entry) : undefined;
    const { root } = splitOverride(current);
    const next = joinOverride(root, scheme);
    if (next === current) continue;
    if (next === undefined) {
      await fs.rm(file);
      changed.push(`removed ${id}/${TOKENS_OVERRIDE_FILE}`);
      try {
        if ((await fs.readdir(dir)).length === 0) await fs.rmdir(dir);
      } catch {}
    } else {
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(file, next);
      changed.push(`wrote ${id}/${TOKENS_OVERRIDE_FILE}`);
    }
  }
  return changed;
}

/**
 * Upstream systems whose DESIGN.md states the other scheme (`extract` gives
 * `{ mode, values, sources }` or null): `[{ id, scheme, entry }]`, where
 * `entry` is the system's current entry, if any.
 */
export async function findStatedSchemes(assetsRoot, localRoot, extract, marker) {
  const schemes = await readSchemes(localRoot);
  const out = [];
  for (const id of await upstreamIds(assetsRoot, marker)) {
    const designMd = await readOptional(path.join(assetsRoot, 'design-systems', id, 'DESIGN.md'));
    const tokensCss = await readOptional(path.join(assetsRoot, 'design-systems', id, 'tokens.css'));
    const scheme = designMd ? extract(designMd) : null;
    if (!scheme || declaresScheme(tokensCss, scheme.mode)) continue;
    out.push({ id, scheme, entry: schemes[id] });
  }
  return out;
}
