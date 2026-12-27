// How the kit shows a community design's page (openspec add-community-designs):
// another person's code, so only in a frame without allow-same-origin and with
// nothing to connect to. The gallery build and the in-app previews share it.

/** Inline scripts and styles, pictures and fonts in the page itself, and Google Fonts. Nothing else loads or connects. */
const POLICY = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com data:',
  'img-src data: blob:',
  'media-src data: blob:',
  "form-action 'none'",
  "base-uri 'none'",
].join('; ');

/**
 * The page with its policy in front of everything it holds. The policy goes before the
 * page's own first tag rather than into its <head>, which a comment could fake.
 * `lead` is the caller's own markup, right after the policy.
 */
export function communityPage(html: string, lead = ''): string {
  const rest = html.replace(/^\uFEFF?\s*<!doctype[^>]*>/i, '');
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${POLICY}">${lead}${rest}`;
}
