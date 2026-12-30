// How the gallery shows a design from the community folder (openspec
// add-community-designs). Its page is another person's code on the gallery's own
// address, so it only ever runs in a sandboxed frame with nothing to connect to.

import { communityPage } from '../packages/core/src/community/communityPolicy';

/**
 * The page with its policy (communityPolicy.ts). `framed` also sends anyone who opens
 * the file itself to the sandboxed full-size page.
 */
export function communityFrame(html: string, framed = true): string {
  return communityPage(html, `<meta name="robots" content="noindex">${framed ? "<script>if(top===self)location.replace('full.html')</script>" : ''}`);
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
