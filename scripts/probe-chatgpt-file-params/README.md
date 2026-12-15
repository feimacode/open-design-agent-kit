# ChatGPT file params probe

Answers whether ChatGPT passes **files from its own Python sandbox** to an MCP tool through `openai/fileParams` (openspec `add-chatgpt-folder-sync`). The kit already uses `fileParams` for uploads and generated images (`import_feima_design_file`). A design folder zipped in the sandbox has never been tried.

`server.mjs` is a tiny MCP server with no dependencies. It has one tool, `receive_file`, which takes `file` and `second` as file params. It downloads whatever ChatGPT hands it and reports the size, sha256, type and, for a zip, its entries. It answers in the chat and logs to `probe-log.jsonl`.

## Run it

```bash
node server.mjs                                  # http://localhost:8788/mcp
npx cloudflared tunnel --url http://localhost:8788
```

If the quick tunnel answers `429 Tunnelstore request failed`, Cloudflare is rate-limiting quick tunnels: wait a few minutes, use `ngrok http 8788`, or run a named tunnel on your own Cloudflare zone (`cloudflared tunnel create`, `route dns`, `run --url http://localhost:8788`).

Add it in ChatGPT on the web (not the desktop or mobile app). There's no developer mode switch any more (as of late 2026):

1. Open **Plugins** in the left bar, or go to chatgpt.com/plugins.
2. Press **Add** (or **+**) and choose **Add custom MCP server**.
3. Name it `Feima probe`. Under **Connection**, keep **Server URL** and paste the tunnel URL ending in `/mcp`.
4. Set **Authentication** to **No authentication**.
5. Tick **I understand and want to continue**, then **Create as a plugin**. ChatGPT should list one tool, `receive_file`.
6. Start a new chat with the plugin selected.

Custom servers are offered on Business, Enterprise and Edu, and on Pro for read-only tools (`receive_file` is marked read-only). If your plan has no **Add custom MCP server**, note that, because it limits who could test the hosted listing's sync before it's approved. OpenAI moves these menus often; [help.openai.com article 12584461](https://help.openai.com/en/articles/12584461) has the current steps.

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
