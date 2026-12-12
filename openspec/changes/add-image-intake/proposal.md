Roadmap area: Import and export, Hosts and distribution

## Why

People already have poster images from ChatGPT or Gemini (Nano Banana) and want the kit to refine them (generate-then-refine study, 12 December 2026). The first step fails in the hosts where those images live. `import_feima_design_file` takes a workspace `path` or base64 `data`, and the skills tell the agent to save an attachment with `write_feima_design_file` first. That works for files the agent can read as bytes, but an image pasted into a chat, or one ChatGPT generated, is only *seen* by the model: it has no bytes to send, and a 2 MB PNG would be about 2.7 million characters of tool input even if it did.

| Host | How the image arrives | Works today |
|---|---|---|
| ChatGPT web (hosted app) | Generated in the chat, or uploaded | No |
| ChatGPT desktop (local plugin) | Same; a local folder exists | Only if the person downloads it into the folder |
| Claude Desktop or Cowork with a folder, Claude Code, VS Code, Copilot | Saved into the folder | Yes, by `path` |
| Claude chat without a folder, hosted connector | Pasted, seen by the model only | No |

ChatGPT has a supported way for an app tool to receive a file: list the argument in the tool's `_meta["openai/fileParams"]`, and ChatGPT passes `{ download_url, file_id, mime_type?, file_name? }`, including for images generated in the conversation ([Apps SDK reference](https://developers.openai.com/apps-sdk/reference.md); [forum, solved December 2025](https://community.openai.com/t/how-to-pass-generated-images-from-conversation-into-chatgpt-app/1369293)). Claude has no equivalent, so there the person needs a place to drop the file.

## What Changes

- **ChatGPT file parameters.** `import_feima_design_file` gains `file` and `plateFile` arguments shaped as ChatGPT file objects (all four properties declared, `download_url` and `file_id` required), listed in `_meta["openai/fileParams"]` on the local server and the hosted gateway. The server downloads `download_url` (HTTPS only, 20 MiB cap, type sniffed from the bytes), saves it under `imports/<name>/source/`, and continues as with `path`. Other hosts ignore the `_meta` key and never send these arguments.
- **Upload link.** A new tool `request_feima_design_upload` returns a signed link, valid 30 minutes, to the gateway's existing upload page (hosted), or the folder to save into (local, where the person can save files themselves). The person drops or picks an image, PDF, PPTX or SVG; the page saves it to the workspace and shows the saved path; the agent then imports that path (the tool's reply says to wait for the person and then call `list_feima_design_uploads` or ask). The link carries no other access and the page accepts only the import formats.
- **Skill text.** The main, poster and social-post skills stop asking the agent to base64 an image it can only see. Per host: use the file argument in ChatGPT; use the folder path where there is a folder; otherwise offer the upload link.
- **Reply.** When an import call has neither a readable `path`, `data` nor `file`, the reply names the way in for this host instead of a bare error.

Not in this change: images on the Canva connector (the Canva route in `add-clean-plate-rebuild` uploads from the saved file), Gemini as a host (parked), clipboard paste into the preview.

## Capabilities

### New Capabilities
- `image-intake`: getting an image or design file into the workspace from any host, including images the model can only see.

### Modified Capabilities
None. `import_feima_design_file` keeps every existing argument.

## Impact

- MCP server and gateway: tool schema and `_meta` in `session.ts`, a fetch with size and host guards, the drop page route and its one-time tokens.
- Core: `import/designFile.ts` (`loadFile` accepts a downloaded file).
- Skills and docs: `import-a-design-file.md` ("In a chat without a folder"), tools reference, CHANGELOG, ROADMAP.
- ChatGPT plugin scan: the file schema must pass the Scan Tools step (four properties, two required).
