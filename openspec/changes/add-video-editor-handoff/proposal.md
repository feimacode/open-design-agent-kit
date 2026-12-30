Roadmap area: Hosts and distribution

## Why

A kit film ends as an MP4. People finish videos in editors: Descript, CapCut, Premiere, DaVinci Resolve, Final Cut, or Canva. Claude Motion hands off to Adobe, Descript, HeyGen, Higgsfield, invideo, Luma AI and Runway, and Canva's connector has a Claude Motion import. The kit gives editors nothing but a flat file: no captions track, no separate sound, no clear-background layers.

From the motion gap study (25 December 2026), recommendation 7. Replaces the Later item "list video editors as hand-off integrations".

## What Changes

- **A hand-off ZIP** (`format: "video-package"`): the MP4, a `.vtt` and `.srt`, each sound stem as WAV (supplied tracks, made sound), clear-background MOVs for elements marked `data-od-layer` (logos, lower thirds), MOTION.md, and a `README.txt` with the frame rate, size and a cue list with timecodes.
- **Editor notes.** The README says how to bring the package into Descript, CapCut, Premiere, Resolve and Final Cut (import the folder, captions as a track), with no editor-specific project files in this change.
- **Canva.** A probe of whether the Canva connector's `upload-asset-from-url` or `create-video` takes a kit MP4 (the `import-claude-motion-from-url` tool only accepts Claude links). If it does, the main skill offers "send to Canva" after a video export.
- **Integrations list.** `list_feima_design_integrations` lists video editors as file hand-offs and Canva by its connector state.

Not in this change: Premiere XML, Final Cut XML, EDL, uploads to social platforms.

## Capabilities

### New Capabilities
- `video-handoff`: a hand-off package for video editors and an optional Canva route.

### Modified Capabilities
- None.

## Impact

- Core: `export/videoPackage.ts` (reuses add-longer-films-and-cut-exports for layer MOVs and add-film-sound-choice for stems).
- MCP server, gateway (package as a download link), CLI, VS Code export menu.
- Skills: main skill export section; integrations skill.
- Docs: tools reference, CHANGELOG, ROADMAP.
