// Gallery tiers for remixable examples (openspec add-example-gallery-tiers):
// `<assetsRoot>/example-tiers.json`, copied from packages/content/local/ so
// upstream examples stay unedited. Every listing leaves hidden examples out
// and shows featured ones first, in the file's order; hidden examples still
// remix by id. packages/content/scripts/exampleTiers.mjs mirrors this for the
// build scripts, which have no TS step.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

export const EXAMPLE_TIERS_FILE = 'example-tiers.json';
export const GALLERY_TIERS = ['featured', 'listed', 'hidden'] as const;
export type GalleryTier = (typeof GALLERY_TIERS)[number];

export interface ExampleTierEntry {
  tier?: GalleryTier;
  reason?: string;
  replaces: string[];
}

export interface ResolvedExampleTier {
  tier: GalleryTier;
  /** Why it is hidden or featured: the file's reason, or "Replaced by <id>." for an automatic hide. */
  reason?: string;
  /** Position among featured examples, in file order (featured only). */
  order?: number;
}

function isTier(value: unknown): value is GalleryTier {
  return typeof value === 'string' && (GALLERY_TIERS as readonly string[]).includes(value);
}

/** The file's entries, `$`-prefixed keys (comments) left out. Malformed values are dropped; the content check reports them. */
export function parseExampleTiers(raw: unknown): Map<string, ExampleTierEntry> {
  const out = new Map<string, ExampleTierEntry>();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (id.startsWith('$') || !value || typeof value !== 'object' || Array.isArray(value)) continue;
    const v = value as Record<string, unknown>;
    out.set(id, {
      tier: isTier(v.tier) ? v.tier : undefined,
      reason: typeof v.reason === 'string' && v.reason.trim() ? v.reason.trim() : undefined,
      replaces: Array.isArray(v.replaces) ? v.replaces.filter((r): r is string => typeof r === 'string') : [],
    });
  }
  return out;
}

/**
 * Each named example's tier. An example with no explicit tier is listed; an
 * example a listed or featured one `replaces` is hidden, unless the file gives
 * it a tier of its own (an explicit tier always wins). Hiding the replacement
 * brings the original back.
 */
export function resolveExampleTiers(entries: Map<string, ExampleTierEntry>): Map<string, ResolvedExampleTier> {
  const out = new Map<string, ResolvedExampleTier>();
  let order = 0;
  for (const [id, entry] of entries) {
    if (!entry.tier) continue;
    out.set(id, { tier: entry.tier, reason: entry.reason, ...(entry.tier === 'featured' ? { order: order++ } : {}) });
  }
  for (const [id, entry] of entries) {
    const tier = entry.tier ?? 'listed';
    if (tier === 'hidden') continue;
    for (const replaced of entry.replaces) {
      if (replaced === id || entries.get(replaced)?.tier) continue;
      if (!out.has(replaced)) out.set(replaced, { tier: 'hidden', reason: `Replaced by ${id}.` });
    }
  }
  return out;
}

/** The resolved tiers from `<assetsRoot>/example-tiers.json`; empty when absent or malformed. */
export async function loadExampleTiers(assetsRoot: string): Promise<Map<string, ResolvedExampleTier>> {
  try {
    return resolveExampleTiers(parseExampleTiers(JSON.parse(await fs.readFile(path.join(assetsRoot, EXAMPLE_TIERS_FILE), 'utf8'))));
  } catch {
    return new Map();
  }
}
