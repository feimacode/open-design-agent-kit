#!/usr/bin/env node
// Builds the picture drop probe into dist/od-picture-drop-probe/server.js
// (one file, needs only Node 18+). See README.md for running it in Claude
// and ChatGPT.
//
//   node scripts/probe-picture-drop/build.mjs
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, 'dist', 'od-picture-drop-probe');

const view = await esbuild.build({ entryPoints: [path.join(here, 'view.ts')], bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2020', minify: true });
const css = 'body{font:13px/1.5 system-ui,sans-serif;margin:12px;color:#222}#zone{border:2px dashed #999;border-radius:10px;padding:24px;text-align:center}#zone.over{border-color:#0a7f5a;background:#eefaf4}button,select{font:inherit;margin:4px}pre{white-space:pre-wrap;font-size:12px}textarea{width:100%;height:160px;font:11px monospace}@media (prefers-color-scheme:dark){body{color:#eee;background:#1e1e1e}}';
const body = `<strong>Feima Design picture drop probe</strong>
<div id="zone">Drop a picture here (from your computer, or drag one from the chat), or paste it (Ctrl/⌘+V)<br>
<button id="pick">Choose a picture…</button><input id="file" type="file" accept="image/*" multiple hidden></div>
<div>First chunk <select id="chunk"><option value="4194304">4M chars</option><option value="1048576" selected>1M chars</option><option value="262144">256k chars</option><option value="65536">64k chars</option></select>
Synthetic <select id="size"><option>1</option><option selected>4</option><option>10</option><option>20</option></select> MB <button id="synthetic">Send synthetic</button>
<button id="save">Save report</button></div>
<pre id="out"></pre><div id="jsonWrap" style="display:none">Report (copy this if the server log isn't reachable):<textarea id="json" readonly></textarea></div>`;
const html = `<!doctype html><html><head><meta charset="utf-8"><title>Picture drop probe</title><style>${css}</style></head><body>${body}<script>${view.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
await fs.rm(outDir, { recursive: true, force: true });
await fs.mkdir(outDir, { recursive: true });
await esbuild.build({ entryPoints: [path.join(here, 'server.ts')], bundle: true, platform: 'node', format: 'cjs', target: 'node18', outfile: path.join(outDir, 'server.js'), define: { VIEW_HTML: JSON.stringify(html) } });
await fs.writeFile(path.join(outDir, 'view.html'), html);
console.log(`Built ${path.join(outDir, 'server.js')}`);
