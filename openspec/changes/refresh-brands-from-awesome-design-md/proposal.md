Roadmap area: Design systems

## Why

Our brand systems are a snapshot. Upstream Open Design credits [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) (MIT) for them, and its 71 brand files match awesome-design-md as of 1 May 2026 (commit `fc722f6`). Since then awesome-design-md rewrote 124 files to Google's DESIGN.md spec (8 May) with about 24 named colours and 28 component recipes per brand, and later edits. Upstream Open Design never followed: its `design-systems/` is identical from v0.24.1 (our pin) to v0.27.4. So bumping the pin won't refresh anything.

A blind swap would make many systems worse. Compared on 24 December 2026, for the 66 brands in both catalogues that are in the new format:

- **Primary colour differs in 37.** Mostly meaning, not age: awesome-design-md's `primary` is often the filled button ink (near-black for Vercel, OpenAI, Cal, Clay, Webflow, Shopify), while our `--accent` is the brand colour. Some are real changes (GitHub's green call to action and Mona Sans, Notion `#5645d4`).
- **Body font differs in 27** (Claude Styrene B, Linear Text, GitHub Mona Sans, Resend ABC Favorit).
- **Page background differs in 8** (MongoDB, NVIDIA, Perplexity, opencode, BMW M, HashiCorp, Miro, xAI).
- **99 of 124 files fail Google's DESIGN.md linter**, mostly unitless `0` dimensions; 3 don't parse at all (elevenlabs, raycast, supabase). 6 brand names are deliberately misspelt ("Stripi", "Sentri", "Shopifi", "Slacc", "Supabaze", "Superhumon").

So the refresh needs a converter and a person's decision per brand, the way the October reconcile settled 57 conflicts.

From the awesome-design-md comparison, 24 December 2026, recommendation 3.

## What Changes

- **A pinned second source.** `packages/content/local/awesome-design-md.json` records the awesome-design-md commit we read and maps its folder names to our ids (`linear.app` → `linear-app`, `squareup` → `square`, `mistral.ai` → `mistral-ai`, …). A script fetches that commit only (sparse, like the Open Design sync), never `main`.
- **A converter** (`npm run import-awesome-design-md`): reads each mapped file with the DESIGN.md spec reader from [read-design-md-spec](../read-design-md-spec/), fixes what the linter flags that has one meaning (unitless `0` → `0px`), and proposes our token contract values plus component recipes. For `--accent` it proposes our current value and theirs, and flags `primary-is-ink` when their `primary` is near-neutral (OKLCH chroma under 0.03) while a saturated brand colour exists in their palette.
- **A review table.** The converter writes `design-system-refresh/review.md` (not shipped) with one row per brand and field (accent, button ink, background, text, body and display fonts, radius, components) showing ours, theirs and a suggestion. Decisions go in `local/design-system-refresh.json` per brand and field: `ours`, `theirs`, or a literal value, with a reason, as `design-system-sources.json` does today.
- **Applied through the existing overlay.** Decisions generate `tokens.override.css` entries (the reconcile pipeline) and the spec `components` block in that system's generated front matter ([add-catalogue-design-md-tokens](../add-catalogue-design-md-tokens/)). A new `--accent-ink` contract slot (default: alias of `--accent`) carries the filled-button colour where a brand's button is ink and its accent is a colour, so neither is lost.
- **Prose stays ours by default.** Upstream prose is kept unless a brand's decision says `prose: theirs`; then their body text ships as a kit-authored package in `local/design-systems/<id>/` with our naming ("Design System Inspired by <Brand>", real brand names restored), credited.
- **Credit.** `packages/content/notices/` gains an awesome-design-md (MIT) notice; each refreshed system's `manifest.json` `source` names the commit.
- **Bring it back upstream.** Offer the converter and the decided values to upstream Open Design as one pull request (a task, not a requirement).

Not in this change: the 55 brands we don't have yet ([add-awesome-design-md-brands](../add-awesome-design-md-brands/)), following awesome-design-md automatically, getdesign.md (not in the repository and partly paid).

## Capabilities

### New Capabilities
- `design-system-refresh`: refreshing bundled brand systems from a pinned awesome-design-md commit through a reviewed decision per brand and field.

### Modified Capabilities
None. `--accent-ink` is added to the token contract as an alias slot, which needs no change to existing requirements.

## Impact

- New: `packages/content/local/awesome-design-md.json`, `local/design-system-refresh.json`, `scripts/import-awesome-design-md.mjs`, a notice file.
- Changed: overlay generation, the token schema (`--accent-ink`), the brief's button guidance, CHANGELOG list of systems whose tokens changed.
- Needs a person: Iven decides the review table (about 66 brands × 8 fields; suggestions pre-filled).
