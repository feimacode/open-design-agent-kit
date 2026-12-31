# Roadmap

Last reviewed: 5 December 2026 (on `dev` after release 0.5.1; 80 finished OpenSpec changes archived).

This roadmap groups the kit's feature work into **northstar areas**. Each area has one northstar statement: the outcome we are building toward. New features should move at least one area closer to its northstar. If a feature fits no area, that is a signal to either rethink the feature or propose a new area here first.

The first four areas are the product's core. Areas 5 to 8 were added because most of the past month's work landed there and would otherwise have no home. They can be merged or dropped if they stop earning their place.

| # | Area | Northstar, in one line |
| --- | --- | --- |
| 1 | [Design systems](#1-design-systems) | Any brand, from any source, becomes a trustworthy system that every design follows. |
| 2 | [Portfolios](#2-portfolios) | A designer enters their work once and gets every portfolio they need. |
| 3 | [Import and export](#3-import-and-export) | Work comes in from wherever it lives and goes out in the format the next person needs, editable where possible. |
| 4 | [Artifact management](#4-artifact-management) | Every design is a durable artifact you can find, preview, share, review and pick up again anywhere. |
| 5 | [Design quality and steering](#5-design-quality-and-steering) | Designs are judged and fixed before a person sees them, and steered precisely after. |
| 6 | [Professional workflows](#6-professional-workflows) | Product builders, web agencies and small sellers finish real jobs end to end. |
| 7 | [Hosts and distribution](#7-hosts-and-distribution) | The kit works, and is easy to find and install, in every agent people already use. |
| 8 | [Community and growth](#8-community-and-growth) | People share public work made with the kit and help build it. |

## How to use this roadmap

**Stages.** Each area lists items in five stages:

- **Shipped:** merged into `dev`, so it is in the `next` preview builds and the next release (see [Branches and channels](contributing/releasing.md#branches-and-channels)). Manual or live checks may still be open; those are listed under *In progress*.
- **In progress:** an open pull request, a merged change with checks left, or a proposal under review.
- **Next:** recommended or agreed as the next work in the area.
- **Later:** wanted, not scheduled.
- **Parked:** decided "not now", with the reason and what would reopen it.

**Proposing work.** Start an [OpenSpec](../openspec/) change as usual, and add a line near the top of its `proposal.md`:

```markdown
Roadmap area: Design systems
```

Then add or move the item here in the same pull request. A change can serve two areas; name the main one first.

**Keeping it current.** When a pull request merges, move its item to *Shipped*. When a decision parks or reopens an item, record it with the date. Review the whole page after each release.

Links point to the OpenSpec change (open or archived) and to the pull requests that proposed (→) and implemented it.

---

## 1. Design systems

**Northstar:** any brand or style, from a website, a design tool, a document or a codebase, becomes a design system the agent can trust. Every later design follows it, checks hold it to account, and it travels to Claude Design and other tools unchanged.

### Shipped

- **198 bundled systems, reconciled.** Where a system's `DESIGN.md` and `tokens.css` disagreed, one source was picked per system and recorded ([reconcile-design-system-sources](../openspec/changes/archive/2026-12-05-reconcile-design-system-sources/), [#20] → [#21]).
- **Smart matching.** `recommend_feima_design_design_systems` ranks systems from the brief, with curated descriptors ([add-design-system-matching](../openspec/changes/archive/2026-12-05-add-design-system-matching/), [#19]). The nearest bundled system to an extracted brand ([add-nearest-design-system](../openspec/changes/archive/2026-12-05-add-nearest-design-system/), [#106] → [#107]).
- **Brand from a website.** `extract_feima_design_design_system` measures a live site ([add-design-system-from-url](../openspec/changes/archive/2026-12-05-add-design-system-from-url/), [#21]), with consent-banner hiding, scrolling and a phone pass ([extend-site-extraction](../openspec/changes/archive/2026-12-05-extend-site-extraction/)). It also captures logos and voice ([add-brand-kit-capture](../openspec/changes/archive/2026-12-05-add-brand-kit-capture/)), takes screenshots, CSS or a PowerPoint template where the site can't be opened ([add-brand-from-screenshot-or-css](../openspec/changes/archive/2026-12-05-add-brand-from-screenshot-or-css/)), and keeps later designs on brand ([connect-brand-design-systems](../openspec/changes/archive/2026-12-05-connect-brand-design-systems/)). All four came from [#87] → [#102].
- **More accurate extraction.** Modern colour formats such as `oklch()` ([fix-modern-colour-formats](../openspec/changes/archive/2026-12-05-fix-modern-colour-formats/)), accent candidates with confidence ([add-accent-candidates](../openspec/changes/archive/2026-12-05-add-accent-candidates/)), coverage voting across pages ([add-coverage-voting](../openspec/changes/archive/2026-12-05-add-coverage-voting/)), runtime motion ([add-runtime-motion](../openspec/changes/archive/2026-12-05-add-runtime-motion/)), and a review of the site's own component restyled ([add-component-restyle-review](../openspec/changes/archive/2026-12-05-add-component-restyle-review/)). All from [#106] → [#107].
- **Honest extraction on the hosted server.** The agent's browser runs the kit's measurement script and sends it back as a `measured` source; unmeasured tokens stay on defaults, are listed under "Not measured" and flagged by `brand-unmeasured`; hosted results give links, not paths ([add-browser-measured-source](../openspec/changes/archive/2026-12-05-add-browser-measured-source/), [keep-hosted-extraction-honest](../openspec/changes/archive/2026-12-05-keep-hosted-extraction-honest/), [#157] → [#158]).
- **From design tools.** Figma files ([archive/2026-11-10-add-design-system-from-figma](../openspec/changes/archive/2026-11-10-add-design-system-from-figma/), [#130] → [#131]) and Canva designs ([add-design-system-from-canva](../openspec/changes/archive/2026-12-05-add-design-system-from-canva/), [#130] → [#132]).
- **From your app.** An app's own tokens and components become its design system ([archive/2026-11-02-add-design-from-app](../openspec/changes/archive/2026-11-02-add-design-from-app/), [#86] → [#88]).
- **Claude Design.** Every bundled system ships a ready Claude Design build, checked in lint ([add-claude-design-system-builds](../openspec/changes/archive/2026-12-05-add-claude-design-system-builds/), [#23] → [#24]). `export_feima_design_design_system` exports custom systems ([#102]).
- **Motion vocabulary.** A fuller set of durations, easings, stagger and travel derived from the three core motion tokens, with speed and bounce dials, filled from measured site motion and stated in the brief, plus a film craft doc ([add-motion-vocabulary](../openspec/changes/archive/2026-12-05-add-motion-vocabulary/), [#150] → [#151]).
- **Chart colours.** Six series colours, a sequential ramp, up and down, grid and axis derived from each system's own colours, each readable on its background; light values only so far ([add-chart-tokens](../openspec/changes/add-chart-tokens/), [#165] → [#166]).
- **Readable colour pairs and the other scheme.** `-on` and `-text` pairs at 4.5:1 for every system (a failing `--accent-on` replaced in 62), a dark or light scheme from the system's own block or derived, with chart colours for both; in the brief only when asked ([add-readable-colour-pairs](../openspec/changes/add-readable-colour-pairs/)).
- **Stated dark and light values.** The other scheme a `DESIGN.md` states, transcribed with its source lines: 24 kit iOS systems at their generator, GitHub, IBM and Xiaohongshu through reviewed overlay entries; partial blocks completed at readable ratios; a light theme for dark-first Claude Design builds ([add-stated-dark-values](../openspec/changes/add-stated-dark-values/)). Left: offer the three upstream blocks upstream (task 4.2).
- **Earlier foundations.** Active design system per workspace, custom and imported systems, mobile systems, and a preview page (archived changes from September and October 2026).
- **Brand templates with locked slots.** `save_feima_design_template` turns a design into a template (slots proposed from its `data-od-field` parts, confirmed by the person, everything else locked); `fill_feima_design_template` makes designs from values or one per spreadsheet row, refills outdated ones and detaches; the check compares a filled design with its template outside the slots (`template-lock`) and checks slot values ([add-brand-template-slots](../openspec/changes/add-brand-template-slots/)). Left: slot outlines in the preview, a templates group in the preview list, a job-file `template` key, live check.
- **Logos and icons.** SVG files are designs: cleaned and given part ids on registration, shown on a light, dark and 16/32/128 px stage in every preview, checked, versioned, and exported as exact-size PNGs. `feima-design-logo` makes directions and a logo pack with a usage sheet; `feima-design-icons` makes sets; `get_feima_design_icons` returns bundled Lucide icons (ISC) in the design system's `--icon-*` stroke and size, its own `icons/` first; site extraction fills the icon tokens and design system exports carry `icons/` and logo files ([add-logo-and-icon-designs](../openspec/changes/add-logo-and-icon-designs/)). SVG survey, 9 December 2026, recommendation 2.
- **Display fonts from SVG lettering.** `feima-design-font` draws a brand's capitals, figures and punctuation as SVG glyphs on a 1000-unit grid (from a brief or a logo's wordmark, starter set H O N S 0 first); `build_feima_design_font` (and `font build` in the CLI) outlines strokes with PathKit, merges overlaps and writes an OTF, a WOFF2, `font.css` and a specimen, with GPOS kerning and font checks (missing glyphs, open contours, name clash, metrics, stems, spacing, kerning suggestions); `installTo` adds it to a design system's `fonts/` and `--font-display`; the design check flags text the font can't set. Sample: Kiln Display ([add-display-fonts](../openspec/changes/add-display-fonts/)). Font question, 25 December 2026.
- **Read the DESIGN.md spec.** A `DESIGN.md` written to Google's DESIGN.md spec (Stitch, awesome-design-md, getdesign.md) is read from its YAML tokens (a custom system can be one) instead of guessed from prose, with a fixed name table, light and dark groups and component recipes ([read-design-md-spec](../openspec/changes/read-design-md-spec/)).
- **Catalogue files in the spec format.** Every bundled `DESIGN.md` gets spec front matter generated from its tokens, checked by Google's linter ([add-catalogue-design-md-tokens](../openspec/changes/add-catalogue-design-md-tokens/)). Recommendation 2.
- **Upstream component sheets.** 151 of upstream's per-brand `components.html` sheets vendored after a safety check: a Components tab in the VS Code preview and the gallery, `include: ["components"]` on the files tool, a brief pointer for cards, pricing, forms, metrics and code, and Claude Design component previews cut from them ([vendor-upstream-component-sheets](../openspec/changes/vendor-upstream-component-sheets/)).

### In progress

- awesome-design-md refresh: the converter, review table (71 bundled brands), `--accent-ink` slot and `refresh.json` overlay are built; waiting on the per-brand decisions (task 3.1 of [refresh-brands-from-awesome-design-md](../openspec/changes/refresh-brands-from-awesome-design-md/)).
- New awesome-design-md brands: the converter writes kit packages, but 19 of the first 20 files carry the getdesign.md License, which forbids republishing them in a public repository; pick MIT-licensed brands instead (12 left) or ask VoltAgent ([add-awesome-design-md-brands](../openspec/changes/add-awesome-design-md-brands/)).
- Measured source: probe Claude in Chrome's `javascript_tool` on two strict-CSP sites and pick the default route, loader or inline script (task 3.2 of [add-browser-measured-source](../openspec/changes/archive/2026-12-05-add-browser-measured-source/)). Then redeploy the hosted gateway.
- Canva: live check with a real design in Claude and through the hosted gateway (task 3.3 of [add-design-system-from-canva](../openspec/changes/archive/2026-12-05-add-design-system-from-canva/)). Needs a machine that can reach Canva's export host.
- Extraction benchmark: the first baseline, and before/after numbers for accent candidates and coverage voting ([add-extraction-benchmark](../openspec/changes/archive/2026-12-05-add-extraction-benchmark/)). Needs a machine with open network access.
- Claude Design: import one system through "Add design system → GitHub repo" (task 4.2 of [add-claude-design-system-builds](../openspec/changes/archive/2026-12-05-add-claude-design-system-builds/)).
- Upstream reports: the source-conflict audit table and the summaries that say "dark" over light tokens ([reconcile-design-system-sources](../openspec/changes/archive/2026-12-05-reconcile-design-system-sources/) 5.2, [add-design-system-matching](../openspec/changes/archive/2026-12-05-add-design-system-matching/) 1.4).
- Logos and icons: the eval (a logo brief and an icon set brief, kit against bare model, judged on the 16 px render) and live runs in Claude Code and Claude Desktop (tasks 4.2 and 4.3 of [add-logo-and-icon-designs](../openspec/changes/add-logo-and-icon-designs/)).
- A motion document per film: built (MOTION.md written after the first build, checked against the page, drafted from a reference video, read on remix); left: the live runs in Claude and ChatGPT ([add-film-motion-doc](../openspec/changes/add-film-motion-doc/)).
- Display fonts: a live run of the font skill from the Luma wordmark (stroked letters) in one host, and Iven's panel score for the Kiln Display sample (task 4.4 of [add-display-fonts](../openspec/changes/add-display-fonts/)).

### Next

- **Gallery in every host.** Turn the public gallery on and link it from the list, recommend and picker tools in every host, so a browsing request gets a link instead of a hand-built page ([link-gallery-in-every-host](../openspec/changes/link-gallery-in-every-host/)). ChatGPT desktop test, 17 December 2026. Built 18 December 2026; left: redeploy the gallery, then switch `live` on.
- **Compare in the gallery.** Two to four systems side by side on the same sample pages, picked on the hub or linked by the recommend tool ([add-gallery-compare](../openspec/changes/add-gallery-compare/)). Built 18 December 2026; goes public with the redeploy above.
- Offer the three transcribed upstream scheme blocks (GitHub, IBM, Xiaohongshu) upstream as one pull request (task 4.2 of [add-stated-dark-values](../openspec/changes/add-stated-dark-values/)).

### Later

- Examples gallery shown in the active design system, so people pick a layout already in their colours (Canva survey, item 8).
- Palettes generated from one pinned brand colour (Astryx study, item 3).
- Corner radius by role with one roundness dial and a nested-corner rule; motion as two dials moved into [add-motion-vocabulary](../openspec/changes/archive/2026-12-05-add-motion-vocabulary/) (Astryx study, item 4).
- Numbered design rules that checks can cite (Astryx study, item 6).
- Figma variable modes (light/dark from Figma), follow-up to the Figma change.
- Team design-system package with version, owner and a CI check, and an "ask, don't invent tokens" rule (team collaboration research, item 4).

### Parked

- Nothing.

## 2. Portfolios

**Northstar:** a designer enters their work once (projects, facts, pictures, and how private each one is) and gets every portfolio they need from it: a site, an interview deck, versions tailored to each application, and share packs for Dribbble, Behance and LinkedIn. Private client work stays private.

### Shipped

- **Work library** ([#133] → [#135], archived in [#139]): projects, facts, outcomes with their source, and imported work (files, live pages, kit designs, Figma frames) entered once, with a privacy level per project and picture, redaction boxes and alt text kept as a draft until confirmed.
- **Portfolio site and interview deck** ([#136]): a home page, case studies and about page as one site, and a 30, 45 or 60 minute interview deck with presenter notes, minute budgets and backup slides; portfolio checks and a "How I worked" block built only from the kit's own records.
- **Tailored versions and privacy ceilings** ([#137]): targets for a job, client, school or promotion, a PDF recipe with size limits, and export and publish that refuse work stricter than the version allows.
- **Portfolio in the library:** the portfolio is part of a library, projects link the library's designs by id and appear in its index, "work library" became "portfolio", and private assets stay out of git ([portfolio-in-library](../openspec/changes/archive/2026-12-05-portfolio-in-library/), [#202] → [#203], tool renamed in [#205]).
- **Share packs and review rounds** ([#138]): Dribbble, Behance, LinkedIn document and marketplace formats with platform limits from their help pages, device frames on imported screens, an anonymised unlisted version for community critiques, and pasted feedback recorded as comments (`import_feima_design_comments`).

### In progress

- Nothing beyond the checks under Next.

### Next

- Public portfolio projects on a creator's gallery page, and a making-of from the library's records ([add-creator-story](../openspec/changes/add-creator-story/), proposed).
- Re-check the limits marked unverified in `share-platforms.json` (LinkedIn document size and pages, Contra cover) before each release.
- Redeploy the hosted gateway so it offers the portfolio tools.

### Later

- A fuller process story: earlier versions and decisions over time, beyond the records the "How I worked" block lists now.
- Learning a designer's own style from their past work.
- Checks for each situation (job application, school application, client pitch).

### Parked

- Nothing.

## 3. Import and export

**Northstar:** bring work in from wherever it lives (documents, apps, websites, Figma, Canva, image folders) and send designs out in the format the next person needs: print-ready, editable in PowerPoint or Canva, or as code in the app's own stack.

### Shipped

- **Decks:** PDF and picture-per-slide PowerPoint ([archive/2026-09-25-deck-pptx-pdf-export](../openspec/changes/archive/2026-09-25-deck-pptx-pdf-export/)), and **editable PowerPoint** with real text boxes and shapes ([archive/2026-11-04-add-editable-pptx-export](../openspec/changes/archive/2026-11-04-add-editable-pptx-export/), [#103] → [#104], archived in [#105]).
- **Print:** poster formats, bleed, crop marks and preflight; card and shop formats; print-house image presets ([add-card-and-shop-formats](../openspec/changes/archive/2026-12-05-add-card-and-shop-formats/), [add-print-house-images](../openspec/changes/archive/2026-12-05-add-print-house-images/), [#33] → [#34]).
- **Social, email and paste:** social post export, HTML email, and paste into WeChat, Notion and newsletters (archived changes, October 2026); YouTube channel banner preset ([#322](https://github.com/feimacode/open-design-agent-kit/issues/322), [proposal](../openspec/changes/add-youtube-channel-banner/)).
- **Motion:** MP4 and GIF export (archived change, October 2026).
- **Code:** promote a design to app code, a component set on MUI or shadcn ([add-component-library-port](../openspec/changes/archive/2026-12-05-add-component-library-port/), [#37] → [#38]), and Expo with NativeWind ([add-expo-nativewind-target](../openspec/changes/archive/2026-12-05-add-expo-nativewind-target/), [#93] → [#97]).
- **Design tools:** push to and pull frames from Figma, publish to Canva, including a private upload from the server ([canva-upload-from-server](../openspec/changes/archive/2026-12-05-canva-upload-from-server/)).
- **Inputs:** a deck from a document (archived change, October 2026), a design from your app ([#88]), a site's content for a redesign ([#100]), and `PRODUCT.md` / `DESIGN.md` interop with Impeccable ([add-impeccable-interop](../openspec/changes/archive/2026-12-05-add-impeccable-interop/), [#73] → [#74]).
- **Start from a reference video:** measure a supplied video's cuts, frames and soundtrack, build from the measurements, and compare the result at the cut times; files only ([add-reference-video-replication](../openspec/changes/archive/2026-12-05-add-reference-video-replication/), [#150] → [#151]).
- **Sound and captions in video export:** `<audio>` tracks and a music bed mixed into MP4 and WebM, loudness normalised, burned-in captions with a `.vtt` sidecar, and a check that the audio is there ([add-video-sound-and-captions](../openspec/changes/archive/2026-12-05-add-video-sound-and-captions/), [#150] → [#151]; vendoring upstream's audio examples is deferred).
- **Claude artifacts in:** Claude chat artifacts (HTML and React) and Claude Design export ZIPs become kit designs with their origin recorded, through `import_feima_design_claude_artifact`; the ZIP route works in every host ([add-claude-artifact-import](../openspec/changes/archive/2026-12-05-add-claude-artifact-import/), [#200] → [#201], [guide](guides/showcase-your-designs.md#pages-from-claude)).
- **Claude Design canvases in:** a canvas's artboards, read by the agent's Artifact tool, imported as kit designs (holes filled, flows kept clickable, uploads saved, suggested moments, re-import by hash), so checks, moments, showcases and exports work on them ([add-claude-design-import](../openspec/changes/add-claude-design-import/), [#193] → [#195]; kept open until a real canvas confirms the format).
- **Boards in and out:** Excalidraw and tldraw files, Mermaid flowcharts and mind maps, and Miro, Claude Whiteboard and FigJam content carried by the agent's own connectors, with what can't be carried listed and re-import in place ([add-board-bridge](../openspec/changes/add-board-bridge/), [#231] → [#232]).
- **SVG export.** Logos, icons, charts, QR codes, diagrams and SVG designs export as clean `.svg` files: computed paint written as attributes, colours in hex, ids made unique, text turned into shapes from the page's font files, with `web`, `office`, `figma`, `canva` and `print` profiles; `part` picks a drawing by `data-od-id` ([add-svg-export](../openspec/changes/add-svg-export/)). SVG survey, 9 December 2026, recommendation 1.

### In progress

- Canva private upload: confirm the file appears in Canva Uploads from Desktop Chat (task 3.1 of [canva-upload-from-server](../openspec/changes/archive/2026-12-05-canva-upload-from-server/)).
- Component set: end-to-end runs on a fresh MUI app and a shadcn app (tasks 4.2 and 4.3 of [add-component-library-port](../openspec/changes/archive/2026-12-05-add-component-library-port/)).
- Claude artifact import: built against hand-written fixtures; left: the probes on a real export ZIP and two real artifacts (tasks 1.1, 1.2), live runs in Claude Code and ChatGPT (5.1, 5.2), and the hosted egress check for unpkg and the Tailwind CDN (3.2).
- Claude Design import: the probe on a real canvas (format, uploads, Share › Export), then a live import and showcase from Claude Desktop (tasks 1.1 and 4.1 of [add-claude-design-import](../openspec/changes/add-claude-design-import/)).
- Canva designs in: built ([add-canva-design-import](../openspec/changes/add-canva-design-import/)); left: more probe designs as fixtures (a deck, shapes and frames, groups, effects), a live import on a person's machine and through the hosted gateway, and the VS Code route.
- Design files in: built ([add-design-file-import](../openspec/changes/add-design-file-import/)); left: real-world fixtures (a designer's PowerPoint with masters and charts, a Canva PowerPoint and PDF download, a scanned flyer) and the live comparison with the Canva connector import (task 6.2).
- Kit designs to Claude Design: built ([add-claude-design-canvas-export](../openspec/changes/add-claude-design-canvas-export/)); left: a live publish and round trip from Claude Desktop, and the canvas format added to the import's tested releases.
- SVG export: open the files in PowerPoint, Figma and Canva by hand and record what each keeps (task 5.3 of [add-svg-export](../openspec/changes/add-svg-export/)).
- Refine AI-generated posters (built, December 2026; live checks left): images people already have from ChatGPT or Gemini come in from any host ([add-image-intake](../openspec/changes/add-image-intake/)), are rebuilt on a text-free clean plate with measured text blocks ([add-clean-plate-rebuild](../openspec/changes/add-clean-plate-rebuild/)), then refined in the design system with contrast over the art checked ([add-ai-image-refine](../openspec/changes/add-ai-image-refine/), also area 5). Left: the probe on 5 real image pairs, live runs in ChatGPT and the hosted connector.
- Import review (built, December 2026; live runs left): every import keeps its source values, `review_feima_design_import` lists measured differences from the original to snap, fix, accept or replace with the real font, the preview's Original views (side by side, onion skin, swipe, differences) show them, and the strict profile holds print exports until nothing is open ([add-import-diff-review](../openspec/changes/add-import-diff-review/)). Left: a live run on a real Canva poster and a real PDF flyer (task 6.2).
- Longer films, scenes and clear backgrounds: built (`OPEN_DESIGN_MAX_FILM_SECONDS`, 60 s on the hosted gateway, scene-only and clear-background MOV exports); left: the live runs ([add-longer-films-and-cut-exports](../openspec/changes/add-longer-films-and-cut-exports/)).
- Caption styles and language versions: built (six styles, word highlight, translated caption files); left: the live runs ([add-caption-styles](../openspec/changes/add-caption-styles/)).
- Sound is the user's choice: built (their own file, or code-made cues from a small library, mixed and loudness-checked); left: the live runs ([add-film-sound-choice](../openspec/changes/add-film-sound-choice/)).

### Next

- **Work import:** a folder of images, Figma frames as pictures rather than rebuilt code, and live captures, with WebP, `srcset` and alt text. It arrives with `add-work-library` ([#133]) and also serves comment import.

### Later

- From the SVG survey (9 December 2026): SVG kept as native PowerPoint shapes and as vector layers in the Figma push (item 4); animated SVG for icons, loaders and logo stings (item 6); DXF beside SVG for cutting machines.
- Export into a customer's own PowerPoint slide master (`.potx`). Keep the editable-PPTX extractor separate from the writer so a second writer can fill a template package.
- Developer spec / handoff packet export: measurements, tokens used, states and assets for a developer (UI design research item 9, team collaboration research item 3).
- Figma Motion timelines in (Figma MCP `get_motion_context`), and playing a supplied Lottie file in designs and exports (motion design study, recommendation 4).

### Parked

- Nothing.

## 4. Artifact management

**Northstar:** every design is a durable artifact with a manifest and history. You can find it, preview it where you are, share it, collect review on it, and pick it up again on another device or host, without knowing where its files live.

### Shipped

- **Manifest and history:** `.artifact.json`, register and restore ([artifact manifest](reference/artifact-manifest.md)), and a visible designs folder, by default `~/Documents/Open Design` ([desktop-visible-design-folder](../openspec/changes/archive/2026-12-05-desktop-visible-design-folder/), [#31] → [#32]).
- **Preview where you are:** inline MCP App preview ([add-mcp-app-preview](../openspec/changes/archive/2026-12-05-add-mcp-app-preview/), [#7]) with pickers and questions ([add-mcp-app-pickers](../openspec/changes/archive/2026-12-05-add-mcp-app-pickers/), [add-mcp-app-ask-view](../openspec/changes/archive/2026-12-05-add-mcp-app-ask-view/), [#42]); updating in place, and the Claude Code browser pane ([inline-preview-in-place](../openspec/changes/archive/2026-12-05-inline-preview-in-place/), [code-tab-browser-pane](../openspec/changes/archive/2026-12-05-code-tab-browser-pane/), [#71] → [#72]); the browser preview with comments ([add-browser-preview](../openspec/changes/archive/2026-12-05-add-browser-preview/)).
- **Claude artifacts:** publish as a Claude artifact ([add-claude-artifact-provider](../openspec/changes/archive/2026-12-05-add-claude-artifact-provider/)), keep a private artifact as a live preview ([add-artifact-preview](../openspec/changes/add-artifact-preview/)), and sync the design's files into it so another session can carry on ([add-artifact-sync](../openspec/changes/archive/2026-12-05-add-artifact-sync/)). 3D pages embed their assets so they fit ([embed-3d-assets-for-artifacts](../openspec/changes/archive/2026-12-05-embed-3d-assets-for-artifacts/)).
- **Share and publish:** read-only share links and publish providers (archived change, October 2026), a hosted viewer for gateway projects ([add-hosted-design-viewer](../openspec/changes/add-hosted-design-viewer/), [#81] → [#82]).
- **Repeat work:** recurring design jobs ([add-recurring-design-jobs](../openspec/changes/archive/2026-12-05-add-recurring-design-jobs/)), refreshable dashboards that swap in new data and keep the design ([add-refreshable-dashboards](../openspec/changes/archive/2026-12-05-add-refreshable-dashboards/), [#165] → [#166]), and a history of recent designs so new ones don't repeat them ([add-variety-memory](../openspec/changes/archive/2026-12-05-add-variety-memory/), [#43]).
- **Browser preview navigation and stage:** the index grouped by product, flow and exploration, newest first, as cards; a screen switcher, a flow overview and a Web / App toggle; clearer auto-update, comment and Checks status; fit-to-window device frames and a size switcher ([improve-preview-navigation](../openspec/changes/archive/2026-12-05-improve-preview-navigation/), [improve-preview-stage](../openspec/changes/archive/2026-12-05-improve-preview-stage/), [#198] → [#199]).
- **Libraries:** a designs folder with a marker becomes a library, with stable design ids, a derived index, settings layers and a per-user list ([add-artifact-library](../openspec/changes/add-artifact-library/)); versions saved on register, check and export with history and restore ([add-library-versions](../openspec/changes/archive/2026-12-05-add-library-versions/)); one closing offer, "My designs" for Desktop's managed folder and a one-time import of older designs ([add-library-lifecycle](../openspec/changes/add-library-lifecycle/)); library grouping, Recent and a History tab in the preview ([add-library-preview-views](../openspec/changes/archive/2026-12-05-add-library-preview-views/)); GitHub as the source of truth ([add-github-library](../openspec/changes/add-github-library/)). Proposed in [#202], built in [#203], documented in [#204] ([guide](guides/libraries.md)), fixes in [#205] and [#206].
- **Review a whole folder:** `review_feima_design_workspace` answers "review all the designs here" ([#211]).
- **Design showcase:** one live, clickable page for 1 to 6 designs with playable moments and presets for team review, demo and client pitch; a landscape PDF, clips and a cover note; the channel picked by host (hosted viewer, Claude artifact, or files first with temporary or own hosting) ([add-design-showcase](../openspec/changes/archive/2026-12-05-add-design-showcase/), [#193] → [#195], [guide](guides/showcase-your-designs.md)).
- **Shared boards:** a board shared as a live room on the gateway, with edit and view links, cursors and names, votes and comments from anyone with the link, the agent as a participant and the room pulled back into the library; anonymous rooms last 7 days after their last activity ([add-board-sharing](../openspec/changes/add-board-sharing/), [#231] → [#232]).
- **Design views: frames, print guides and mockups.** One layer registry for everything drawn around a design without changing it: device shells, frames per kind (paper sheet, slide, neutral feed card, inbox), a print guides overlay and mockup scenes (kit-drawn, or the person's own photos) in every preview, plus `view` on export for presentation images ([add-design-views](../openspec/changes/add-design-views/)). Left: CC0 photo scenes, live checks.

### In progress

- Live checks for the Claude artifact work: provider from Desktop Chat, preview milestones, and restoring a synced design in a fresh cloud session (open tasks in the three changes above).
- Hosted viewer: pick the user-content domain and check isolation (tasks 1.1, 2.1, 2.2 of [add-hosted-design-viewer](../openspec/changes/add-hosted-design-viewer/)).
- 3D embedded assets: offline render, size, and an artifact publish of the courtyard example ([embed-3d-assets-for-artifacts](../openspec/changes/archive/2026-12-05-embed-3d-assets-for-artifacts/)).
- Recurring jobs: runs in a Claude Code cloud scheduled task and a Desktop local task ([add-recurring-design-jobs](../openspec/changes/archive/2026-12-05-add-recurring-design-jobs/) 5.x).
- Refreshable dashboards: a live run in a cloud scheduled task (task 3.3 of [add-refreshable-dashboards](../openspec/changes/archive/2026-12-05-add-refreshable-dashboards/)).
- Design showcase: evals per preset and live checks in each runtime (tasks 5.1 and 5.2 of [add-design-showcase](../openspec/changes/archive/2026-12-05-add-design-showcase/)).
- **Library follow-ups** (tasks kept open in the changes): layout read from the library marker, so `layout.ts` and `env.ts` stop guessing (task 1.2 of [add-artifact-library](../openspec/changes/add-artifact-library/)); collection scans and the preview's `/api/artifacts` reading the index (2.3); VS Code and the CLI finding the library by its marker (4.2); an MCP App picker for choosing among several libraries in hosts with MCP Apps (task 3.3 of [add-library-lifecycle](../openspec/changes/add-library-lifecycle/)); the offline push queue for the managed GitHub library (task 1.3 of [add-github-library](../openspec/changes/add-github-library/)); live checks in Claude Desktop, on two machines, and in Claude Code on the web.
- Browser preview: live checks in Claude Code and Desktop with a nine-screen app, on a 13-inch laptop and in Desktop's inline preview (tasks 4.4 and 4.5 of the two preview changes above).
- Artifact preview milestones: publish an exploration's comparison page (task 1.2 of [add-artifact-preview](../openspec/changes/add-artifact-preview/)). The Files list and artifact offer ([offer-artifact-and-link-files](../openspec/changes/offer-artifact-and-link-files/), [#162]) are merged and archive together with it.

### Next

- **Review on the artifact:** pull comments people leave on a shared Claude artifact into the design's comments, and store direction picks in the artifact's database ([add-artifact-comment-review](../openspec/changes/add-artifact-comment-review/), proposed, 2 of 12 tasks).
- **Approval pinned to a revision:** a review status that says "changed since approved" once the design moves on (team collaboration research, item 2).

### Later

- "What changed since you last looked", a decisions log, and review requests in Slack (team collaboration research, items 5 to 7).
- Direction voting, and a client picking between redesign concepts (team collaboration research item 9; web agency research item 3). Board votes ([add-board-recipes](../openspec/changes/add-board-recipes/)) now cover voting on directions; a client picking between concepts in a review is still to come.
- A "replaced by" state, so an old concept points to the design that superseded it.
- Accounts on the hosted gateway, so projects outlive the 7-day anonymous window ([add-gateway-sign-in](../openspec/changes/add-gateway-sign-in/)). The identity provider side is a draft.

### Parked

- **Artifact pages calling the local server** (`host:Open_Design`) to replace the local preview server. The probe failed on 29 October 2026 because Claude Desktop doesn't route host calls yet. Reopen after a Desktop update passes the probe.
- **A native preview pane via a Claude Code mod.** It can't show an iframe or image on Desktop, so at most an index panel.
- **Feima cloud library and team libraries.** Delayed on 4 December 2026: they need more service work than we can take on now. A self-supplied S3 bucket is a stretch goal after the GitHub library.

## 5. Design quality and steering

**Northstar:** a design is judged in a real browser, fixed and second-guessed by a critic before a person sees it. Afterwards, the person can steer one part of it in plain words and see proof that nothing else changed.

### Shipped

- **Checks:** visual check (archived), taste checks against the generic "AI" look ([add-taste-checks](../openspec/changes/archive/2026-12-05-add-taste-checks/)), state-aware accessibility checks ([add-state-accessibility-checks](../openspec/changes/archive/2026-12-05-add-state-accessibility-checks/)), and a critic that hasn't seen the conversation ([add-design-critic](../openspec/changes/archive/2026-12-05-add-design-critic/)). Proposed together in [#39].
- **Better first drafts:** a few quick questions before a build ([add-brief-questions](../openspec/changes/archive/2026-12-05-add-brief-questions/), [#43]), states and microcopy craft docs ([add-states-and-microcopy-craft](../openspec/changes/archive/2026-12-05-add-states-and-microcopy-craft/), [#40]), plain-language replies ([plain-language-replies](../openspec/changes/archive/2026-12-05-plain-language-replies/)).
- **Steering edits:** seven verbs (bolder, quieter, denser, roomier, distill, polish, harden) on one part of a design, with a guard that proves only that part changed ([add-steering-edits](../openspec/changes/archive/2026-12-05-add-steering-edits/), [#128] → [#129]).
- **Measured output:** `npm run evals` with a committed baseline ([add-output-quality-evals](../openspec/changes/archive/2026-12-05-add-output-quality-evals/), [#41]).
- **Motion checks and steering:** motion findings in the check (slow or linear UI transitions, layout-property animation, crowding, off-vocabulary values, no reduced-motion path), a filmstrip at beat boundaries, and `calmer`, `snappier` and `smoother` verbs ([add-motion-checks-and-steering](../openspec/changes/archive/2026-12-05-add-motion-checks-and-steering/), [#150] → [#151]).
- **Clear requests start the work:** a request that names a task goes straight to it, without opening questions ([#194]).
- **Interaction moments:** the 2 or 3 things worth trying on a design, played by every check and recorded as clips with key frames ([add-interaction-moments](../openspec/changes/archive/2026-12-05-add-interaction-moments/), [#193] → [#195], [guide](guides/interaction-moments.md)).
- **Structure, rules and heuristics:** axe-core's WCAG 2.2 A and AA rules plus zoom, text-spacing and non-text-contrast checks in the check and the site audit ([add-structural-accessibility-checks](../openspec/changes/add-structural-accessibility-checks/)); one catalogue of quality rules, named on every finding, with `check --format github` for CI ([add-quality-rule-catalogue](../openspec/changes/add-quality-rule-catalogue/)); heuristics named in the critic's rubric ([name-heuristics-in-critic](../openspec/changes/name-heuristics-in-critic/)). Rhythm checks and 13 more template tells, notes on live sites until calibrated ([add-rhythm-and-slop-checks](../openspec/changes/add-rhythm-and-slop-checks/)). Rule corpora, per-rule comparison, a blind judge and a scorecard; first results wait on a model endpoint ([add-quality-scorecard](../openspec/changes/add-quality-scorecard/)).
- **Dark mode in the check:** pages that declare a second scheme are checked in it too (contrast, states, field outlines), plus light panels that don't switch and logos that vanish, with a dark screenshot for the critic; the site audit and charts too ([add-dark-mode-check](../openspec/changes/add-dark-mode-check/)).
- **Print proof.** `proof_feima_design_print`: preflight on every card and side with new hairline, rich black, printed transparency and side order checks, proofreading flags, a fix per finding, Ignore remembered, approval pinned to the revision, and a 100% proof PDF ([add-print-proof](../openspec/changes/add-print-proof/)). Left: finding pins in the preview, live print test.
- **SVG checks.** SVG designs and exports are checked for unsafe content, `viewBox`, title, size, nodes and target profile limits; favicons, marks and icons for detail under 1 px at 16 px; logo packs for one colour, reversed contrast and square marks; icon sets for one stroke, the half-unit grid and heavy icons; all in the quality rules, with a critic line for the small sizes ([add-svg-checks](../openspec/changes/add-svg-checks/)). SVG survey, 9 December 2026, recommendation 3.

### In progress

- **Design quality proposals** from the design quality survey of 5 December 2026, which mapped the published principles (WCAG 2.2, Nielsen's heuristics, Laws of UX, agent rule sets) against the kit; see the [design quality guide](guides/design-quality.md):
- Calibrate the site audit's taste checks on hand-made and AI-default sites ([calibrate-site-audit-taste-checks](../openspec/changes/calibrate-site-audit-taste-checks/)). Until the first calibration run, live taste findings are notes only. Needs network access.
- Trials with real agent runs: critic on five briefs, variety over five briefs.
- **A baseline arm in evals, without an agent CLI:** `--agent api` runs the briefs through the runner's own loop on any OpenAI-compatible endpoint set by `EVALS_BASE_URL` and `EVALS_MODEL` (ClinePass for now), with the kit and without it (`--arm both`), and reports each run as a pass or fail case; a manual Evals workflow runs it in GitHub Actions ([#152], [#154]). Built; the first comparison run needs those variables and the `EVALS_API_KEY` secret (Astryx study, item 7).
- Interaction moments: evals on app-screen and landing page briefs (task 4.3 of [add-interaction-moments](../openspec/changes/archive/2026-12-05-add-interaction-moments/)).
- **Gallery-grade examples.** A community reply said the remixable examples aren't design; the audit of 23 December 2026 found check errors in 88 of 199 and pictures in 10. Proposed in three steps: featured, listed and hidden examples with an example scorecard in CI ([add-example-gallery-tiers](../openspec/changes/add-example-gallery-tiers/), built: 8 featured, 8 hidden, every slide of every example checked, 100 of 199 with errors); a written bar with a visual-appeal critic area and light-range, palette-harmony and missing-imagery checks ([add-gallery-grade-bar](../openspec/changes/add-gallery-grade-bar/)) (built: the three checks as warnings, the critic's appeal score, `gallery-grade.json` and `IMAGES.md` in the content sync, an image treatment token, reference boards for posters, social and landing pages); then 17 flagship posters, social sets and prototypes with real imagery ([add-flagship-examples-wave-1](../openspec/changes/add-flagship-examples-wave-1/)).

### Next

- Implement the remaining design quality proposals above.

### Later

- Learn a workspace's preferences from accepted and rejected steering edits, beside variety memory (Canva survey, item 12).
- Dice-rolled directions with re-roll "plainer, safer, bolder" (Impeccable study, item 4).
- Critic verdicts that can say "rebuild", with a stored score and trend (Impeccable study, item 5).
- Skeleton-first layered builds, and compact briefs that fit Claude's Free plan limits (delayed on 24 October 2026).

### Parked

- **Plugin hooks** that check designs after each edit. Parked on 24 October 2026; the Impeccable study shows hooks work in Claude Code, Codex, Cursor and Copilot, but Desktop and Cowork support is unknown. Reopen when we want checks without the agent asking for them.

## 6. Professional workflows

**Northstar:** people who design for a living or for their business (product builders without a designer, web agencies pitching redesigns, makers selling online) can finish the real job end to end, not just get a first draft.

### Shipped

- **App and web UI:** app screens, states boards and linked flows ([#86] → [#88] to [#92]); device shells, realistic sample data and task walkthroughs ([add-platform-shells](../openspec/changes/archive/2026-12-05-add-platform-shells/), [add-sample-data](../openspec/changes/archive/2026-12-05-add-sample-data/), [add-task-walkthrough](../openspec/changes/archive/2026-12-05-add-task-walkthrough/), [#93] → [#94] to [#96]).
- **Web agencies:** audit a live site, redesign it with its real content, and show before and after ([add-site-audit](../openspec/changes/archive/2026-12-05-add-site-audit/), [add-redesign-from-url](../openspec/changes/archive/2026-12-05-add-redesign-from-url/), [add-before-after](../openspec/changes/archive/2026-12-05-add-before-after/), [#98] → [#99] to [#101]).
- **Boards (a whiteboard in every host):** a board people and their agent build together in ChatGPT, Codex, Copilot, VS Code and Claude: `board.json` with ops, revisions and server-side layout ([add-board-format](../openspec/changes/add-board-format/)), an editable canvas in the browser preview, MCP App view and VS Code ([add-board-canvas](../openspec/changes/add-board-canvas/)), the `feima-design-board` skill with nine recipes and board-to-design links ([add-board-recipes](../openspec/changes/add-board-recipes/)), Excalidraw, tldraw, Mermaid, Miro, Claude Whiteboards and FigJam in and out ([add-board-bridge](../openspec/changes/add-board-bridge/)) and live rooms with edit and view links ([add-board-sharing](../openspec/changes/add-board-sharing/)). Proposed in [#231], built in [#232] ([guide](guides/boards.md)).
- **Small sellers:** shop packs and card sets from a spreadsheet, and a Shopify hand-off ([add-shop-and-card-set-recipes](../openspec/changes/archive/2026-12-05-add-shop-and-card-set-recipes/), [add-shop-handoff](../openspec/changes/add-shop-handoff/), [#33] → [#34]).
- **Earlier:** campaigns, decks from documents, code diagrams, engineering documents, 3D objects and scenes (archived changes, October 2026).
- **Dashboards and data reports:** charts drawn by the kit from a CSV, Excel or JSON file, so every number matches the data ([add-data-bound-charts](../openspec/changes/archive/2026-12-05-add-data-bound-charts/)), and a dashboard recipe that asks who reads it and where it goes, with chart checks ([add-dashboard-recipe](../openspec/changes/archive/2026-12-05-add-dashboard-recipe/)). Both [#165] → [#166]. Live, connected dashboards stay out of scope.
- **Photo albums:** printed photo books from the person's own photos, wherever they are (a folder, Google Photos, Drive, Dropbox, OneDrive, the hosted upload page). The AI picks, orders and captions the photos from contact sheets; 26 tested layouts styled by the design system place them; checks enforce print rules; interior and cover PDFs (Lulu hardcover and paperback profiles), or the photos in order for editor-only sites ([add-photo-intake](../openspec/changes/archive/2026-12-05-add-photo-intake/), [add-photo-book-layout](../openspec/changes/archive/2026-12-05-add-photo-book-layout/), [add-photo-book-print](../openspec/changes/add-photo-book-print/), [#196] → [#197]).
- **Restaurant menus:** one menu file the agent writes (or imports from the restaurant's spreadsheet or till export) drives a printed menu (single page, folded, insert, table tent) set by a type-fitting engine with marks, a key per panel and print checks ([add-menu-format](../openspec/changes/add-menu-format/)), a phone web menu behind a QR code and a screen menu board, all kept in step when a price changes, with a refresh from the spreadsheet that stops on suspicious changes ([add-menu-channels](../openspec/changes/add-menu-channels/)).
- **Redesign concepts for a pitch:** 2 or 3 concepts of one site (keep, refresh, bold) with its real content and facts, a base screen each, and checks for a bold concept that only recolours and audit errors left open; presented with the showcase's `client-pitch` preset ([add-redesign-concepts](../openspec/changes/archive/2026-12-05-add-redesign-concepts/), [#193] → [#195]).
- **Present any deck.** A Present button in every preview, a presenter window with notes, next slide and time estimates, rehearsal timings, and a phone remote and follow-along link through a gateway room ([add-presenter-mode](../openspec/changes/add-presenter-mode/)). Left: target duration in the brief, slide images on the follow link, live checks.

### In progress

- Boards: live probes (a Miro board from ChatGPT, a Claude Whiteboard from Claude Desktop, a FigJam board through Figma's connector), a shared room from Codex, ChatGPT and a phone, a 20-person load test, the board evals, and the rooms deployment (event-stream timeouts, listing and privacy re-check). VS Code opens boards in the preview; a custom editor for `board.json` is still to come.
- Shopify: connect the connector to a development store and confirm what it can do (tasks 1.1, 1.2, 4.2 of [add-shop-handoff](../openspec/changes/add-shop-handoff/)).
- End-to-end recipe runs for shop packs and card sets; publishing a whole flow to a real host.
- Dashboards: the calibration run that may promote chart checks to warnings, and the with/without-kit eval (tasks 3.2 and 4.1 of [add-dashboard-recipe](../openspec/changes/archive/2026-12-05-add-dashboard-recipe/)).
- Redesign concepts: the `redesign-trattoria` eval with three concepts (task 3.3 of [add-redesign-concepts](../openspec/changes/archive/2026-12-05-add-redesign-concepts/)).
- Restaurant menus: a printed tri-fold folded by hand to confirm the panel sizes, a live run (publish a web menu, print a table tent, scan its QR code, change a price in the spreadsheet and refresh), and the 40-item trattoria eval (tasks 5.3 and 5.4 of add-menu-format, 4.3 of add-menu-channels).
- Photo albums: what each host gives a tool for attached files; HEIC input (refused for now, as sharp isn't a dependency); a render of every layout in every shipped design system; the 24-page eval; Blurb.
- HyperFrames refresh: built (0.10.70 compositions export through the kit, project ZIP out and in); left: shader transitions need HyperFrames' own engine bridge (they export with a warning and a plain cut), and a live run ([refresh-hyperframes](../openspec/changes/refresh-hyperframes/)).
- Video clips in films: built (clips placed, trimmed and sped up in frames); left: the live runs ([add-video-clips](../openspec/changes/add-video-clips/)).

### Next

- **Boards in the previews:** commenting on a board picks its notes, sections and arrows (not the toolbar or the whole canvas), with comments anchored to board elements and sent to the agent as board ops ([fix-board-comment-picking](../openspec/changes/fix-board-comment-picking/)); a visible selection, an editor that matches the zoom, a toolbar that fits narrow views, board history and better link cards ([polish-board-canvas](../openspec/changes/polish-board-canvas/)); and notes for guessed field names plus arrows kept clear of section titles ([warn-board-unknown-fields](../openspec/changes/warn-board-unknown-fields/)). Board preview audit, 8 December 2026.
- **Photo books in the previews:** a book shows and works like a book in every preview. Proposed as three changes, in order: fixes for saved book checks, screen-size photos so the inline preview fits, photos on hosted links and book export buttons ([fix-photo-book-previews](../openspec/changes/fix-photo-book-previews/)); spread view with fit, navigation, a spread strip, an overview and a flip-through, which takes over task 4.2 of add-photo-book-print ([add-photo-book-mode](../openspec/changes/add-photo-book-mode/)); and comments pinned to spreads and photos, book verbs (swap photo, change layout, move, re-crop, quieter or busier chapter) and a plan edit tool with undo ([add-photo-book-steering](../openspec/changes/add-photo-book-steering/)). Photo book preview survey, 7 December 2026.
- **Official menu and photo book examples:** three menu examples (trattoria tri-fold with web menu and board, café page from a Square CSV, wine list with a specials tent) and one short CC0 travel photo book, remixed through the menu and photo book tools rather than as HTML ([add-source-file-examples](../openspec/changes/add-source-file-examples/proposal.md)).

### Later

- Cut files and stickers: sticker sheets, die-cut stickers and craft files with a cut-line layer and machine profiles (Cricut, Silhouette, laser colour codes), beside the shop pack (SVG survey, 9 December 2026, item 5).
- From the Canva survey (8 December 2026): a deck to one-pager, email or post recipe; hand-off to print-on-demand services (Gelato, Printful) through `print-houses.json`; a tested layout set for posters and social posts, like the photo book's layouts.
- Ask for flow tasks at plan time, not at the end.
- App store rules check, a finding for screens that drift from their siblings.
- Pitch pack, batches of prospects, content migration (web agency research).

### Parked

- Nothing.

## 7. Hosts and distribution

**Northstar:** the kit works well in every agent people already use (VS Code, Claude Code, Claude Desktop, Codex, Cursor, ChatGPT and the web), and people and agents can find and install it in a minute.

### Shipped

- **Claude Desktop:** desktop extension, chat without a folder, first-run welcome, set-workspace tool, plugin server launcher, connector setup text ([add-desktop-extension-bundle](../openspec/changes/archive/2026-12-05-add-desktop-extension-bundle/), [add-folderless-chat-support](../openspec/changes/archive/2026-12-05-add-folderless-chat-support/), [desktop-first-run-welcome](../openspec/changes/archive/2026-12-05-desktop-first-run-welcome/) and related `desktop-*` changes).
- **ChatGPT desktop plugin** ([add-chatgpt-desktop-plugin](../openspec/changes/archive/2026-12-05-add-chatgpt-desktop-plugin/), [#73] → [#74]), with the folder fix in [#127] (released in 0.5.0).
- **Hosted gateway** at `open-design.feimacode.com` for the Claude and ChatGPT directories ([add-remote-mcp-server](../openspec/changes/add-remote-mcp-server/), [add-mcp-gateway](../openspec/changes/archive/2026-12-05-add-mcp-gateway/), [#81] → [#82]). The directory plugin is remote-only, and the marketplace plugin keeps the local server ([#112], [#113]).
- **Being found by agents:** better package, plugin and skill metadata ([#110]) and a Glama manifest ([#115]).
- **Release 0.4.0** on npm, the VS Code Marketplace and GitHub Releases ([#125], plugin pin [#126]).
- **Two marketplace plugins:** `feima-design` (local server, needs Node.js) and `feima-design-hosted` (hosted server, no Node.js) ([#153]), and a GitHub Copilot plugin for the awesome-copilot marketplace ([#161]).
- **Rename to Feima Design** ([#171], ids [#172], tools [#173]), released in 0.5.0 ([#180] → [#182]) with the plugins pinned to it ([#181]).
- **`dev` branch and the `next` channel:** pull requests go to `dev`; a nightly publish puts `X.Y.Z-dev.N` on npm `next`, a `:dev` gateway image and the `feima-design-next` preview plugins ([#178], [#179], [#183], [#184]).
- **Hosted gateway health:** browsers kept alive (hotfix 0.5.1, [#188], [#190]) and idle MCP sessions closed after 30 minutes ([#192]).

### In progress

- **Browser side panels:** in the Claude in Chrome side panel (and the ChatGPT extension side chat, once probed) the kit starts from the open tab: a Canva design imports at once, a Canva template page gets Customize this template clicked with the person's yes, a website becomes a design system, audit or redesign; Canva pictures come in full size from the export links instead of page captures, and results open in a tab ([add-browser-side-panel](../openspec/changes/add-browser-side-panel/)). Built 24 December 2026 (skills, template reply, narrow views, docs); left: the four side-panel probes and live runs.
- **Sidebar home page in ChatGPT and Codex:** a Feima Design page under More (OpenAI global entrypoint), with starter prompts, the examples and design-system pickers and recent designs; works in ChatGPT threads where in-chat views don't. Probe passed on 23 December 2026 with a local plugin; implemented ([add-sidebar-home-page](../openspec/changes/add-sidebar-home-page/)). Left: live check on a dev build, then the hosted listing.
- **The same gallery page in VS Code:** **Feima Design: Open Gallery** (palette, or the home button on the sidebar's Gallery header) hosts the sidebar home page in an editor tab, with VS Code as the MCP Apps host; prompts and Remix open chat drafts. Implemented ([add-vscode-home-gallery](../openspec/changes/add-vscode-home-gallery/)). Left: live check in VS Code.
- **ChatGPT install check:** `install chatgpt --check` says in plain words why the tools are missing (Node.js, an uploaded copy, WSL and Windows, an older copy, the plugin layout), and install starts the server once. The release zip gains the `.codex-plugin/` layout, because Codex 0.146 (ChatGPT desktop on Windows) and 0.177 found no server in the 0.5.1 zip; releases are gated on `codex mcp list` with each Codex in `codex-versions.json` ([add-chatgpt-install-check](../openspec/changes/add-chatgpt-install-check/)). Left: a run on Windows and in WSL with the release build.
- **Hosted skill sets:** the hosted plugins (Claude hosted, the Claude directory copy, the ChatGPT hosted zip) are rendered from the same sources with `hosted: full | partial | none` and `local-only` / `hosted-only` regions, so they leave out site audit, recurring jobs, the preview and docs skills and never name a tool the hosted server hides; `npm run lint` checks it ([add-hosted-skill-sets](../openspec/changes/add-hosted-skill-sets/)). Left: one run each in ChatGPT web and Claude web, then rebuild and resubmit both directory listings after the release.
- **Rename to Feima Design, clean-up:** plugin, server and skills renamed to `feima-design` with a placeholder under the old names and `init`/ChatGPT installer migration ([rename-ids-to-feima-design](../openspec/changes/rename-ids-to-feima-design/)), and every tool to `*_feima_design*` with the old names answering for one release ([rename-tools-to-feima-design](../openspec/changes/rename-tools-to-feima-design/)). Left: release, ask Anthropic how the directory treats the new name, resubmit ChatGPT, drop the placeholder a release later.
- Claude directory review of the remote-only plugin.
- ChatGPT directory listing: walkthrough video for the reviewer.
- Gateway operations: Cloudflare rules, nightly backups, health check alert ([deploy-hosted-gateway](../openspec/changes/deploy-hosted-gateway/)).
- ChatGPT inline preview: run the MCP Apps probe in ChatGPT desktop, then decide scope ([chatgpt-mcp-apps-compat](../openspec/changes/chatgpt-mcp-apps-compat/)).
- Manual checks of the ChatGPT plugin on macOS and Windows ([add-chatgpt-desktop-plugin](../openspec/changes/archive/2026-12-05-add-chatgpt-desktop-plugin/) 6.x).
- Hand-off to video editors: built (`video-package` ZIP with MP4, captions, stems, clear-background layers and MOTION.md); left: the Canva upload probe and a live run ([add-video-editor-handoff](../openspec/changes/add-video-editor-handoff/)).

### Next

- **Redeploy the hosted production gateway on the next release**, so web users get the work merged to `dev` since 0.5.1: libraries, showcase, photo books, Claude artifact import, the preview changes.
- **Serverless Claude plugin** for the Claude directory: skills plus readable Node scripts in Claude's own sandbox, a read-only catalogue connector for design systems and examples (no file-handling server), the design kept in the person's Claude artifacts (packed with `application/od-sync+json`), checks and exports with the sandbox's Chrome ([add-claude-serverless-plugin](../openspec/changes/add-claude-serverless-plugin/)). Sandbox probes done 2026-12-15; plugin, scripts and catalogue built, directory switch and live run left.
- **ChatGPT folder sync:** the design folder lives in ChatGPT's Python sandbox and syncs to the hosted project through `openai/fileParams` (one zip of changed files), so edits are cheap and renders stay on the server ([add-chatgpt-folder-sync](../openspec/changes/add-chatgpt-folder-sync/)). Probe passed 2026-12-15; tool built, live run left.
- **ChatGPT serverless plugin (web zip):** a skills-only plugin anyone can upload on ChatGPT web, no listing or server needed. Small Python scripts run in ChatGPT's own sandbox, render with its Chromium through Playwright `set_content`, export PNG, PDF and image PowerPoint, and keep the design as a downloadable zip to attach in the next chat ([add-chatgpt-serverless-plugin](../openspec/changes/add-chatgpt-serverless-plugin/)). Web load and render probes passed 2026-12-18. Built 18 December 2026 (`scripts/build-chatgpt-serverless-plugin.mjs`, release asset `feima-design-chatgpt-web-<version>.zip`); left: copy-budget and plan probes, a live run on ChatGPT web.
- **Registry listings:** claim the Glama listing, then awesome-mcp-servers, the GitHub MCP Registry, skills.sh, a `remotes` entry for the gateway in the official MCP registry, and `llms.txt` on the gallery site.

### Later

- Register the skills with VS Code's `contributes.chatSkills` (Impeccable study, item 6).
- Accounts on the gateway (see [Artifact management](#4-artifact-management)).

### Parked

- **Gemini.** Tested through the hosted gateway on 7 November 2026; the result wasn't good enough. Research stays valid if reopened.
- **ChatGPT directory listing for the local plugin.** Needs an OpenAI partner allowlist with no public route; the hosted gateway is the listing route instead.

## 8. Community and growth

**Northstar:** more people share public work made with the kit, and some of them help build it.

### Shipped

- Contributor basics: CONTRIBUTING, issue and discussion forms, pull request template, good first issues ([#46]).
- Online gallery of every design system and example, with "Open in Claude" links ([#64], [#65], [#67]). Gallery links inside the kit are built but off until the site goes public ([link-public-gallery](../openspec/changes/archive/2026-12-05-link-public-gallery/), [#69] → [#70]).
- Subreddit, an install video and a remix video.

### In progress

- Contributor pull requests under review: [#89], [#119], [#120], [#122], [#124].
- Daily triage and a weekly digest.
- **Community designs, phase 0: open the gallery.** Built: deploys from `dev`, one switch for public, link previews, first version and a Report link on each page, and a guide for design creators. Left: allow `dev` in the `github-pages` environment, a first deploy to look over, our own address, and the maintainer's decision to go live ([open-public-gallery](../openspec/changes/open-public-gallery/)).
- **Gallery redesign:** built: the home page opens on the designs with search and types, design systems come second, and design pages show the design across the full width with no sidebar. Left: redeploy and look at it live; pictures of every slide ([redesign-gallery-pages](../openspec/changes/redesign-gallery-pages/)).
- Turning on the public gallery links (tasks 7.1 to 7.4 of [link-public-gallery](../openspec/changes/archive/2026-12-05-link-public-gallery/)).
- **Examples into Claude artifacts from the gallery:** built. 186 of 195 example pages have an `artifact.html` (8.6 MB in all) and a "Put it in Claude" section; 150 are small enough for Open in Claude. Left: live tries in claude.ai and Claude Code, and tuning the 60 KB copy budget ([add-gallery-example-artifacts](../openspec/changes/add-gallery-example-artifacts/)).
- Motion examples: twelve kit-made films with MOTION.md and previews, a Motion filter and hover playback in the gallery and VS Code; left: panel scores, the five featured, the critic's polish on nine films ([add-motion-examples](../openspec/changes/add-motion-examples/)).

### Next

- **Community designs, phase 1: designs and credit.** Community designs from a `community/` folder in this repository, CC BY 4.0, in the same gallery grid with their own badge (built: submission checks, remixing them by id in every app, and the share tool; left: a first submission from someone else, and dropping the older VS Code catalog, [add-community-designs](../openspec/changes/add-community-designs/)); a credit chain on every remix (built, [add-remix-credit](../openspec/changes/add-remix-credit/)); a page per creator with their designs, collections and share pictures (built as static pages; left: a first deploy with GitHub details, and asking the first creators whether they would post theirs, [add-creator-profiles](../openspec/changes/add-creator-profiles/); a Share dialog for eight apps and a slide view of each design (built; left: posting from a real phone, [add-share-dialog-and-slide-view](../openspec/changes/add-share-dialog-and-slide-view/)); badges on a creator's page (built, [add-creator-badges](../openspec/changes/add-creator-badges/))).
- **Designer enhancements with no server** (proposed 29 December 2026, from the designer enhancements review): a gallery preview skill with a readiness list, plus a drop-in try page and the list on each pull request (built, [add-gallery-preview-skill](../openspec/changes/add-gallery-preview-skill/)); submitting by issue form with no git (built; works once on `main`, [add-issue-form-submission](../openspec/changes/add-issue-form-submission/)); a Wanted page from the `gallery designs wanted` issues (built, [add-gallery-wanted-page](../openspec/changes/add-gallery-wanted-page/)); comments, reactions and critique requests in GitHub Discussions (built, on once the discussions repository is set up and the gallery is live, [add-gallery-feedback](../openspec/changes/add-gallery-feedback/)); remixes of a design, feeds and credit on GitHub (built, [add-creator-reach](../openspec/changes/add-creator-reach/)); creators' own design systems (built, [add-community-design-systems](../openspec/changes/add-community-design-systems/)); a Try it panel on design pages (built, [add-gallery-try-it](../openspec/changes/add-gallery-try-it/)); and a making-of plus portfolio projects on creator pages (built, [add-creator-story](../openspec/changes/add-creator-story/), also area 2). Packs of designs are delayed.
- Outreach to rising AI-design creators, with a design made from their own work.
- An honest comparison page and a refreshed 60-second demo.

### Later

- Community designs, phase 2: submit through a form, comments and a requests page, all on GitHub. Phase 3: remix and share counts. Each waits for the phase before it to show use.
- A "feature of the week" calendar with a proof kit for each feature.
- A 30-second on-brand reel from one extracted brand (motion design study, recommendation 6); the motion gallery moved to [add-motion-examples](../openspec/changes/add-motion-examples/).
- A chat server once there are about 30 active users.

### Parked

- Nothing.

---

## Housekeeping

Work that keeps the roadmap honest but belongs to no single area:

- **OpenSpec changes still open** (5 December 2026, 19 left after archiving 80): partly built, kept open for their remaining code: add-artifact-library, add-library-lifecycle, add-github-library, add-artifact-preview (with offer-artifact-and-link-files, which modifies its spec), add-chart-tokens, add-photo-book-print, add-claude-design-import (format unconfirmed until a real canvas), add-remote-mcp-server (phase 2 store), rename-ids-to-feima-design and rename-tools-to-feima-design (placeholder and aliases go a release later). Waiting on a decision or outside work: add-artifact-comment-review, add-gateway-sign-in, add-hosted-design-viewer, add-shop-handoff, calibrate-site-audit-taste-checks, chatgpt-mcp-apps-compat, deploy-hosted-gateway. Archived changes keep their unchecked live checks, evals and benchmark runs in `tasks.md`; the ones that matter are listed under *In progress* above.
- **Checks that need a networked machine:** extraction benchmark, taste calibration, Canva export, Poly Haven assets for 3D.
- **Stale counts** of design systems and examples in the package READMEs.

[#171]: https://github.com/feimacode/open-design-agent-kit/pull/171
[#7]: https://github.com/feimacode/open-design-agent-kit/pull/7
[#19]: https://github.com/feimacode/open-design-agent-kit/pull/19
[#20]: https://github.com/feimacode/open-design-agent-kit/pull/20
[#21]: https://github.com/feimacode/open-design-agent-kit/pull/21
[#23]: https://github.com/feimacode/open-design-agent-kit/pull/23
[#24]: https://github.com/feimacode/open-design-agent-kit/pull/24
[#31]: https://github.com/feimacode/open-design-agent-kit/pull/31
[#32]: https://github.com/feimacode/open-design-agent-kit/pull/32
[#33]: https://github.com/feimacode/open-design-agent-kit/pull/33
[#34]: https://github.com/feimacode/open-design-agent-kit/pull/34
[#37]: https://github.com/feimacode/open-design-agent-kit/pull/37
[#38]: https://github.com/feimacode/open-design-agent-kit/pull/38
[#39]: https://github.com/feimacode/open-design-agent-kit/pull/39
[#40]: https://github.com/feimacode/open-design-agent-kit/pull/40
[#41]: https://github.com/feimacode/open-design-agent-kit/pull/41
[#42]: https://github.com/feimacode/open-design-agent-kit/pull/42
[#43]: https://github.com/feimacode/open-design-agent-kit/pull/43
[#46]: https://github.com/feimacode/open-design-agent-kit/pull/46
[#64]: https://github.com/feimacode/open-design-agent-kit/pull/64
[#65]: https://github.com/feimacode/open-design-agent-kit/pull/65
[#67]: https://github.com/feimacode/open-design-agent-kit/pull/67
[#69]: https://github.com/feimacode/open-design-agent-kit/pull/69
[#70]: https://github.com/feimacode/open-design-agent-kit/pull/70
[#71]: https://github.com/feimacode/open-design-agent-kit/pull/71
[#72]: https://github.com/feimacode/open-design-agent-kit/pull/72
[#73]: https://github.com/feimacode/open-design-agent-kit/pull/73
[#74]: https://github.com/feimacode/open-design-agent-kit/pull/74
[#81]: https://github.com/feimacode/open-design-agent-kit/pull/81
[#82]: https://github.com/feimacode/open-design-agent-kit/pull/82
[#86]: https://github.com/feimacode/open-design-agent-kit/pull/86
[#87]: https://github.com/feimacode/open-design-agent-kit/pull/87
[#88]: https://github.com/feimacode/open-design-agent-kit/pull/88
[#89]: https://github.com/feimacode/open-design-agent-kit/pull/89
[#91]: https://github.com/feimacode/open-design-agent-kit/pull/91
[#92]: https://github.com/feimacode/open-design-agent-kit/pull/92
[#93]: https://github.com/feimacode/open-design-agent-kit/pull/93
[#94]: https://github.com/feimacode/open-design-agent-kit/pull/94
[#96]: https://github.com/feimacode/open-design-agent-kit/pull/96
[#97]: https://github.com/feimacode/open-design-agent-kit/pull/97
[#98]: https://github.com/feimacode/open-design-agent-kit/pull/98
[#99]: https://github.com/feimacode/open-design-agent-kit/pull/99
[#100]: https://github.com/feimacode/open-design-agent-kit/pull/100
[#101]: https://github.com/feimacode/open-design-agent-kit/pull/101
[#102]: https://github.com/feimacode/open-design-agent-kit/pull/102
[#103]: https://github.com/feimacode/open-design-agent-kit/pull/103
[#104]: https://github.com/feimacode/open-design-agent-kit/pull/104
[#105]: https://github.com/feimacode/open-design-agent-kit/pull/105
[#106]: https://github.com/feimacode/open-design-agent-kit/pull/106
[#107]: https://github.com/feimacode/open-design-agent-kit/pull/107
[#110]: https://github.com/feimacode/open-design-agent-kit/pull/110
[#112]: https://github.com/feimacode/open-design-agent-kit/pull/112
[#113]: https://github.com/feimacode/open-design-agent-kit/pull/113
[#115]: https://github.com/feimacode/open-design-agent-kit/pull/115
[#119]: https://github.com/feimacode/open-design-agent-kit/pull/119
[#120]: https://github.com/feimacode/open-design-agent-kit/pull/120
[#122]: https://github.com/feimacode/open-design-agent-kit/pull/122
[#124]: https://github.com/feimacode/open-design-agent-kit/pull/124
[#125]: https://github.com/feimacode/open-design-agent-kit/pull/125
[#126]: https://github.com/feimacode/open-design-agent-kit/pull/126
[#127]: https://github.com/feimacode/open-design-agent-kit/pull/127
[#128]: https://github.com/feimacode/open-design-agent-kit/pull/128
[#129]: https://github.com/feimacode/open-design-agent-kit/pull/129
[#130]: https://github.com/feimacode/open-design-agent-kit/pull/130
[#131]: https://github.com/feimacode/open-design-agent-kit/pull/131
[#132]: https://github.com/feimacode/open-design-agent-kit/pull/132
[#133]: https://github.com/feimacode/open-design-agent-kit/pull/133
[#135]: https://github.com/feimacode/open-design-agent-kit/pull/135
[#136]: https://github.com/feimacode/open-design-agent-kit/pull/136
[#137]: https://github.com/feimacode/open-design-agent-kit/pull/137
[#138]: https://github.com/feimacode/open-design-agent-kit/pull/138
[#157]: https://github.com/feimacode/open-design-agent-kit/pull/157
[#158]: https://github.com/feimacode/open-design-agent-kit/pull/158
[#139]: https://github.com/feimacode/open-design-agent-kit/pull/139
[#150]: https://github.com/feimacode/open-design-agent-kit/pull/150
[#151]: https://github.com/feimacode/open-design-agent-kit/pull/151
[#152]: https://github.com/feimacode/open-design-agent-kit/pull/152
[#153]: https://github.com/feimacode/open-design-agent-kit/pull/153
[#154]: https://github.com/feimacode/open-design-agent-kit/pull/154
[#161]: https://github.com/feimacode/open-design-agent-kit/pull/161
[#162]: https://github.com/feimacode/open-design-agent-kit/pull/162
[#165]: https://github.com/feimacode/open-design-agent-kit/pull/165
[#166]: https://github.com/feimacode/open-design-agent-kit/pull/166
[#172]: https://github.com/feimacode/open-design-agent-kit/pull/172
[#173]: https://github.com/feimacode/open-design-agent-kit/pull/173
[#178]: https://github.com/feimacode/open-design-agent-kit/pull/178
[#179]: https://github.com/feimacode/open-design-agent-kit/pull/179
[#180]: https://github.com/feimacode/open-design-agent-kit/pull/180
[#181]: https://github.com/feimacode/open-design-agent-kit/pull/181
[#182]: https://github.com/feimacode/open-design-agent-kit/pull/182
[#183]: https://github.com/feimacode/open-design-agent-kit/pull/183
[#184]: https://github.com/feimacode/open-design-agent-kit/pull/184
[#188]: https://github.com/feimacode/open-design-agent-kit/pull/188
[#190]: https://github.com/feimacode/open-design-agent-kit/pull/190
[#192]: https://github.com/feimacode/open-design-agent-kit/pull/192
[#193]: https://github.com/feimacode/open-design-agent-kit/pull/193
[#194]: https://github.com/feimacode/open-design-agent-kit/pull/194
[#195]: https://github.com/feimacode/open-design-agent-kit/pull/195
[#196]: https://github.com/feimacode/open-design-agent-kit/pull/196
[#197]: https://github.com/feimacode/open-design-agent-kit/pull/197
[#198]: https://github.com/feimacode/open-design-agent-kit/pull/198
[#199]: https://github.com/feimacode/open-design-agent-kit/pull/199
[#200]: https://github.com/feimacode/open-design-agent-kit/pull/200
[#201]: https://github.com/feimacode/open-design-agent-kit/pull/201
[#202]: https://github.com/feimacode/open-design-agent-kit/pull/202
[#203]: https://github.com/feimacode/open-design-agent-kit/pull/203
[#204]: https://github.com/feimacode/open-design-agent-kit/pull/204
[#205]: https://github.com/feimacode/open-design-agent-kit/pull/205
[#206]: https://github.com/feimacode/open-design-agent-kit/pull/206
[#211]: https://github.com/feimacode/open-design-agent-kit/pull/211
[#231]: https://github.com/feimacode/open-design-agent-kit/pull/231
[#232]: https://github.com/feimacode/open-design-agent-kit/pull/232
