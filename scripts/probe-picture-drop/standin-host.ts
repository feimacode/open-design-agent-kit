// A stand-in MCP Apps host for check.mjs: an MCP client over HTTP to the
// probe server, and the ext-apps AppBridge talking to the view in an iframe.
import { AppBridge, PostMessageTransport } from '@modelcontextprotocol/ext-apps/app-bridge';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
(async () => {
  const client = new Client({ name: 'stand-in-host', version: '1' });
  await client.connect(new StreamableHTTPClientTransport(new URL('http://localhost:8787/mcp')));
  const res = await client.readResource({ uri: 'ui://od-drop-probe/view.html' });
  const html = (res.contents[0] as { text: string }).text;
  const frame = document.createElement('iframe');
  frame.style.cssText = 'width:900px;height:700px';
  frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
  document.body.appendChild(frame);
  const bridge = new AppBridge(client, { name: 'stand-in-host', version: '1' }, { serverTools: {} });
  await bridge.connect(new PostMessageTransport(frame.contentWindow!, frame.contentWindow!));
  frame.srcdoc = html;
  (window as any).ready = true;
})().catch((e) => ((window as any).err = String(e)));
