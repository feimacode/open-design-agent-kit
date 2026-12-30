# @feimacode/open-design-agent-kit-mcp

**Pro-grade design for any MCP-capable coding agent. One command, nothing else to run.**

This is [Open Design](https://github.com/nexu-io/open-design)'s design library and workflow, packaged as a plain stdio MCP server for Claude Code, Codex, Cursor, and anything else that speaks MCP. It includes 199 skills, 114 design templates, 198 brand design systems, and 199 remixable examples. Ask your agent for a deck, a landing page, a dashboard, or a prototype, and it builds one that looks designed rather than generated, as real files in your project.

- **No desktop app, no daemon, no account.** Your agent launches the server on demand over stdio, and it exits when the agent does.
- **No API keys or model settings.** The server never calls a model. Your agent's own selected model does the generation with its normal file-editing tools. The server supplies the library and handles the bookkeeping (manifests, active design system).
- **Zero config.** It works in the current project out of the box. The active design system is remembered in `.open-design/config.json`.
- **Plain files.** Everything it produces is ordinary HTML plus small JSON sidecars in your repo, so you can diff, review, and commit it.

It has the same core tools and the same content as the [VS Code extension](https://marketplace.visualstudio.com/items?itemName=feima.open-design-agent-kit), over MCP instead of native `languageModelTools`.

## See what it builds

Four of the ~310 vendored skills and templates, rendered exactly as-is, and four of the newest design types (photo books, boards, restaurant menus and logos):

<table>
<tr>
<td width="50%" valign="top">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/examples/dating-web.png" alt="Consumer dating-app dashboard, editorial typography" width="100%"/><br/>
<sub><b>"Design a dating-site dashboard — mutuals, match rate, a 30-day trend."</b></sub>
</td>
<td width="50%" valign="top">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/examples/gamified-app.png" alt="Gamified habit-tracking mobile app, three phone frames" width="100%"/><br/>
<sub><b>"A habit-tracking app with daily quests and XP."</b></sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/examples/deck-swiss-international.png" alt="Board strategy deck, Swiss International style" width="100%"/><br/>
<sub><b>"A board-ready strategy deck, Swiss International style."</b></sub>
</td>
<td width="50%" valign="top">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/examples/card-xiaohongshu.png" alt="Xiaohongshu-style swipeable knowledge card" width="100%"/><br/>
<sub><b>"5 tips, as a Xiaohongshu-style swipeable card carousel."</b></sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/features/photo-book.jpg" alt="A photo book open on a spread of sunflower photos in the preview" width="100%"/><br/>
<sub><b>"A photo book of our spring garden, a chapter per flower."</b></sub>
</td>
<td width="50%" valign="top">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/features/board.png" alt="A board with sections of sticky notes, votes and three rough screens joined by arrows" width="100%"/><br/>
<sub><b>"Brainstorm onboarding ideas on a board, then sketch the flow."</b></sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/features/menu.png" alt="A restaurant menu in print, on a phone and on a menu board, from one menu file" width="100%"/><br/>
<sub><b>"Our menu for print, a QR code menu and the screen by the counter."</b></sub>
</td>
<td width="50%" valign="top">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/features/logo-pack.png" alt="A logo usage sheet with primary, stacked, mark, one-colour, reversed and favicon versions" width="100%"/><br/>
<sub><b>"A logo for Luma, a lighting studio, with the whole pack as SVG."</b></sub>
</td>
</tr>
</table>

Each one started from `remix_feima_design_example` (copy a real example, then modify it) or `prepare_feima_design_brief` (compose instructions and generate from scratch) — call `list_feima_design_skills` to browse the other ~309.

## Quick start

```bash
npx -y @feimacode/open-design-agent-kit-mcp
```

That's a plain stdio MCP server. Register it with your agent:

**Claude Code**

```bash
claude mcp add feima-design -- npx -y @feimacode/open-design-agent-kit-mcp
```

Or install the [Claude Code plugin](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/getting-started/claude-code.md) instead: it registers this server automatically and adds the Feima Design skills on top.

**Other MCP clients**

The server is listed in the [MCP registry](https://registry.modelcontextprotocol.io/v0/servers?search=io.github.feimacode/open-design) as `io.github.feimacode/open-design`, so clients that read it (such as VS Code's `@mcp` gallery) can install it directly. In VS Code, prefer the [extension](https://marketplace.visualstudio.com/items?itemName=feima.open-design-agent-kit): it adds live preview and editing, and installing both gives you two copies of the same tools.

**Codex CLI**

```bash
codex mcp add feima-design -- npx -y @feimacode/open-design-agent-kit-mcp
```

or by hand in `~/.codex/config.toml`:

```toml
[mcp_servers.feima-design]
command = "npx"
args = ["-y", "@feimacode/open-design-agent-kit-mcp"]
```

Or run `npx @feimacode/open-design-agent-kit init --tools codex` to add the matching skills too. See [Codex setup](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/getting-started/codex.md).

**Any other MCP host** — the generic config shape:

```json
{
  "mcpServers": {
    "feima-design": {
      "command": "npx",
      "args": ["-y", "@feimacode/open-design-agent-kit-mcp"]
    }
  }
}
```

## Tools and prompts

80 tools, grouped by what they're for:

- **Catalog:** `list_feima_design_skills`, `list_feima_design_design_systems`, `recommend_feima_design_design_systems`, `get_feima_design_icons`, `find_feima_design_3d_assets`
- **Generating:** `read_feima_design_source` (DOCX, PPTX, XLSX, PDF and more to Markdown), `scan_feima_design_app`, `prepare_feima_design_brief`, `register_feima_design_artifact`, `get_feima_design_artifact`, `remix_feima_design_example`, `add_feima_design_diagram_runtime`
- **Exploring and steering:** `prepare_feima_design_exploration`, `compare_feima_design_exploration`, `choose_feima_design_direction`, `prepare_feima_design_edit`, `compare_feima_design_before_after`, `showcase_feima_design`
- **Boards:** `create_feima_design_board`, `get_feima_design_board`, `update_feima_design_board`, `import_feima_design_board`, `export_feima_design_board`, `share_feima_design_board`, `stop_sharing_feima_design_board`
- **Photo books and menus:** `import_feima_design_photos`, `get_feima_design_photo_set`, `render_feima_design_photo_book`, `edit_feima_design_photo_book`, `render_feima_design_menu`, `edit_feima_design_menu`, `sync_feima_design_menu`, `build_feima_design_font`
- **Bringing designs in:** `import_feima_design_file` (PDF, PowerPoint, SVG or a picture), `import_feima_design_canva_design`, `import_feima_design_claude_artifact`, `import_feima_design_canvas`, `request_feima_design_upload`, `list_feima_design_uploads`, `sync_feima_design_folder` (ChatGPT on the hosted server), `pull_feima_design_figma_frame`, `inspect_feima_design_reference_video`
- **Design systems:** `set_active_design_system`, `create_feima_design_design_system`, `extract_feima_design_design_system` (from a website, Figma file or Canva design), `export_feima_design_design_system`
- **Preview and comments:** `open_feima_design_preview` (a live browser preview with comments, views, checks and **Present**), `show_feima_design_artifact`, `set_up_feima_design_browser_pane`, `import_feima_design_comments`
- **Check, proof and export:** `check_feima_design_artifact` (screenshots plus preflight findings), `proof_feima_design_print`, `review_feima_design_import` (an import against its original), `audit_feima_design_site`, `export_feima_design_artifact` (PNG/JPEG, SVG, PDF, PowerPoint, MP4/WebM/GIF, standalone HTML, a site folder, email HTML, paste-ready HTML, Claude Design, one file per spreadsheet row), `adapt_feima_design_artifact`, `create_feima_design_qr_code`, `list_feima_design_print_houses`, `save_feima_design_template`, `fill_feima_design_template`. Rendering needs an installed Chrome, Edge or Chromium; animation export also needs FFmpeg.
- **Libraries and history:** `set_up_feima_design_library`, `list_feima_design_libraries`, `add_to_feima_design_library`, `sync_feima_design_library`, `find_feima_design_designs`, `review_feima_design_workspace`, `get_feima_design_history`, `restore_feima_design_version`, `restore_feima_design_artifact`, `set_feima_design_workspace`
- **Portfolios:** `get_feima_design_portfolio`, `import_feima_design_work`, `save_feima_design_project`, `save_feima_design_portfolio_target`
- **Beyond the prototype:** `port_feima_design_artifact_to_app`, `prepare_feima_design_component_library`, `push_feima_design_artifact_to_figma`, `publish_feima_design_artifact_to_canva`, `publish_feima_design_artifact_to_shop`
- **Sharing:** `publish_feima_design_artifact` (a temporary link, or your own Netlify, Vercel, Cloudflare Pages or GitHub Pages)
- **Recurring jobs:** `start_feima_design_job_run`, `finish_feima_design_job_run`
- **Integrations:** `list_feima_design_integrations` (Canva, Figma, Notion, Google Drive, Slack and posting services your agent can connect to)

MCP prompts: the workflows `feima-design-new`, `feima-design-social-post`, `feima-design-poster`, `feima-design-campaign`, `feima-design-explore`, `feima-design-edit`, `feima-design-critique`, `feima-design-deck-from-source`, `feima-design-dashboard`, `feima-design-board`, `feima-design-photo-book`, `feima-design-menu`, `feima-design-logo`, `feima-design-icons`, `feima-design-font`, `feima-design-portfolio`, `feima-design-redesign`, `feima-design-site-audit`, `feima-design-design-system-from-url`, `feima-design-showcase`, `feima-design-preview`, `feima-design-publish`, `feima-design-docs`, `feima-design-integrations` and `feima-design-recurring`, plus one `od-<mode>-<id>` prompt per remixable example.

Arguments, results and errors: [tools reference](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/reference/tools.md). Prompts: [prompts and commands](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/reference/prompts-and-commands.md#claude-code).

## Configuration

Zero config by default. The server works in the directory your agent starts it in. Optional environment variables (`OPEN_DESIGN_WORKSPACE_ROOT`, `OPEN_DESIGN_OUTPUT_DIR`, `OPEN_DESIGN_FIGMA_TOKEN`, `OPEN_DESIGN_BROWSER_PATH`, `OPEN_DESIGN_FFMPEG_PATH`, `OPEN_DESIGN_SHARE_BADGE`) are described in [settings and environment variables](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/reference/settings-and-env.md#environment-variables).

## Live preview

`open_feima_design_preview` serves a live browser preview of your designs: the list of designs, comments you send back to the agent, frames and mockups, check screenshots before and after, and **Present** for decks. WYSIWYG editing and the Tweaks panel stay in the [VS Code extension](https://marketplace.visualstudio.com/items?itemName=feima.open-design-agent-kit). See [Browser preview](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/browser-preview.md).

## More

[Documentation](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/README.md) · [Troubleshooting](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/troubleshooting.md) · [All guides](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/README.md) · [Social media posts](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/social-posts.md) · [Export decks and PDFs](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/guides/export-decks.md)

## License

MIT — see [LICENSE](https://github.com/feimacode/open-design-agent-kit/blob/main/LICENSE). Skill/design-system/example content is vendored from [open-design](https://github.com/nexu-io/open-design), licensed Apache-2.0.
