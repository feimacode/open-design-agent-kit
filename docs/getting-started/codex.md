# Codex CLI

Feima Design works in Codex through two native pieces: the **MCP server** (the tools) and **skills** in Codex's own `.agents/skills/` format (when and how to use them).

## Before you start

- Codex CLI with MCP support.
- Node.js 18 or later (the MCP server runs with `npx`).
- For exporting images, PDFs or PowerPoint: an installed Chrome, Edge or Chromium. For video: FFmpeg. See [Troubleshooting](../troubleshooting.md) if either is missing.

## Set up a project (recommended)

From your project's root:

```bash
npx @feimacode/open-design-agent-kit init --tools codex
```

This writes the skills into `.agents/skills/` and creates `.codex/config.toml` with the MCP server registered. If `.codex/config.toml` already exists it is left untouched, and `init` prints the snippet to add yourself. Re-running `init` refreshes the generated skills and never touches a skill you wrote by hand. See [`init`](../reference/cli.md#init).

## Install the plugin (all projects)

Codex (the CLI and the ChatGPT desktop app's Codex mode) can install the Feima Design plugin from this repository's marketplace. It brings the skills and runs the server on your computer:

```bash
codex plugin marketplace add feimacode/open-design-agent-kit
codex plugin add feima-design@open-design-agent-kit
```

Restart Codex, then run `codex mcp list`: `feima-design` should show its full path under the installed plugin. Preview builds are in the `feimacode/feima-design-next` marketplace (`feima-design-next@feima-design-next`). Install one Feima Design plugin at a time.

## Set up by hand

1. Register the MCP server, either with a command:

   ```bash
   codex mcp add feima-design -- npx -y @feimacode/open-design-agent-kit-mcp
   ```

   or in `~/.codex/config.toml` (all projects) or `.codex/config.toml` (one project):

   ```toml
   [mcp_servers.feima-design]
   command = "npx"
   args = ["-y", "@feimacode/open-design-agent-kit-mcp"]
   ```

   Run `codex mcp list` to confirm it connected. The server's [tools](../reference/tools.md) then show up like any other MCP tool.

2. Copy this repository's generated [`.agents/skills/`](https://github.com/feimacode/open-design-agent-kit/tree/main/.agents/skills) folder into your project. It contains:
   - `feima-design/`: the overview skill. It triggers on any design request and walks the agent through the tools.
   - The workflow skills (`feima-design-new/`, `feima-design-social-post/`, `feima-design-poster/`, `feima-design-campaign/`, `feima-design-docs/`, `feima-design-explore/`, `feima-design-publish/`, `feima-design-deck-from-source/`, `feima-design-integrations/`, `feima-design-preview/`, `feima-design-recurring/`). Each also triggers by itself on its kind of request, such as a social post, a poster or "show me a few options".
   - One folder per curated entry (e.g. `guizang-ppt/`, `card-twitter/`). These are explicit-only: each has an `agents/openai.yaml` with `policy.allow_implicit_invocation: false`, so they run only when you pick them.

The server never edits `~/.codex/config.toml` or your `.agents/skills/` itself.

## Your first design

Ask in plain words:

> Make me a one-page landing page for a coffee subscription, warm and editorial.

Codex loads the `feima-design` skill, calls `list_feima_design_skills` to pick a recipe, `prepare_feima_design_brief` for instructions, writes the HTML with its own file tools, and calls `register_feima_design_artifact`. The result lands under `.open-design/<name>/`, and Codex opens it in a [browser preview](../guides/browser-preview.md) that reloads as it changes. Click **Comment** there to point at elements and say what should change, then **Send to agent** and paste into Codex. In the Codex app, the Files list starts with **Preview (click to comment)**, which opens in the built-in browser even after the preview server has stopped: a copy of the design in a hidden `.preview` folder beside it, with the same **Comment** button and **Copy feedback**. The preview's **Checks** panel shows Codex's check screenshots, before and after.

In the Codex app (ChatGPT desktop), **Feima Design** also sits in the sidebar under **More**: ready prompts that open as a draft in a new chat, the examples and design systems, and your recent designs. See [Start from the sidebar](chatgpt-desktop.md#start-from-the-sidebar).

To run a curated recipe directly, pick its skill (for example `guizang-ppt` for an editorial slide deck) and add your brief. See [Prompts and commands](../reference/prompts-and-commands.md#codex) for the full list.

## Pick a design system

Ask "show me the design systems" for a short list and the gallery link, or "compare Duolingo and Kami" for a side-by-side page in the gallery.


Designs follow the workspace's **active design system**. Set it once:

> Use the Stripe design system from now on.

It stays until you switch ("switch to Apple") or clear it ("stop using a design system"). It's stored in `.open-design/config.json`. See [Design systems](../guides/design-systems.md#specify-and-switch).

## Next

- [Generate a design](../guides/generate-a-design.md)
- [Social media posts](../guides/social-posts.md), [Posters and print](../guides/posters.md) and [Export decks and PDFs](../guides/export-decks.md)
- [All guides](../guides/README.md)
- Codex's extensibility surface changes quickly. If something here doesn't match, check Codex's own docs at `https://developers.openai.com/codex`, and [open an issue](https://github.com/feimacode/open-design-agent-kit/issues).
