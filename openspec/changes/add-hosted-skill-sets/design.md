## Context

Skill text has three sources, all under `packages/content/local/`:

1. **Task prompts** (`prompts/*.md`): front matter plus a body with `{{brief}}`. `localPrompts.mjs` renders them per host (`vscode`, `claude`, `codex`, `mcp`), drops `claude-only` regions outside Claude, and filters by an optional `hosts` list.
2. **Hand-written skills** (`skills/*/SKILL.md`, example and recipe skills) and the overviews (`packages/claude-plugin/skills/feima-design/SKILL.md`, the Codex overview, VS Code instructions).
3. **Curated example entries**, generated into small skills with a `<!-- generated:curated-entry -->` marker.

Builds today:

| Output | How it's made | Server |
|---|---|---|
| `packages/claude-plugin/skills` | `generate-claude-skills.mjs` | Hosted |
| `packages/claude-plugin-local/skills` | `build-local-plugin.mjs` copies the above | Local |
| Claude directory copy | `build-directory-plugin.mjs` from `packages/claude-plugin`, drops `directory-omit` regions and `feima-design-recurring` | Hosted |
| `.agents/skills` | `generate-codex-skills.mjs` | Local (Codex, ChatGPT desktop zip) |
| ChatGPT hosted zip | `build-chatgpt-plugin.ts --hosted` copies `.agents/skills` | Hosted |
| MCP prompts | the server renders prompts for `mcp` at runtime | Both |

## Goals / Non-Goals

**Goals:** a hosted plugin never ships a skill, or a sentence, that sends the model to a tool the hosted server hides. Every skill states how it behaves hosted. Local output stays as it is.

**Non-Goals:** making hidden features work hosted, changing which tools are hidden, per-host differences between Claude and ChatGPT beyond what `claude-only` already does.

## Decisions

1. **A variant, not a fifth host.** `hosted` is orthogonal to `host`: Claude hosted and ChatGPT hosted differ in the same ways their local versions do (Artifact tool, brief syntax). So rendering takes `(host, variant)` with `variant` `local` or `hosted`. Alternative: hosts `claude-hosted` and `codex-hosted`. Rejected because every `hosts` list and `claude-only` check would need both names.
2. **Three values, required.** `full`, `partial` and `none` cover what we found. Making the field required costs one line per file once and stops new skills from skipping the decision. `partial` with no `local-only` region is allowed (a skill whose only change is a `hosted-only` hint).
3. **Regions, not separate files.** Hosted text sits next to the local text it replaces, so an edit to one is seen beside the other. Same comment syntax as `claude-only` and `directory-omit`; inline and multi-line forms, as `build-directory-plugin.mjs` already supports. Nesting is refused by the content check.
4. **`packages/claude-plugin` becomes the hosted render.** It already is the hosted plugin, and the directory copy is built from it. `packages/claude-plugin-local` gets its skills from the generator's local render instead of a copy; the rest of `build-local-plugin.mjs` (manifest, agent, icon, Codex manifest) stays a copy. Both sync checks compare against their own render.
5. **The ChatGPT hosted zip renders, it doesn't copy.** The build calls the Codex generator's render function with `variant: "hosted"` into its staging folder. `.agents/skills` stays the local render.
6. **One list of hidden tools.** The check imports `REMOTE_HIDDEN_TOOLS` from the server build (or a JSON export of it written at build time if importing TypeScript from a content script is awkward; settled in task 1.4). It scans the rendered hosted text for each tool name as a whole word.
7. **Hosted MCP prompts follow the same rule.** A remote session lists only `full` and `partial` prompts and renders them hosted, so a host that loads no plugin skills sees the same set.

### Settled while implementing

- **Overview source moved.** The overview skill (`feima-design`) was hand-written in `packages/claude-plugin/skills/`, which is now generated. Its source is `packages/content/local/overview/SKILL.md`, rendered by both the Claude and Codex generators per variant.
- **`hosted` is required on task prompts only.** Hand-written skills in `local/skills/` and curated entries reach the user through `prepare_feima_design_brief`, which applies the variant at run time (`ctx.hosted`), so they carry regions but no field. The content check still validates their regions. A curated entry is in both plugins.
- **Hidden list parsed from source (task 1.4).** `check-hosted-skills.mjs` reads the `REMOTE_HIDDEN_TOOLS` array out of `packages/mcp-server/src/remote.ts` as text. No JSON export and no build step; the check fails if it finds fewer than 10 names, so a refactor of that file can't silently empty the list.
- **VS Code renders local.** The VS Code brief tool strips regions to the local variant.
- **Directory copy.** `OMITTED_SKILLS` in `build-directory-plugin.mjs` is now empty: the recurring skill is `hosted: none`.


- **Two renders to keep in step.** Sync checks already compare each output with a fresh render; they now run twice. Mitigation: one render function, tested once per variant.
- **Hosted text goes stale relative to the server.** The hidden-tool check catches tool names, not wording such as "open the preview". Mitigation: the review checklist in the contributing notes asks for hosted text on every new skill.
- **Fewer skills in the hosted plugins can look like less product.** Mitigation: the docs list what the hosted plugins leave out and point to the local plugin.
- **Listings need resubmitting.** The ChatGPT zip and the Claude directory copy change content. That is an operation after release, not part of this change.
