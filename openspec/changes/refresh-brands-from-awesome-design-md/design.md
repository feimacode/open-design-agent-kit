## Context

The reconcile pipeline (`design-system-sources.json` → `audit-design-systems --write` → `tokens.override.css` and `DESIGN.sections.md` → `apply-overlay` → `sync-content`) already turns reviewed decisions into shipped tokens without touching vendored files. The refresh adds a second source to that pipeline rather than a second pipeline.

## Decisions

**Pin a commit, not a branch.** awesome-design-md stopped taking DESIGN.md pull requests and points readers at getdesign.md, so its contents can change or move without notice. A pinned commit keeps builds reproducible and makes each refresh a reviewed diff.

**Decide per field, not per brand.** In most brands some fields are better on their side (fonts, components) and some on ours (the brand accent). A per-brand switch would force a worse trade.

**`--accent-ink` instead of overloading `--accent`.** Many current sites use a near-black filled button and keep the brand colour for links, highlights and illustration. Our contract has one `--accent` for "primary actions, links, focus". Splitting off the filled-button colour as an alias slot keeps every existing system unchanged (alias resolves to `--accent`) and lets refreshed brands state both. Skills and the brief say: filled primary button uses `--accent-ink`, everything else that says "accent" uses `--accent`.

**Suggestion rule.** Theirs for fonts and components when they name a real family or recipe; ours for `--accent` when theirs is `primary-is-ink` (theirs goes to `--accent-ink`); theirs for background and text when it is a light/dark flip that matches the current site's first screen (marked "check" otherwise). Every row stays a suggestion until decided.

## Risks

- Their values are themselves extractions from May 2026 and may be wrong. The review table links the live site; spot checks with `extract_feima_design_design_system` need a machine with open network access (the cloud container can't reach most brand sites).
- Font families like Styrene or Mona Sans may not be loadable; the existing font fallback rules apply and the brief names the substitute.
