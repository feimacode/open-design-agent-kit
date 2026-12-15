## Context

ChatGPT's code interpreter has a `/mnt/data` folder that lasts while the sandbox lives, which is shorter than the chat. It has no internet. MCP tools can't reach it. The only way in is a file param, where ChatGPT uploads the file and gives the tool a download URL.

## Goals / Non-Goals

**Goals:** edits happen in the sandbox (cheap), renders happen on the server (unchanged), and the person ends each round with their own copy (the zip pack).

**Non-Goals:** making the sandbox the only copy (it resets), two-way merge of concurrent edits, Claude.

## Decisions

1. **The server project stays the durable copy for ChatGPT.** The sandbox resets after inactivity, so it can't be the only copy. Sync goes both ways: `need` up, `missingHere` down. Text files come down inline, because the sandbox can't download.
2. **One zip per sync.** fileParams passes whole files, and one zip of the needed files keeps it to one tool call. Paths inside the zip are checked like `import_feima_design_claude_artifact` checks them (`unsafeOriginalName`, no `..`, no absolute paths).
3. **The folder wins on conflict.** If a file changed in both places (a comment saved from the in-chat view and an edit in the sandbox), the sandbox version is kept and the server's version comes back in `changedHere` as `conflict`, so the agent can merge comments.
4. **Exports never go up.** `exports/` and `.checks/` are made on the server. They come down as links and are left out of `need`.
5. **Client-gated.** Listing the tool only for ChatGPT keeps Claude hosted users from being steered to a route their host can't use.

## Risks / Trade-offs

- **Sandbox files may not be passable** (probe 1.1). Then only inline text works, and the change shrinks to "sync only changed text files".
- **Zip bombs and big uploads.** Cap the zip at the existing 40 MB upload limit and unpacked size at the project's quota (`usageRefusal`).
- **The model forgets to sync.** Render tools answer with a short "folder not synced since <time>" note when the last sync is older than the last write the agent reported.

## Open Questions

- Does ChatGPT keep `/mnt/data` across turns long enough for a refine loop (minutes, hours)? Measure in probe 1.1.
