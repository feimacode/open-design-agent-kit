## ADDED Requirements

### Requirement: Video Hand-off Package

`export_feima_design_artifact` SHALL accept `format: "video-package"` for motion designs and write `exports/<name>-package.zip` containing the MP4, captions as `.vtt` and `.srt` when the film has captions, one WAV per sound stem, one clear-background MOV per element marked `data-od-layer`, MOTION.md when present, and a `README.txt` with size, frame rate, duration and a cue list with timecodes. On the hosted gateway the package SHALL be returned as a download link like other exports.

#### Scenario: Explainer with captions and music
- **WHEN** a film with a supplied music track, made sound cues, captions and a logo marked `data-od-layer` is exported as `video-package`
- **THEN** the ZIP SHALL contain the MP4, `.vtt`, `.srt`, two WAV stems, a logo MOV with alpha, MOTION.md and README.txt

### Requirement: Editor and Canva Guidance

The package README SHALL describe how to bring it into Descript, CapCut, Premiere, DaVinci Resolve and Final Cut. `list_feima_design_integrations` SHALL list video editors as file hand-offs. If the Canva probe shows that the Canva connector accepts a kit MP4, the skill SHALL offer sending the video to Canva after export, only when that connector is connected.

#### Scenario: No Canva connector
- **WHEN** a video is exported in a host without the Canva connector
- **THEN** the agent SHALL NOT offer to send it to Canva
