Roadmap area: Design systems

## Why

On 17 December 2026 Iven asked ChatGPT desktop (local plugin, GPT-6.3 Astra) "show me other design systems that Feima Design supports". The agent spent 1 minute 52 seconds writing its own `feima-systems.html`: a hand-built gallery of 198 systems, drawn from token files it read one by one. A public gallery with every bundled design system and example already exists at `https://feimacode.github.io/open-design-agent-kit/`, with thumbnails, tags and search. The kit never links it, for three reasons:

- `packages/content/local/gallery-site.json` still has `live: false`, so no tool result carries a gallery link (requirement *Gallery Address and Switch*).
- The gallery link is only returned by `show_feima_design_examples` and `show_feima_design_design_systems`, and those two tools are listed only where the host shows MCP Apps inline (`appsHostOnly`). ChatGPT desktop, Codex, Claude Code and the VS Code chat don't get them, so they never see the link, nor the text fallback those tools already have.
- Nothing in the skills tells the agent not to build a catalogue page itself.

The deployed site also predates the rename: its pages still say "Open Design gallery", while `scripts/build-gallery.ts` on `dev` already says "Feima Design gallery".

## What Changes

- **Turn the gallery on.** Rebuild and redeploy the site from `dev` with every bundled system and example (the *Every Returned Page Exists* requirement), check the pages, then set `live: true`.
- **Gallery link from the list and recommend tools.** While the gallery is live, `list_feima_design_design_systems`, `recommend_feima_design_design_systems` and `list_feima_design_skills` return a `gallery` object with the matching hub URL, filtered by the call's `query` (`#q=`) the same way the picker tools do. `recommend_feima_design_design_systems` also gives each ranked system its `galleryUrl` page.
- **Picker tools in every host.** `show_feima_design_examples` and `show_feima_design_design_systems` are listed in every host. Where the host can't show the inline view, they return their existing short text list plus the gallery link, as their handlers already do (`ctx.rendersMcpApps`). Only the questions card (`show_feima_design_questions`) stays limited to hosts with inline views, since a text version of it adds nothing.
- **Skill rule: link, don't build.** The overview skill tells the agent that, when the person is browsing design systems or examples, it gives the gallery link (and the in-chat picker where there is one), and never writes its own catalogue, gallery or style-comparison page from the token files. It may still open the gallery in a browser it controls (ChatGPT desktop's built-in browser, Claude Desktop's Browser pane).
- **Docs.** `docs/guides/design-systems.md` gains a "Browse them all" line pointing at the gallery; the ChatGPT desktop and Codex pages say "ask to see the design systems" opens the gallery.

Not in this change: a side-by-side compare page (`add-gallery-compare`), comparing systems on the person's own design, examples shown in the active design system.

## Capabilities

gallery-links

## Impact

- `packages/content/local/gallery-site.json` (`live`), `packages/content/local/overview/SKILL.md` and its generated copies.
- `packages/mcp-server/src/tools.ts` (`listDesignSystems`, `recommendDesignSystems`, `listSkills`), `packages/mcp-server/src/session.ts` (`appsHostOnly` on the two picker tools), the VS Code language-model tools that wrap the same handlers.
- The Gallery workflow is run by hand from `dev` once; the GitHub Pages site is replaced.
- Hosted gateway and the read-only catalogue route return the same links (they share the handlers).
