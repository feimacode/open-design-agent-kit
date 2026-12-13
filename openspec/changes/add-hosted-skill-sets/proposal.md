Roadmap area: Hosts and distribution

## Why

Both directory listings use the hosted server: the ChatGPT plugin directory only takes hosted servers from organisations that aren't OpenAI partners, and the Claude directory plugin is remote-only. So the hosted plugins decide what most new users and every reviewer see. Their skills, though, are written for the local server.

- `packages/claude-plugin` (Feima Design Hosted, and the source of the Claude directory copy) carries exactly the same skills as the local plugin: `packages/claude-plugin-local/skills` is a copy of the same tree.
- The ChatGPT hosted zip (`build-chatgpt-plugin.ts --hosted`) copies the Codex skills, `.agents/skills/`, unfiltered. The zip submitted to OpenAI (0.5.0) carries 46 skills.
- The hosted server hides 20 tools that need the person's computer or accounts (`REMOTE_HIDDEN_TOOLS` in `packages/mcp-server/src/remote.ts`).

On `dev`, 11 task prompts and 3 example skills name hidden tools:

| Source | Hidden tools named |
|---|---|
| `site-audit`, `redesign`, `showcase`, `design-system-from-url` | `audit_feima_design_site`, `compare_feima_design_before_after` |
| `preview` | `open_feima_design_preview`, `set_up_feima_design_browser_pane`, `compare_…` |
| `recurring` | `start_/finish_feima_design_job_run` |
| `docs`, `deck-from-source`, `dashboard` | `read_feima_design_source` (+ `port_feima_design_artifact_to_app`) |
| `publish` | `restore_feima_design_artifact`, `compare_…` |
| `new` | `scan_feima_design_app` |
| example skills `card-set`, `shop-pack`, `portfolio-review-round` | `read_feima_design_source`, `publish_feima_design_artifact_to_shop`, `compare_…` |

A person in ChatGPT or Claude on the web who asks "audit my website" gets a skill whose tool isn't there. The model either reports an error or, worse, improvises the result. The only hosted-aware text today is a scattered sentence such as "the hosted server has no `read_feima_design_source`". Nothing stops a new skill from adding more.

## What Changes

- **A `hosted` field on every skill source.** Task prompts (`local/prompts/*.md` front matter), hand-written skills (`local/skills/*/SKILL.md` and the overviews) and curated example entries say `hosted: full`, `partial` or `none`. A missing value fails the content check.
  - `none`: left out of every hosted build (site audit, recurring jobs, browser preview, docs).
  - `partial`: kept, rendered with the hosted text (design system from URL, redesign, showcase, publish, deck from source, dashboard, new, the overviews, the three example skills).
  - `full`: kept unchanged (poster, social post, menu, logo, icons, campaign, critique, edit and the rest).
- **`local-only` and `hosted-only` regions.** Paired comments in skill text, handled like the existing `claude-only` and `directory-omit` regions. Local builds drop `hosted-only` text, hosted builds drop `local-only` text. The scattered "the hosted server has no …" sentences become pairs, for example a file path locally and "ask the person to attach the file" hosted.
- **A hosted variant in every build.**
  - `packages/claude-plugin/skills` is generated with the hosted variant; `packages/claude-plugin-local/skills` is generated with the local variant instead of copied.
  - The Claude directory copy keeps its own `directory-omit` rules on top of the hosted variant.
  - The ChatGPT hosted zip is built from a hosted Codex render instead of `.agents/skills/`.
  - The hosted server's MCP prompts leave out `none` prompts and render the rest with the hosted variant.
  - Local outputs (`.agents/skills`, the local Claude plugin, VS Code, the ChatGPT desktop zip, the local server's prompts) are unchanged apart from the region comments disappearing.
- **A build check against hidden tools.** A test renders every hosted skill and fails when one names a tool in `REMOTE_HIDDEN_TOOLS`, naming the skill and the tool.

Not in this change: new hosted features (image intake is in `add-image-intake`), the gateway redeploy, and resubmitting the listings (operations, done after release).

## Capabilities

### New Capabilities
- `hosted-skill-sets`: which skills hosted plugins carry and how their text differs from the local plugins'.

### Modified Capabilities
None. The `claude-only` and `directory-omit` rules are unchanged.

## Impact

- `packages/content/scripts/localPrompts.mjs` (variant rendering), `curatedEntries.mjs`, content check scripts, and every `local/prompts/*.md`, `local/skills/*/SKILL.md` and curated entry (one front matter line each; regions in about 14 files).
- Generators and sync checks: `packages/claude-plugin-local/scripts/generate-claude-skills.mjs`, `check-skills-sync.mjs`, `build-local-plugin.mjs`; `packages/codex/scripts/generate-codex-skills.mjs`; `packages/chatgpt-plugin/scripts/build-chatgpt-plugin.ts`; `scripts/build-directory-plugin.mjs`.
- `packages/mcp-server/src/remote.ts` (export used by the check) and the prompts list in `session.ts` for remote sessions.
- `packages/claude-plugin/skills` changes content and count; `packages/claude-plugin-local/skills` stays as today.
- Docs: `docs/getting-started/claude-and-chatgpt-web.md` (which skills come with the hosted plugins), `docs/contributing/` skill authoring notes, `docs/ROADMAP.md`.
