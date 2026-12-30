## ADDED Requirements

### Requirement: Clips in Motion Designs

A frame MAY contain `<video data-od-clip>` with a `src` inside the design's folder and optional `data-in`, `data-out` (seconds in the source) and `data-rate`. Motion export SHALL show the clip frame by frame on the virtual clock from `data-in`, at `data-rate`, and SHALL mix its sound unless the element is `muted`. Two exports with the same arguments SHALL give identical frames.

#### Scenario: Trimmed screen recording at double speed
- **WHEN** a frame holds a clip with `data-in="3"`, `data-out="13"` and `data-rate="2"`
- **THEN** the export SHALL show source seconds 3 to 13 over 5 seconds of film

### Requirement: Clip Limits and Checks

A design SHALL use at most 12 clips, each with at most 60 seconds of used source, in MP4, MOV or WebM; more SHALL be refused with the limit. Preflight SHALL warn `clip-timing-mismatch` when a frame's `data-duration` differs from its clip's `(out − in) / rate` by more than 0.1 seconds, and SHALL fail with the path when a clip file is missing. Clips SHALL NOT be fetched from links.

#### Scenario: Clip link
- **WHEN** a clip's `src` is an `https://` URL
- **THEN** the export SHALL refuse it and say the clip must be a file in the design's folder

### Requirement: Screen Recording Treatments

The HyperFrames recipe SHALL offer device frames, timed zooms to a region, cursor highlights and callouts for clips, timed with the design system's motion tokens.

#### Scenario: Zoom to a button
- **WHEN** a product demo frame zooms to a marked region of a clip over `--motion-slow`
- **THEN** the zoom SHALL take that token's duration and ease with `--ease-standard`
