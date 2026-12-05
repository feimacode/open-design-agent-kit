## 1. Moments

- [x] 1.1 Moment schema and validation (`generation/moments.ts`): steps, limits, `fromTask` resolved from the flow plan's task paths
- [x] 1.2 `moments` on `register_feima_design_artifact` (MCP, VS Code, gateway); stored as `metadata.moments`

## 2. Check

- [x] 2.1 Replay in the check's page session at the moment's viewport, with settle waits and one retry
- [x] 2.2 `moment-target-missing`, `moment-no-effect` (region and viewport pixel compare), `moment-console-error`, `moment-expect-failed`; unit and browser tests

## 3. Clips

- [x] 3.1 Real-time recording (screencast frames) with pointer overlay and target highlight, encoded with the existing ffmpeg path
- [x] 3.2 `moment` / `moments` on export; clips and key frames under `exports/moments/`; failing moments skipped with a reason
- [x] 3.3 Count moment renders toward the gateway's per-project render cap

## 4. Skills, docs and evals

- [x] 4.1 Design, preview and publish skills: when to propose moments (at most 3), keep them in step after edits
- [x] 4.2 Docs: preview guide, tools reference, manifest reference, CHANGELOG
- [ ] 4.3 Evals: app-screens and landing page briefs score passing moments

## Notes from the implementation

- 2.2: `moment-no-effect` compares the whole viewport (a PNG of the visible page) before and after a step, plus the address; a region compare was not needed to catch dead controls in the tests.
- 3.1: frames are captured as screenshots at 12 fps (duplicated to keep real time), not a CDP screencast, so the same code runs on a shared remote browser.
- 3.3: the gateway has no separate render cap; moment clips go through the export queue and count toward the project's export limit (`maxExports`), like any other export.
- 4.1: the guidance lives in the main design skill (when to add moments, at most 3, keep them in step after edits); preview and publish point to the showcase skill, which plays them.
- 4.2: guide `guides/interaction-moments.md` instead of a preview guide section.
