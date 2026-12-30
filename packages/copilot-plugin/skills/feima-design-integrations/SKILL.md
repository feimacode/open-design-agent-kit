---
name: "feima-design-integrations"
description: Show which services Feima Design can use directly (Canva, Figma, Notion, Google Drive, Slack, social posting), whether each is connected, and how to set one up — use whenever the user asks which integrations, connectors or services Feima Design can use, what's connected, or how to connect Canva, Figma, Notion, Google Drive, Slack or a social posting service
argument-hint: optionally, a service to set up (e.g. "set up Notion")
---

> **Tool names in GitHub Copilot:** Copilot lists this plugin's tools with the server name in front, for example `feima-design-list_feima_design_skills` for `list_feima_design_skills`. Call every `*_feima_design_*` tool named below by the name your tool list shows.

<!-- generated:curated-entry -->

Show the user Feima Design's integrations and whether each one is connected here.

Request: "$ARGUMENTS" — or, if that is empty, the user's request in this conversation (if it isn't clear, ask the user: "Anything you'd like to connect? (or leave empty to just see the list)")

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

## 1. Get the list

Call `list_feima_design_integrations` with no arguments. It returns every integration grouped by purpose, each with what it does, the tool names that show it's connected on this agent, whether it can be set up here, and how to manage without it.

## 2. Work out each status

Use exactly three statuses:
- 🟢 **Connected**: your own tools include one matching its "Connected if your tools include" hints. Check deferred or on-demand tools too (search for them) before deciding one is missing.
- 🟡 **Installed, not connected**: it's configured but its tools aren't available (it needs sign-in, failed to connect, or needs a restart).<!-- directory-omit --> If you can run shell commands, run the read-only `claude mcp list` (Claude Code) or `codex mcp list` (Codex) and look for its server name or URL; a configured server without matching tools is 🟡. Run nothing else.<!-- /directory-omit -->
- ⚪ **Not installed**: neither of the above.

<!-- directory-omit -->
If you can't run those commands, use only 🟢 and ⚪, and say that an integration you've already added may need a restart to show up.
<!-- /directory-omit -->

## 3. Reply

Show one short table per group (Design, Docs & storage, Team, Social posting), in the order the list gives:

| | Integration | What it does in Feima Design | Next step |
|---|---|---|---|

- The first column is the dot only.
- Next step: "Ready to use" for 🟢; <!-- directory-omit -->"Sign in or restart (`/mcp` in Claude Code, `codex mcp login <name>` in Codex)" for 🟡; "Ask me to set it up" for ⚪ when it can be set up here, <!-- /directory-omit -->otherwise "Manual setup" plus one line from its manual path.

End with a one-line legend (🟢 connected · 🟡 installed, not connected · ⚪ not installed)<!-- directory-omit --> and offer to set up any ⚪ integration the user names<!-- /directory-omit -->.

<!-- directory-omit -->
## 4. Setting one up (only when asked)

Don't install anything from the list itself. If the request above, or the user's answer, names an integration to set up: call `list_feima_design_integrations` with that `integration`, and follow its setup steps and rules. That means asking for and getting the user's yes before installing anything, and never asking for or writing an API key.
<!-- /directory-omit -->
