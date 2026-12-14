---
name: feima-design-integrations
description: Show which services Feima Design can use directly (Canva, Figma, Notion, Google Drive, Slack, social posting), whether each is connected, and how to set one up
argument_hint: optionally, a service to set up (e.g. "set up Notion")
placeholder: Anything you'd like to connect? (or leave empty to just see the list)
model_trigger: use whenever the user asks which integrations, connectors or services Feima Design can use, what's connected, or how to connect Canva, Figma, Notion, Google Drive, Slack or a social posting service
hosted: full
---

Show the user Feima Design's integrations and whether each one is connected here.

Request: {{brief}}

{{voice}}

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
