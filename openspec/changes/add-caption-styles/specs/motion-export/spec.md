## MODIFIED Requirements

### Requirement: Captions

`export_feima_design_artifact` SHALL accept `captions`: an SRT, WebVTT or JSON transcript file in the workspace. Pages MAY mark cues with `data-od-caption`, `data-start` and `data-duration`. Captions SHALL be burned in with the design system's font and colour pairs, inside the safe area, unless `burnCaptions: false`. The export SHALL write a `.vtt` sidecar beside the video in both cases. Video preflight SHALL warn `caption-outside-safe-area` and `caption-too-fast` (over 20 characters a second).

#### Scenario: Reel with an SRT file
- **WHEN** a 9:16 film is exported with `captions: "captions.srt"`
- **THEN** the MP4 SHALL show each cue at its time inside the story safe area, and `exports/<name>.vtt` SHALL be written

#### Scenario: Boxed captions on a light frame
- **WHEN** a film is exported with `captionStyle: "boxed"` in a light design system
- **THEN** each cue SHALL sit on a band in a surface colour whose text pair meets 4.5:1

## ADDED Requirements

### Requirement: Caption Styles

Video exports SHALL accept `captionStyle` `plain` (default), `boxed`, `lower-third`, `karaoke`, `pop` or `outline`, `captionPosition` `bottom` (default), `middle` or `top`, and `captionSize` `s`, `m` (default) or `l`, with every colour taken from the design system's readable colour pairs.

#### Scenario: Lower third
- **WHEN** an explainer is exported with `captionStyle: "lower-third"` and `captionPosition: "bottom"`
- **THEN** each cue SHALL appear in a strip above the bottom safe edge in the system's surface and text colours

### Requirement: Caption Readability Checks

Video preflight SHALL warn `caption-low-contrast` when a cue's text is below 4.5:1 against the frame under it, and `caption-covers-focus` when a cue sits over an element marked `data-od-focus`.

#### Scenario: Caption over the product
- **WHEN** a cue at the bottom covers an element marked `data-od-focus` at 6 s
- **THEN** the preflight SHALL warn `caption-covers-focus` with the cue time


### Requirement: Word-Timed Caption Styles

`karaoke` and `pop` SHALL use word times from WebVTT inline timestamps or a JSON transcript's words. `karaoke` SHALL show the cue and colour each word in the accent colour from its start time; `pop` SHALL show at most two words at a time, centred. Without word times, the export SHALL use `plain` with the cue timing and warn `caption-no-word-times`. The system SHALL NOT transcribe audio.

#### Scenario: Talking head with word times
- **WHEN** a film is exported with `captionStyle: "pop"` and a JSON transcript whose words have start times
- **THEN** each word SHALL appear at its start time, no more than two at once

#### Scenario: SRT without word times
- **WHEN** `captionStyle: "karaoke"` is used with an SRT file
- **THEN** the export SHALL use plain captions and warn `caption-no-word-times`

### Requirement: Caption Language Versions

`export_feima_design_artifact` SHALL accept `captionsByLanguage`, a map from a language tag to a caption file. It SHALL write one video and one `.vtt` per language, named `<name>-<lang>.<ext>`, with the same picture, sound and timing, and SHALL report each file. The skill SHALL tell the agent to translate cue text itself, keep cue times and speakers, and not to claim translated speech.

#### Scenario: English and Spanish
- **WHEN** a film is exported with `captionsByLanguage: {"en": "en.vtt", "es": "es.vtt"}`
- **THEN** `exports/<name>-en.mp4`, `<name>-es.mp4` and their two `.vtt` files SHALL be written
