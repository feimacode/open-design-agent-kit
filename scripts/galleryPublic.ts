// What makes the gallery site public and shareable (openspec open-public-gallery):
// the one `live` switch, link previews, the sitemap, the Report link, and which
// release first has a design. Used by build-gallery.ts.
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import type { GallerySite } from '../packages/core/src/content/gallerySite';

/** Link-preview pictures: the size social sites ask for, and the most one may weigh. */
export const OG = { width: 1200, height: 630, maxBytes: 150_000 };

export const esc = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const withSlash = (url: string): string => (url.endsWith('/') ? url : `${url}/`);

/**
 * The build's settings under gallery-site.json. While it says live, everything is built and
 * search engines may index it; `index` and `all` only add to that for a local build. A live
 * build for an address other than the file's fails, since the kit's own links use the file's.
 */
export function publicSettings(site: GallerySite | undefined, opts: { all: boolean; index: boolean; baseUrl?: string }): { all: boolean; index: boolean; baseUrl?: string } {
  const baseUrl = opts.baseUrl ?? site?.url;
  if (site?.live && withSlash(baseUrl!) !== site.url) {
    throw new Error(`The gallery is live at ${site.url} (gallery-site.json), but this build is for ${withSlash(baseUrl!)}. Set the domain in Settings > Pages, or correct "url" in packages/content/local/gallery-site.json.`);
  }
  return { all: opts.all || !!site?.live, index: opts.index || !!site?.live, ...(baseUrl ? { baseUrl: withSlash(baseUrl) } : {}) };
}

/** Where a page is on the site, for its canonical address and link preview. */
export interface PageShare {
  baseUrl?: string;
  /** The page's folder from the site root, "" for the landing page. */
  path: string;
  /** Its preview picture from the site root, when one was made. */
  image?: string;
  /** The page search engines should list instead, when this one shows the same design another way. */
  canonical?: string;
}

/** The canonical link, og:* and twitter:* tags. An address is needed for the links and the picture; without one they are left out. */
export function shareTags(title: string, description: string, share: PageShare | undefined): string {
  if (!share) return '';
  const base = share.baseUrl ? withSlash(share.baseUrl) : undefined;
  const url = base && new URL(share.path, base).href;
  const image = base && share.image ? new URL(share.image, base).href : undefined;
  const tags = [
    ...(url ? [`<link rel="canonical" href="${esc(share.canonical === undefined ? url : new URL(share.canonical, base).href)}">`, `<meta property="og:url" content="${esc(url)}">`] : []),
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Feima Design gallery">',
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    ...(image ? [`<meta property="og:image" content="${esc(image)}">`, `<meta property="og:image:width" content="${OG.width}">`, `<meta property="og:image:height" content="${OG.height}">`] : []),
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`,
  ];
  return `${tags.join('\n')}\n`;
}

/** sitemap.xml for the site's own pages (hubs and design pages), given their folders from the site root. */
export function sitemap(baseUrl: string, paths: readonly string[]): string {
  const urls = paths.map((p) => `  <url><loc>${esc(new URL(p, withSlash(baseUrl)).href)}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** A page shown inside a frame isn't a page of its own: search engines should list the design's page, not its frame. */
export function noindexFrame(html: string): string {
  const tag = '<meta name="robots" content="noindex">';
  const at = /<head(?:\s[^>]*)?>/i.exec(html) ?? /<html(?:\s[^>]*)?>/i.exec(html) ?? /^\uFEFF?\s*<!doctype[^>]*>/i.exec(html);
  if (!at) return `${tag}${html}`;
  const end = at.index + at[0].length;
  return `${html.slice(0, end)}${tag}${html.slice(end)}`;
}

/** Opens the gallery report form with the page's address filled in. */
export function reportUrl(repo: string, pageUrl: string): string {
  return `https://github.com/${repo}/issues/new?${new URLSearchParams({ template: 'gallery-report.yml', page: pageUrl })}`;
}

// ── First release ─────────────────────────────────────────────────────────

/** Stable release tags, oldest first; betas and release candidates left out. */
export function stableTags(tags: readonly string[]): string[] {
  const parts = (t: string): number[] => t.slice(1).split('.').map(Number);
  return tags
    .filter((t) => /^v\d+\.\d+\.\d+$/.test(t))
    .sort((a, b) => {
      const [x, y] = [parts(a), parts(b)];
      return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
    });
}

/** The first release that has a file: its version, `null` when none does yet, `undefined` when the releases aren't known. */
export type FirstRelease = string | null | undefined;

/** Looks up a repository path's first stable release in the git tags. A clone without tags answers `undefined` for everything. */
export function firstReleases(root: string, folder: string): (file: string) => FirstRelease {
  const git = (...args: string[]): string => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  const first = new Map<string, string>();
  let tags: string[] = [];
  try {
    tags = stableTags(git('tag', '--list', 'v*').split('\n').map((t) => t.trim()));
    for (const tag of tags) {
      for (const file of git('ls-tree', '-r', '-z', '--name-only', tag, '--', folder).split('\0')) if (file && !first.has(file)) first.set(file, tag.slice(1));
    }
  } catch {
    return () => undefined;
  }
  return (file) => (tags.length ? (first.get(file) ?? null) : undefined);
}

/** The line a design's page shows about its first release. */
export function releaseNote(first: FirstRelease): string {
  if (first === undefined) return '';
  return first ? `In Feima Design since version ${first}.` : 'New: it comes with the next Feima Design release. Until then the prompt for Feima Design may not find it.';
}

/** The branch a design's source links point to: `main` has only what was released. */
export function sourceBranch(first: FirstRelease): 'main' | 'dev' {
  return first === null ? 'dev' : 'main';
}

// ── Link-preview pictures ─────────────────────────────────────────────────

/** Saves a picture as a JPEG within OG.maxBytes, lowering the quality as needed. */
async function saveOg(image: sharp.Sharp, file: string): Promise<void> {
  const raw = await image.flatten({ background: '#ffffff' }).png().toBuffer();
  let out: Buffer | undefined;
  for (const quality of [82, 70, 58, 45, 30]) {
    out = await sharp(raw).jpeg({ quality, mozjpeg: true }).toBuffer();
    if (out.length <= OG.maxBytes) break;
  }
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, out!);
}

/** The top of a page's screenshot, or a film's poster frame, at the preview size. A tall or very wide design is shown whole, on a blur of itself. */
export async function ogFromPicture(picture: Buffer | string, file: string): Promise<void> {
  const { width = OG.width, height = OG.height } = await sharp(picture).metadata();
  if (width / height < 1.2 || width / height > 2.6) {
    const ground = await sharp(picture).resize(OG.width / 10, OG.height / 10, { fit: 'cover' }).blur(6).toBuffer();
    const whole = await sharp(picture).resize(OG.width - 80, OG.height - 60, { fit: 'inside' }).png().toBuffer();
    await saveOg(sharp(await sharp(ground).resize(OG.width, OG.height).modulate({ brightness: 0.85 }).png().toBuffer()).composite([{ input: whole }]), file);
    return;
  }
  await saveOg(sharp(picture).resize(OG.width, OG.height, { fit: 'cover', position: 'top' }), file);
}

/** A design system's wide cover above its colours, since the cover alone is too flat for a preview. */
export async function ogFromCover(cover: Buffer, swatches: readonly string[], file: string): Promise<void> {
  const top = await sharp(cover).resize({ width: OG.width }).png().toBuffer({ resolveWithObject: true });
  const colours = swatches.length ? swatches : ['#ededed'];
  const w = OG.width / colours.length;
  const bars = colours.map((c, i) => `<rect x="${i * w}" y="0" width="${w + 1}" height="${OG.height}" fill="${esc(c)}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${OG.width}" height="${OG.height}">${bars}</svg>`;
  await saveOg(sharp(Buffer.from(svg)).composite([{ input: top.data, left: 0, top: 0 }]), file);
}

/** Up to nine previews in a 3×3 grid, for the hubs and the landing page. False with fewer than nine. */
export async function ogMosaic(pictures: readonly string[], file: string): Promise<boolean> {
  if (pictures.length < 9) return false;
  const [w, h] = [OG.width / 3, OG.height / 3];
  const tiles = await Promise.all(pictures.slice(0, 9).map((p) => sharp(p).resize(w, h).toBuffer()));
  await saveOg(sharp({ create: { width: OG.width, height: OG.height, channels: 3, background: '#ffffff' } }).composite(tiles.map((input, i) => ({ input, left: (i % 3) * w, top: Math.floor(i / 3) * h }))), file);
  return true;
}

/**
 * The browser-tab and home-screen icons, the same files as on the product's own site
 * (scripts/gallery/icons, copied to the site's root). `root` is the way up from the page.
 */
export function iconTags(root: string): string {
  return `<link rel="icon" href="${root}favicon.ico" sizes="48x48">
<link rel="icon" href="${root}icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${root}apple-touch-icon.png">
`;
}
