## Context

The gallery (`scripts/build-gallery.ts`, `.github/workflows/gallery.yml`, change `link-public-gallery`, archived) is a static GitHub Pages site: two hubs (`design-systems/`, `examples/`) with a `#tag=`/`#q=` filter hash, one spoke page per item, and `gallery.json` for agents. Linking from the kit is gated by `gallery-site.json` (`live`). Today the gallery link is returned only by the two picker tools and by `register_feima_design_artifact` (`designSystem.galleryUrl`).

The picker tools carry `appsHostOnly: true` (`session.ts`), so `tools/list` hides them unless the client advertises MCP Apps. Their handlers already return a text list when `ctx.rendersMcpApps` is false. ChatGPT desktop (local plugin through Codex), Codex CLI, Claude Code and VS Code all reach the server without inline views.

## Goals / Non-Goals

**Goals:** a browsing request in any host gets the gallery link in seconds; the agent stops rebuilding the catalogue by hand; the deployed gallery carries the Feima Design name.

**Non-Goals:** new gallery pages (see `add-gallery-compare`), search indexing (the `index` input stays off until Iven asks), rendering the person's own design in other systems.

## Decisions

1. **List the picker tools everywhere instead of only adding links to list tools.** Both, actually: the picker tools are the named tools for "show me", and the skill already routes browsing requests to them. Listing them everywhere costs two tool definitions (about 2 KB) in hosts that defer tools anyway. The list tools also get the link because agents in Codex and ChatGPT often call them first. Alternative considered: keep the pickers hidden and rely on the list tools only. Rejected: the skill's browsing route would differ by host for no gain.
2. **The questions card stays apps-only.** Its value is tapping answers; as text it is just the agent's own question.
3. **`recommend` gives a page per system, not a hub.** A shortlist of three to five is better served by each system's own page (and, after `add-gallery-compare`, one compare link). Built-in systems only, as for `register` (`hasGalleryPage`).
4. **Redeploy before flipping `live`.** The site's pages must carry the new name and every bundled item before any tool links them. The flip is its own commit so it can be reverted alone.
5. **"Don't build a catalogue page" is a skill rule, not a tool refusal.** The server can't see what the agent writes. The rule names the case (gallery, list of styles, style comparison from token files) and the alternative (link or picker), and the routing test checks the sentence is present.

## Risks / Trade-offs

- GitHub Pages is the gallery's only host; if it goes down, links break. Acceptable: the site is static and the switch can be turned off in one commit.
- Two more tools in non-app hosts slightly raise the tool count the ChatGPT hosted profile already struggles with (68 tools, deferred). The hosted ChatGPT profile can keep them hidden if the 20-tool cut-off seen on 16 December still applies; task 2.3 checks.
