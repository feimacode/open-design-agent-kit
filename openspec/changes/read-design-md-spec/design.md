## Context

The kit's token contract (`TOKEN_SCHEMA`, about 56 tokens) is what every design renders from. Bundled systems carry it in `tokens.css`. User systems may have only a `DESIGN.md`, and then the resolver takes identity tokens from `renderDesignSystemShowcase`, a heuristic prose parse built for the old numbered-section DESIGN.md. A spec-format file has its tokens in YAML, which that parse never looks at, so it picks whatever hex values the prose happens to mention first.

## Decisions

**Spec tokens beat prose, lose to tokens.css.** The spec says the YAML is normative and the prose is context, so YAML must win over our prose guess. `tokens.css` and reviewed overrides stay on top because they are what the kit has checked and what the preview renders.

**A name table, not inference.** Spec files name colours freely (`ink`, `canvas-soft`, `hairline`, `surface-container-low`). A fixed, tested table of common names (Material 3 roles, awesome-design-md names, the names `designMdFrontMatter` writes) gives predictable results; anything else is kept as `--color-<name>` and reported. No colour-distance guessing: a person who wrote `primary: "#171717"` gets a near-black accent, because that is what their file says. The bundled-brand importer handles the "primary is the button ink" case separately, with review.

**Light and dark groups map to schemes.** The spec suggests `colors.light` / `colors.dark` sub-maps for mode-dependent tokens. These map onto the scheme blocks the resolver already reads (`parseSchemeTokens`); top-level colours apply to both.

**Problems are data.** Invalid YAML (three awesome-design-md files today: elevenlabs, raycast, supabase), duplicate top-level keys, broken references and unsupported values come back as a list. The resolver then falls back to the prose parse for what is missing, so a broken file is no worse than today.

## Risks

- Interleaved `yaml` code blocks could appear in prose that isn't tokens (an example in a guide). Only blocks whose top-level keys are spec keys are read.
- YAML goes through `gray-matter`'s js-yaml engine (already a core dependency), so no new package. js-yaml 3 is YAML 1.1; spec files are plain maps and strings, which read the same.
