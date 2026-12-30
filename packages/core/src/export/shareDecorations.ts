// What a shared page gets on top of the artifact: the optional "Made with
// Feima Design" footer badge and link-preview (Open Graph / Twitter) tags.
// Both are applied to export output only, never to the artifact's own files.
// openspec: add-artifact-sharing (artifact-publishing).
import { creditHeadTags, stripCreditHeadTags, type LineageEntry } from '../workspace/lineage';
import { findRealClosingTag, parseHtmlTags } from './htmlReferences';

export type PackageFormat = 'standalone' | 'site';

export const BADGE_PROJECT_URL = 'https://github.com/feimacode/open-design-agent-kit?ref=badge';
export const BADGE_REMIX_URL = 'https://github.com/feimacode/open-design-agent-kit/tree/main/community?ref=badge';

/**
 * Whether to add the badge: the call's own `badge` argument, then
 * OPEN_DESIGN_SHARE_BADGE (1/true, 0/false), then the host setting (false
 * turns the badge off; true leaves the format default), then the format
 * default — on for `site` (publishing), off for `standalone` (downloads).
 */
export function resolveBadge(
  format: PackageFormat,
  badge: boolean | undefined,
  env: string | undefined = process.env.OPEN_DESIGN_SHARE_BADGE,
  settingAllowsBadge?: boolean,
): boolean {
  if (badge !== undefined) return badge;
  const fromEnv = env?.trim().toLowerCase();
  if (fromEnv === '1' || fromEnv === 'true') return true;
  if (fromEnv === '0' || fromEnv === 'false') return false;
  if (settingAllowsBadge === false) return false;
  return format === 'site';
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Inline styles only (no class names to collide with the page's CSS), `all:
// initial` so the page's own styles don't leak in, and no external requests.
const LINK_STYLE = 'all:initial;font:inherit;color:inherit;text-decoration:underline;cursor:pointer';
export const BADGE_HTML =
  '<aside data-od-badge style="all:initial;position:fixed;right:12px;bottom:12px;z-index:2147483647;display:flex;align-items:center;gap:6px;' +
  'padding:6px 8px 6px 12px;border-radius:999px;background:rgba(17,17,17,.82);color:#fff;' +
  'font:500 12px/1.2 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.25)">' +
  `<a href="${BADGE_PROJECT_URL}" target="_blank" rel="noopener" style="${LINK_STYLE}">Made with Feima Design</a>` +
  '<span aria-hidden="true">·</span>' +
  `<a href="${BADGE_REMIX_URL}" target="_blank" rel="noopener" style="${LINK_STYLE}">Remix this</a>` +
  '<button type="button" aria-label="Hide this badge" onclick="this.parentNode.remove()" ' +
  'style="all:initial;cursor:pointer;color:inherit;font:inherit;font-size:14px;line-height:1;padding:0 4px;opacity:.7">×</button>' +
  '</aside>';

const BADGE_TITLE_MAX = 60;

function withShareRef(url: string): string {
  const u = new URL(url);
  u.searchParams.set('ref', 'share');
  return u.toString();
}

/**
 * The badge of a remix (openspec add-remix-credit): "Remix of <title> by @<username> ·
 * Made with Feima Design", naming the nearest source only. It links to that design's
 * gallery page, or to the project while there is none. On a phone it takes two lines:
 * each item starts with room for the dot, which the wrapper clips at the start of a line,
 * and a long title is shortened more than the creator's name.
 */
export function remixBadgeHtml(source: LineageEntry): string {
  const chars = [...source.title];
  const title = chars.length > BADGE_TITLE_MAX ? `${chars.slice(0, BADGE_TITLE_MAX - 1).join('').trimEnd()}…` : source.title;
  const href = source.url ? withShareRef(source.url) : BADGE_PROJECT_URL;
  const text = 'all:initial;font:inherit;color:inherit;cursor:pointer;white-space:pre';
  const item = 'all:initial;font:inherit;color:inherit;box-sizing:border-box;display:flex;min-width:0;max-width:100%;padding-left:14px;position:relative';
  const link = 'all:initial;font:inherit;color:inherit;cursor:pointer;display:flex;min-width:0;text-decoration:underline';
  return (
    '<aside data-od-badge="remix" style="all:initial;position:fixed;right:12px;bottom:12px;z-index:2147483647;box-sizing:border-box;max-width:calc(100vw - 24px);' +
    'display:flex;align-items:center;gap:6px;padding:6px 8px 6px 12px;border-radius:16px;background:rgba(17,17,17,.82);color:#fff;' +
    'font:500 12px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.25)">' +
    '<span style="all:initial;font:inherit;color:inherit;display:block;min-width:0;overflow:hidden">' +
    '<span style="all:initial;font:inherit;color:inherit;display:flex;flex-wrap:wrap;margin-left:-14px">' +
    `<span style="${item}"><a href="${escapeAttr(href)}" target="_blank" rel="noopener" style="${link}">` +
    `<span style="${text};flex:0 3 auto;min-width:0;overflow:hidden;text-overflow:ellipsis">Remix of ${escapeAttr(title)}</span>` +
    `${source.creator ? `<span style="${text};flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis"> by @${escapeAttr(source.creator.login)}</span>` : ''}</a></span>` +
    `<span style="${item}"><span aria-hidden="true" style="all:initial;font:inherit;color:inherit;position:absolute;left:0;width:14px;text-align:center;white-space:pre"> · </span>` +
    `<a href="${BADGE_PROJECT_URL}" target="_blank" rel="noopener" style="${link};white-space:nowrap">Made with Feima Design</a></span>` +
    '</span></span>' +
    '<button type="button" aria-label="Hide this badge" onclick="this.parentNode.remove()" ' +
    'style="all:initial;cursor:pointer;color:inherit;font:inherit;font-size:14px;line-height:1;padding:0 4px;opacity:.7;flex:none">×</button>' +
    '</aside>'
  );
}

/** Inserts the badge before the real `</body>` (never one inside a script string), else appends it. With a chain, it names the nearest source. */
export function injectBadge(html: string, lineage: LineageEntry[] = []): string {
  const badge = lineage.length ? remixBadgeHtml(lineage[lineage.length - 1]) : BADGE_HTML;
  const at = findRealClosingTag(html, 'body');
  return at >= 0 ? `${html.slice(0, at)}${badge}${html.slice(at)}` : `${html}${badge}`;
}

/** Puts a block in the page's head, else after its doctype. */
function insertInHead(html: string, block: string): string {
  const headClose = findRealClosingTag(html, 'head');
  if (headClose >= 0) return `${html.slice(0, headClose)}${block}\n${html.slice(headClose)}`;
  const doctype = /^\uFEFF?\s*<!doctype[^>]*>/i.exec(html);
  const at = doctype ? doctype[0].length : 0;
  return `${html.slice(0, at)}\n${block}\n${html.slice(at)}`;
}

/** The credit of a remix in the page's head, whether or not the badge is on. A page without a chain is returned unchanged. */
export function injectCreditTags(html: string, lineage: LineageEntry[]): string {
  return lineage.length ? insertInHead(stripCreditHeadTags(html), creditHeadTags(lineage)) : html;
}

export interface LinkPreviewInput {
  title?: string;
  description?: string;
  /** Absolute https URL of the published site; enables og:image when `hasImage`. */
  baseUrl?: string;
  /** The bundle contains og.png. */
  hasImage: boolean;
}

/** Adds missing <title>, og:* and twitter:* tags. Tags the page already has are kept as written. */
export function injectLinkPreviewTags(html: string, input: LinkPreviewInput): string {
  const existing = new Set<string>();
  let hasTitle = false;
  let pageDescription: string | undefined;
  for (const tag of parseHtmlTags(html)) {
    if (tag.name === 'title') hasTitle = true;
    if (tag.name !== 'meta') continue;
    const key = (tag.attrs.get('property') ?? tag.attrs.get('name') ?? '').toLowerCase();
    if (key) existing.add(key);
    if (key === 'description') pageDescription = tag.attrs.get('content');
  }
  const title = input.title?.trim();
  const description = (pageDescription ?? input.description)?.trim() || (title ? `${title} — made with Feima Design` : undefined);
  const imageUrl = input.hasImage && input.baseUrl ? new URL('og.png', input.baseUrl.endsWith('/') ? input.baseUrl : `${input.baseUrl}/`).toString() : undefined;

  const tags: string[] = [];
  if (!hasTitle && title) tags.push(`<title>${escapeAttr(title)}</title>`);
  const add = (attr: 'property' | 'name', key: string, value: string | undefined) => {
    if (value && !existing.has(key)) tags.push(`<meta ${attr}="${key}" content="${escapeAttr(value)}">`);
  };
  add('property', 'og:title', title);
  add('property', 'og:description', description);
  add('property', 'og:type', 'website');
  add('name', 'twitter:card', imageUrl ? 'summary_large_image' : 'summary');
  add('property', 'og:image', imageUrl);
  add('name', 'twitter:image', imageUrl);
  if (tags.length === 0) return html;

  return insertInHead(html, tags.join('\n'));
}
