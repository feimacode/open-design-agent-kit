---
name: "od-prototype-data-report"
description: Data Visualization Report (Feima Design) — use only when the user explicitly runs this skill
disable-model-invocation: true
argument-hint: a brief describing what to build (optional — defaults to a starting example)
---

<!-- generated:curated-entry -->

Use the Feima Design skill `od:prototype:data-report` (Data Visualization Report).

Brief: "$ARGUMENTS", or if empty: "Use the Data Visualization Report template to turn my CSV, Excel, or JSON data into a polished visual report page. Preserve the template's visual signature, use real content and data, and avoid lorem ipsum or placeholder images."

Call `prepare_feima_design_brief` (the feima-design MCP server's tool) with skillId "od:prototype:data-report" and this brief — call `list_feima_design_design_systems` first if the user names a brand or visual direction, or `recommend_feima_design_design_systems` if they name none and no design system is active. Author the files yourself with your own file-editing tools per the returned instructions, then call `register_feima_design_artifact`.
