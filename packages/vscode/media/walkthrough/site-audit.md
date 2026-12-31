# Audit a website

`/feima-design-site-audit` checks a live website the way a visitor meets it. Each page is rendered at desktop and phone sizes.

The checks include hard-to-read text, text that overflows or is covered, buttons and links too small to tap, a phone layout that scrolls sideways or breaks with larger text, images without `alt` text, files that fail to load, and page weight. The report ranks the five biggest problems, each with the fix and a screenshot with the element marked. It gives no score. It is saved in `.open-design/.audits/<site>/` (open `index.html`), a folder you can zip or publish.

Public pages only, up to 4 pages of one site. It doesn't log in or fill in forms; a login wall or bot check is reported as blocked.

Auditing needs an installed Chrome, Edge or Chromium. Nothing is downloaded.

[Read the guide](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/site-audit.md)
