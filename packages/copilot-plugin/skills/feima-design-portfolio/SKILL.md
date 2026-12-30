---
name: "feima-design-portfolio"
description: Build a designer's portfolio from their real work — a portfolio of projects, facts and images (screenshots, Figma frames, live pages, kit designs) entered once, with privacy levels, redaction and alt text, then a portfolio site or interview deck from it — use whenever the user wants to build, update or tidy a design portfolio, case studies or a body of work to show (job hunting, client pitches, Dribbble or Behance, a portfolio review, a promotion packet), or wants to add a project, screenshots, Figma frames or a live product to their portfolio, even if they don't mention Feima Design
argument-hint: what you design and the work to include (e.g. "product designer, my checkout redesign and the bank app, screenshots in ./shots")
---

> **Tool names in GitHub Copilot:** Copilot lists this plugin's tools with the server name in front, for example `feima-design-list_feima_design_skills` for `list_feima_design_skills`. Call every `*_feima_design_*` tool named below by the name your tool list shows.

<!-- generated:curated-entry -->

Build the designer's portfolio: their projects, the facts about each and their images, entered once for every portfolio output.

Request: "$ARGUMENTS" — or, if that is empty, the user's request in this conversation (if it isn't clear, ask the user: "What do you design, and which projects should go in?")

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

## 1. Read the library first

Call `get_feima_design_portfolio`. If it is empty, start it; if it has projects, work on what the request names and keep everything else as it is.

## 2. The designer and their projects

- **Owner.** Save the designer's name and role with `save_feima_design_project` (`owner`). Add location, a short bio, email and links only if they gave them.
- **One project at a time.** A new project needs a title, their role on it, and a privacy level. Ask which level fits in plain words: "Can this be shown publicly, only to people you send it to, or is it under NDA or internal?" (public, unlisted, internal).
- **Facts come from the designer.** Ask for what the reply says is missing: the problem, constraints, team, dates, two or three key decisions with the options they rejected and why, and the outcomes. Ask a few questions at a time, not a form.
- **Never invent facts.** No made-up metrics, percentages, team members, clients, dates or quotes. If they don't know a number, record the outcome as `qualitative` (no number) or `estimated` if they give a rough one. A missing fact stays missing: say so.

## 3. Bring the work in

Call `import_feima_design_work` with the project slug and its sources:

- files they put in the workspace or attached (`file`, or `data` for an attachment);
- Figma frames (`figma` with the frame link; if the reply says so, read the frame with the Figma connector's `get_screenshot` and pass the image as `data`);
- live products (`url`), captured at desktop and phone size;
- kit designs (`design`).

Look at each image the reply shows and save a short, specific alt text draft (`assets: [{ id, alt }]`): what the screen shows and why it matters, not "screenshot". Then show the drafts to the designer and save `confirmAlt: true` for the ones they accept.

If an image shows something private (a customer name, real account numbers, an internal tool), ask whether to blur that part and save `redactions` boxes for it, or make the image `internal`.

## 4. Your own style

If the library has no `style`, offer once to build one from the designer's current portfolio site, their Figma or Canva files, or screenshots of their work (the `feima-design-design-system-from-url` skill and `extract_feima_design_design_system`), then save it with `save_feima_design_project` (`style`). A portfolio in the designer's own style reads as theirs; the kit's defaults read as everyone's.

## 5. Report

Tell the designer, in plain words, which projects are in, what each still lacks (from the reply), and which images are private or blurred. Offer one next step that fits what they're doing: a portfolio site, an interview deck, or a version for one job or client.

## 6. Build from the library

- **A portfolio site** (home, one case study per project, about): the `portfolio-site` skill. Plan the pages as one collection with `flow.kind: "site"` (home is the `index` screen), and pass `portfolio: { projects }` to every page's `prepare_feima_design_brief` and registration.
- **An interview deck** for a 30, 45 or 60 minute slot: the `portfolio-interview-deck` skill, with `portfolio: { projects, length }`.

- **A version for one situation** (a job ad, a client, a school's rules, promotion criteria): save it as a target with `save_feima_design_portfolio_target` (name, kind, the pasted text as `notes`, the projects). Show the suggested order and the words each project matched; the designer decides. Then build each of its outputs with `portfolio: { target }`: the site, the `portfolio-pdf` skill for a PDF or a school's image set, or the interview deck. Its privacy ceiling holds at export and publish: an internal version (a promotion packet) is a file only; an unlisted one is a Claude artifact or a host where the designer adds a password, which the kit never sets itself.

- **Posting a project** (Dribbble, Behance, LinkedIn, Instagram, Upwork, Contra, Fiverr): the `portfolio-share-pack` skill, one project with `portfolio: { projects: ["<slug>"] }` and a share format per piece (`dribbble-shot`, `behance-cover`, `behance-module`, `linkedin-document`, `ig-portrait`, `marketplace-cover`). Public work only. Screens with a device come framed. The post text is drafted from the facts.
- **A community critique** (Reddit, a Discord, a mentor group): the `portfolio-review-round` skill. A `review` target makes an anonymised, unlisted version (the check and publish refuse any name, employer or link left in it) and `review-post.md` with at most three questions; pasted replies go in with `import_feima_design_comments` (`source: "community"`) and a follow-up shows what changed.

The brief lists each project's facts, the pictures it may show with their markup, and the process records the kit has; build only from those. The check then reports what a reviewer would notice first: the first screen on a phone, case-study length and summary, unconfirmed alt text, page weight, broken live links, anything internal, and a talk that runs long.
