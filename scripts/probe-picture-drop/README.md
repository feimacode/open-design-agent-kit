# Picture drop probe

A test tool for the image intake follow-up (openspec `add-image-intake`). In Claude, a picture the person uploads into the chat reaches the model only as something to look at: no connector can receive its bytes. Today the kit asks them to put it in a second time, through an upload page or a folder. This probe finds out whether a **drop zone inside the in-chat view** (MCP Apps) can take the picture instead, in each host.

It's a tiny MCP server with one view. In the view the person can:

- **Choose a picture…**: the file picker;
- drop a picture from their computer, or **drag one from the chat itself**;
- paste one (Ctrl/⌘+V);
- **Send synthetic** to measure how much the bridge carries (1 to 20 MB).

The view sends the bytes to the server through app-only tools, in base64 chunks. If a chunk fails, it tries again with chunks half the size. In ChatGPT it also tries `window.openai.uploadFile` with `getFileDownloadUrl`. The server checks the sha256, reads the PNG or JPEG size, and saves the file under `received/`.

Every event goes into `probe-log.jsonl` beside `server.js`, including what a drag from the chat carries (files, links, HTML). **Save report** writes the view's report there too, and shows it as text to copy.

## Build and check

```bash
npm ci
node scripts/probe-picture-drop/build.mjs    # dist/od-picture-drop-probe/server.js, one file, Node 18+
node scripts/probe-picture-drop/check.mjs    # a stand-in host in headless Chromium
```

Checked in the stand-in host (ext-apps `AppBridge`, 13 December 2026): the picker, drop and paste all arrive with matching sha256, and so does 10 MB in 14 chunks of 1M characters.

## Run it

### Claude Desktop (local)

Add this to `claude_desktop_config.json` (**Settings → Developer → Edit Config**), then restart Claude:

```json
{ "mcpServers": { "feima-drop-probe": { "command": "node", "args": ["/full/path/to/server.js"] } } }
```

### claude.ai, ChatGPT web and desktop (remote)

```bash
node server.js --http 8787
npx cloudflared tunnel --url http://localhost:8787     # prints https://<name>.trycloudflare.com
```

- **Claude**: go to **Settings → Connectors → Add custom connector** and enter `https://<name>.trycloudflare.com/mcp`.
- **ChatGPT**: go to **Settings → Apps → Advanced settings**, turn on **Developer mode**, then choose **Create app** with the same URL and no authentication.

### In each host

1. First upload a picture into the chat, then ask: "run the picture drop probe".
2. In the view, try each of these and note what the view says:
   - **Choose a picture…**;
   - drag a picture from your computer;
   - **drag the picture you uploaded from the chat into the view**;
   - paste;
   - **Send synthetic** at 10 MB.
3. Press **Save report**, then send `probe-log.jsonl` (or the report text).

Try it on the phone app too where you can: the picker is the only route there.
