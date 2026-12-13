---
name: feima-design-redesign
description: Redesign a live website — audit it, take its brand and its real words, photos, hours and prices, and design a new home page and up to 3 inner pages as one linked site that fixes the problems found, marked as a concept until the owner agrees
argument_hint: the website address, and optionally up to 3 more pages (e.g. "https://rosas.example, plus /menu and /contact")
placeholder: Which website should be redesigned?
model_trigger: use whenever the user wants an existing website redesigned, refreshed, modernized or mocked up again ("redesign rosas.example", "show this bakery what a better site could look like", "a new version of our website", "pitch a redesign to this business"), even if they don't mention Feima Design; not for a new site from scratch
hosted: partial
---

Redesign a live website: keep its content and brand, fix what's wrong with it, and show it as a concept.

Request: {{brief}}

{{voice}}

## 1. Ask one question at most

You need the address. Up to 3 more pages on the same site are optional (a menu, services or contact page); if the request names them, use them, otherwise redesign the home page and pick up to 2 inner pages from its navigation.

Ask only this, unless the request already answers it: **keep the brand (colours, fonts, logo) or refresh it?** Default to keep.

If the user wants **several concepts to pitch** ("show them a few options", "two or three concepts"), don't ask: steps 2 and 3 are the same, then go to **Concepts** below instead of steps 4 to 7.

Also note whether the user says the site is theirs or the work is commissioned. Unless they do, treat it as a concept of someone else's site (`owned: false`). Don't ask; it only decides the ribbon.

## 2. Audit the site

<!-- local-only -->If `audit_feima_design_site` is available, call it with `url` and `extraUrls`. Tell the user the top problems in one or two lines each; the design will fix them. If it is `blocked`, say why and stop: the same pages won't load for the content either.<!-- /local-only --><!-- hosted-only -->The hosted server can't audit a live site. Ask the user what bothers them about the current site, and design to fix that; say a full audit needs the local Feima Design plugin.<!-- /hosted-only -->

## 3. Take the brand and the content in one visit

Call `extract_feima_design_design_system` with the same `url` and `extraUrls`, and `content: true`. Add `localizeImages: true` only if the user said the site is theirs.

- Pages `blocked` because robots.txt disallows them are left out. Say so and don't retry.
- **Keep the brand**: write DESIGN.md and tokens.css from the draft, as the `feima-design-design-system-from-url` skill does, and save it as a custom design system.
- **Refresh it**: keep the logo and the brand colour, and call `recommend_feima_design_design_systems` for the rest.

## Concepts

For a pitch of 2 or 3 concepts of the home page, after the audit and the extraction:

1. Call `prepare_feima_design_exploration` with the home page's `skillId`, the brief and `redesign: { site, owned }`. Leave `axis` and `directionIds` out: the concepts are Keep the brand, Refresh it and Bold new direction (`count: 2` gives Keep and Bold). Each direction's instructions already carry the site's content, facts, the problems to fix and the concept band.
2. Build each concept from `sharedInstructions` plus its own instructions, and register it with the `explorationId` and its `directionId`. Then `check_feima_design_artifact` each one and fix the errors.
<!-- local-only -->3. Run `compare_feima_design_before_after` on each concept (each has the site's home page as its base screen), then `compare_feima_design_exploration`. Fix what it reports: rebuild a Bold concept that is `concepts-too-similar` to Keep (another hero, navigation and order of sections, not other colours), and fix each `concept-audit-open` error.<!-- /local-only --><!-- hosted-only -->3. Run `compare_feima_design_exploration` on the concepts. Fix what it reports: rebuild a Bold concept that is `concepts-too-similar` to Keep (another hero, navigation and order of sections, not other colours).<!-- /hosted-only -->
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

<!-- local-only -->Call `compare_feima_design_before_after` with the `collectionId` (or the `entryPath` for a single page). It puts each old page beside the new one, re-checks every audit problem on the new design and lists the copy edits.<!-- /local-only --><!-- hosted-only -->The hosted server can't render the live site for a before and after. Show the new pages with `show_feima_design_artifact` and list what changed from the old site in plain words.<!-- /hosted-only -->

- Problems marked **still open** aren't fixed: fix them and run it again, or tell the user plainly which remain.
- Then run it once more with up to 3 `summary` lines for the client, each citing the fixed findings it rests on (`{ "text": "The booking button is readable and on the first phone screen.", "cites": ["F1", "F2"] }`). Lines that cite nothing or an open finding are left out. Don't claim anything the page doesn't show (speed, search ranking, sales).

## 8. Hand it over

Show the user the before/after page and list the copy edits. Offer next:

- **Send it**: export the before/after page as a PDF (one page per screen) for email, or publish the redesign with `feima-design-publish`; a flow's published site links to the before/after page from its map. A page with the concept band gets a warning: send the link to the business rather than posting it publicly.
- **Pitch it**: put the concept (or several) on one page for the owner with the `feima-design-showcase` skill, preset `client-pitch`: the audit's top problems, the ones each concept fixes, your header and one closing question.
