## 1. Moments

- [ ] 1.1 Moment schema and validation (`generation/moments.ts`): steps, limits, `fromTask` resolved from the flow plan's task paths
- [ ] 1.2 `moments` on `register_feima_design_artifact` (MCP, VS Code, gateway); stored as `metadata.moments`

## 2. Check

- [ ] 2.1 Replay in the check's page session at the moment's viewport, with settle waits and one retry
- [ ] 2.2 `moment-target-missing`, `moment-no-effect` (region and viewport pixel compare), `moment-console-error`, `moment-expect-failed`; unit and browser tests

## 3. Clips

- [ ] 3.1 Real-time recording (screencast frames) with pointer overlay and target highlight, encoded with the existing ffmpeg path
- [ ] 3.2 `moment` / `moments` on export; clips and key frames under `exports/moments/`; failing moments skipped with a reason
- [ ] 3.3 Count moment renders toward the gateway's per-project render cap

## 4. Skills, docs and evals

- [ ] 4.1 Design, preview and publish skills: when to propose moments (at most 3), keep them in step after edits
- [ ] 4.2 Docs: preview guide, tools reference, manifest reference, CHANGELOG
- [ ] 4.3 Evals: app-screens and landing page briefs score passing moments
