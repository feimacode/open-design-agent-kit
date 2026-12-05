## Context

Check codes are strings emitted from page scripts (`poster/pageScripts.ts`), screen checks, the site audit and edit guard. Craft docs come from upstream (`packages/content/assets/open-design/craft/`) and the local overlay (`packages/content/local/craft/`), joined by `craft-requires.json`. The taste guidance already adds a note naming check codes for anti-slop rules.

## Goals / Non-Goals

**Goals:** one place answers "what is this rule, where does it come from, who enforces it"; drift between code, docs and briefs is caught by a test.

**Non-Goals:** renaming existing codes (they are in users' check histories and `data-od-allow` attributes); scoring designs by rule count; moving check logic into data.

## Decisions

### Check codes are the IDs

Existing codes (`contrast`, `card-row`) are already stable, short and in use. Rules nothing measures get prefixed ids (`critic:purpose-hierarchy`, `guide:line-length`) so they can move to `check` later without changing their meaning, only their prefix and enforcement.

### JSON in the local overlay

The catalogue is kit data, not upstream content, so it lives in `packages/content/local/`, like `surfaces.json` and `craft-requires.json`. JSON keeps the loader and the drift test simple; the generated Markdown is the readable view.

### Rule data added after the page scripts run

Page scripts run inside the page and stay small. Rule data is joined in Node when the result is built, so the page scripts don't change.

### `--format github` rather than a new command

`check` already does the work and exits non-zero with `--fail-on`. A format flag adds annotations without a second code path. File and line come from the entry path; findings have no line numbers, so annotations attach to the file.

## Risks / Trade-offs

- **Upkeep.** Every new check needs a catalogue entry. The drift test makes that a failing test rather than a review comment.
- **Source claims.** A wrong WCAG reference would mislead. Sources are reviewed once against the WCAG 2.2 Understanding pages when the catalogue is first written.
