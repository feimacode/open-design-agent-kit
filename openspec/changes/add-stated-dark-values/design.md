## Context

Bundled systems come from two places. 152 are vendored upstream under `packages/content/assets/open-design/` and are never hand-edited. 46 are kit-authored packages in `packages/content/local/design-systems/`, made by the iOS and TypeUI scaffold scripts and copied into assets by `apply-local-overlay.mjs`. Fixes to upstream systems are recorded as decisions in `local/design-system-sources.json`, and `audit-design-systems` turns them into a generated `tokens.override.css` (`:root` only) and `DESIGN.sections.md`. `add-readable-colour-pairs` makes the resolver read dark blocks (and derive dark values when there are none) from `tokens.css` and the override.

## Goals / Non-Goals

**Goals:** every system whose `DESIGN.md` states its other scheme resolves to those values, with each value traceable to a `DESIGN.md` line and reviewed.

**Non-Goals:**
- Measuring dark values from live sites for bundled systems. Sites drift, and extraction already covers systems users make.
- Inventing values `DESIGN.md` doesn't state. Derivation covers the gaps.
- Editing vendored files.
- Figma variable modes (a roadmap Later item).

## Decisions

### Fix kit systems at the generator, not by hand

The 28 kit systems are generator output. Changing `iosExtraction.mjs` to keep both sides of each pair means re-scaffolds stay correct, and new apps get both schemes for free. The existing scaffold → review → move workflow is kept, so no unreviewed values land.

### Data in JSON, CSS generated

Upstream schemes are recorded as data (`scheme: { mode, values, sources, reviewed }`) next to the existing colour and type decisions, and the CSS is generated. This keeps the overlay's "generated, never hand-edited" rule, puts each value beside the `DESIGN.md` line it came from for review, and lets the drift check compare data rather than parse CSS.

### One file, one extra block

The block goes into the existing `tokens.override.css`, after `:root`, as `[data-theme="dark"]` (or `light`). The resolver from `add-readable-colour-pairs` already reads dark blocks from the override, so no new file type or loader is needed. Overlay validation allows at most one scheme block, with only custom properties.

### Role mapping

Values are mapped to the contract's colour roles (`--bg`, `--surface`, `--fg`, `--muted`, `--border`, `--accent`, and the status colours when stated) by the same role patterns `iosExtraction.mjs` uses (canvas → `--bg`, label primary → `--fg`, and so on). Non-contract names a `DESIGN.md` states (for example "Input Fill Dark") are left out, so the block never introduces names outside the schema.

### Draft, then review

The helper proposes entries with `status: "draft"` and their source lines. Only entries with a `reviewed` date are generated. The review is a person or agent comparing each value with its line. That is the same bar as the existing colour decisions, which all carry a reviewed date.

## Risks / Trade-offs

- **Prose ambiguity.** Some `DESIGN.md` files mention a dark section that is a dark band on a light page, not a dark mode. The helper only drafts from headings or phrases that name a mode ("Dark Mode", "dark theme", "in dark") and needs 3 or more role values. Review catches the rest.
- **Stated values can fail contrast.** They still go through the readable-pair guarantees. Adjustments show in the preview's adjusted list, as for `:root` values.
- **Count may shift.** The 52 is a script count. The helper's report gives the real list, and systems it finds with fewer than 3 values stay derived.
