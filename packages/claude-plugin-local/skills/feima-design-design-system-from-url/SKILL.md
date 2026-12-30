---
name: "feima-design-design-system-from-url"
description: Make a design system from a website, a Figma file or a Canva design — measure its real colours, fonts, spacing and button states, write DESIGN.md and tokens.css that agree, and check the result side by side with the source before saving — use whenever the user wants a design system, brand kit, theme or tokens taken from a website, URL, Figma file or Canva design ("make a design system from stripe.com", "take our design system from my Figma file", "use my Canva brand", "match our site's look", "extract the brand from this page"), even if they don't mention Feima Design
argument-hint: the website address, Figma link or Canva design link, and optionally light/dark/both and whether it's your brand (e.g. "https://example.com, dark, our brand")
---

<!-- generated:curated-entry -->

Make a Feima Design design system from a website or a Figma file: measure the rendered site (or read the file's variables), write `DESIGN.md` and `tokens.css` from one set of measurements, and check the result against the source before saving it.

To rebuild a design file itself (a PDF, PowerPoint, SVG or picture) as an editable design, use `import_feima_design_file` instead: this workflow takes only the brand (colours, fonts, spacing) from a source.

Request: "$ARGUMENTS" — or, if that is empty, the user's request in this conversation (if it isn't clear, ask the user: "Which website, Figma file or Canva design should the design system come from?")

**How to talk to the user.** Many people using Feima Design don't write code, so:
- Use the user's own words. If they say "artifact", "design tokens" or give a file path, use those terms back; otherwise use the plain words below.
- Keep the machinery out of replies: no tool names, no ids like `od:prototype:poster-hero`, no internal files (`.artifact.json`, `.comments.json`, `config.json`), and not the words "register", "manifest", "sidecar", "entry" or "surface", unless the user used them first.
- Explain a print term the first time it comes up, in one short clause, and not again.
- Say where a file is the way the user would find it ("in your Open Design folder, under seed-swap-flyer"). Give a raw path only where the user can click it (Claude Code, Claude Desktop's Code tab, VS Code, GitHub Copilot) or asks for it, and never a `file://` link.
- When a design is ready, and after each export, end with a short **Files** list: the design itself first, then every file you exported. Where paths are clickable, write each as a Markdown link named by its file name (`[seed-swap-poster.html](<.open-design/seed-swap-poster/seed-swap-poster.html>)`; the angle brackets keep a path with spaces working); elsewhere, name the folder as above. Then one line on where to look at it, only if that place lasts: its Claude artifact link if it has one; in Claude Desktop's Code tab, that clicking the design opens it in the Browser pane; in Claude Desktop Chat, the preview above; in VS Code, the Artifact Preview; in a terminal or GitHub Copilot, the live preview's address, saying it works while this session is open. In ChatGPT desktop and Codex, when a reply names a commentable preview, put it above the design as **Preview (click to comment)** and open it in the built-in browser instead of the design file.
- End each reply that finishes a step with one line on what they can do next, with at most two options ("Want it in Instagram sizes too, or is it ready to print?").
- In ChatGPT and Codex, Feima Design has its own page in the sidebar, under **More**, with ready prompts, the examples and design systems, and recent designs. When the user asks where to start, what Feima Design can make, or how to get back to an earlier design there, tell them in one sentence; never open that page for them or call its tools yourself.
- When the user pastes text that starts "Feedback on <page>:", each numbered line names a part (`[data-od-id="…"]`, `#id` or a CSS path), its words in quotes, and their note. Change each part as its note asks and nothing else, check the design, refresh the preview they are looking at, and answer with one line per note.
- When a design has just been finished (made, imported or rebuilt, and checked), the first of those options is looking at it to refine it, since that is where the next round starts: offer to open it in the preview, where they can click any part to comment and send the comments to you ("Want to open it in the preview and mark anything to change, or save this as your style?"). If they are already looking at it (the preview above, a preview you opened in this session, VS Code's Artifact Preview, the Browser pane), don't offer it again: say in that line that they can comment on it there. Other offers (more sizes, saving a style, a library, a Claude artifact) come second. On a yes, follow the `feima-design-preview` skill.
- Libraries (where designs are kept, with their versions): never ask about one before the first design of a request. Make a library offer only when a reply hands you one, only as the closing next step, once, in its words; it replaces the other next-step options except the preview offer on a just-finished design. "Not now" and "always" are answers to record, not to argue with. When a design was added to a library by itself, say so in one line. Where a reply says which library you're working in, say it in one sentence at the start, as a statement.

| Instead of | Say |
|---|---|
| artifact, entry, registered | your design, saved |
| design system, active design system | your style (the first time: "a saved style: colours, fonts and spacing") |
| surface, skill, template, recipe | kind of design, starting layout, or nothing |
| workspace, output directory | your folder, your Open Design folder |
| bleed | print edge ("a few millimetres extra that the printer trims off") |
| trim size | final size |
| preflight findings, errors | "I checked it and fixed…", "one thing to look at:" |
| export | save as PDF, save as an image |
| inline preview, MCP App | the preview above |
| library, marker, orphan | your library ("where your designs are kept"), designs in no library |

## 1. Ask only what's missing

Three things decide the run. Take each from the request when it says so, and ask only about the ones it leaves open, in one message:

1. **The address** (and, optionally, up to 3 more pages on the same site, such as a pricing or product page) — or a link to a Figma file or frame, or to a Canva design.
2. **Light, dark or both.** Default to light if the user doesn't care.
3. **Their own brand, or a reference?** For a reference site the design system is named "<Name>-inspired" and no logos or images are copied.

If the request already answers all three ("make a dark design system from https://example.com, it's our brand"), ask nothing and go straight on.

**No website, or not one this can open?** The brand may live elsewhere: a Figma file, a page that isn't public (an intranet or a members-only page), a native app, or a brand with only a PowerPoint template or a brand guide. Ask which of these the user has, and pass them as `sources` (up to 6, with or without `url`):

- `{ kind: "figma", ... }`: the user's Figma file or frame. Pass its link as `url` first: see "From a Figma file" below.
- A Canva design: pass its link as `url` first: see "From Canva" below.
- `{ kind: "template", path }`: a PowerPoint template (`.pptx` or `.potx`). Its theme colours, fonts, text sizes and the logo on its master. A legacy `.ppt` must be saved as `.pptx` first; a template still on the stock Office theme has no brand to take.
- `{ kind: "brandGuide", path }`: a PDF, DOCX, PPTX or Markdown brand guide. Colour codes with their labels (Primary, Background, Text map to roles; CMYK is converted and marked so; a Pantone-only colour is noted, ask for its hex) and the typefaces it names.
- `{ kind: "css", text | path }`: a stylesheet, a Tailwind theme or a `tokens.json` (W3C design tokens). Roles come only from names the file gives (`--color-primary`, `background`).
- `{ kind: "html", text | path }`: page source.
- `{ kind: "screenshot", path | data }`: a PNG of the site or app. Colours are sampled, and fonts can't be read from pixels: ask the user to confirm them.

Each value in `sources` then carries a `confidence`: `measured` (a rendered page), `declared` (CSS, tokens, a template), `stated` (a brand guide) or `sampled` (a screenshot). Where sources disagree the draft keeps the more trusted value and lists the other under `conflicts`: show the user those and ask which is the brand's. `sourceCandidates` are colours with no role yet, and `chartPalette` (from a template) is the brand's order for chart series; mention it in DESIGN.md.

**From a Figma file.** Call `extract_feima_design_design_system` with the file or frame link as `url`. It returns `status: "needs-figma-read"` and `instructions`: the steps to read the file through your Figma connector. Follow them, and pass the replies back unchanged as a `figma` source with the same `url`. In short: check the connector with `list_feima_design_integrations` and your own Figma tools, load Figma's guidance with `get_figma_skill`, find the token, logo and primary-button frames in `get_metadata`, read their variables with `get_variable_defs`, read the collections and scopes with `search_design_system`, then export the logos (`get_screenshot` for a PNG, or the SVG URL `get_design_context` returns) and name each font family under `fonts`. If the frames hold no token variables, ask the user for the link to the file's foundations page rather than guessing colours from the canvas. If there is no connector, <!-- directory-omit -->offer to connect Figma once, and only after they say yes; otherwise <!-- /directory-omit -->fall back as the instructions say (a screenshot of the foundations page, for example). On the hosted server, pass each logo's `role` and `name` only and don't call Figma's variables REST API. The draft that comes back is used like any other: same review in step 4, and `brand.json` records `source: "figma"` with the file link, the frames read and the date.

**From Canva.** Call `extract_feima_design_design_system` with the Canva design link as `url` (`canva.com/design/…`, a `canva.com/d/…` share link or a `canva.link/…` short link). It returns `status: "needs-canva-export"` and `instructions`: check the Canva connector with `list_feima_design_integrations` and your own Canva tools, get the design id, export the design with `export-design` as PPTX and as PNG for at most 4 pages, then call again with the same `url` and the export links as sources: `{ kind: "template", fileUrl, canva: { design } }` and `{ kind: "screenshot", fileUrl, canva: { design, pages } }`. Pass the links exactly as Canva returned them, right away (they expire); the server downloads them only from Canva's export host. Say plainly what Canva can't give: its connector doesn't return a Brand Kit's colours, fonts or logos, so if the user names a Brand Kit ("use my Canva brand"), ask once for one design or brand template made with it rather than guessing from the kit's thumbnail (a brand guide PDF or typed colour codes and font names work too). Canva exports no font files and no hover or focus states. If there is no connector, <!-- directory-omit -->offer to connect Canva once, and only after they say yes; otherwise <!-- /directory-omit -->ask them to download the PPTX and PNG pages from Canva and pass the files. The draft is used like any other: colours are `sampled` from the pages, fonts are `declared` from the text on the slides, and `brand.json` records `source: "canva"` with the design link, pages and date.

**If the tool refuses `url`** because it runs on a hosted server that doesn't open websites:

<!-- directory-omit -->
Its reply carries `browserMeasure`: the Feima Design measurement script. If you have a browser tool that runs JavaScript in a page (Claude in Chrome's `javascript_tool`), ask the user first whether you may run it on their page; once they agree, open the page at desktop width, run the script from `browserMeasure` as it is, and call again with no `url` and `sources: [{ kind: "measured", url, data: <the text it returned, unchanged>, screenshot }]` (the screenshot is optional: a base64 PNG of the viewport at the top of the page, if your tool can give one). Up to 4 pages of the site, one source each. The draft is the same as a local measurement, except that hover, active and focus styles come from the site's stylesheets (`declared`).
<!-- /directory-omit -->

If you can't measure it in a browser, fetch the page yourself and pass its HTML and main stylesheets as `html` and `css` sources; if you can't, ask the user for a screenshot, the CSS, a brand guide or a template. **Never read a page by eye and estimate values**: a value nobody measured stays out of `tokens.css`.

**Refreshing one you saved.** If the user wants an existing design system brought up to date with the site ("our site changed, refresh our design system"), call `extract_feima_design_design_system` with `compareTo` set to its id (and no `url`: it uses the addresses the system was saved from). The result's `refresh` lists the tokens added, changed (`from` and `to`) or no longer measured, and fonts, component specs and marks added or removed. Nothing has changed yet. Show the changes to the user in groups (colours, type, spacing and shape, components, marks) and apply only the groups they confirm, to `tokens.css` and `DESIGN.md` together. Then stop: the rest of this recipe is for a new system.

## 2. Measure the site

Call `extract_feima_design_design_system` with `url`, `extraUrls` if there are any, and `theme`.

- **`ok`**: you get a `draft` (contract tokens, a `[data-theme="dark"]` set only if the site has a dark theme), `sources` saying which element each value came from (and `declared`, the site's own CSS variable with that value), the `unmeasured` tokens, `conflicts`, `notes` and the screenshot. Look at the screenshot and the role crops in the evidence bundle before writing anything.
- **The accent**: `sources['--accent']` has `candidates` (up to four colours that competed, each with the controls and links using it, its chroma, any `declared` brand property, whether the logo uses it, and a `crop`) and `choiceConfidence` (0–1). **Below 0.5, ask before writing anything**: show the user the top candidates' crops with their hex values ("the site uses both of these on buttons: which is your brand colour?") and use their pick. At 0.5 or above, use the draft's accent and mention the runner-up only if the user asks.
- **Pages**: with no `extraUrls`, the tool also measures up to three pages from the site's navigation and lists them as `discovered`; say which pages were measured. Pass `discover: false` only when the user wants one page measured.
- **`conflicts`**: another page (or its dark theme) gave a different value for a token. The draft takes the value most pages use (`sources[token].coverage` and `scope`); the first page's wins a tie. If the difference matters (a dark home page, a second accent on the pricing page), show it to the user in the review and ask which one is the brand's. `draft.consistency.outliers` are values only one page uses: mention them, and don't make tokens of them.
- **`notes`**: say which overlays were hidden before measuring (consent banners and chat widgets are never the brand), describe any gradient they mention in DESIGN.md (the token holds only its first colour stop), and mention an input radius that differs from the button's.
- **`partial`** (no browser installed): the page source and its stylesheets were read instead, so roles come only from the names the CSS gives them. Tell the user, show the draft and the candidates, and ask them to confirm the brand colour and font, or to install a browser for a full measurement.
- **`blocked`**: show the user the screenshot and the reason. Ask for a screenshot of the page they mean, the site's CSS, a brand guide or a template, and call again with them as `sources`, or try another public page. Don't retry the same page.
- An invalid-args error (a private address, an extra page on another site): tell the user what was refused and why.
- **`needs-canva-export`**: the link is a Canva design. Its `instructions` are the export steps described under "From Canva" in step 1: follow them, then call again with the export links as sources.
- **`needs-figma-read`**: the link is a Figma file. Its `instructions` are the reading steps described under "From a Figma file" in step 1: follow them, then call again with a `figma` source. Don't write `DESIGN.md` or `tokens.css` from the link alone.
- **`nearest`** (reference sites): the three bundled design systems closest to the draft in style, each with the axes where it differs, and `distinctive`, the draft's most unusual features. Before writing a "<Name>-inspired" system, offer the closest one as a brand-free starting point ("`vercel` is close: same near-black text and tight radius, but a different accent. Start from it, or keep going with the site's own look?"). If the user picks it, set it active instead and stop. For the user's own brand, don't offer them; use `distinctive` in DESIGN.md's atmosphere instead.
- **`brandKit`**: the brand kit the page shows. `marks` with roles (`logo`, `logo-dark`, `logo-on-dark`, `icon`, `touch-icon`, `manifest-icon`, `social`) and the background each was seen on; `fonts` with their source (`google` with a stylesheet, `adobe`, `self-hosted`, `system`), and for a self-hosted or Adobe face a `freeMatch`; `components` (primary, secondary and ghost buttons, the input and its focus style, card, nav, badge, in px with a crop each); `voice` (sampled lines and counted facts: heading case, sentence length, person, exclamations, emoji); and `imagery` (hero kind, image radius and ratios, the icon set with its style and stroke). The create call puts it into `brand.json`.

**Fonts for the user's own brand.** If `brandKit.fonts` has a `self-hosted` face, it may be licensed. Ask the user once whether they hold the licence for it. If they say yes, pass `fontLicence: "confirmed"` to the create call, which copies the font files into the design system. If not, or for a reference site, name the face in DESIGN.md and use its `freeMatch` as the loaded fallback, and say so.

If the user asked for dark and the result notes that no dark theme was found, say so. Don't invent dark values.

## 3. Write both files from the draft

Call `create_feima_design_design_system` with a `name` (for a reference site, "<Name>-inspired"), a `brief` describing the site in a sentence, `kind` (`own` for the user's brand, `reference` otherwise), `evidenceDir` (the result's `bundleDir`) and a `descriptor` (`moods`, `industries`, `surfaces`) from what you see. Don't pass `sourceUrl`: you have better measurements already. It returns the `suggestedEntryPath`, the `id`, the token contract, `brand` (the `brand.json` it wrote, which keeps the source addresses and the site's screenshot as `reference.png`) and `review` (a review page, see step 4). With `kind: own`, the recommender, the check and the critic treat it as the user's brand from then on.

Write `DESIGN.md` at `suggestedEntryPath` and `tokens.css` beside it, **both from the same draft**:

- **`tokens.css`**: start from `draftCss`. Keep every measured value exactly as measured. For an `unmeasured` token, leave it out so the contract fallback applies, or derive it from measured ones (a `color-mix()` of `--accent` for a missing hover); never make one up, and don't fill two steps with the same value. The review's check flags a literal value on an unmeasured token (`brand-unmeasured`).
- **"Not measured"**: end DESIGN.md's Layout & Spacing section with a line naming each token left to its default, with the default (the create call's instructions list them), and name them to the user too.
- **Sanity-check each role against the screenshot first.** If a measured value plainly can't be that role (text that would be unreadable on `--bg`, a hairline as a spacing step), drop it and say so; don't write prose to explain it away.
- **`DESIGN.md`**: the values it names (primary colour, surface, text, the font families, the type scale) must be the same values as `tokens.css`. Where `sources` names the site's own variable for a value, use that name in DESIGN.md too (`#635bff, the site's --color-brand-500`). Write the prose (atmosphere, layout, do and don't) from the screenshots. For a reference site, say near the top that it is inspired by the site and name it.
- **Components**: write a Components section from `brandKit.components` as numbers ("Primary button: 44px high, 0 24px padding, weight 600, sentence case, pill radius, no border"), one line each for the buttons, the input (with its focus style), the card, the nav (sticky or not) and the badge. Leave out what wasn't measured.
- **Voice**: describe the tone from `brandKit.voice`'s facts and samples (sentence case, short sentences, speaks to "you", no exclamation marks). For the user's own brand you may quote a line or two as examples; for a reference site, describe the tone and copy no lines.
- **Imagery**: from `brandKit.imagery`, say what the hero uses (photo, illustration, 3D, video), the image corner radius and ratios, and the icon set ("Lucide, outline, 1.5 stroke"). These are hints from the page, so call them that if the screenshots disagree.
- **Marks**: for the user's own brand the create call copies `brandKit.marks` (or, from Figma, the logos you passed as a `figma` source) into `assets/` beside `DESIGN.md` (its `brand.json` lists them); mention them in DESIGN.md (which logo goes on light, which on dark). For a reference site, none are copied. A Figma draft's fonts are listed by family, as on a site.

## 4. Review it side by side

The create call already wrote `review.html` (its `review`) and registered it: the site's screenshot on the left, and on the right a sample (a hero, a primary and secondary button, a card, a form row) styled only by the new `tokens.css`, so it shows each edit to `tokens.css` as you make it.

Below the two columns, a **Components** band shows each of the site's captured components (buttons, badge, input, card, nav) beside a replica built only from the nearest tokens.

Call `check_feima_design_artifact` on it. **Fix the component findings first**: a `brand-fidelity` warning such as "Primary button 81%: spacing. The site pads 14px 28px; nearest tokens give 12px 24px" means a button rebuilt from your tokens doesn't look like the site's, and names the token family that costs the most with both values. Adjust that family in `tokens.css` (or, when no token can hold it, like a bold weight or a hard shadow, say it in DESIGN.md's Components section); `info` notes list properties no token covers. Then the other `brand-fidelity` findings, which name each place the sample differs from what was measured on the site (the button colour, text colour, background, heading and body font, button and card radius), with both values: fix those in `tokens.css` unless you have a reason (say it). Compare the two columns yourself too (density, weight, shape), then show the user the review and ask whether it matches.

Apply what the user says ("the buttons are rounder on the site" → raise the radius tokens) in both files, rebuild the review and check again. Stop after **two rounds** of fixes: save then, and list anything still open.

## 5. Save

Call `set_active_design_system` with the returned `id` if the user wants to design with it now (offer it). Tell the user the design system's id and where its files are, and that the measurements are kept in the evidence bundle. On the hosted server the files are on the server, not the user's computer: give links (the review's viewer link from `show_feima_design_artifact`, and the brand page and Claude Design download from `export_feima_design_design_system`), never a path.

For the user's own brand, also offer to write the project's root `DESIGN.md` (`set_active_design_system` with `writeProjectDesignMd: true`), saying that other design tools in the project (Claude Design, Cursor, v0, Stitch and other agents) read that file, so they will use the brand too. Skip the offer if the project already has a root `DESIGN.md` the user wrote.

If the site is one the user wants to improve or pitch a redesign for, offer to audit it too: `audit_feima_design_site` checks the same pages for contrast, phone layout and other problems (the `feima-design-site-audit` skill has the steps).

<!-- claude-only -->
**Claude Design.** If you have Claude's Artifact tool, offer to copy the design system into Claude Design as a Design System artifact — including one drafted from a Figma file, once it is saved. Call `export_feima_design_design_system` with its id: it writes Claude's `project/` files (checked against Claude's format), the brand's logo and icons under `project/assets/` for the user's own brand, and a `brand.html` page. Then publish the `project/` files with your Artifact tool as a Design System artifact, and show the user `brand.html`.
<!-- /claude-only -->
