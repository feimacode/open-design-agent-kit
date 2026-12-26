import { promises as fs } from 'node:fs';
import * as path from 'node:path';

/**
 * The public gallery's address and switch (openspec link-public-gallery):
 * `<assetsRoot>/gallery-site.json`, copied from packages/content/local/. The
 * shape check mirrors packages/content/scripts/gallerySite.mjs.
 */
export interface GallerySite {
  url: string;
  live: boolean;
}

export const GALLERY_SITE_FILE = 'gallery-site.json';

/** The gallery's settings, or undefined when the file is absent or invalid (no links then). */
export async function loadGallerySite(assetsRoot: string): Promise<GallerySite | undefined> {
  try {
    const raw = JSON.parse(await fs.readFile(path.join(assetsRoot, GALLERY_SITE_FILE), 'utf8')) as Partial<GallerySite>;
    if (typeof raw.url !== 'string' || !/^https:\/\/[^/]+\/(.*\/)?$/.test(raw.url) || typeof raw.live !== 'boolean') return undefined;
    return { url: raw.url, live: raw.live };
  } catch {
    return undefined;
  }
}

/** A hub's URL, filtered by a free-text query through the hub's #q= hash. */
export function galleryHubUrl(site: GallerySite, hub: 'examples' | 'design-systems', query?: string): string {
  const q = query?.trim();
  return `${site.url}${hub}/${q ? `#q=${encodeURIComponent(q)}` : ''}`;
}

/** Only bundled design systems have a gallery page; the live site builds every one of them. */
export function hasGalleryPage(designSystem: { source: string }): boolean {
  return designSystem.source === 'built-in';
}

export function galleryDesignSystemUrl(site: GallerySite, id: string): string {
  return `${site.url}design-systems/${encodeURIComponent(id)}/`;
}

export function galleryExampleUrl(site: GallerySite, slug: string): string {
  return `${site.url}examples/${encodeURIComponent(slug)}/`;
}

/** Upstream examples without a display name are named by their folder: "magazine-poster" reads as "Magazine poster". */
export function exampleTitle(name: string, slug: string): string {
  if (name !== slug) return name;
  const words = slug.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** At most this many systems side by side on the compare page (openspec add-gallery-compare). */
export const GALLERY_COMPARE_MAX = 4;

/** The compare page for up to four bundled systems; undefined with fewer than two distinct ids. */
export function galleryCompareUrl(site: GallerySite, ids: readonly string[]): string | undefined {
  const unique = [...new Set(ids.map((id) => id.trim()).filter(Boolean))].slice(0, GALLERY_COMPARE_MAX);
  if (unique.length < 2) return undefined;
  return `${site.url}design-systems/compare/#ids=${unique.map(encodeURIComponent).join(',')}`;
}

/**
 * A list tool's payload with the matching gallery hub (openspec link-gallery-in-every-host).
 * Without a live gallery the payload is returned unchanged. An array is wrapped as
 * `{ [key]: array, gallery }`; an object gains `gallery` unless it reports an error.
 */
export function withGalleryHub(payload: unknown, site: GallerySite | undefined, hub: 'examples' | 'design-systems', key: string, query?: string): unknown {
  if (!site) return payload;
  const gallery = { url: galleryHubUrl(site, hub, query) };
  if (Array.isArray(payload)) return { [key]: payload, gallery };
  if (payload && typeof payload === 'object' && !('error' in payload)) return { ...(payload as Record<string, unknown>), gallery };
  return payload;
}

/**
 * A recommendation with each bundled system's gallery page and, for two or more of them,
 * one compare link (openspec link-gallery-in-every-host, add-gallery-compare).
 * `isBuiltIn` says which ids have a gallery page.
 */
export function withGalleryPages<R extends { recommendations: Array<{ id: string }> }>(
  result: R,
  site: GallerySite | undefined,
  isBuiltIn: (id: string) => boolean,
): R & { compareUrl?: string } {
  if (!site) return result;
  const recommendations = result.recommendations.map((r) => (isBuiltIn(r.id) ? { ...r, galleryUrl: galleryDesignSystemUrl(site, r.id) } : r));
  const compareUrl = galleryCompareUrl(site, result.recommendations.filter((r) => isBuiltIn(r.id)).map((r) => r.id));
  return { ...result, recommendations, ...(compareUrl ? { compareUrl } : {}) };
}
