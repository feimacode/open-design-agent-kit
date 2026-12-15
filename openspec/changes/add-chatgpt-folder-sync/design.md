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
6. **Fetch the bundle inside the call, from OpenAI's file host only.** The probe's links expired five minutes after they were issued, so `sync_feima_design_folder` downloads the bundle before it answers and never stores the link. Links came from regional hosts (`sdmntprwestus3x01`, `sdmntpraustraliaeast`, `sdmntprindiasocentral`, all under `oaiusercontent.com`), so the sync tool accepts a `download_url` only on `https://*.oaiusercontent.com`, stricter than the general intake's public-HTTPS rule. The gateway's egress must allow that domain.
7. **No reliance on the MCP session.** ChatGPT's client (`openai-mcp (Codex)`, protocol `2025-11-25`) sent a fresh `initialize` before every tool call in the probe. Sync state lives in the project (keyed by the project handle in the arguments), never in the MCP session.

## Risks / Trade-offs

- **Sandbox files were passable on 2026-12-15** (probe 1.1), but this is ChatGPT behaviour we don't control. If it stops, sync falls back to inline text for changed text files; the tool keeps an `inline` input for that.
- **Zip bombs and big uploads.** Cap the zip at the existing 40 MB upload limit and unpacked size at the project's quota (`usageRefusal`).
- **The model forgets to sync.** Render tools answer with a short "folder not synced since <time>" note when the last sync is older than the last write the agent reported.

## Probe results

1.1, run by Iven in ChatGPT web with a custom MCP server (Plugins → Add custom MCP server; no developer mode switch any more), 2026-12-15:

| Case | Arrived | Notes |
|---|---|---|
| Zip made in the Python sandbox | yes, 469 bytes, `application/zip`, both entries (`probe/index.html`, `probe/style.css`) | the case that matters |
| HTML written in the sandbox | yes, 122 bytes, `text/html` | |
| Uploaded image | yes, 85,370 bytes, `image/webp` | |
| Generated image | yes, 37,402 bytes, `image/png` | |

Every file param arrived as `{download_url, file_id, mime_type, file_name}`. `file_name` is the sandbox file's own name. The signed link's expiry (`se=`) was five minutes after issue. Each download took 130–460 ms.

What this decides (task 1.2): the zip route. One bundle per sync, fetched inside the call (decision 6), sync state in the project (decision 7). Still unmeasured: how long `/mnt/data` survives between turns, and the largest zip ChatGPT will pass.

## Open Questions

- Does ChatGPT keep `/mnt/data` across turns long enough for a refine loop (minutes, hours)? Not measured by probe 1.1; measure during the first live run (task 5.x).
