Roadmap area: Import and export

## Why

Motion export stops at 60 seconds. Explainers, onboarding films and product demos run 1 to 5 minutes, and Claude Motion now allows 5 minutes. Claude Motion also exports a single scene, and exports MOV when the background is clear, which logo stings, lower thirds and overlays need for a video editor. The kit has neither. Iven decided (doc comment, 25 December 2026) that the hosted gateway caps films at 1 minute and that the cap is a setting.

From the motion gap study (25 December 2026), recommendation 3.

## What Changes

- **A film length setting.** `MAX_MOTION_SECONDS` becomes a setting: `OPEN_DESIGN_MAX_FILM_SECONDS` (environment) and a VS Code setting, 1 to 300. Default 300 for local runs and 60 under the remote profile (the hosted gateway). A request or a page that runs longer is refused or capped with a message that names the cap and where it is set.
- **Longer renders hold up.** Above 60 seconds, frames are captured and encoded in segments of 30 seconds, joined without re-encoding, so memory stays flat and a failed segment is retried alone. Progress is reported per segment.
- **One scene alone.** `export_feima_design_artifact` takes `scene` (a frame index from 1, or a `data-od-id`) or `range` (`[start, end]` in seconds) for `mp4`, `webm` and `gif`. Audio and captions are trimmed to the same range.
- **Clear backgrounds.** `transparent: true` exports MOV (ProRes 4444 with alpha) or WebM (VP9 with alpha). The page background is dropped as image export already does for transparent PNG. MP4 and GIF refuse it with a hint. The encoder probe names a missing `prores_ks` or `libvpx-vp9`.
- **Per-host limits.** Hosted exports keep their existing project size limits; the result says when a longer film needs a local run.

Not in this change: 4K, frame rates above 60, HDR.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `motion-export`: duration up to a configurable cap (300 s local, 60 s hosted by default), scene and range export, MOV and WebM with a clear background, segmented rendering.

## Impact

- Core: `export/motion/motionExport.ts` (cap from settings, segments, scene/range), `export/motion/ffmpeg.ts` (alpha encoders), soundtrack and caption trimming.
- MCP server and gateway: remote default; CLI flags; VS Code setting and export menu (scene, transparent).
- Docs: tools reference, export guide, CHANGELOG, ROADMAP.
