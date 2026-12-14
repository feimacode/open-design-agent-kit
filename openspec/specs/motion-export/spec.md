# motion-export Specification

## Purpose
Video and GIF export of animated HTML artifacts: a virtual clock that makes frame capture exact and repeatable, duration resolved from the page, ffmpeg discovered and probed like the browser (never downloaded), size budgets met by re-encoding, and timestamped captures in the visual check.

## Requirements

### Requirement: Video and GIF Export
`export_open_design_artifact` SHALL accept `format` `mp4`, `webm` and `gif` for html, mini-app and svg artifacts, with optional `fps` (1–60; default 30, or 15 for GIF), `duration` (seconds, 0.5–60) and `loop` (GIF loops forever by default). It SHALL write `exports/<name>.<ext>` at the size image export would use and report the frame count, the duration and how the duration was chosen.

#### Scenario: Logo outro as MP4
- **WHEN** the `frame-logo-outro` example is exported with `format: "mp4"`
- **THEN** an H.264 MP4 at its 1920×1080 size SHALL be written under `exports/`, and the result SHALL state its duration and frame count

### Requirement: Deterministic Frame Capture
Motion exports SHALL control time in the page with a virtual clock installed before any page script runs (covering `performance.now`, `Date.now`, `requestAnimationFrame`, `setTimeout`, `setInterval`, and CSS and Web Animations) and SHALL advance it exactly 1/fps per captured frame. Exporting the same artifact twice with the same arguments SHALL produce identical frames.

#### Scenario: Slow machine
- **WHEN** a frame takes 400 ms to capture
- **THEN** the exported video SHALL still show the animation at its authored speed with no skipped states

### Requirement: Duration Resolution
Without `duration`, the system SHALL use the sum of `data-duration` values on frame elements, else `window.odScene.duration` when it is a positive number (a 3D camera path), else the longest finite CSS or Web animation end time, else 6 seconds when only infinite animations exist, capped at 60 seconds, and SHALL say which rule was used.

#### Scenario: HyperFrames-style storyboard
- **WHEN** a page has eight frames with `data-duration` totalling 30000 ms
- **THEN** the export SHALL be 30 seconds long and report that the duration came from `data-duration`

#### Scenario: 3D camera path
- **WHEN** a 3D scene sets `window.odScene.duration = 12` and is exported as MP4 without `duration`
- **THEN** the export SHALL be 12 seconds long and report that the duration came from the 3D scene

### Requirement: ffmpeg Discovery and Probing
The system SHALL use an explicitly configured ffmpeg (VS Code setting or `OPEN_DESIGN_FFMPEG_PATH`), else one on `PATH`, else one at well-known locations including Playwright's cache, and SHALL NOT download ffmpeg. It SHALL probe the encoders the format needs and SHALL return `no-ffmpeg` (listing where it looked) or `ffmpeg-missing-encoder` (naming the encoder and which formats the found ffmpeg can still make).

#### Scenario: Only Playwright's ffmpeg
- **WHEN** the only ffmpeg found is Playwright's VP8-only build and the format is `mp4`
- **THEN** the export SHALL return `ffmpeg-missing-encoder` saying MP4 needs H.264 and that WebM is available

### Requirement: Motion Size Budget
With `maxBytes`, video formats SHALL be re-encoded at a lower bitrate and GIFs at lower frame rates and then smaller sizes until the file fits; if none fits, the smallest result SHALL be kept with a warning stating the size and the budget.

#### Scenario: GIF for a README
- **WHEN** a GIF export is 14 MB with `maxBytes: 5000000`
- **THEN** the written GIF SHALL be at most 5,000,000 bytes or the result SHALL warn with the final size

### Requirement: Timestamped Visual Checks
`check_open_design_artifact` SHALL accept `at`, a list of up to 6 times in seconds; it SHALL capture the artifact at each time on the virtual clock and return those images labelled `t=<seconds>s`, within `maxImages`.

#### Scenario: Check the end state
- **WHEN** the agent checks an outro with `at: [0, 3, 5.5]`
- **THEN** three images labelled `t=0s`, `t=3s` and `t=5.5s` SHALL be returned

### Requirement: Audio Tracks

Video exports (`mp4`, `webm`) SHALL mix every `<audio>` element in the page that has a local source inside the design's folder, placed at `data-start` seconds for `data-duration` seconds (default: to the end of the source or the film), at `data-volume` (0 to 1, default 1), with optional `data-fade-in` and `data-fade-out` in seconds. `export_open_design_artifact` SHALL also accept `audio`, a workspace path laid under the whole film and trimmed to its length with a 0.5 second fade out by default, and `audioVolume`. The mix SHALL be normalised to about −14 LUFS integrated with a −1 dBTP ceiling, and the result SHALL report the measured loudness. GIF exports SHALL stay silent and say so when tracks exist.

#### Scenario: Two tracks in sync
- **WHEN** a 15 second film has a music track from 0 s at volume 0.3 and a whoosh at 4.2 s
- **THEN** the MP4 SHALL contain one audio stream with the whoosh at 4.2 s and the music faded out at the end

#### Scenario: Remote source
- **WHEN** an `<audio>` element points to an `https://` URL
- **THEN** the export SHALL skip it and warn that sound must be a local file in the design's folder

### Requirement: Audio Decision

A page MAY declare `<meta name="od-motion-audio" content="required">` or `content="none"` (upstream's `silent` SHALL be read as `none`). With `required`, an export with no playable track SHALL fail with `no-audio-track`. With `none` or no meta and no tracks, the export SHALL be silent as before. After writing a video with audio, the system SHALL probe the file and fail the export result if the audio stream is missing or silent.

#### Scenario: Required sound missing
- **WHEN** a page declares `required` and its only `<audio>` source file doesn't exist
- **THEN** the export SHALL fail with `no-audio-track` naming the missing file

### Requirement: Captions

`export_open_design_artifact` SHALL accept `captions`, a workspace path to an SRT or WebVTT file. Pages MAY also mark caption cues with `data-od-caption`, `data-start` and `data-duration`. Captions SHALL be burned into the video in the design system's font and colours, inside the format's safe area, unless `burnCaptions: false`. The export SHALL write a `.vtt` sidecar beside the video in both cases. Video preflight SHALL warn `caption-outside-safe-area` and `caption-too-fast` (over 20 characters a second).

#### Scenario: Reel with an SRT file
- **WHEN** a 9:16 film is exported with `captions: "captions.srt"`
- **THEN** the MP4 SHALL show each cue at its time inside the story safe area, and `exports/<name>.vtt` SHALL be written

### Requirement: Supplied Sound Only

The system SHALL NOT download, generate or bundle music for a user's film. It SHALL use only files in the workspace, and an export with audio SHALL remind the agent to confirm with the user that they may use the track.

#### Scenario: Agent asks for background music
- **WHEN** a film is exported with no tracks and the brief asked for music
- **THEN** the result SHALL say that a music file must be supplied and SHALL write a silent video
