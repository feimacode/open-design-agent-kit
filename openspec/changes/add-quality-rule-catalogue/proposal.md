Roadmap area: Design quality and steering

## Why

The kit's quality rules live in four places that don't point at each other: craft docs tell the agent what to do before building, page scripts check the result, the critic's rubric judges what code can't, and `docs/reference/tools.md` describes the checks for people. A finding says `card-row` but not which principle it enforces or where the agent was told about it; a craft rule like "line length 45 to 75 characters" has no way to say whether anything checks it. Nobody can answer "which of our rules are actually enforced?" without reading the code, which is how the design quality survey of 5 December 2026 had to answer it (11 of 23 principles checked).

Rule sets that agents follow well give every rule an ID and one home: axe-core maps each rule to a WCAG criterion, Impeccable numbers its 59 detector rules, and Astryx numbers its design rules (Astryx study, item 6). The kit's check codes already work as IDs; what is missing is the catalogue that ties each code to its principle, its source, its craft doc and its critic area.

The CLI already has `check --json` and `--fail-on`, but CI systems show findings best as annotations on the changed file. GitHub Actions reads them from `::error` lines.

## What Changes

- **A rule catalogue.** `packages/content/local/quality-rules.json` lists every quality rule once: `id` (the check code, or a `critic:` or `guide:` id for rules nothing measures), `title`, `principle` (one sentence), `source` (for example "WCAG 2.2 SC 1.4.3", "Laws of UX: Von Restorff", "Kit taste rule"), `craft` (craft doc id and heading), `critic` (rubric area, when the critic judges it), `enforcement` (`check`, `critic` or `guidance`), default `severity`, and `fix` (the standard fix sentence). Kit-only rules and upstream craft rules both get an entry; upstream files stay unedited.
- **Every finding knows its rule.** Check results carry `rule: { title, source, enforcement }` from the catalogue next to each finding's `check` code, and the formatted output prints the source in brackets: `contrast [WCAG 1.4.3]`. The critic's findings may name a rule id in a new optional `rule` field.
- **A drift test.** A unit test fails when any code that the page scripts, screen checks, site audit or structural checks can emit has no catalogue entry, or when an entry names a craft doc or heading that doesn't exist.
- **Briefs say what is checked.** Where a brief includes a craft doc, each catalogue rule for that doc with `enforcement: check` adds one line: "Checked after the build as `code`." This generalises the existing note for the anti-slop doc.
- **Generated reference.** `docs/reference/quality-rules.md` is generated from the catalogue: one table per principle group (accessibility, colour, typography and layout, motion, taste, states and copy, brand), with enforcement shown, so the coverage is visible at a glance. The check tables in `docs/reference/tools.md` link to it.
- **GitHub annotations.** `check --format github` prints each finding as `::error` or `::warning` with `file`, `title` (the code and rule title) and the message, then the summary; `--json` keeps working and becomes an alias of `--format json`. The CI guide gets a ten-line workflow example.

## Capabilities

### New Capabilities
- `quality-rule-catalogue`: the catalogue file and its fields, rule data on findings, the drift test, brief lines, the generated reference, and the GitHub output format.

### Modified Capabilities
None. The CLI's existing flags keep their behaviour.

## Impact

- New `packages/content/local/quality-rules.json` and its loader in `ContentIndex`; a script `scripts/generate-quality-rules-doc.mjs` and the generated `docs/reference/quality-rules.md`.
- `Finding` gains optional `rule` in results (not in page scripts); formatting in `checkArtifact.ts`; `packages/cli/src/checkCommand.ts` gains `--format text|json|github`.
- `composeInstructions.ts` brief lines; critic agent output schema gets an optional `rule`.
- Unit tests: drift test, brief line, GitHub format.
- Docs: design quality guide, CLI reference, CHANGELOG, roadmap.
