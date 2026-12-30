## MODIFIED Requirements

### Requirement: Video and GIF Export
`export_feima_design_artifact` SHALL accept `format` `mp4`, `webm`, `gif` and `mov` for html, mini-app and svg artifacts, with optional `fps` (1–60; default 30, or 15 for GIF), `duration` (0.5 s to the film length cap), `loop`, `scene` (a frame number or `data-od-id`), `range` (`[start, end]` seconds) and `transparent`. It SHALL write `exports/<name>.<ext>` at the size image export would use and report the frame count, the duration and how the duration was chosen.

#### Scenario: Logo outro as MP4
- **WHEN** the `frame-logo-outro` example is exported with `format: "mp4"`
- **THEN** an H.264 MP4 at its 1920×1080 size SHALL be written under `exports/`, and the result SHALL state its duration and frame count

### Requirement: Duration Resolution
Without `duration`, the system SHALL use the sum of `data-duration` values on frame elements, else `window.odScene.duration` when it is a positive number (a 3D camera path), else the longest finite CSS or Web animation end time, else 6 seconds when only infinite animations exist, capped at the film length cap, and SHALL say which rule was used.

#### Scenario: HyperFrames-style storyboard
- **WHEN** a page has eight frames with `data-duration` totalling 30000 ms
- **THEN** the export SHALL be 30 seconds long and report that the duration came from `data-duration`

#### Scenario: 3D camera path
- **WHEN** a 3D scene sets `window.odScene.duration = 12` and is exported as MP4 without `duration`
- **THEN** the export SHALL be 12 seconds long and report that the duration came from the 3D scene

## ADDED Requirements

### Requirement: Film Length Cap
The film length cap SHALL come from `OPEN_DESIGN_MAX_FILM_SECONDS` or the VS Code setting (1 to 300), defaulting to 300 seconds, or 60 seconds under the remote profile. A capped or refused duration SHALL be reported with the cap and where it is set.

#### Scenario: Three-minute explainer on the hosted gateway
- **WHEN** a page whose frames total 180 seconds is exported through the hosted gateway with no cap set
- **THEN** the export SHALL be capped at 60 seconds and the result SHALL say that the hosted cap is 60 seconds and that a local run allows up to 300

### Requirement: Scene and Range Export
`scene` and `range` SHALL export only that part of the film, with audio and captions trimmed to it and starting at 0.

#### Scenario: One scene of a launch film
- **WHEN** a five-beat film is exported with `format: "mp4"` and `scene: 3`
- **THEN** the MP4 SHALL contain only the third beat, with its audio and captions starting at 0


### Requirement: Segmented Rendering
Films longer than 60 seconds SHALL be captured and encoded in segments of at most 30 seconds and joined without re-encoding the picture. A failed segment SHALL be retried once on its own. Segmented and single-pass exports of the same film SHALL show the same frames.

#### Scenario: Four-minute film
- **WHEN** a 240 second film is exported as MP4 locally
- **THEN** it SHALL be rendered as 8 segments, joined into one MP4 of 240 seconds, with progress reported per segment

### Requirement: Clear Background Export
With `transparent: true`, `mov` SHALL be written as ProRes 4444 with an alpha channel and `webm` as VP9 with alpha, with the page background removed as for transparent PNG. `mp4` and `gif` SHALL refuse `transparent` and suggest `mov` or `webm`. A missing `prores_ks` or `libvpx-vp9` encoder SHALL be reported as `ffmpeg-missing-encoder`.

#### Scenario: Logo sting for an editor
- **WHEN** a logo sting is exported with `format: "mov"` and `transparent: true`
- **THEN** the MOV SHALL carry an alpha channel and the pixels outside the logo SHALL be fully transparent
