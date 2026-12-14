Roadmap area: Design quality and steering (also Import and export)

## Why

People react to what a design does, not only to how it looks: a menu that opens, a form that confirms, a screen that changes, a card that animates in. Today the kit shows a design as screenshots or as a live page with no guide. A viewer who isn't the maker doesn't know where to click, and a PDF or email loses the interaction entirely.

The kit already has most of the pieces. Flow plans hold tasks (`metadata.flow.plan.tasks`, add-task-walkthrough) that are checked as paths over real links. The screen check clicks controls to find dead ones (`deadControlPass` in `export/screenChecks.ts`). The motion export records a page on a virtual clock into MP4, WebM or GIF (`export/motion/motionExport.ts`). None of them names "the moments worth showing" or records what a click causes.

This is the first of three changes from the design showcase study (2 December 2026). Iven's direction: showcasing is used in almost every job (internal demos, teammates reviewing, client pitches), and interaction with cause and effect is important. add-design-showcase builds on this change; add-redesign-concepts and add-claude-design-import feed it designs.

## What Changes

- **Moments on a design.** A moment is a short, named sequence of steps on one design: `{ id, title, viewport: "desktop" | "phone", steps: [{ action, target, value? }], expect? }`. Actions: `click`, `hover`, `type`, `scroll`, `wait`, `resize`, `navigate` (to a linked screen in the same flow). Targets are `data-od-id` values or CSS selectors. Moments are stored on the manifest (`metadata.moments`, at most 8 per design) and set through `register_feima_design_artifact`. For a flow, each plan task can be turned into a moment with `fromTask`, so a task path becomes a guided demo without writing steps twice.
- **Moment check.** `check_feima_design_artifact` replays each moment in the browser and reports:
  - `moment-target-missing` (error): a step's target isn't on the page;
  - `moment-no-effect` (warning): a step changed nothing visible (screenshot of the region before and after is the same) and no navigation happened;
  - `moment-console-error` (error): the page logged an error during the moment;
  - `moment-expect-failed` (error): an `expect` (selector visible, text present, URL) didn't hold at the end.
- **Recorded clips.** `export_feima_design_artifact` with `format: "mp4" | "webm" | "gif"` and `moment: "<id>"` (or `moments: "all"`) records the moment: it runs the steps in real time with a visible pointer and a short highlight on each target, and writes one clip per moment under `exports/moments/`. Clips use the existing encoder, size budget and 60-second cap. A key frame (the last step's result) is saved beside each clip as PNG for PDFs and emails.
- **Skills.** The design skill asks for moments only where the design has behaviour worth showing (app screens, prototypes, landing pages with interactive parts), proposes up to 3 from the brief or the flow tasks, and keeps them in step when the design changes.

Not in this change: the showcase page that plays moments (add-design-showcase), audio on clips, moments across several designs, and recording a design the kit can't render (a Claude Design canvas before import).

## Capabilities

### New Capabilities
- `interaction-moments`: moments on a design, their check, and recording them as clips.

### Modified Capabilities
None in the main specs. (`motion-export` gains the `moment` option; listed here as part of the new capability until archive.)

## Impact

- `packages/core`: moment schema and validation (`generation/moments.ts`), replay in the check (`export/momentCheck.ts`, sharing the page session with `screenChecks.ts`), recording in `export/motion/` (real-time capture with pointer overlay, unlike the virtual clock used for animations).
- `packages/mcp-server` and `packages/vscode`: `moments` on register, `moment`/`moments` on export. The hosted gateway gets both (it renders on the server), within its existing render caps.
- Content: design, preview and publish skills; docs `guides/preview-and-comments.md`, `reference/tools.md`, `reference/artifact-manifest.md`.
- Evals: one app-screens brief and one landing page brief score moments that pass the check.
