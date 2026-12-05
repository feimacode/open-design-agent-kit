---
name: "od-video-frame-logo-outro"
description: Logo Outro Frame (Feima Design)
mode: agent
---

Use the Feima Design skill `od:video:frame-logo-outro` (Logo Outro Frame).

Brief: ${input:brief:Use the Logo Outro Frame template to turn my content into a video outro or brand closing frame with segmented logo assembly, glow bloom, and tagline reveal. Preserve the template's visual signature, use real content and data, and avoid lorem ipsum or placeholder images.}

Call `prepare_feima_design_brief` with skillId "od:video:frame-logo-outro" and this brief (call `list_feima_design_design_systems` first only if the user names a brand or visual direction). Author the files yourself with your own file-editing tools per the returned instructions, then call `register_feima_design_artifact`.
