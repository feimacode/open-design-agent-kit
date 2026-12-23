# Global entrypoint probe

Checks whether a **locally installed** plugin can add its own page to the
ChatGPT / Codex desktop sidebar (under **More**), the way Canva's sidebar page
does. That is a "global entrypoint" in OpenAI's MCP Extensions spec
(`_meta["openai/ui"].entrypoints: [{ "type": "global" }]` on a tool whose
`_meta.ui.resourceUri` names an MCP App page).

The probe offers one page three ways:

| Tool | How it opens |
|---|---|
| `probe_home` | Global entrypoint: sidebar, fullscreen |
| `probe_tray` | Thread entrypoint: a tab in a thread's side panel |
| `probe_show_home` | Ordinary tool the model calls (control) |

The page shows how it was opened, loads data from the server
(`callServerTool`), and has buttons that send a prompt into the thread, start a
new chat, open a draft, update model context and open a link. It saves a report
through `probe_report` to `probe-log.jsonl` next to `server.js`, and has a
**Copy report** button.

## Build

```sh
node scripts/probe-chatgpt-global-entrypoint/pack.mjs
# -> dist/probe-chatgpt-global-entrypoint/feima-entrypoint-probe.zip
```

## Run

1. ChatGPT desktop: Plugins → Add → Upload plugin, pick the zip, turn on
   **Feima Probe**. Needs Node.js, like the local Feima Design plugin.
2. Restart the app, then look under **More** in the sidebar for **Feima Probe**.
3. If it is there, open it, press buttons 1 to 5 and **Copy report**.
4. Open a thread and look for a Feima Probe tab in the side panel (thread
   entrypoint). In a Codex thread and a ChatGPT thread, ask "show the Feima
   probe" (control).
5. Send the copied report(s) or `probe-log.jsonl`.

## Hosted route (custom MCP server)

Codex Desktop builds the sidebar from `app/installed` (its `codex_apps`
server), and an uploaded local plugin reports `has_apps: false`. So the
sidebar may list only apps registered with ChatGPT, which includes a custom MCP
server added with **Create as a plugin**. To test that:

```sh
node server.js --http 8789                       # from the unzipped probe
npx cloudflared tunnel --url http://localhost:8789
```

Then Plugins → Add → Add custom MCP server, URL `https://<name>.trycloudflare.com/mcp`,
No authentication, **Create as a plugin**, restart the desktop app and look under More.
