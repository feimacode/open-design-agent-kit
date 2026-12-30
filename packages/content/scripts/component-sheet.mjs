// Upstream Open Design's per-brand component sheet (design-systems/<id>/components.html):
// a static page of the brand's reference components whose values come from
// tokens.css (openspec vendor-upstream-component-sheets). Sync vendors it only
// when it is safe to show in a preview frame and to hand to an agent.

export const COMPONENT_SHEET_FILE = 'components.html';

/** Hosts a sheet may load from: the font hosts previews already allow. */
export const COMPONENT_SHEET_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

// Upstream forms carry onsubmit="event.preventDefault()" so a click doesn't
// navigate. Preview frames don't allow forms to submit anyway, so it goes.
const PREVENT_DEFAULT = /\s+onsubmit="event\.preventDefault\(\);?"/g;

/**
 * The sheet as vendored, or the reason it isn't: no scripts, event handlers,
 * frames or javascript: URLs, and no resources from outside COMPONENT_SHEET_HOSTS.
 * @param {string} html
 * @returns {{ html: string } | { reason: string }}
 */
export function prepareComponentSheet(html) {
  const out = html.replace(PREVENT_DEFAULT, '');
  if (/<script\b/i.test(out)) return { reason: 'has a <script>' };
  const handler = out.match(/<[^>]*\son[a-z]+\s*=/i);
  if (handler) return { reason: 'has an event handler attribute' };
  if (/<(iframe|object|embed|frame|base)\b/i.test(out)) return { reason: 'has a frame, object or base element' };
  if (/javascript:/i.test(out)) return { reason: 'has a javascript: URL' };
  const resources = [
    ...out.matchAll(/\b(?:src|srcset|poster|data)\s*=\s*["']([^"']+)["']/gi),
    ...out.matchAll(/<link\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi),
    ...out.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi),
    ...out.matchAll(/@import\s+["']([^"']+)["']/gi),
  ].map((m) => m[1].trim());
  for (const ref of resources) {
    if (ref.startsWith('#') || ref.startsWith('data:')) continue;
    let host;
    try {
      host = new URL(ref, 'relative:/').host;
    } catch {
      return { reason: `has an unreadable URL ${JSON.stringify(ref)}` };
    }
    if (!host) return { reason: `loads a file next to it (${ref})` };
    if (!COMPONENT_SHEET_HOSTS.includes(host)) return { reason: `loads from ${host}` };
  }
  return { html: out };
}
