---
name: feima-design-campaign
description: Turn one brief into a whole campaign — one master design exported to every channel size (social, link previews, banners, display ads), plus an optional landing page and email, in every language you need, checked and shown on one campaign sheet
argument_hint: what the campaign is for, and optionally the channels and languages (e.g. "launch of our reporting dashboard, Instagram + LinkedIn + display ads, English and German")
placeholder: What is the campaign for, which channels, and which languages?
model_trigger: use whenever the user wants a campaign, a launch kit, assets for several channels or sizes at once, ad banners in several sizes, or the same creative in several languages, even if they don't mention Feima Design
hosted: full
---

Build a campaign with Feima Design: one message, one visual system, every channel.

Brief: {{brief}}

{{voice}}

## 1. Agree the copy deck

Before designing anything, agree the words with the user. Draft them from the brief and show them as a short table:

- `headline` (≤ 6 words), `subhead` (one line), `cta` (2–4 words), and `legal` (one short line, if the brief needs one);
- one row per language (`locale` column: `en`, `de`, `ja`…) or per audience, if the user wants several. Translate faithfully and keep each row's meaning identical.

When the user is happy, save it as `copy.csv` in the campaign folder (`<output dir>/<campaign-slug>/copy.csv`), with a header row: `locale,headline,subhead,cta,legal`.

## 2. Build one fluid master

Call `prepare_feima_design_brief` with `od:prototype:poster-hero` (or a better-fitting poster or social skill from `list_feima_design_skills`), the brief, `format: "ig-portrait"` and `fluid: true`, plus `collectionId` (the campaign slug), `collectionName` and `screenRole: "master"`.

Build it as the brief says, and also:

- every piece of copy is an element with `data-od-field="<column>"` from the copy deck, holding the first row's text;
- add `data-od-fit` to the headline and subhead, so long translations shrink (to at most 70%) instead of overflowing;
- design the wide band (`@container (aspect-ratio > 1.2)`) and add a very wide band for banners (`@container (aspect-ratio > 3)`: headline and call to action side by side, everything else hidden with `data-od-priority`).

Register it (`register_feima_design_artifact` with the same `format`, `collectionId`, `collectionName` and `screenRole: "master"`).

## 3. Pick channels

Ask which channels the campaign needs, unless the brief says. Offer this menu (format ids in brackets):

| Channel | Formats |
|---|---|
| Instagram / Facebook feed | `ig-portrait`, `ig-square` |
| Stories, Reels, TikTok | `story` |
| X | `x-image`, `x-header` |
| LinkedIn | `linkedin-image`, `linkedin-banner` |
| YouTube channel banner | `yt-banner` |
| Link previews (website, Slack) | `og-image` |
| Display ads (150 KB each) | `banner-mrec`, `banner-leaderboard`, `banner-skyscraper`, `banner-mobile` |
| Email header | `email-header` |
| Print | `a4`, `a3`, `letter`… |

## 4. Check every shape

Call `export_feima_design_artifact` with `presets` set to the chosen formats, `data: "<campaign folder>/copy.csv"`, `nameField: "locale"` and `checkOnly: true`. Fix every **error** in the findings (per shape and per row). For a shape that looks wrong or has errors, call `adapt_feima_design_artifact` with those format ids and tune it in the same file. Tiny ad sizes usually need their own `@container` rule: headline and call to action only. For `yt-banner`, adapt the 2560×1440 layout to keep text and logos inside the centered 1542×422 px safe area (509 px inset); backgrounds fill the canvas. Repeat until there are no errors.

<!-- claude-only -->
**Claude artifact.** If you have an Artifact tool and this design has no Claude artifact yet, offer once, as one of the next steps when the master is ready, to put it on claude.ai as a private artifact the user can open from any device and share later. Only on yes: call `publish_feima_design_artifact` with `provider: "claude-artifact"`, follow what it returns and give the link. After that, publish again after each round of feedback you apply, without asking; it goes to the same artifact, so just say it was updated.
<!-- /claude-only -->

## 5. Other pieces (optional)

If the user wants a landing page or an email, build each with its own skill (`od:prototype:saas-landing` or `od:prototype:web-prototype`, and `od:prototype:email-campaign`) using the same design system and the first row of the copy deck. Register each with the same `collectionId` and `collectionName`, and `screenRole` `landing` or `email`. Check each with `check_feima_design_artifact`.

## 6. Export and show the sheet

1. Export the master: `export_feima_design_artifact` with the same `presets`, `data` and `nameField: "locale"`, plus `campaignSheet: true`. This writes one image (or print PDF) per shape per row, named `<name>-<locale>-<format>`, and `exports/campaign-sheet.png`, which shows every shape and every other piece, with a red dot on any that still has errors. If the export says the outputs are over the limit, export one batch of locales at a time.
2. If there's an email, export it with `format: "email"` (and `baseUrl` once its images are hosted).
3. Show the user the campaign sheet, list the files per channel, and mention anything still flagged. The export also writes `exports/campaign-sheet.json`, which lists each tile in sheet order with its errors.
<!-- claude-only -->
4. In Claude Desktop Chat, call `show_feima_design_artifact` with the master's `entryPath` and `campaign: true`: the sheet shows inline tile by tile, with each tile's errors. A page-type piece opens when clicked, and "Fix this piece" posts the tile and its errors in the chat; fix that piece, export again with `campaignSheet: true`, and show the sheet again. If the result says the host doesn't show MCP Apps, just show `exports/campaign-sheet.png` as above.
<!-- /claude-only -->
