---
name: poster-hero
description: Marketing Poster (Feima Design) — use only when explicitly invoked, not for general design requests
---

<!-- generated:open-design-agent-kit -->

Use the Feima Design skill `od:prototype:poster-hero` (Marketing Poster).

Treat the rest of the user's message as the brief. If nothing more specific was given, use: "Use the Marketing Poster template to turn my content into a vertical poster or Moments-style share image with strong visual impact. Preserve the template's visual signature, use real content and data, and avoid lorem ipsum or placeholder images."

Call `prepare_feima_design_brief` (the feima-design MCP server's tool) with skillId "od:prototype:poster-hero" and this brief — call `list_feima_design_design_systems` first if the user names a brand or visual direction, or `recommend_feima_design_design_systems` if they name none and no design system is active. Author the files yourself with your own file-editing tools per the returned instructions, then call `register_feima_design_artifact`.
