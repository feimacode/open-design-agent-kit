Roadmap area: Design systems

Depends on: `add-readable-colour-pairs` (reads scheme blocks and derives values when a system has none).

## Why

`add-readable-colour-pairs` derives dark values for systems that don't declare any. That gives a usable dark mode, but a generic one. Many systems already say exactly what their other scheme looks like. Measured on dev @3fa9582 (5 December 2026), 52 of the 198 bundled `DESIGN.md` files give at least three hex values for a named light or dark mode, but only 1 `tokens.css` declares a second scheme:

- **28 systems the kit authored itself** (all generated from awesome-ios-design-md by `extract-ios-design-system.mjs`): apple-music-ios, bluesky-ios, booking-ios, bumble-ios, cash-app-ios, doordash-ios, feeld-ios, flighty-ios, goodreads-ios, linear-ios, lyft-ios, monzo-ios, netflix-ios, nike-run-club-ios, nubank-ios, oura-ios, pocket-casts-ios, reddit-ios, resy-ios, signal-ios, spotify-ios, strava-ios, telegram-ios, things-3-ios, todoist-ios, twitch-ios, uber-eats-ios and whatsapp-ios. `iosExtraction.mjs` already reads "`#A` light / `#B` dark" pairs, but keeps only one mode.
- **24 upstream systems**: claude, discord, expo, github, hashicorp, hud, huggingface, ibm, kraken, linear-app, loom, mintlify, mission-control, mongodb, opencode-ai, resend, spotify, supabase, theverge, trading-terminal, voltagent, webex, wechat and xiaohongshu. Their files are vendored and synced, so a fix has to go through the `local/` overlay. Today the overlay only allows a `:root` block generated from a colour or type decision.

Using the stated values makes "GitHub in dark mode" look like GitHub's dark mode, not a mirrored guess.

## What Changes

- **Kit-authored systems: write both schemes at the source.** `iosExtraction.mjs` keeps both sides of each light/dark pair and writes the second scheme into the scaffold's `tokens.css` as a `[data-theme="dark"]` block, or `[data-theme="light"]` for dark-first apps. Re-running the scaffold for the 28 apps, reviewing it, and moving the result into `local/design-systems/` updates their `tokens.css` files. Nothing here is vendored.
- **Upstream systems: a recorded scheme decision in the overlay.** `design-system-sources.json` gains an optional `scheme` entry per system: the mode, the role → value map transcribed from `DESIGN.md`, the `DESIGN.md` lines each value came from, and a review date. `npm run audit-design-systems` generates the matching block into that system's `tokens.override.css` after its `:root` block. The overlay rules accept exactly one scheme block there, and the file stays generated, never hand-edited.
- **A transcription helper.** `npm run draft-design-system-schemes` scans `DESIGN.md` files for named light and dark modes, with the pair parser generalised from `iosExtraction.mjs`. It proposes `scheme` entries marked `draft` with their source lines. A draft entry is not applied until it has a review date.
- **Partial blocks are completed.** A stated scheme that names only some colour roles is completed by `add-readable-colour-pairs`' derivation for the rest. The readable-pair guarantees apply to stated values as they do to declared ones.
- **Drift and upstreaming.** The content drift check reports a `scheme` entry as redundant once upstream ships its own block for that system. The 24 transcribed blocks are offered upstream as one pull request after they've shipped here.

## Capabilities

### New Capabilities
- `stated-dark-values`: second-scheme extraction for kit-authored systems, scheme decisions and generated scheme blocks for upstream systems, the draft helper, completion of partial blocks, and drift reporting.

### Modified Capabilities
None. The overlay's existing `:root` override behaviour is unchanged.

## Impact

- `packages/content/scripts/iosExtraction.mjs`, `extract-ios-design-system.mjs`: both schemes. The 28 systems' `tokens.css` are regenerated and reviewed.
- `packages/content/scripts/designSystemConsistency.mjs`, `audit-design-system-consistency.mjs`, `apply-local-overlay.mjs`, `check-content-sync.mjs`: `scheme` entries, the generated block, overlay validation and drift.
- New `packages/content/scripts/draft-design-system-schemes.mjs`.
- `packages/content/local/design-system-sources.json`: 24 reviewed `scheme` entries.
- `packages/core/src/generation/designSystemTokens.ts`: completing a partial scheme block by derivation, if `add-readable-colour-pairs` doesn't already.
- Tests: every system with a stated scheme resolves its stated values (or their readable-pair adjustment) in the other scheme. A draft entry is not applied.
- Docs: `local/README.md` (scheme entries), design systems guide, CHANGELOG, roadmap.
