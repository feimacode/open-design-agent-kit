// How the gallery shows a design from the community folder (openspec
// add-community-designs). Its page is another person's code on the gallery's own
// address, so it only ever runs in a sandboxed frame with nothing to connect to.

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
 * `framed` also sends anyone who opens the file itself to the sandboxed full-size page.
 */
export function communityFrame(html: string, framed = true): string {
  const rest = html.replace(/^\uFEFF?\s*<!doctype[^>]*>/i, '');
  const guard = framed ? "<script>if(top===self)location.replace('full.html')</script>" : '';
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${POLICY}"><meta name="robots" content="noindex">${guard}${rest}`;
}

/** The design alone, as large as the window, still in its sandbox. `title` is already escaped. */
export function communityFullPage(title: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${title}</title>
<style>html,body{margin:0;height:100%}iframe{display:block;width:100%;height:100%;border:0}</style>
</head>
<body><iframe src="preview.html" title="${title}" sandbox="allow-scripts"></iframe></body>
</html>
`;
}
