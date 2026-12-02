---
name: "od-deck-deck-swiss-international"
description: Swiss International Deck (Feima Design) — use only when the user explicitly runs this skill
disable-model-invocation: true
argument-hint: a brief describing what to build (optional — defaults to a starting example)
---

> **Tool names in GitHub Copilot:** Copilot lists this plugin's tools with the server name in front, for example `feima-design-list_feima_design_skills` for `list_feima_design_skills`. Call every `*_feima_design_*` tool named below by the name your tool list shows.

<!-- generated:curated-entry -->

Use the Feima Design skill `od:deck:deck-swiss-international` (Swiss International Deck).

Brief: "$ARGUMENTS", or if empty: "Use the Swiss International Deck template to turn my content into a 16-column-grid deck with one saturated accent and 22 locked layouts. Preserve the template's visual signature, use real content and data, and avoid lorem ipsum or placeholder images."

Call `prepare_feima_design_brief` (the feima-design MCP server's tool) with skillId "od:deck:deck-swiss-international" and this brief — call `list_feima_design_design_systems` first if the user names a brand or visual direction, or `recommend_feima_design_design_systems` if they name none and no design system is active. Author the files yourself with your own file-editing tools per the returned instructions, then call `register_feima_design_artifact`.
