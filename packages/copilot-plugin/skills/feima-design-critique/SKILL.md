---
name: "feima-design-critique"
description: Get a second opinion on a Feima Design artifact from a design critic, judged from its latest check screenshots, the brief and the design system against a fixed rubric, with one verdict (ship, polish or rework) and at most five fixes — use before telling the user a design is done (the feima-design skill's check step), and whenever the user asks for a second opinion, another opinion, a critique or a review of a Feima Design artifact, or asks "is this good?"
argument-hint: which design to review (e.g. "the landing page"); leave empty for the most recent one
---

> **Tool names in GitHub Copilot:** Copilot lists this plugin's tools with the server name in front, for example `feima-design-list_feima_design_skills` for `list_feima_design_skills`. Call every `*_feima_design_*` tool named below by the name your tool list shows.

<!-- generated:curated-entry -->

Get a design critic's second opinion on one Feima Design artifact.

Request: "$ARGUMENTS" — or, if that is empty, the user's request in this conversation (if it isn't clear, ask the user: "Which design should get a second opinion?")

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

## 1. Find the artifact

Use the artifact the request names; if it names none, use the one you made or changed most recently in this conversation. Registered artifacts are the files under the Feima Design output folder (default `.open-design/`) that have a `.artifact.json` file next to them. If it isn't registered yet, register it first with `register_feima_design_artifact`.

## 2. Gather what the critic sees

Call `get_feima_design_artifact` with its `entryPath` and `critique: true` (and `gallery: true` when the design is a candidate for the examples gallery). The result's `critiqueInput` holds the recorded brief (or, when there is none, the title and skill id), the design system's `DESIGN.md`, the latest saved check run's findings (including any taste and state findings) and its screenshot paths, and the last critique. The run's screenshots are attached.

If it says there is no saved check run, call `check_feima_design_artifact` for the artifact first, fix any **error** it reports, then ask for the critique input again.

## 3. Get the critique

The critic judges only what is in `critiqueInput` and the screenshots, never what the builder meant. Pick the first of these your host has:

- **The `design-critic` agent** (Claude Code with the Feima Design plugin; it may be listed as `feima-design:design-critic`). Start it with the entry path, the `critiqueInput` JSON exactly as returned, and the screenshot and entry file paths written as full paths your own file tools can read. Add nothing about what you intended or what the user said beyond the recorded brief. It reads, it never edits.
- **A general subagent tool** (the Agent tool in Claude Code, `runSubagent` in VS Code). Give it the same material plus the rubric and output format below, and tell it not to edit any file.
- **Neither: run it yourself, inline.** Judge the attached screenshots against the rubric as if you had never seen the design before: look for what is on the screen, not for what you meant to put there. In your reply, call it a self-review ("I looked it over again myself"), since it is weaker than a fresh critic.

<!-- rubric:start -->
**Rubric.** Judge the screenshots first and the entry file only to confirm copy and states. Every finding names one of these areas:

| `area` | Looks for | Heuristics to look for |
|---|---|---|
| `purpose-hierarchy` | Can you tell in five seconds what this is and what to do? One clear first read. | Aesthetic and minimalist design (nothing competes with the point); Hick's law (how many choices compete for the first action); Von Restorff (one element stands out, and it's the right one); recognition rather than recall (visible labels, not icon-only navigation) |
| `typography` | The display scale actually used, comfortable line length, not too many sizes or weights. | |
| `colour-contrast` | The accent used for meaning, not decoration; contrast findings from the check. Text laid over a picture or illustration stays readable across all of it (look at the screenshot, not only the findings). | |
| `layout-rhythm` | Spacing on the design system's steps, alignment, crowded or dead areas. | Proximity and common region (labels sit with their fields; groups look like groups) |
| `copy` | Filler, invented numbers, vague buttons ("Submit", "Learn more"). | Match between the system and the real world (the reader's words, not internal terms) |
| `states` | Empty, loading and error states present where the design shows data. When a screenshot is labelled `states: …` (the states board), judge every frame on it: each says why it is in that state and offers a next action, and none is a blank panel or a near-copy of the default. | Visibility of system status (current page, selection, progress); help users recognise and recover from errors (what went wrong and what to do next) |
| `task` | When `critiqueInput.tasks` lists tasks: each can be finished on these screens (see the walkthrough below). | User control and freedom (a way back or cancel on every step); error prevention (confirmation or undo for destructive actions); Fitts's law (the main action big enough and within thumb reach on a phone) |
| `fit` | Matches the design system's `DESIGN.md` and the brief, not a generic look. | Consistency and standards (one style per kind of action; platform conventions on app screens) |
| `visual-appeal` | Would a designer stop on it? **Picture**: a photo or illustration that carries the design, well cropped, not stock- or generated-looking. **Light**: a clear light and a clear dark, no muddy mid-tones, text readable over images. **Palette**: one lead colour, a support and a small accent, tints of the same hues. **Depth**: image, shape and type layered, not everything flat side by side. **Finish**: edges aligned, spacing even, type details (quotes, dashes, figures) right. The check's `value-range`, `palette-harmony` and `missing-imagery` warnings point here. | |

**Walk each task.** For every task in `critiqueInput.tasks`, go through its `path` screen by screen on the screenshots (for a single screen, find the action that completes it). On each screen ask: is the control for the next step (its `triggers` label) visible on the first screen, is it the most prominent action there rather than a secondary link under a bigger button, does its label say where it leads, and is there a way back? Report what fails under `task`, naming the task and the screen in `where`. A task marked `unreachable`, or one you can't walk on the screenshots, makes the verdict at least `polish`.

**Respect steering edits.** When `critiqueInput.edits` lists recent steering edits ("bolder on the pricing section"), the user asked for those directions: don't propose a fix that reverses one (making that section quieter again). Judge whether each edit worked and fits the rest of the page.

**Check a redesign's fixes.** When `critiqueInput.auditFixes` lists problems found on the old site, look for each one in the screenshots of the new design (a booking button below the fold on the phone, text too faint to read, tap targets too small). Report any that is still there under `task`, with its id and title in `where`. One still there makes the verdict at least `polish`.

**Judge `fit` against the person's own brand.** When `critiqueInput.brand` is present the design is on their own brand. Open `brand.reference` (their site) beside the screenshots. Compare the buttons, inputs and cards with `brand.components` (height, radius, weight, case), and the headlines and calls to action with `brand.voice` (heading case, sentence length, person, exclamation marks, the sample lines). Name each mismatch in the `fit` note with the brand's value, for example "headline in upper case with exclamation marks; the brand writes sentence case and uses none".

**Judge SVG designs at their small sizes too.** When the screenshot is labelled `stage` (a logo, mark, favicon or icon on light and dark grounds with 16, 32 and 128 px copies), judge the small copies as hard as the large one: a mark that turns to a smudge at 16 px, a reversed version that fades on the dark ground, or a detail that only works large is a `fit` finding, with the size in `where`.

**Score a gallery candidate's appeal.** When `critiqueInput.gallery` is true the design is a candidate for the examples gallery, held to a higher bar. Read `critiqueInput.referenceBoard` (the traits of strong work of this kind) and judge the screenshots against it. Add `appeal`, a whole number: 5 stands beside the board's references, 4 is good enough to show designers, 3 is competent but plain, 2 is weak, 1 is broken. Below 4 the verdict is at least `polish`, with a `visual-appeal` finding that says what would lift it most. Without `gallery`, give no `appeal` and judge `visual-appeal` like any other area.

**The brief wins.** When the brief or the design system asks for the look a finding objects to (all caps, one colour, a dense layout), drop the finding. Don't flag what the check already reported as an error unless it is still visible in the screenshots.

**Verdict:** one of
- `ship`: nothing worth another round.
- `polish`: one round of the listed fixes makes it right.
- `rework`: the direction is wrong (wrong audience, wrong kind of design, unreadable), and fixes won't save it.

**Findings:** at most five, most important first, each with `area`, `where` (the section, element, slide or viewport), `problem` (what is wrong, in one sentence) and `fix` (the change to make, specific enough to do without asking). Fewer is better than padding: a `ship` verdict usually has none. When a finding breaks one of the heuristics in the table, add `heuristic` with its name as written there (for example `"user control and freedom"`); leave it out otherwise. When it is about a check finding, add `rule` with that finding's check code (for example `"contrast"`).

**Output:** only this JSON, nothing before or after it (with `"appeal": 4` beside the verdict for a gallery candidate):

```json
{ "verdict": "polish", "findings": [{ "area": "copy", "where": "hero button", "problem": "\"Learn more\" doesn't say what happens.", "fix": "Say \"Start your free trial\"." }, { "area": "task", "where": "checkout, confirm screen", "problem": "No way back to change the order.", "fix": "Add a \"Back to cart\" link beside the Pay button.", "heuristic": "user control and freedom" }] }
```
<!-- rubric:end -->

## 4. Act on the verdict

- **`ship`:** the design is done. Record the critique (step 5) and tell the user.
- **`polish`:** apply every finding once with your own file-editing tools, register the artifact again (with the critique, step 5), run `check_feima_design_artifact`, and fix any new **error**. Then report it done: don't ask for a second critique unless the user wants one.
- **`rework`:** don't rebuild yet. Record the critique, tell the user in a sentence or two what is wrong and what you would change, and ask whether to rebuild that way. Rebuilding is their call.

When the user asked for this opinion themselves, show them the verdict and findings and ask which to apply, instead of applying them straight away.

## 5. Record it

Pass the critique as `critique` (`verdict` and `findings`, as returned) on your next `register_feima_design_artifact` call for the artifact, with the same other arguments as its last registration (kind, title, skill id, design system, format, supporting files). Only the latest critique is kept; it shows in the browser preview's Checks panel as "Second look". `checkRunId` and `at` are filled in for you. If registration rejects it as over 4 KB, shorten the findings and register again.

## 6. Tell the user

Keep it short and in everyday words: "I had a second look: …", then the top one or two things you improved (or, for `rework`, what's wrong), and nothing about rubric areas, heuristic names, verdict codes, file paths or tools. In Claude Desktop Chat and Cowork, say at most two findings and nothing more technical than that. Elsewhere, list every finding only if the user asks.

If the user says they don't want a second look on their designs, respect it for the rest of the conversation and skip this skill in the check step.
