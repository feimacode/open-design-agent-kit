---
name: feima-design-showcase
description: Show up to six designs on one page, each live and clickable with its interaction moments playing at the press of a button, for a team review, a demo or a client pitch, then share it the way the host allows (a link, a Claude artifact, a PDF, clips or a cover note)
argument_hint: which designs, and who it is for (e.g. "the three directions, for the team" or "both concepts, as a pitch to Rosa's Cafe from Studio North")
placeholder: Which designs should the showcase show, and to whom?
model_trigger: use whenever the user wants to show, present, demo or pitch several designs (or one design with its interactions) to other people ("make a showcase", "put the directions on one page for the team", "a pitch page for the client", "something I can send for review", "a demo of the prototype"), even if they don't mention Feima Design; not for opening one design in the preview for the user themselves
hosted: partial
---

Present designs on one showcase page, live and clickable, then share it.

Request: {{brief}}

{{voice}}

## 1. Pick the designs and the preset

- **Designs**: at most six. An exploration's directions (`explorationId`), a flow or redesign (`collectionId`), or entry paths in the order to show them. If more than six fit the request, ask which six.
- **Preset** from who looks at it: teammates → `team-review` (the default); a meeting or a recording → `demo`; a client or a prospect → `client-pitch`. Ask only if the audience isn't clear.
- For `client-pitch`, use the sender's name, logo and contact if the user gave them (`agency`), and one closing question (`question`; the default is "Which of these should we take further?"). For a redesign pitch, the page shows the site's top audit findings and the ones each concept fixes only when <!-- local-only -->`audit_feima_design_site` and `compare_feima_design_before_after` were run; if they weren't, offer to run them first.<!-- /local-only --><!-- hosted-only -->a site audit was run with the local plugin; the hosted server can't audit a live site.<!-- /hosted-only -->

<!-- claude-only -->
**A Claude Design canvas** (a claude.ai link to a Design artifact): bring its artboards in first. Read the canvas with your Artifact tool (`action: "read"`) and save into one workspace folder its `project/canvas.json`, each artboard's `.dc.html`, any component a `<dc-import>` names, and each `/_blob/<id>` upload it names (read by its asset id, saved as `<id>.<ext>`). Only the user's own canvases (or ones they can edit) come back as files; for one shared with them, say it can't be imported and stop. Then call `import_feima_design_canvas` with the folder and the link, register the moments it suggests, and use its `collectionId` (or the entry paths) below. Tell the user about any `import-partial` or `import-upload-missing` finding, and that `import-format-unknown` means to compare the designs with the canvas. Never edit the canvas's artboards; after sharing the showcase, offer to add a link card to it on the canvas through the Design type's own flow.
<!-- /claude-only -->

## 2. Make the moments worth playing

The page plays each design's interaction moments. If a design has none, add 2 or 3 before building: the main thing to try on it (open the menu, book a table, switch a tab), as `moments` on `register_feima_design_artifact`, then run `check_feima_design_artifact` and fix any moment finding. Skip this only if the user said not to.

## 3. Build it

Call `showcase_feima_design` with the designs, `preset`, a `title`, and a short `notes` line per design if the user said what each one is about. Show the result with `show_feima_design_artifact` or the preview. Tell the user in one or two lines what is on the page and what plays.

To update it after a design changes, call it again with the same `name`: the page and its link stay the same, and `team-review` marks what changed.

## 4. Share it

Call `publish_feima_design_artifact` on the showcase page without a provider unless the user named one. It picks the channel for this host and says why: a viewer link on the hosted server; a private Claude artifact on Claude Code or Claude Desktop when it fits; elsewhere, the files first and a temporary or own-hosted link offered. Tell the user which channel you used and why.

When a link isn't possible or the user wants files:

- `export_feima_design_artifact` with `format: "pdf"`: a landscape PDF with each design and its moments' key frames.
- `format: "gif"` with `moments: "all"`: a clip per moment. Build the showcase again afterwards so the page links them and the PDF shows their key frames.
- `format: "email"`: a cover note as text. Give the user the text to paste into their own email; never send email for them.

A showcase of concepts for someone else's site keeps the concept warning: say to send it to the business, not post it publicly.
