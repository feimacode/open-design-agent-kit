Roadmap area: Professional workflows

## Why

Product launch and demo films need real footage: screen recordings of the app, a phone capture, a short camera clip. Kit films are made only of HTML, images and charts. Claude Motion takes up to 12 videos of 60 seconds each, plus screen, camera and mic recordings, and trims or splits them on a timeline. OpenMotion imports media and lets the agent trim, reorder and set playback rate. The kit can inspect a reference video but can't put a clip in a film.

From the motion gap study (25 December 2026), recommendation 8.

## What Changes

- **Video clips in frames.** A frame may hold `<video data-od-clip src="clips/demo.mp4" data-in="3.0" data-out="12.5" data-rate="1">` from the design's folder. Motion export seeks the clip on the virtual clock frame by frame, so exports stay exact, and mixes its sound unless `muted`.
- **Clip facts and limits.** Clips are probed with ffprobe on import: up to 12 clips, 60 seconds of used length each, MP4, MOV or WebM, the same limits as Claude Motion. Each clip's length on the timeline is `(out − in) / rate`, and preflight warns `clip-timing-mismatch` when the frame's `data-duration` disagrees.
- **Screen-recording treatments** in the HyperFrames recipe: device frame, zoom to a region over time, cursor highlight, callouts that point at a marked spot, all timed with motion tokens.
- **Files only.** Clips come from the workspace or the hosted upload page; no links are fetched. The skill reminds the agent that anyone who gets the film sees the footage.
- **Checks.** Timestamped checks sample inside clips; a missing clip fails with its path.

Not in this change: recording in the kit, transcription of clip speech, cutting by speech.

## Capabilities

### New Capabilities
- `video-clips`: supplied video clips placed, trimmed and timed inside motion designs.

### Modified Capabilities
- None.

## Impact

- Core: clip seeking in capture, clip audio in `soundtrack.ts`, preflight finding, import probe.
- Gateway: clips through the existing upload page and project size limits.
- Skills: HyperFrames recipe treatments; product launch example in add-motion-examples uses a placeholder clip.
- Docs: tools reference, CHANGELOG, ROADMAP.
