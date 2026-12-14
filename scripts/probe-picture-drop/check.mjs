#!/usr/bin/env node
// Checks the picture drop probe in a stand-in MCP Apps host (headless
// Chromium, the ext-apps AppBridge, an MCP client over HTTP): picker, drop,
// paste and a 10 MB synthetic file must all arrive with matching sha256.
// Run after build.mjs:  node scripts/probe-picture-drop/check.mjs
import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { PNG } = require(require.resolve('pngjs', { paths: [path.join(root, 'packages/core')] }));
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'od-drop-'));
const host = await esbuild.build({ entryPoints: [path.join(here, 'standin-host.ts')], bundle: true, write: false, format: 'iife', platform: 'browser' });
const png = new PNG({ width: 1024, height: 1536 });
for (let i = 0; i < png.data.length; i++) png.data[i] = (i * 7) & 255;
const pngBuf = PNG.sync.write(png);
await fs.writeFile(path.join(tmp, 'poster.png'), pngBuf);

const server = spawn(process.execPath, [path.join(here, 'dist/od-picture-drop-probe/server.js'), '--http', '8787'], { env: { ...process.env, OPEN_DESIGN_PROBE_LOG: path.join(tmp, 'probe-log.jsonl') }, stdio: 'inherit' });
const page = http.createServer((q, s) => (q.url === '/host.js' ? s.end(host.outputFiles[0].text) : s.end('<!doctype html><body><script src="/host.js"></script></body>'))).listen(8790);
await new Promise((r) => setTimeout(r, 800));
const browser = await chromium.launch();
const count = (f, re) => f.evaluate((src) => (document.getElementById('out').textContent.match(new RegExp(src, 'g')) || []).length, re);
try {
  const p = await browser.newPage();
  await p.goto('http://localhost:8790/');
  await p.waitForFunction(() => window.ready || window.err, null, { timeout: 20000 });
  const err = await p.evaluate(() => window.err);
  if (err) throw new Error(`host: ${err}`);
  const f = p.frames().find((x) => x !== p.mainFrame());
  await f.waitForFunction(() => /Connected/.test(document.getElementById('out').textContent));
  const waitMatches = (n) => f.waitForFunction((k) => (document.getElementById('out').textContent.match(/matches|DOES NOT|failed/g) || []).length >= k, n, { timeout: 60000 });
  await f.setInputFiles('#file', path.join(tmp, 'poster.png'));
  await waitMatches(1);
  const send = (kind) => f.evaluate(([b64, k]) => {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], `${k}.png`, { type: 'image/png' }));
    if (k === 'drop') document.getElementById('zone').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    else document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
  }, [pngBuf.toString('base64'), kind]);
  await send('drop');
  await waitMatches(2);
  await send('paste');
  await waitMatches(3);
  await f.selectOption('#size', '10');
  await f.click('#synthetic');
  await waitMatches(4);
  console.log(await f.evaluate(() => document.getElementById('out').textContent));
  const ok = await count(f, 'sha256 matches');
  if (ok !== 4) throw new Error(`${ok} of 4 arrived intact`);
  console.log('Stand-in host: all 4 routes arrived intact.');
} finally {
  await browser.close();
  page.close();
  server.kill();
}
