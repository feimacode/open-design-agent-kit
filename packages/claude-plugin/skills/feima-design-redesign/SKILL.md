---
name: "feima-design-redesign"
description: Redesign a live website — audit it, take its brand and its real words, photos, hours and prices, and design a new home page and up to 3 inner pages as one linked site that fixes the problems found, marked as a concept until the owner agrees — use whenever the user wants an existing website redesigned, refreshed, modernized or mocked up again ("redesign rosas.example", "show this bakery what a better site could look like", "a new version of our website", "pitch a redesign to this business"), even if they don't mention Feima Design; not for a new site from scratch
argument-hint: the website address, and optionally up to 3 more pages (e.g. "https://rosas.example, plus /menu and /contact")
---

<!-- generated:curated-entry -->

Redesign a live website: keep its content and brand, fix what's wrong with it, and show it as a concept.

Request: "$ARGUMENTS" — or, if that is empty, the user's request in this conversation (if it isn't clear, ask the user: "Which website should be redesigned?")

**How to talk to the user.** Many people using Feima Design don't write code, so:
- Use the user's own words. If they say "artifact", "design tokens" or give a file path, use those terms back; otherwise use the plain words below.
- Keep the machinery out of replies: no tool names, no ids like `od:prototype:poster-hero`, no internal files (`.artifact.json`, `.comments.json`, `config.json`), and not the words "register", "manifest", "sidecar", "entry" or "surface", unless the user used them first.
- Explain a print term the first time it comes up, in one short clause, and not again.
- The files are on the Feima Design server, not the user's computer: never give a file or folder path, not even a short one like `coffee/coffee.png`. Give links.
- When a design is ready, and after each export, end with a short **Files** list: the design itself first, as its viewer link (from showing the design), then every file you exported, as the download links from the export's reply, each a Markdown link named by its file name (`[seed-swap-poster-A4.pdf](https://…)`). Say once that the download links work for 24 hours and that exporting again makes new ones. Keep these links in the list even when you also attach copies of the files with your own tools: an attached copy can fail to download in some hosts (in claude.ai a shared zip did nothing when clicked), and the links always work.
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

## 1. Ask one question at most

You need the address. Up to 3 more pages on the same site are optional (a menu, services or contact page); if the request names them, use them, otherwise redesign the home page and pick up to 2 inner pages from its navigation.

Ask only this, unless the request already answers it: **keep the brand (colours, fonts, logo) or refresh it?** Default to keep.

If the user wants **several concepts to pitch** ("show them a few options", "two or three concepts"), don't ask: steps 2 and 3 are the same, then go to **Concepts** below instead of steps 4 to 7.

Also note whether the user says the site is theirs or the work is commissioned. Unless they do, treat it as a concept of someone else's site (`owned: false`). Don't ask; it only decides the ribbon.

## 2. Audit the site

The hosted server can't audit a live site. Ask the user what bothers them about the current site, and design to fix that; say a full audit needs the local Feima Design plugin.

## 3. Take the brand and the content in one visit

Call `extract_feima_design_design_system` with the same `url` and `extraUrls`, and `content: true`. Add `localizeImages: true` only if the user said the site is theirs.

- Pages `blocked` because robots.txt disallows them are left out. Say so and don't retry.
- **Keep the brand**: write DESIGN.md and tokens.css from the draft, as the `feima-design-design-system-from-url` skill does, and save it as a custom design system.
- **Refresh it**: keep the logo and the brand colour, and call `recommend_feima_design_design_systems` for the rest.

## Concepts

For a pitch of 2 or 3 concepts of the home page, after the audit and the extraction:

1. Call `prepare_feima_design_exploration` with the home page's `skillId`, the brief and `redesign: { site, owned }`. Leave `axis` and `directionIds` out: the concepts are Keep the brand, Refresh it and Bold new direction (`count: 2` gives Keep and Bold). Each direction's instructions already carry the site's content, facts, the problems to fix and the concept band.
2. Build each concept from `sharedInstructions` plus its own instructions, and register it with the `explorationId` and its `directionId`. Then `check_feima_design_artifact` each one and fix the errors.
3. Run `compare_feima_design_exploration` on the concepts. Fix what it reports: rebuild a Bold concept that is `concepts-too-similar` to Keep (another hero, navigation and order of sections, not other colours).
4. Present them with the `feima-design-showcase` skill, preset `client-pitch`, with the `explorationId`, the user's name or studio as `agency` if known, and one closing question. When the owner picks one, build it out across the inner pages from step 4 on.

## 4. Plan the pages

Plan the home page and the inner pages as one linked flow (a `collectionId` and a `flow` plan with the site's main navigation as the shared nav). Lead with what a visitor comes for (book, call, order, find the place), and add it as the flow's task, so the check and the critic walk it.

## 5. Design each page

For each page, call `prepare_feima_design_brief` with:

- the `web-prototype` skill, the design system, the flow, `collectionId` and `screenRole`;
- `redesign: { site: <the url>, owned: <true only if the user said so> }`;
- `baseScreen`: that old page's desktop screenshot from the extraction bundle (`screenshots` in its result), so the check shows old and new side by side.

Follow the brief's redesign section: bind the site's own words from `content.json`, mark any rewritten text with `data-od-copy-edit` and the original in `data-od-original`, and keep the concept ribbon unless the site is the user's. Don't invent facts the site doesn't have.

## 6. Check and critique

Call `check_feima_design_artifact` on each page and fix what it reports, including `copy-edit-original-missing` and `concept-unmarked`. Then get a second opinion with `feima-design-critique`: the critic checks that the audit's problems are gone.

## 7. Before and after

The hosted server can't render the live site for a before and after. Show the new pages with `show_feima_design_artifact` and list what changed from the old site in plain words.

- Problems marked **still open** aren't fixed: fix them and run it again, or tell the user plainly which remain.
- Then run it once more with up to 3 `summary` lines for the client, each citing the fixed findings it rests on (`{ "text": "The booking button is readable and on the first phone screen.", "cites": ["F1", "F2"] }`). Lines that cite nothing or an open finding are left out. Don't claim anything the page doesn't show (speed, search ranking, sales).

## 8. Hand it over

Show the user the before/after page and list the copy edits. Offer next:

- **Send it**: export the before/after page as a PDF (one page per screen) for email, or publish the redesign with `feima-design-publish`; a flow's published site links to the before/after page from its map. A page with the concept band gets a warning: send the link to the business rather than posting it publicly.
- **Pitch it**: put the concept (or several) on one page for the owner with the `feima-design-showcase` skill, preset `client-pitch`: the audit's top problems, the ones each concept fixes, your header and one closing question.
