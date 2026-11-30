---
name: social-youtube-thumbnail
description: YouTube Thumbnail (Feima Design) — use only when explicitly invoked, not for general design requests
---

<!-- generated:open-design-agent-kit -->

Use the Feima Design skill `od:prototype:social-youtube-thumbnail` (YouTube Thumbnail).

Treat the rest of the user's message as the brief. If nothing more specific was given, use: "Use the YouTube Thumbnail template to design a thumbnail for my video. Make the promise of the video readable in under a second: one short hook line, one strong focal subject, high contrast. Use real content from my brief and avoid lorem ipsum or placeholder images."

Call `prepare_feima_design_brief` (the feima-design MCP server's tool) with skillId "od:prototype:social-youtube-thumbnail" and this brief — call `list_feima_design_design_systems` first if the user names a brand or visual direction, or `recommend_feima_design_design_systems` if they name none and no design system is active. Author the files yourself with your own file-editing tools per the returned instructions, then call `register_feima_design_artifact`.
