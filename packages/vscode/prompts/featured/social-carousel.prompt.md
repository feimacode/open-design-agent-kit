---
name: "od-prototype-social-carousel"
description: social-carousel (Feima Design)
mode: agent
---

Use the Feima Design skill `od:prototype:social-carousel` (social-carousel).

Brief: ${input:brief:Design a 3-card cinematic social carousel — ‘onwards.’, ‘to the next one.’, ‘looking ahead.’. 1080×1080 squares, drop-into-Instagram ready.}

Call `prepare_feima_design_brief` with skillId "od:prototype:social-carousel" and this brief (call `list_feima_design_design_systems` first only if the user names a brand or visual direction). Author the files yourself with your own file-editing tools per the returned instructions, then call `register_feima_design_artifact`.
