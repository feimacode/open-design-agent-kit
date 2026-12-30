---
name: "feima-design-edit"
description: Steer one part of an existing design in one direction — bolder, quieter, denser, roomier, simpler, more polished, sturdier, or calmer, snappier or smoother in motion — and change nothing else, with a check that proves only that part changed and a before and after to show — use whenever the user wants one part of an existing Feima Design design changed in a direction rather than redesigned ("make the hero pop", "tone down the footer", "the table feels cramped", "simplify this section", "clean up the pricing cards", "what if the names are really long?", "make it bolder"), or clicked a verb in the preview, even if they don't mention Feima Design; not for a new design or a whole new direction
argument-hint: what to change and where (e.g. "make the pricing section bolder", "the table feels cramped")
---

> **Tool names in GitHub Copilot:** Copilot lists this plugin's tools with the server name in front, for example `feima-design-list_feima_design_skills` for `list_feima_design_skills`. Call every `*_feima_design_*` tool named below by the name your tool list shows.

<!-- generated:curated-entry -->

Steer one part of a design: one verb, one part, nothing else changes.

Request: "$ARGUMENTS" — or, if that is empty, the user's request in this conversation (if it isn't clear, ask the user: "Which part should change, and how?")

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

## 1. Find the design, the verb and the part

A photo book (made with `render_feima_design_photo_book`) is not edited here: change it with `edit_feima_design_photo_book` (swap, layout, move, focus, caption, spreads, undo), and pass the ids of the comments it addresses as `resolvedCommentIds`. A menu (made with `render_feima_design_menu`) isn't either: change it with `edit_feima_design_menu`.

The design is the one the user is looking at or just made; if there are several, use the most recent one they talked about. Map their words to one verb:

| They say | Verb |
|---|---|
| make it pop, more punch, stand out, more confident | `bolder` |
| tone it down, too loud, softer, less shouty | `quieter` |
| tighten it up, fit more in, too much space, compact | `denser` |
| feels cramped, give it room, breathe, too tight | `roomier` |
| simplify, too busy, cut the clutter, less is more | `distill` |
| clean it up, feels unfinished, tidy, sharpen | `polish` |
| long names, empty or error states, edge cases, make it robust | `harden` |
| the animation is too much, too much movement, distracting, too bouncy | `calmer` |
| too slow, sluggish, laggy, takes forever to appear | `snappier` |
| janky, jerky, abrupt, choppy, make it flow | `smoother` |

The part is what they pointed at: a section by its heading ("the pricing section" → `{ "heading": "Pricing" }`), a region (`header`, `hero`, `main`, `footer`), or the comment they made in the preview (`{ "commentId": "c-…" }`). Use the whole page (`{ "region": "page" }`) only for `polish`, `harden` and the motion verbs (`calmer`, `snappier`, `smoother`).

Ask one short question only when you can't tell the part. When the request is for a whole new look ("make the whole page bolder", "a completely different style"), don't edit: offer to explore directions with `feima-design-explore`. When the change isn't a direction at all ("change the price to $19", "add a FAQ"), make it as an ordinary edit.

When the request names two verbs ("bolder and roomier"), do them as two edits, one after the other.

## 2. Prepare

Call `prepare_feima_design_edit` with `entryPath`, `verb`, `scope`, and the user's own words as `notes`. If it says the scope matches nothing or several parts, pick from the candidates it lists, or ask the user which one.

## 3. Edit

Follow the instructions it returns: change only the marked part, keep its `data-od-id`, and put CSS in rules scoped to it. Don't re-register the design unless the instructions say to (a comment to resolve).

## 4. Check

Call `check_feima_design_artifact` with the `editId`.

- `edit-out-of-scope`: something outside the part changed. Undo that change, usually by scoping a CSS rule to the part, and check again.
- `edit-regression`: the edit made something worse (a tap target too small, contrast too low). Fix it inside the part and check again.
- `edit-no-effect`: nothing measurable moved. Look at the before and after; if it really looks the same, go one step further, once.

At most two fix rounds; tell the user about anything left.

## 5. Show it

Show the before and after image the check attached, and say in one sentence what changed ("The pricing heading is now 44 px and the Team plan has a solid blue button; nothing else moved."). Offer, in one line: steer it again (the same verb again means more), try another verb, or undo it (`prepare_feima_design_edit` with `undo` and the editId).
