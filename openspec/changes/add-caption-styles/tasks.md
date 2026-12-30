## 1. Styles

- [x] 1.1 Six styles as data in `captions.ts`, colours from readable colour pairs, positions and sizes per format safe area
- [x] 1.2 Word times from WebVTT inline timestamps and JSON transcripts; `karaoke` and `pop`; `caption-no-word-times` fallback

## 2. Checks and versions

- [x] 2.1 `caption-low-contrast` sampled from frames under each cue; `caption-covers-focus` with `data-od-focus`
- [ ] 2.2 `captionsByLanguage`: one video and `.vtt` per language (done; each language is captured again, since burned captions differ per frame: sharing one capture is still open)

## 3. Hosts and guidance

- [x] 3.1 MCP server, gateway, CLI and VS Code export menu
- [x] 3.2 Captions reference: where word times come from, translate in the agent, no transcription in the kit; social post and main skill lines; CHANGELOG, ROADMAP

## 4. Verification

- [x] 4.1 Unit tests per style, word-time parsing, fallbacks, language naming
- [x] 4.2 Stills at three cue times per style in a light and a dark design system, reviewed by eye
