---
description: Generate a new Feima Design artifact from a brief
mode: agent
---

Generate a new design artifact using Feima Design.

Brief: ${input:brief:What do you want to design? (e.g. "a landing page for a coffee subscription service")}

Follow the Feima Design flow: call `list_feima_design_skills` to pick a matching skill (optionally call `list_feima_design_design_systems` first if a brand direction is implied by the brief), then call `prepare_feima_design_brief` with the chosen skillId, optional designSystemId, and this brief. Author the returned files yourself with your own file-editing tools per the returned instructions, then call `register_feima_design_artifact`.
