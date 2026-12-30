## Context

Examples come from two places. 167 are synced from upstream Open Design into `packages/content/assets/open-design/examples/` and are never hand-edited; 32 are ours in `packages/content/local/examples/`, copied over by `apply-local-overlay.mjs`, which refuses an overlay id that collides with an upstream one. `contentIndex.ts` builds an entry per example with `exampleArtifactPath`, and each listing reads the index (MCP and gateway tools, the inline picker) or the assets folder (gallery build, reference generator, VS Code).

`local/curated.json` already exists, but it means "give this entry a slash command", not "show it first", and it has no way to hide anything.

The audit for this change copied each example to a temporary workspace, rewrote `cdn.tailwindcss.com` and `cdn.jsdelivr.net` script URLs to local copies (the cloud container blocks both), wrote an `example.html.artifact.json` sidecar (`kind: deck` with `renderer: deck-html` for deck-mode examples, else `html`) and called core's `checkArtifact`. It took about 13 minutes for 199 examples on three workers.

## Goals / Non-Goals

**Goals:**
- One switch per example that every listing honours, so the gallery can lead with good work tomorrow.
- A way to retire an upstream example without editing `assets/` or shadowing its id.
- A repeatable, network-independent measure of the whole catalogue.

**Non-Goals:**
- Deciding what "good" means beyond "no check errors" (add-gallery-grade-bar).
- Deleting examples. Hidden examples stay in the package and remix by id.

## Decisions

1. **A separate `example-tiers.json`, not frontmatter.** Upstream frontmatter can't be edited, and the overlay can't shadow upstream ids, so the tier must live beside them. Shape:
   ```json
   {
     "poster-hero": { "tier": "hidden", "reason": "clips its title; replaced by poster-gig-night" },
     "poster-gig-night": { "tier": "featured", "replaces": ["poster-hero"] }
   }
   ```
   Unnamed examples are `listed`. *Alternative:* extend `curated.json`. Rejected: it is an array of ids with a different meaning, read by the slash-command generators.

2. **Replacement hides the upstream example automatically.** Iven decided an upstream example is hidden once we replace it. Encoding that as `replaces` on the new example, rather than a manual `hidden` on the old one, keeps the two in step: hide the replacement and the original comes back. An explicit tier on the replaced example wins over the automatic one, so a broken upstream example can be hidden before its replacement exists.

3. **Featured means check-clean, enforced at sync.** The content sync reads the last committed scorecard (`packages/content/local/example-scorecard.json`, refreshed by the script with `--write`) and fails when a featured example has an error. Running Chromium in the sync itself is too slow and needs a browser; the committed scorecard plus the CI job keeps it honest. *Alternative:* trust reviewers. Rejected: the three examples featured today all fail.

4. **Hidden is out of lists, not out of reach.** `listSkills` drops hidden examples when `remixableOnly` is set or a listing asks for examples; `remix_feima_design_example`, `get_feima_design_example_files` and the MCP prompt by id still resolve them. MCP prompts are generated only for listed and featured examples, but a hidden example's old prompt name keeps resolving through the remix tool.

5. **Order: featured first, then the listing's own order.** Featured examples keep the order of `example-tiers.json`, so Iven can arrange the front row.

6. **The scorecard serves the scripts the examples load.** `scripts/check-examples.ts` copies each example into a temporary workspace, rewrites known CDN script URLs (Tailwind's play CDN to `@tailwindcss/browser`, `three`, `gsap` and `chart.js` on jsDelivr to the packages in `node_modules`) and writes the sidecar from the example's mode and aspect hint, so posters are checked at their card size rather than as pages. Remote images and fonts are left alone; a failed remote image shows up as `broken-asset`, which is a real finding for an example meant to work offline. Shards run in parallel (`--jobs`, default 3).

7. **CI blocks only featured errors for now.** Blocking every listed example today would fail on 88 of them. The job reports everything and blocks the featured set; phase 4 widens the gate once the catalogue is clean.

## Risks / Trade-offs

- **Scorecard drift** between the committed file and reality → the weekly run on `dev` opens an issue when a featured example gains an error or the committed scorecard is older than the last upstream sync.
- **Tailwind v4 browser build is not the v3 play CDN** → a few class differences may change layout; the scorecard notes which examples used a substitute, and the gallery build uses the same substitute so what is checked is what is shown.
- **Hiding shrinks the visible catalogue** → the hub says how many examples are listed and links "show all" to the hidden ones with their reasons, so nothing silently disappears.

## Migration Plan

1. Land the mechanism with an empty `example-tiers.json`; every listing unchanged.
2. Commit the first scorecard, then the triage entries (duplicates and broken pieces hidden, up to eight featured).
3. Regenerate the gallery, the reference and the MCP prompts.
