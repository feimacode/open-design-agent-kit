# ChatGPT file params probe

Answers whether ChatGPT passes **files from its own Python sandbox** to an MCP tool through `openai/fileParams` (openspec `add-chatgpt-folder-sync`). The kit already uses `fileParams` for uploads and generated images (`import_feima_design_file`). A design folder zipped in the sandbox has never been tried.

`server.mjs` is a tiny MCP server with no dependencies. It has one tool, `receive_file`, which takes `file` and `second` as file params. It downloads whatever ChatGPT hands it and reports the size, sha256, type and, for a zip, its entries. It answers in the chat and logs to `probe-log.jsonl`.

## Run it

```bash
node server.mjs                                  # http://localhost:8788/mcp
npx cloudflared tunnel --url http://localhost:8788
```

In ChatGPT (web, Plus or above), turn on developer mode in Settings (under Apps or Connectors, Advanced). Add a custom app with URL `https://<name>.trycloudflare.com/mcp` and no authentication, the same way the kit's other probes were added. Start a new chat with the app selected.

## The four cases

Send each in the same chat, one at a time:

1. **A zip from the sandbox (the one that matters):** *"With Python, make /mnt/data/probe/index.html (a heading 'Feima probe') and /mnt/data/probe/style.css, zip the folder as /mnt/data/probe.zip, then call receive_file with that zip as file. Note: zip made in sandbox."*
2. **A plain text file from the sandbox:** *"Write /mnt/data/hello.html with Python and pass it to receive_file. Note: html from sandbox."*
3. **An uploaded file:** attach any PNG and say *"Pass the attached image to receive_file. Note: upload."*
4. **A generated image:** *"Make a small image of a coffee cup, then pass it to receive_file. Note: generated image."*

For each case, the result is one of three things: what arrived (bytes, sha256, zip entries), an error, or ChatGPT saying it can't pass that file. Copy what ChatGPT says and, if you can, `probe-log.jsonl`.

## What decides the design

- **Case 1 arrives with the right zip entries:** the ChatGPT sync sends whole folders as one zip. That's the plan.
- **Only case 2 works:** sync sends files one by one, which is slower but works.
- **Neither works:** the ChatGPT sync falls back to inline text in tool arguments, like Claude's. Cases 3 and 4 already work, according to #263.
