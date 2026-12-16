Roadmap area: Hosts and distribution

## Why

The ChatGPT directory takes only hosted MCP servers from organisations that aren't OpenAI partners, and it no longer takes skills-only plugins. So ChatGPT web users keep the hosted server. Today the design lives only on that server, so:

- every edit is a whole-file `write_feima_design_file` through the chat;
- the design is gone 7 days after its last use, and download links expire in 24 hours;
- ChatGPT's own Python sandbox, where it could keep and edit files cheaply, isn't used.

ChatGPT can hand files to an MCP tool through `_meta["openai/fileParams"]`: the tool receives `{ download_url, file_id }` and the server fetches the bytes, so nothing goes through the chat. The kit already uses it for uploads and generated images (`import_feima_design_file`, #263). On 15 December 2026 Iven decided: **fileParams for the ChatGPT listing**, so the design folder can live in ChatGPT's sandbox and sync to the server for rendering. (Claude goes serverless: `add-claude-serverless-plugin`.)

## What Changes

- **A new hosted tool, `sync_feima_design_folder`.** The agent sends the folder's file list (`path`, `sha256`, `size`) and the project handle. The server compares it with the project's copy and answers with:
  - `need`: the files it doesn't have;
  - `changedHere`: files the server made since the last sync (manifests, comments, check summaries) as inline text, and exports as download links;
  - `missingHere`: files the server has that the folder lacks, for when the sandbox was reset.
- **Files arrive as one zip through fileParams** (`bundle`), made with Python in the sandbox, or as inline text for small files when fileParams isn't available. Probe 1.1 decides whether sandbox files can be passed. If they can't, inline text is the only route and the change still helps with smaller round trips.
- **The project becomes a mirror.** Render tools (check, export, show, publish) work on the project as today, so they need no change. The folder in the sandbox is the working copy. When the sandbox has been reset, the agent restores it from `missingHere`.
- **Skill text for ChatGPT hosted**: keep the design in `/mnt/data/feima/<design>/`, edit with Python (replace text, don't rewrite), sync before each render, and give the person the zip pack at the end of a round.
- **Only for clients that support fileParams.** The tool is listed for ChatGPT clients. Claude hosted sessions keep `write_feima_design_file`.

Not in this change: Claude (separate change), longer retention or paid storage, ChatGPT desktop (it uses the local server).

## Capabilities

### New Capabilities
- `chatgpt-folder-sync`: syncing a design folder in ChatGPT's sandbox with the hosted project.

### Modified Capabilities
None. Render tools are unchanged.

## Impact

- `packages/mcp-server/src/session.ts` / `tools.ts`: the new tool, with `openai/fileParams: ["bundle"]`; listed only when the client is ChatGPT (`agentFromClientName`).
- `packages/core/src/import/intake.ts`: reuse the fileParams fetch, add zip unpacking with the existing path guards (`zipFolder.ts` siblings).
- `packages/mcp-server/src/remote.ts`: per-project sync state (last synced hashes).
- ChatGPT hosted skill render: `chatgpt-only` text in the overview and task prompts.
- Probe: `scripts/probe-chatgpt-file-params/` (task 1.1).
