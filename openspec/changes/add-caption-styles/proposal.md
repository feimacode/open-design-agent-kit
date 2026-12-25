Roadmap area: Import and export

## Why

Captions in kit videos come in one style: the design system's font and colours, burned in inside the safe area. Short-form video lives on caption style: word-by-word highlighting, big centred words for talking heads, lower-third boxes for explainers. OpenMotion offers six caption styles, three positions, sizes and word highlighting from word timestamps, plus a brief that makes one project per platform and language. Claude Motion adds typed captions, SRT or VTT upload, and "Caption with Claude".

From the motion gap study (25 December 2026), recommendation 4.

## What Changes

- **Six caption styles drawn from the design system**: `plain` (today's), `boxed` (a filled band in a surface colour), `lower-third` (name and title strip), `karaoke` (each word lights up in the accent colour as it is spoken), `pop` (one or two big words at a time, centred, for talking heads) and `outline` (stroke for busy footage). `captionStyle`, `captionPosition` (`bottom`, `middle`, `top`) and `captionSize` (`s`, `m`, `l`) on export. Colours come from readable colour pairs, so contrast holds.
- **Word timing.** `karaoke` and `pop` need word times: WebVTT inline timestamps (`<00:00:01.200>`), or a JSON transcript with words (the shape speech-to-text tools return). Without them the export falls back to `plain` timing and warns `caption-no-word-times`. The kit never transcribes; an agent with a speech tool in its host can make the file, and the skill says so.
- **Caption checks.** Existing `caption-outside-safe-area` and `caption-too-fast`, plus `caption-low-contrast` against the frames under each cue and `caption-covers-focus` when a cue sits over a marked focal element (`data-od-focus`).
- **Language versions.** `captionsByLanguage` (`{ "en": "en.vtt", "es": "es.vtt" }`) exports one video per language and one `.vtt` each, with names ending `-<lang>`. The skill tells the agent to translate cue text itself, keep the timing, and keep original speech.
- **Platform versions** use the existing `adapt_feima_design_artifact` for size, so one brief can give a 9:16 and a 16:9 film per language.

Not in this change: transcription inside the kit, dubbing or translated speech, caption editing in the preview.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `motion-export`: caption styles, positions and sizes; word-timed styles; language versions; two more caption checks.

## Impact

- Core: `export/motion/captions.ts` (styles, word times, JSON transcript reader), film checks, export routing for `captionsByLanguage`.
- MCP server, gateway, CLI, VS Code export menu.
- Skills: social post and main skill caption lines; a captions reference.
- Docs: tools reference, CHANGELOG, ROADMAP.
