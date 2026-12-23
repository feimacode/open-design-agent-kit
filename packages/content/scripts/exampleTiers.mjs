// Gallery tiers for remixable examples (openspec add-example-gallery-tiers):
// local/example-tiers.json, copied to the assets root. Mirrors
// packages/core/src/content/exampleTiers.ts for the build scripts (gallery,
// remixable-examples reference), which have no TS step, and checks the file
// and the featured examples' scorecard rows at content sync.
import { promises as fs } from 'node:fs';
import path from 'node:path';

export const EXAMPLE_TIERS_FILE = 'example-tiers.json';
export const EXAMPLE_SCORECARD_FILE = 'example-scorecard.json';
export const GALLERY_TIERS = ['featured', 'listed', 'hidden'];

async function read(p) {
  try {
    return await fs.readFile(p, 'utf8');
  } catch {
    return undefined;
  }
}

/** The file's entries as [id, { tier?, reason?, replaces }], `$` keys left out. Throws on malformed JSON or a non-object. */
export function parseExampleTiers(raw) {
  const json = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw new Error('must be an object of example id → { tier, reason, replaces }');
  const out = new Map();
  for (const [id, value] of Object.entries(json)) {
    if (id.startsWith('$')) continue;
    const v = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    out.set(id, {
      tier: GALLERY_TIERS.includes(v.tier) ? v.tier : undefined,
      rawTier: v.tier,
      reason: typeof v.reason === 'string' && v.reason.trim() ? v.reason.trim() : undefined,
      replaces: Array.isArray(v.replaces) ? v.replaces.filter((r) => typeof r === 'string') : [],
      rawReplaces: v.replaces,
      isObject: v === value,
    });
  }
  return out;
}

/** id → { tier, reason?, order? } for every example the file names or a replacement hides. Same rules as core. */
export function resolveExampleTiers(entries) {
  const out = new Map();
  let order = 0;
  for (const [id, e] of entries) {
    if (!e.tier) continue;
    out.set(id, { tier: e.tier, reason: e.reason, ...(e.tier === 'featured' ? { order: order++ } : {}) });
  }
  for (const [id, e] of entries) {
    if ((e.tier ?? 'listed') === 'hidden') continue;
    for (const replaced of e.replaces) {
      if (replaced === id || entries.get(replaced)?.tier) continue;
      if (!out.has(replaced)) out.set(replaced, { tier: 'hidden', reason: `Replaced by ${id}.` });
    }
  }
  return out;
}

/** The resolved tiers from `<assetsRoot>/example-tiers.json`; empty when absent. */
export async function loadExampleTiers(assetsRoot) {
  const raw = await read(path.join(assetsRoot, EXAMPLE_TIERS_FILE));
  if (raw === undefined) return new Map();
  return resolveExampleTiers(parseExampleTiers(raw));
}

/** Featured first (file order), hidden left out, everything else in its given order. `idOf` maps an item to its example directory id. */
export function applyTierOrder(items, tiers, idOf) {
  const featured = [];
  const rest = [];
  for (const item of items) {
    const t = tiers.get(idOf(item));
    if (t?.tier === 'hidden') continue;
    (t?.tier === 'featured' ? featured : rest).push(item);
  }
  featured.sort((a, b) => tiers.get(idOf(a)).order - tiers.get(idOf(b)).order);
  return [...featured, ...rest];
}

/**
 * Problems with `<assetsRoot>/example-tiers.json` (empty when fine or absent):
 * unknown ids, unknown `replaces`, bad tier values, hidden without a reason,
 * and featured examples the scorecard doesn't show as free of errors.
 */
export async function checkExampleTiers(assetsRoot, scorecardPath) {
  const raw = await read(path.join(assetsRoot, EXAMPLE_TIERS_FILE));
  if (raw === undefined) return [];
  let entries;
  try {
    entries = parseExampleTiers(raw);
  } catch (err) {
    return [`${EXAMPLE_TIERS_FILE}: ${err.message}`];
  }
  const dir = path.join(assetsRoot, 'examples');
  const known = new Set();
  try {
    for (const e of await fs.readdir(dir, { withFileTypes: true })) if (e.isDirectory()) known.add(e.name);
  } catch {
    // No examples folder: every id below is unknown.
  }
  const problems = [];
  for (const [id, e] of entries) {
    const where = `${EXAMPLE_TIERS_FILE} ${id}`;
    if (!e.isObject) {
      problems.push(`${where}: must be an object`);
      continue;
    }
    if (!known.has(id)) problems.push(`${where}: unknown example id`);
    if (e.rawTier !== undefined && !e.tier) problems.push(`${where}: tier must be one of ${GALLERY_TIERS.join(', ')}`);
    if (e.rawReplaces !== undefined && (!Array.isArray(e.rawReplaces) || e.replaces.length !== e.rawReplaces.length)) problems.push(`${where}: replaces must be a list of example ids`);
    for (const r of e.replaces) {
      if (r === id) problems.push(`${where}: replaces itself`);
      else if (!known.has(r)) problems.push(`${where}: replaces unknown example "${r}"`);
    }
    if (e.tier === 'hidden' && !e.reason) problems.push(`${where}: a hidden example needs a reason`);
  }
  const resolved = resolveExampleTiers(entries);
  const featured = [...resolved].filter(([, t]) => t.tier === 'featured').map(([id]) => id);
  if (featured.length > 0 && scorecardPath) {
    const card = await read(scorecardPath);
    let rows = {};
    try {
      rows = card === undefined ? {} : JSON.parse(card).examples ?? {};
    } catch {
      problems.push(`${path.basename(scorecardPath)}: malformed JSON`);
    }
    for (const id of featured) {
      const row = rows[id];
      if (!row) problems.push(`${id}: featured but missing from ${path.basename(scorecardPath)} (run npm run check:examples -- --only ${id} --write)`);
      else if (!row.ok || row.errors > 0) problems.push(`${id}: featured but has ${row.ok ? `${row.errors} check error(s)` : 'a failed check run'} in ${path.basename(scorecardPath)}`);
    }
  }
  return problems;
}
