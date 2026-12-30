// Global entrypoint probe: a tiny stdio MCP server that checks whether ChatGPT
// and Codex desktop show a locally installed plugin's MCP App in the sidebar
// (OpenAI MCP Extensions, "openai/ui" entrypoints, as Canva's sidebar page
// does). It offers the same page three ways:
//   - probe_home: a global entrypoint (sidebar, under More, fullscreen);
//   - probe_tray: a thread entrypoint (a tab in a thread's side panel);
//   - probe_show_home: an ordinary model-called tool, as a control.
// Everything the host sends is logged, as JSON lines, to probe-log.jsonl next
// to server.js (or OPEN_DESIGN_PROBE_LOG). Bundled to one file by pack.mjs.
import { appendFileSync } from 'node:fs';
import * as path from 'node:path';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createServer } from 'node:http';
import { CallToolRequestSchema, ListResourcesRequestSchema, ListToolsRequestSchema, ReadResourceRequestSchema } from '@modelcontextprotocol/sdk/types.js';

declare const VIEW_HTML: string;
declare const ICON_DATA_URI: string;

const URI = 'ui://feima-entrypoint-probe/home-v1.html';
const MIME = 'text/html;profile=mcp-app';
const LOG = process.env.OPEN_DESIGN_PROBE_LOG || path.join(__dirname, 'probe-log.jsonl');

function log(event: string, data: unknown): void {
  try {
    appendFileSync(LOG, `${JSON.stringify({ at: new Date().toISOString(), event, data })}\n`);
  } catch {
    // A read-only install folder: the page still shows its report.
  }
}

const icons = [{ src: ICON_DATA_URI, mimeType: 'image/svg+xml' }];

function makeServer(): Server {
const server = new Server(
  { name: 'feima-entrypoint-probe', title: 'Feima Probe', version: '0.1.0', icons } as never,
  { capabilities: { tools: {}, resources: {}, extensions: { 'io.modelcontextprotocol/ui': {} } } as never },
);

const TOOLS = [
  {
    name: 'probe_home',
    title: 'Feima Probe',
    description: 'Opens the Feima Probe home page. Opened by the user from the sidebar.',
    inputSchema: { type: 'object' },
    annotations: { readOnlyHint: true, openWorldHint: false },
    icons,
    _meta: { ui: { resourceUri: URI, visibility: ['app'] }, 'openai/ui': { entrypoints: [{ type: 'global' }] } },
  },
  {
    name: 'probe_tray',
    title: 'Feima Probe tray',
    description: 'Opens the Feima Probe page in a thread side panel. Opened by the user.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true, openWorldHint: false },
    icons,
    _meta: { ui: { resourceUri: URI, visibility: ['app'] }, 'openai/ui': { entrypoints: [{ type: 'thread' }] } },
  },
  {
    name: 'probe_show_home',
    title: 'Show Feima Probe',
    description: 'Shows the Feima Probe home page in the chat. Call it when the user asks to show the Feima probe.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: { ui: { resourceUri: URI }, 'openai/outputTemplate': URI },
  },
  {
    name: 'probe_recent',
    description: 'Called by the probe page only. Returns sample recent designs.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: { ui: { resourceUri: URI, visibility: ['app'] } },
  },
  {
    name: 'probe_report',
    description: 'Called by the probe page only. Records what the page found.',
    inputSchema: { type: 'object', properties: { report: { type: 'object' } }, required: ['report'] },
    annotations: { readOnlyHint: true, openWorldHint: false },
    _meta: { ui: { resourceUri: URI, visibility: ['app'] } },
  },
];

server.oninitialized = () => log('initialize', { clientInfo: server.getClientVersion(), capabilities: server.getClientCapabilities() });

server.setRequestHandler(ListToolsRequestSchema, async () => {
  log('tools/list', { clientInfo: server.getClientVersion() });
  return { tools: TOOLS } as never;
});

server.setRequestHandler(ListResourcesRequestSchema, async () => ({ resources: [{ uri: URI, name: 'Feima Probe home', mimeType: MIME }] }));

server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  log('resources/read', { uri: request.params.uri });
  return { contents: [{ uri: URI, mimeType: MIME, text: VIEW_HTML, _meta: { ui: { csp: { resourceDomains: [], connectDomains: [] }, prefersBorder: false } } }] };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  log('tools/call', { name, args: name === 'probe_report' ? undefined : args, meta: request.params._meta });
  if (name === 'probe_home' || name === 'probe_tray' || name === 'probe_show_home') {
    return {
      content: [{ type: 'text', text: 'The Feima Probe page is open. It runs its checks itself; the user presses its buttons.' }],
      structuredContent: { openedBy: name, args: args ?? null },
    };
  }
  if (name === 'probe_recent') {
    return { content: [{ type: 'text', text: 'sample' }], structuredContent: { designs: ['Jazz night poster', 'Spring sale carousel', 'Q4 board deck'] } };
  }
  if (name === 'probe_report') {
    log('page-report', (args as { report?: unknown })?.report);
    return { content: [{ type: 'text', text: `Saved to ${LOG}` }] };
  }
  return { content: [{ type: 'text', text: `Unknown tool ${name}` }], isError: true };
});

return server;
}

// Default: stdio (local plugin). With --http [port]: a streamable HTTP server at
// /mcp, to add as a custom MCP server through a tunnel (the hosted route).
const httpAt = process.argv.indexOf('--http');
log('start', { pid: process.pid, cwd: process.cwd(), node: process.version, dir: __dirname, http: httpAt >= 0 });
if (httpAt < 0) {
  makeServer().connect(new StdioServerTransport()).catch((err) => log('error', String(err)));
} else {
  const port = Number(process.argv[httpAt + 1]) || 8789;
  createServer(async (req, res) => {
    if (!req.url?.startsWith('/mcp')) {
      res.writeHead(404).end('Feima Probe: use /mcp');
      return;
    }
    let body = '';
    for await (const chunk of req) body += chunk;
    const server = makeServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => {
      void transport.close();
      void server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, body ? JSON.parse(body) : undefined);
    } catch (err) {
      log('error', String(err));
      if (!res.headersSent) res.writeHead(500).end(String(err));
    }
  }).listen(port, () => console.log(`Feima Probe on http://localhost:${port}/mcp, log ${LOG}`));
}
