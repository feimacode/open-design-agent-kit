## REMOVED Requirements

### Requirement: Supplied Sound Only
**Reason**: Iven decided on 25 December 2026 that sound is the user's choice: their own file, or sound the agent makes.
**Migration**: Replaced by "Sound Is the User's Choice" and "Sound Made in Code". Supplied tracks keep the same confirmation rule.

## ADDED Requirements

### Requirement: Sound Is the User's Choice

When a brief asks for sound and the workspace has no audio file for the film, the skill SHALL have the agent ask the user once whether to use their own file or have the agent make sound, and SHALL record the answer in MOTION.md. The system SHALL NOT download or bundle music, samples or loops. An export with a supplied track SHALL remind the agent to confirm with the user that they may use it.

#### Scenario: No track and no answer yet
- **WHEN** the brief asks for "upbeat music" and no audio file exists
- **THEN** the agent SHALL ask whether to use the user's file or make sound, before exporting with sound

### Requirement: Sound Made in Code

Video exports SHALL render sound declared in the page with `<audio-cue>` elements (`data-cue` from the kit's cue library, `data-start`, `data-volume`) or a `<script data-od-sound>` block, offline on the virtual clock, and mix it with supplied tracks before loudness normalisation. Cue lengths SHALL follow the design system's motion tokens. The result SHALL report `sound` as `made`, `supplied`, `both` or `none`. Two exports with the same arguments SHALL give the same audio.

#### Scenario: Whoosh on a beat
- **WHEN** a film has `<audio-cue data-cue="whoosh" data-start="4.2">` and no audio files
- **THEN** the MP4 SHALL have an audio stream with the whoosh at 4.2 s, and the result SHALL report `sound: "made"`
