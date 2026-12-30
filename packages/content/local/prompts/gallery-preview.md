---
name: feima-design-gallery-preview
description: See how a Feima Design design will look in the public gallery and whether it is ready to share, with a list of what to fix, before anything is shared
argument_hint: which design to preview (e.g. "the market poster"); leave empty for the most recent one
placeholder: Which design should we preview for the gallery?
model_trigger: use whenever the user asks how a design will look in the gallery, whether it is ready to share, submit or contribute to the community or gallery, or wants to share a design in the gallery (preview it before sharing)
hosts: [claude, codex, mcp]
hosted: partial
---

Show a Feima Design design the way the public gallery would, and whether it is ready to share.

Request: {{brief}}

{{voice}}

1. Work out which design is meant: the one the request names, else the one you made or changed most recently in this conversation. If that doesn't settle it, ask which one.
2. Get a second opinion first if the design has none since its last edit: use the `feima-design-critique` skill and keep its verdict and fixes.
3. Call `preview_feima_design_for_gallery` with the design's `entryPath`, the details you can work out (title, description, kind, brief, tags, the pictures' sources if you know them, `critique: true` only if the user asks for other creators' critique, and `answers` with the brief's number if it was made for one of the gallery's briefs, the "Design wanted" issues on its Wanted page), and `critic` with the verdict. Pass `confirmed: true` only after the user has said, in this conversation, that the design is theirs to share under CC BY 4.0. Never guess where a picture came from: ask.
4. Show the preview it wrote.
<!-- local-only -->
   Call `open_feima_design_preview` with the preview's `entryPath`. In Claude Desktop's Code tab, open it in the Browser pane; in Claude Desktop Chat, call `show_feima_design_artifact` with it instead.
<!-- /local-only -->
<!-- hosted-only -->
   Call `show_feima_design_artifact` with the preview's `entryPath`. Where it can't be shown in the chat, offer a private Claude artifact of the preview page.
<!-- /hosted-only -->
5. Tell the user in two or three sentences whether it is ready, and what failed in plain words. Offer to fix what you can in the design (keep a copy first if a fix changes how it looks), then preview again. Ask only for what only they know: where a picture came from, and whether it is theirs to share.
<!-- local-only -->
6. When every line passes and the user wants to share it, go on with `share_feima_design_artifact_to_community`, which asks for their yes before anything is public.
<!-- /local-only -->
<!-- hosted-only -->
6. When every line passes, tell them they can submit it from the gallery's "Submit a design" form, or with Feima Design installed on their computer.
<!-- /hosted-only -->
