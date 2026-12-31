// The Gallery panel's page (openspec add-vscode-home-gallery): a small MCP Apps
// host, like ChatGPT's, around the very page ChatGPT's sidebar shows
// (packages/core/src/preview/mcpApp). The page runs in a sandboxed frame and
// talks to this host over the MCP Apps bridge; the host passes its tool calls,
// chat messages and links to the extension over postMessage.
import { AppBridge, PostMessageTransport } from '@modelcontextprotocol/ext-apps/app-bridge';

export {}; // Module scope, like the other webview entry points.

declare function acquireVsCodeApi(): { postMessage(message: unknown): void };

interface CallResult {
  content: Array<{ type: 'text'; text: string }>;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

type FromExtension =
  | { type: 'start'; html: string; result: CallResult }
  | { type: 'call-result'; id: number; result: CallResult };

const vscode = acquireVsCodeApi();
const pending = new Map<number, (result: CallResult) => void>();
let nextId = 1;

function callExtension(name: string, args: Record<string, unknown>): Promise<CallResult> {
  const id = nextId++;
  return new Promise((resolve) => {
    pending.set(id, resolve);
    vscode.postMessage({ type: 'call', id, name, arguments: args });
  });
}

/** VS Code's theme, from the classes it puts on the body. */
function theme(): 'light' | 'dark' {
  return document.body.classList.contains('vscode-light') || document.body.classList.contains('vscode-high-contrast-light') ? 'light' : 'dark';
}

const frame = document.createElement('iframe');
// Scripts only: the page's own origin is opaque, so it can't reach this page or VS Code's API.
frame.setAttribute('sandbox', 'allow-scripts');
frame.title = 'Feima Design gallery';
frame.style.cssText = 'display:block;width:100%;height:100vh;border:0';
document.documentElement.style.cssText = document.body.style.cssText = 'margin:0;padding:0;height:100%;overflow:hidden';
document.body.appendChild(frame);

// The page's message options (OpenAI's `openai/message`: a new chat, a draft), read from the raw
// ui/message request, since the bridge's schema may drop `_meta`. Registered before the bridge's own
// listener, so it runs first.
let lastMessageMeta: { target?: string; send?: boolean } | undefined;
window.addEventListener('message', (e) => {
  if (e.source !== frame.contentWindow) return;
  const data = e.data as { method?: string; params?: { _meta?: Record<string, unknown> } } | undefined;
  if (data?.method === 'ui/message') lastMessageMeta = data.params?._meta?.['openai/message'] as typeof lastMessageMeta;
});

const bridge = new AppBridge(null, { name: 'vscode', version: '1.0.0' }, {
  serverTools: {},
  message: { text: {} },
  openLinks: {},
  // Picks open a draft in a new chat, as from ChatGPT's sidebar: nothing runs until the person sends it.
  experimental: { 'openai/message': { draft: {} } },
});
bridge.oncalltool = async (params) => (await callExtension(params.name, (params.arguments ?? {}) as Record<string, unknown>)) as never;
bridge.onmessage = async (params) => {
  const text = (params.content ?? [])
    .map((c) => ('text' in c && typeof c.text === 'string' ? c.text : ''))
    .join('');
  const meta = lastMessageMeta;
  lastMessageMeta = undefined;
  vscode.postMessage({ type: 'message', text, newChat: meta?.target === 'new' });
  return {};
};
bridge.onopenlink = async (params) => {
  vscode.postMessage({ type: 'open-link', url: params.url });
  return {};
};
// Already full size in its tab: no Fullscreen button (it lists no display modes to switch to).
const context = (): Parameters<AppBridge['setHostContext']>[0] => ({ theme: theme(), displayMode: 'fullscreen' });
bridge.setHostContext(context());
new MutationObserver(() => bridge.setHostContext(context())).observe(document.body, { attributes: true, attributeFilter: ['class'] });

let started = false;
window.addEventListener('message', async (e) => {
  if (e.source === frame.contentWindow) return;
  const msg = e.data as FromExtension | undefined;
  if (msg?.type === 'call-result') {
    pending.get(msg.id)?.(msg.result);
    pending.delete(msg.id);
  } else if (msg?.type === 'start' && !started) {
    started = true;
    const initialized = new Promise<void>((resolve) => {
      bridge.oninitialized = () => resolve();
    });
    await bridge.connect(new PostMessageTransport(frame.contentWindow!, frame.contentWindow!));
    frame.srcdoc = msg.html;
    await initialized;
    await bridge.sendToolInput({ arguments: {} });
    await bridge.sendToolResult(msg.result as never);
  }
});

vscode.postMessage({ type: 'ready' });
