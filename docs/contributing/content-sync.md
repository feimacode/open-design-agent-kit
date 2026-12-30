# Content sync

The skills, design templates, design systems, craft rules and examples come from upstream [Open Design](https://github.com/nexu-io/open-design) and are **vendored into this repo** (committed, about 15 MB) rather than fetched at runtime. This page covers how that content gets in, how our own additions sit on top, and what keeps every copy consistent.

## The pipeline

```mermaid
flowchart TD
  up["upstream open-design<br/>pinned tag (DEFAULT_OPEN_DESIGN_REF)"] -->|"sparse clone"| sync["packages/content/scripts/<br/>sync-open-design-content.mjs"]
  local["packages/content/local/<br/>skills/, craft/, prompts/, design-systems/, curated.json"] -->|"apply-local-overlay.mjs"| assets
  sync --> assets["packages/content/assets/open-design/<br/>+ MANIFEST.json"]
  assets -->|"copy-content-assets.mjs"| vsassets["packages/vscode/assets/open-design/"]
  assets -->|"generate-featured-prompts.mjs"| vsprompts["packages/vscode/prompts/featured/ + prompts/local/<br/>+ package.json chatPromptFiles"]
  assets -->|"generate-claude-skills.mjs"| cskills["packages/claude-plugin-local/skills/ (local)<br/>packages/claude-plugin/skills/ (hosted)"]
  assets -->|"generate-codex-skills.mjs"| xskills[".agents/skills/"]
  cskills -->|"copy-skill-content.mjs"| cliassets["packages/cli/assets/"]
  xskills -->|"copy-skill-content.mjs"| cliassets
```

Run the whole pipeline with:

```bash
npm run sync-content
```

## Upstream pin

`sync-open-design-content.mjs` shallow-clones the **official repo at a tagged release** (`DEFAULT_OPEN_DESIGN_REF`, e.g. `open-design-v0.22.2`), sparse-checking out only `skills`, `design-templates`, `design-systems`, `craft` and `plugins/_official/examples`. For each design system `DESIGN.md`, `manifest.json`, `tokens.css` and `components.html` (the brand's reference component sheet) are copied. A sheet is vendored only when `component-sheet.mjs` finds it safe to show: upstream's `onsubmit="event.preventDefault()"` is dropped, and a sheet with any other script, event handler, frame, `javascript:` URL or resource from outside Google Fonts is left out and listed in `MANIFEST.json` (`componentSheetsLeftOut`; today `tom-modern`, which has a script). The rest of upstream's package isn't vendored: `components.manifest.json` (an inventory nothing reads, 1.5 MB), `USAGE.md` (mostly the same boilerplate per system), `design-tokens.json` and `tailwind-v4.css` (derived from `tokens.css`, which the kit converts itself), `preview/` pages and translated `DESIGN-<lang>.md` files. Examples over 2 MB are skipped. The result and its source commit are recorded in `assets/open-design/MANIFEST.json`.

To update: check the [upstream tags](https://github.com/nexu-io/open-design/tags), bump `DEFAULT_OPEN_DESIGN_REF`, run `npm run sync-content`, and review the diff. For testing against a fork, set `OPEN_DESIGN_SRC` (a local checkout), `OPEN_DESIGN_REPO` or `OPEN_DESIGN_REF`. See [the variables](../reference/settings-and-env.md#contributor-only-variables).

## Local overlay

Files under `packages/content/assets/open-design/` are never hand-edited. This project's own content lives in `packages/content/local/` and is layered on top by `apply-local-overlay.mjs`, which runs at the end of every sync or alone via `npm run apply-overlay --workspace=@feimacode/open-design-agent-kit-content`:

- `local/skills/<id>/SKILL.md`: extension-authored skills (e.g. `social-youtube-thumbnail`). An id that collides with an upstream skill or template fails the sync.
- `local/craft/<id>.md`: craft docs the kit owns (e.g. `ux-writing`, `action-states`), copied beside upstream's into `assets/open-design/craft/` and resolved like any craft doc. An id that collides with an upstream craft doc fails the sync. To change an upstream rule, write a separate doc that says which one it supersedes with a `Supersedes \`<id>.md\`: "<quoted upstream text>"` line; the content check fails when the quoted text disappears upstream, so a sync that changes it gets a second look.
- `local/craft-requires.json`: extra craft docs per skill or design-template id (`{ "web-prototype": ["state-coverage", "ux-writing", "action-states"] }`), added after the entry's own `od.craft.requires` when content loads, so upstream `SKILL.md` files stay unedited. An unknown skill or craft id fails the content check.
- `local/prompts/<name>.md`: host-agnostic prompts (e.g. `social-post.md`), rendered per host by the generators.
- `local/design-systems/<id>/tokens.override.css` and `DESIGN.sections.md`: generated fixes for an upstream design system whose `DESIGN.md` and `tokens.css` describe different looks. The first is applied on top of the vendored `tokens.css` when tokens resolve; the second replaces whole sections (Color, Typography, Spacing & Grid) of the loaded `DESIGN.md`. Neither vendored file is touched. The id must exist upstream and the folder may hold only these two files; see `local/README.md`.
- `local/design-systems/<id>/refresh.json`: values taken from [awesome-design-md](https://github.com/VoltAgent/awesome-design-md) for a bundled brand, written by `scripts/import-awesome-design-md.ts --apply` from the decisions in `local/design-system-refresh.json`. Its tokens are appended to the override; its `components` go into the generated DESIGN.md front matter. See [Refreshing brands from awesome-design-md](#refreshing-brands-from-awesome-design-md).
- `local/design-system-sources.json`: which side is the truth, per system, for colour and for type. See [Design system consistency](#design-system-consistency).
- `local/curated.json`: extra entries that get a curated command even though upstream doesn't flag them. An unknown id fails generation.

See [Adding a skill or prompt](adding-a-skill-or-prompt.md).

## Design system consistency

Most of upstream's template `DESIGN.md` files (the ones whose colour bullets end "Token from style foundations") name a different primary colour and font from their own `tokens.css`, so a brief or a Claude Design export would carry two brands. The audit compares the template's Primary, Success, Warning, Danger, Background, Surface and Text colours, its font families, and its type and spacing scales with the resolved tokens:

```bash
npm run audit-design-systems --workspace=@feimacode/open-design-agent-kit-content              # side-by-side table
npm run audit-design-systems --workspace=@feimacode/open-design-agent-kit-content -- --suggest  # rows for undecided systems
npm run audit-design-systems --workspace=@feimacode/open-design-agent-kit-content -- --write    # regenerate the overlays
npm run apply-overlay --workspace=@feimacode/open-design-agent-kit-content
```

Each system is `consistent`, `tokens-placeholder`, `design-placeholder` or `conflict`. A suggestion makes the placeholder side lose (`#2563eb`, `#3b82f6`, or Inter alone against a named family) and otherwise keeps `tokens`, which is what renders today. Review the table, change `color` or `type` where the system's name and summary describe the other side (`lingo` is the playful green Nunito of its `DESIGN.md`), write a reason, and delete `"suggested"`. A `"design"` decision generates a `tokens.override.css`; a `"tokens"` one generates a `DESIGN.sections.md`. Light/dark polarity, the eight-step type scale and spacing always follow `tokens.css`, so both files end up agreeing.

When a sync changes a system's resolved tokens, list it in the release notes: designs made in it will look different.

## DESIGN.md front matter

After the overlay, `scripts/build-design-md-front-matter.ts` (run by `npm run sync-content`) writes [Google DESIGN.md](https://github.com/google-labs-code/design.md) front matter into every bundled `DESIGN.md` and its VS Code mirror, from the resolved tokens (`tokens.css`, override, refresh). The block's `x-generated-by` key marks it: the content check ignores it when comparing overlay files, and the next run replaces it. A file with its own front matter (`totality-festival`) is left alone. `--check` runs in `npm run lint`, and `scripts/test/design-md-lint.test.mjs` runs Google's linter (`@google/design.md`, pinned) on every generated file.

## Refreshing brands from awesome-design-md

Upstream's brand systems came from awesome-design-md before it moved to Google's format (May 2026). `packages/content/local/awesome-design-md.json` pins a commit and maps its folders to our ids: `refresh` (a bundled brand), `import` (a new kit package) or `available`. Two of its folders aren't the brands with our ids: our `sketch` and `square` are TypeUI styles, so awesome-design-md's `sketch` and `squareup` map to `sketch-app` and `square-web`.

1. `npx tsx scripts/import-awesome-design-md.ts` fetches the pinned commit and writes `packages/content/design-system-refresh/review.md` (and `proposals.json`): ours, theirs and a suggestion per field (accent, button ink, background, text, fonts, radius, components). Their `primary` is often the near-black button fill, not the brand colour; those rows are flagged `primary-is-ink` and go to `--accent-ink`.
2. A person decides in `local/design-system-refresh.json` (`ours`, `theirs` or a literal value), or accepts the suggestions with `--accept <ids|all>`.
3. `--apply` writes `refresh.json` files and new packages under `local/`; then `npm run apply-overlay` and `npm run sync-content`. `--check` (in `npm run lint`) fails when they don't match the decisions.

Files that state the getdesign.md License in their own front matter, instead of the repository's MIT licence (the 50 added in December 2026), are marked `licence: getdesign.md` and skipped: [that licence](https://getdesign.md/license) allows using a file in your own projects but not republishing it in a public repository or collection, which a bundled catalogue is. The MIT notice ships in `notices/LICENSE-awesome-design-md.txt`.

## Curation

An entry gets a one-step command when upstream frontmatter has `featured`, `recommended` or `od.default_for`, or when it's listed in `local/curated.json`. That rule lives once in `packages/content/scripts/curatedEntries.mjs` and drives the VS Code prompt files, the Claude skills and the Codex skills.

## Drift checks (`npm run lint`)

| Check | Fails when |
|---|---|
| `packages/content/scripts/check-content-sync.mjs` | The pinned ref and `MANIFEST.json` disagree, an overlay file is missing or stale in `assets/`, a vendored `tokens.css` is missing, a token override repeats a value upstream now has (delete it), `craft-requires.json` names an unknown skill or craft id, a local craft doc's `Supersedes` quote no longer matches upstream, or a template design system whose `DESIGN.md` and `tokens.css` disagree has no confirmed decision or a stale generated overlay. |
| `packages/vscode/scripts/check-content-mirror.mjs` | The VS Code mirror differs from `packages/content`. |
| `packages/claude-plugin-local/scripts/check-skills-sync.mjs` | Generated Claude skills don't match the curated set and local prompts. |
| `packages/codex/scripts/check-codex-skills-sync.mjs` | Generated Codex skills don't match, or a local-prompt skill gained an explicit-only policy. |
| `packages/cli/scripts/check-cli-assets-sync.mjs` | The CLI's copied skills are stale. |
| `scripts/check-docs.mjs` | A tool, setting, env var, command or CLI flag is undocumented, or a docs link is broken. |

Every failure message names the command that fixes it, usually `npm run sync-content`. Don't hand-edit generated output: `prompts/featured/`, `prompts/local/`, `packages/claude-plugin/skills/`, `packages/claude-plugin-local/skills/` and `.agents/skills/`. The overview skill's source is `packages/content/local/overview/SKILL.md`.
