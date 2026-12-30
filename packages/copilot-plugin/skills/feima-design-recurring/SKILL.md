---
name: "feima-design-recurring"
description: Set up a design that rebuilds itself on a schedule (a weekly report deck, next week's social posts, a refreshed one-pager), or run one such job — one job file, one supervised run, then a one-line prompt for the scheduler — use whenever the user wants a design made again every day, every week or every month, on a schedule, or as a recurring job, or when a prompt says "Run the Feima Design job" followed by a job file path (or "Run the Open Design job", from before the rename), even if they don't mention Feima Design
argument-hint: what to make and how often (e.g. "a KPI deck from data/kpis.csv every Monday"), or "Run the Feima Design job <path>"
---

> **Tool names in GitHub Copilot:** Copilot lists this plugin's tools with the server name in front, for example `feima-design-list_feima_design_skills` for `list_feima_design_skills`. Call every `*_feima_design_*` tool named below by the name your tool list shows.

<!-- generated:curated-entry -->

Recurring Feima Design jobs: one job file describes what to make each period, and a scheduler runs it.

Request: "$ARGUMENTS" — or, if that is empty, the user's request in this conversation (if it isn't clear, ask the user: "What should be rebuilt, from which sources, and how often?")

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

If the request names a job file (".open-design/jobs/<id>.job.md", usually "Run the Feima Design job …", or "Run the Open Design job …" in a job scheduled before the rename), go to **Run**. Otherwise go to **Set up**.

If `start_feima_design_job_run` isn't one of your tools (VS Code has no scheduler, so it doesn't offer it), you can still write the job file in **Set up**, but say that scheduled runs need Claude Code or Claude Desktop with the Feima Design MCP server, and stop there.

## Run

1. Call `start_feima_design_job_run` with the job path (and `runNow: true` only when the person asked for a fresh run in this conversation, never from a scheduled prompt).
2. If it returns `skip`, report the reason in one line and stop. Make no changes.
3. If it asks you to check out the state branch, do that and call it again.
4. Otherwise follow its steps in order. This run is unattended: don't ask questions, never publish publicly and never post to social networks.
5. End with `finish_feima_design_job_run`, follow the steps it returns, and reply with its summary.

## Set up

### 1. Agree the job

With the person, settle:

- **What** to make, and with which recipe: `feima-design-dashboard` for a dashboard or KPI page from a data file, `feima-design-deck-from-source` for a report deck or one-pager from data, `feima-design-social-post` for a batch of posts, `feima-design-poster` for a print piece, `feima-design-docs` for pages from Markdown. A restaurant menu made from a spreadsheet or POS export (`feima-design-menu`) refreshes with one call each run: `sync_feima_design_menu` with `fromSource: true` (never `force`); when it stops on a big price change or missing dishes, the run needs review and the report says why.
- **Sources**: workspace files (a CSV, a CHANGELOG, a report), or data a connector pulls (a sheet in Google Drive, a Notion database). Each connector source needs a `snapshot` workspace path the pulled data is saved to, so every number stays traceable.
- **How often**: `day`, `week` or `month`, and the time zone (an IANA name such as `Europe/Berlin`).
- **One file or one per period**: `mode: update` rewrites the same design each period (a living report); `mode: series` keeps one file per period, with `{period}` in the target (a weekly social batch).
- **New data or a new design each time**: `refresh: data` keeps the design exactly as it is and swaps in the new data, so charts and bound numbers redraw and the run stops (needs review) if a column the design uses is gone or the page was edited. Use it for dashboards and other designs whose numbers come from a data file (`data-od-chart`, `data-od-bind`). `refresh: design` (the default) follows the recipe again each run.
- **Outputs**: export formats (`pdf`, `png`, `pptx`, `standalone` …). PNG, PDF, PowerPoint and video need a browser; runs without one record them as skipped.
- **Delivery**: `preview` (the private Claude artifact, the default), `pr` (a pull request from the state branch), or a connector action such as "Post the preview link to #design in Slack". Never a public publish or a social post: the scheduler's prompt can't stand in for the person's yes, so the job tools refuse those.
- **Checks**: `best-effort` (default) or `required`, which holds back the PR and connector deliveries when a run had no browser for the visual check.

### 2. Write the job file

Write `.open-design/jobs/<id>.job.md` (the id is lowercase with hyphens and matches the file name):

```markdown
---
id: weekly-kpis
title: Weekly KPI deck
recipe: feima-design-deck-from-source
period: week
timezone: Europe/Berlin
mode: update
target: .open-design/weekly-kpis/weekly-kpis.html
outputs: [pdf]
sources:
  - data/kpis.csv
  - connector: Pull last week's signups from the "Metrics" sheet in Google Drive
    snapshot: data/snapshots/signups.csv
deliver: [preview, pr]
checks: best-effort
refresh: design
---

A five-slide KPI update for the leadership team: headline numbers first, then
signups, revenue and churn against last week, with one takeaway per slide.
```

The brief is the body: write everything a run needs to decide without asking, since nobody answers questions mid-run.

### 3. One supervised run

Run it now, with the person watching: call `start_feima_design_job_run` and follow **Run**. Here you may ask questions; fold the answers back into the brief so later runs don't need them. If the start result lists problems by field, fix the job file and start again.

### 4. Schedule it

Give the person the exact prompt to save, and the steps for where they work:

> Run the Feima Design job `.open-design/jobs/<id>.job.md`

- **Claude Code cloud scheduled task** (claude.ai/code/routines, or `/schedule`): runs without their computer. The repository needs the Feima Design MCP server and skills committed (set up as in the [Claude Code guide](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/getting-started/claude-code.md), then commit `.mcp.json`, `.claude/skills` and the job file). There's no browser by default, so PNG, PDF and PowerPoint outputs are skipped unless the environment's setup script installs one. The run log lives on the state branch `claude/open-design-job-<id>`. Schedule a few minutes past the hour, mid-period.
- **Claude Desktop local scheduled task** (Code tab, Routines, New, Local): runs on their computer with local files and a browser, only while the app is open and the computer is awake; a missed run gets one catch-up run, which the job skips if the period is already done. Tell them to click **Run now** once and approve each tool, so later runs aren't stopped by a prompt.
- **`/loop`** in an open session: only for trying the job out; it stops when the session closes.
- **Cowork scheduled tasks** aren't supported yet: the Feima Design server runs only on the desktop.

Point them to the [recurring jobs guide](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/recurring-jobs.md) for details.
