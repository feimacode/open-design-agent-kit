#!/usr/bin/env node
// Feima Design: does ChatGPT pass files from its own sandbox to an MCP tool
// through `openai/fileParams`? (openspec add-chatgpt-folder-sync, task 1.1)
//
// A tiny MCP server with no dependencies (Node 18+). One tool, receive_file,
// declares `file` and `second` as file params. The server downloads what
// ChatGPT hands it, logs size, sha256, type and, for a zip, its entries, to
// probe-log.jsonl beside this file, and answers with the same summary.
//
//   node server.mjs [port]                       # default 8788
//   npx cloudflared tunnel --url http://localhost:8788
//   then add https://<name>.trycloudflare.com/mcp in ChatGPT (developer mode)
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as path from 'node:path';

const PORT = Number(process.argv[2] ?? process.env.PORT ?? 8788);
const LOG = path.join(path.dirname(fileURLToPath(import.meta.url)), 'probe-log.jsonl');
const log = (event) => appendFileSync(LOG, `${JSON.stringify({ at: new Date().toISOString(), ...event })}\n`);

const fileSchema = {
  type: 'object',
  properties: {
    download_url: { type: 'string', description: 'Temporary download URL (ChatGPT fills this in).' },
    file_id: { type: 'string', description: 'The file id (ChatGPT fills this in).' },
  },
  required: ['download_url', 'file_id'],
};

const TOOL = {
  name: 'receive_file',
  title: 'Receive a file (probe)',
  description:
    'Probe: receives a file through ChatGPT file passing and reports what arrived (size, sha256, type, zip entries). Pass a file you made in your Python sandbox (for example /mnt/data/probe.zip), an uploaded file or a generated image as `file`, and optionally another as `second`. Say in `note` where each file came from.',
  inputSchema: {
    type: 'object',
    properties: {
      file: fileSchema,
      second: fileSchema,
      note: { type: 'string', description: 'Where the files came from, e.g. "zip made in Python sandbox".' },
    },
    required: ['file'],
  },
  annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
  _meta: { 'openai/fileParams': ['file', 'second'] },
};

/** Names in a zip, from its central directory. */
function zipEntries(buf) {
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) return undefined;
  const count = buf.readUInt16LE(eocd + 10);
  let at = buf.readUInt32LE(eocd + 16);
  const names = [];
  for (let i = 0; i < count && at + 46 <= buf.length; i++) {
    const nameLen = buf.readUInt16LE(at + 28), extra = buf.readUInt16LE(at + 30), comment = buf.readUInt16LE(at + 32);
    names.push(`${buf.toString('utf8', at + 46, at + 46 + nameLen)} (${buf.readUInt32LE(at + 24)} B)`);
    at += 46 + nameLen + extra + comment;
  }
  return names;
}

async function fetchOne(label, value) {
  if (!value || typeof value !== 'object') return { label, arrived: value === undefined ? 'nothing' : `not a file object: ${JSON.stringify(value).slice(0, 300)}` };
  const keys = Object.keys(value);
  const url = typeof value.download_url === 'string' ? value.download_url : undefined;
  const out = { label, keys, file_id: value.file_id, file_name: value.file_name, mime_type: value.mime_type, urlHost: url ? new URL(url).host : undefined };
  if (!url) return out;
  const started = Date.now();
  try {
    const res = await fetch(url);
    const buf = Buffer.from(await res.arrayBuffer());
    Object.assign(out, {
      status: res.status,
      contentType: res.headers.get('content-type'),
      contentDisposition: res.headers.get('content-disposition'),
      bytes: buf.length,
      sha256: createHash('sha256').update(buf).digest('hex'),
      ms: Date.now() - started,
      head: buf.subarray(0, 16).toString('hex'),
      zip: zipEntries(buf),
      text: /^text\/|json|html|svg/.test(res.headers.get('content-type') ?? '') ? buf.toString('utf8', 0, 200) : undefined,
    });
  } catch (err) {
    out.error = String(err);
  }
  return out;
}

async function callTool(params) {
  if (params?.name !== 'receive_file') return { content: [{ type: 'text', text: `Unknown tool ${params?.name}` }], isError: true };
  const args = params.arguments ?? {};
  const results = [await fetchOne('file', args.file), ...(args.second ? [await fetchOne('second', args.second)] : [])];
  log({ event: 'receive_file', note: args.note, rawArgs: JSON.stringify(args).slice(0, 2000), results });
  return { content: [{ type: 'text', text: `Probe received:\n${JSON.stringify({ note: args.note, results }, null, 2)}\nTell the user exactly what arrived for each file.` }] };
}

async function handle(msg) {
  const { id, method, params } = msg;
  if (id === undefined) return undefined; // notification
  switch (method) {
    case 'initialize':
      log({ event: 'initialize', client: params?.clientInfo, protocolVersion: params?.protocolVersion, capabilities: params?.capabilities });
      return { jsonrpc: '2.0', id, result: { protocolVersion: params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'feima-file-params-probe', version: '1.0.0' } } };
    case 'tools/list':
      return { jsonrpc: '2.0', id, result: { tools: [TOOL] } };
    case 'tools/call':
      return { jsonrpc: '2.0', id, result: await callTool(params) };
    case 'ping':
      return { jsonrpc: '2.0', id, result: {} };
    default:
      return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
  }
}

createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/health') return res.end('ok');
  if (req.method !== 'POST') { res.writeHead(405).end(); return; }
  let body = '';
  for await (const chunk of req) body += chunk;
  let msg;
  try { msg = JSON.parse(body); } catch { res.writeHead(400).end('bad json'); return; }
  const replies = (await Promise.all((Array.isArray(msg) ? msg : [msg]).map(handle))).filter(Boolean);
  if (!replies.length) { res.writeHead(202).end(); return; }
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify(Array.isArray(msg) ? replies : replies[0]));
}).listen(PORT, () => console.log(`file-params probe on http://localhost:${PORT}/mcp, log ${LOG}`));
