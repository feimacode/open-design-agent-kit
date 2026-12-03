Roadmap area: Professional workflows

## Why

A web designer pitching a small business rarely shows one idea. They show two or three, from safe to bold, so the owner can choose instead of judging a single take. The kit can redesign a site from its URL (add-redesign-from-url) and explore directions for a new design (`prepare_feima_design_exploration`), but not both at once. The exploration knows nothing of the site's content, audit or base screens, so its directions invent copy and ignore the problems the audit found.

This is item 1 of the multi-concept pitch research (web design agency study, 3 November 2026), reshaped by the design showcase study (2 December 2026): the concepts become the input of the `client-pitch` preset in add-design-showcase.

## What Changes

- **Redesign input on explorations.** `prepare_feima_design_exploration` accepts `redesign: { site, owned }` (the same shape as the brief's), and with it reads the site's `content.json`, the audit findings and the base screens. Each direction's instructions get the redesign section the brief already builds: bind the site's own words, mark copy edits, list the problems to fix, keep the concept ribbon unless `owned`.
- **A pitch range.** With `redesign`, the default directions are three steps of change instead of visual styles:
  - `keep`: the current look, cleaned up; every audit problem fixed, layout and brand close to today;
  - `refresh`: the same brand (colours, logo, voice), a modern layout and type scale;
  - `bold`: a new direction that keeps the brand colours and all the content.
  `count` 2 picks `keep` and `bold`. Custom directions still work.
- **Concepts are redesigns.** Each direction registers as a redesign (concept ribbon, `data-od-redesign`, base screen links), so `check_feima_design_artifact` runs `copy-edit-original-missing` and `concept-unmarked` on each, and `compare_feima_design_before_after` works per concept.
- **Distinct enough.** The existing "directions differ" step of `compare_feima_design_exploration` also checks that `keep` and `bold` really differ in layout, not only colour, and that every concept fixes the audit's errors (re-checked).
- **Skills.** The redesign skill offers concepts when the user says "pitch", "options" or "a few versions", and hands the result to the showcase (`client-pitch`).

Not in this change: the pitch page itself (add-design-showcase), owner picks, multi-page concepts beyond the home page plus the pages the redesign already allows.

## Capabilities

### New Capabilities
- `redesign-concepts`: explorations of a live site with the redesign input and the keep / refresh / bold range.

### Modified Capabilities
None in the main specs (`design-explorations` gains the input; stated in the new capability until archive).

## Impact

- `packages/core`: `generation/explorationPlan.ts` (pitch range directions), exploration instructions reuse the redesign brief section, `compare_feima_design_exploration` concept checks.
- `packages/mcp-server`, `packages/vscode`: `redesign` on `prepare_feima_design_exploration`. Hosted gateway: available, but without audit findings (the site audit is hidden there).
- Content: redesign and explore skills. Docs: `guides/redesign-a-website.md`, explorations guide.
- Evals: `redesign-trattoria` with three concepts, each fixing the audit's problems.
