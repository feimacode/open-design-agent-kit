# How Feima Design keeps designs good

An agent that builds a design sees what it meant to make, not always what it made. Feima Design works in four layers so a design is judged before you see it and stays good after you change it:

1. **Before the build:** the agent gets your design system and written craft rules, so its first draft starts from known-good choices.
2. **The check:** the design is rendered in a real browser, measured, and fixed.
3. **A second opinion:** a design critic that hasn't seen the conversation judges what code can't measure.
4. **After the build:** when you steer one part, the kit proves nothing else changed and nothing got worse.

A fifth layer checks the kit itself: evals and calibration runs measure whether these rules help.

This guide explains each layer, the standards behind it, and what isn't covered yet. To see the checks in action, ask for any design; for the exact thresholds, see [Taste and accessibility checks](../reference/tools.md#taste-and-accessibility-checks).

## The standards

The kit aims at published standards wherever one exists, and at written craft rules where none does.

| Area | Standard the kit follows | How it is applied |
|---|---|---|
| Accessibility | [WCAG 2.2](https://www.w3.org/TR/WCAG22/) Level AA (the same text as ISO/IEC 40500:2025) | Measured in the browser where possible; the rest is in the accessibility craft rules |
| Contrast | WCAG 2 contrast ratio: 4.5:1 for body text, 3:1 for large text | Measured on the rendered page, including hover and focus. APCA (the contrast method proposed for WCAG 3) is mentioned in the craft rules as a second opinion only, because WCAG 3 has not chosen a contrast method yet |
| Tap targets | WCAG 2.2 target size (24 × 24 px, or enough space around it) | Measured at phone width. Platform guidance (44 pt on iOS, 48 dp on Android) is in the accessibility craft rules |
| Usability | Nielsen's ten heuristics and the Laws of UX (Fitts, Hick, proximity, Von Restorff and others) | Craft rules for the builder; the critic judges hierarchy, task flow and consistency |
| Typography, colour, layout, motion | The kit's craft rules (type scale, leading, line length, accent discipline, motion durations and easing) | Some measured (type scale, minimum size, motion timing), the rest written |
| The generic "AI" look | The kit's anti-slop rules | The commonest tells measured; the rest written |

## Before the build

[`prepare_feima_design_brief`](../reference/tools.md#prepare_feima_design_brief) puts four things in front of the agent before it writes anything:

- **Your design system.** Colours, fonts, the type scale, spacing steps, radii, motion and chart colours come from its tokens, so a draft starts on brand and on a consistent scale. See [Design systems](design-systems.md).
- **Craft rules for the kind of design.** Each recipe asks for the rules it needs, from these: accessibility baseline (WCAG 2.2 AA), colour, typography and hierarchy, Laws of UX, avoiding a generic "AI" look, animation, states (loading, empty, error), form validation, UX writing, right-to-left text, dashboard layout and product UI.
- **Your brief.** The agent asks at most three questions whose answers change the design, and writes down what it assumed. See [A few questions first](generate-a-design.md#a-few-questions-first).
- **Your recent designs**, so a new one doesn't come out the same. See [Why designs vary](generate-a-design.md#why-designs-vary).

## The check

[`check_feima_design_artifact`](../reference/tools.md#check_feima_design_artifact) opens the design in Chrome, Edge or Chromium at desktop and phone width (slide by slide for a deck, page by page for print) and measures it. The agent reads the screenshots and the findings, fixes every **error**, fixes **warnings** unless your brief asks for that look, and checks again, for at most two rounds. Anything left is reported to you.

What it measures, by group:

| Group | Examples of what it finds |
|---|---|
| Accessibility | Text below 4.5:1 (also on hover and focus), elements that show no change when focused, tap targets too small to hit, a page that scrolls sideways at 320 px, a layout that breaks with larger text or with WCAG text spacing, zoom turned off, field outlines and focus rings below 3:1, images without `alt`, animation that ignores "reduce motion", and all of these again in the page's other colour scheme (dark mode), plus light panels and dark logos that don't follow the switch |
| Structure | [axe-core](https://github.com/dequelabs/axe-core)'s WCAG 2.2 A and AA rules: page language and title, form labels, names for buttons and links, ARIA, tables; plus heading order and a main landmark as warnings |
| Layout | Clipped or overflowing text, text covered by other elements, sideways scrolling on a phone, content outside print safe areas |
| Type and tokens | Text too small for its size of design, headings off the design system's type scale, colours and sizes hard-coded instead of taken from tokens, fonts and colours off the brand |
| The "AI" look | A purple-blue hero glow, rows of identical icon cards, every card the same, a destructive button that doesn't look destructive, and two or more of these together on one page; gradient headings, cards in cards, icon tiles, eyebrow chips, kickers on every heading, grey on colour, hard offset shadows, an italic serif hero, a default font or cream background no token chose, em-dash-heavy copy, stock buzzwords and sections all spaced the same |
| Rhythm | Lines over about 90 characters, line height too tight or loose, spacing off the design system's `--space-*` scale, and more than three accent-coloured elements in one screen |
| Motion | UI transitions that are slow or linear, animating layout properties, too many things moving at once, values off the design system's motion scale |
| States and flows | Missing loading, empty and error states; dead controls; screens a flow can't reach; long or overflowing data in tables and cards |
| Appeal | For posters, social posts, landing pages, prototypes and menus: a picture that sits in the middle greys with no real darks or lights (`value-range`), large areas in colours outside the design system's palette (`palette-harmony`), and no photo, illustration or drawn image across at least 15% of the first screen (`missing-imagery`) |
| Kind-specific | Print bleed and image resolution, email layout and unsupported CSS, deck notes and timing, chart data, page weight |

The full list, with thresholds, is in [Taste and accessibility checks](../reference/tools.md#taste-and-accessibility-checks). Every finding names its rule: the [quality rules](../reference/quality-rules.md) page lists each one once, with what it asks, where it comes from (a WCAG success criterion, a usability heuristic, a print practice or the kit's own taste rules) and whether a check, the critic or only the craft rules enforce it. In CI, `check --format github` turns findings into pull-request annotations; see the [CLI](../reference/cli.md#check).

Two rules keep the check honest:

- **Your brief wins.** If you asked for a purple gradient or three equal pricing cards, the agent marks that element with `data-od-allow` and the code it allows, and the check stops reporting it there. The agent doesn't use this just to pass.
- **Taste never blocks.** Taste findings are warnings. They never stop an export or a registration.

You see the screenshots before and after each fix round in the preview's Checks panel ([browser preview](browser-preview.md#checks), [VS Code](preview-comments-edit.md)).

## A second opinion

Once the checks are clean, a design critic looks at the latest screenshots, the findings, your brief and the design system, and nothing of the conversation. It judges what code can't measure, against a fixed rubric of eight areas: purpose and hierarchy (can you tell in five seconds what this is and what to do?), typography, colour and contrast, layout and rhythm, copy, states, task (can each task be finished on these screens?) and fit with the brand and brief.

Each area lists the heuristics to look for (Nielsen's ten, Fitts, Hick, proximity, Von Restorff), and a finding can name the one it breaks, so a fix says why as well as what. You see plain words; the heuristic name is for the record. For examples meant for the gallery the critic also scores a ninth area, visual appeal (picture, light, palette, depth and finish), out of 5 beside a reference board for the kind, and a score below 4 means at least polish; see [Adding a gallery example](../contributing/examples.md). It gives one verdict, **ship**, **polish** or **rework**, and at most five fixes. On polish the agent applies them once and checks again; on rework it tells you what is wrong and asks before rebuilding. Where the host supports plugin agents (Claude Code), the critic runs as a separate read-only agent; elsewhere it runs as a self-review, and the agent says so. See [Second opinion](generate-a-design.md#second-opinion).

## After the build

When you ask for one part to change ("make the pricing section bolder"), the kit takes a snapshot first, and the check afterwards proves three things: nothing outside that part changed, on screen or in shared CSS; the part moved in the direction you asked; and no new problem appeared, such as a button too small to tap after making a section denser. See [Steer one part of a design](steer-a-design.md).

## Websites you didn't make

The same checks run on live websites through [`audit_feima_design_site`](../reference/tools.md#audit_feima_design_site), with a plain-language report for the site's owner. Rules about the "AI" look are tuned on the kit's own designs, so on live sites they stay notes until a calibration run shows they rarely fire on hand-made sites. See [Audit a website](site-audit.md).

## How the kit checks itself

- **Evals.** `npm run evals` runs fixed briefs through an agent and scores every design with the check and the critic. A "without the kit" arm runs the same briefs with no kit, to measure what the kit adds. See [evals/README.md](../../evals/README.md).
- **Taste calibration.** `npm run calibrate:taste` measures how often each taste rule fires on hand-made and on AI-default sites. See [evals/taste-calibration](../../evals/taste-calibration/README.md).
- **Rule corpora.** A known-bad page for every taste and rhythm rule, and 20 of the kit's own examples as known-good pages, run in the unit tests: each bad page trips its rule and no other, each good page stays clean. See [evals/rules](../../evals/rules/README.md).
- **Per rule and blind preference.** A two-arm run adds a table of how often each check fired with and without the kit, and `--judge` has a model pick the better design of each pair without knowing which arm made it.
- **Scorecard.** `npm run evals:scorecard` gathers the latest calibration, per-rule table, preference counts and critic verdicts into [evals/SCORECARD.md](../../evals/SCORECARD.md).

The first two-arm comparison, judged run and calibration haven't run yet (they need a model endpoint and network access). Until they do, the scorecard says so, and the kit's rules are backed by the standards they come from and the rule corpora, not yet by its own measurements.

## Not checked yet

Some principles are written in the craft rules but not measured, and some aren't covered. Each has a proposal:

| Gap | Today | Proposal |
|---|---|---|
| Measured evidence that the rules help | Built, not run: the scorecard is empty until the first calibration and two-arm run | [add-quality-scorecard](../../openspec/changes/add-quality-scorecard/), tasks 3.1 and 3.2 |

Some things no check can judge: whether the design suits its audience, whether the copy is true, and whether keyboard order makes sense. The critic and you are the judges there.

## Related

- [Generate a design](generate-a-design.md)
- [Steer one part of a design](steer-a-design.md)
- [Audit a website](site-audit.md)
- [Design systems](design-systems.md)
- [Taste and accessibility checks](../reference/tools.md#taste-and-accessibility-checks)
- [Roadmap: Design quality and steering](../ROADMAP.md#5-design-quality-and-steering)
