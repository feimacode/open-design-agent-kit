# render.mjs

Readable Node script for the feima-design skill. It uses Node's built-in modules only and reaches no network. Before first use, SKILL.md's setup step writes the code below to `~/feima/.tools/render.mjs` and runs it from there.

````js
#!/usr/bin/env node
// Feima Design serverless: render, check and export a design with a browser
// that is already installed (openspec add-claude-serverless-plugin).
//
// Node built-ins only. It starts Chrome or Chromium headless, talks to it over
// the DevTools protocol with Node's own WebSocket, and never downloads
// anything. Without a browser it prints {"status":"no-browser"} and exits 3,
// and the skill skips checks and exports.
//
//   node render.mjs check <page.html> [--width 1080 --height 1350] [--out <dir>]
//   node render.mjs png   <page.html> --out <file.png> [--width --height --scale 2]
//   node render.mjs pdf   <page.html> --out <file.pdf> [--width --height]
//   node render.mjs find-browser
//
// check writes a screenshot to <dir>/check.png (default: .checks/ beside the
// page) and prints a JSON report: load errors, fonts that failed to load,
// overflow, low contrast and small tap targets.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const BROWSER_CANDIDATES = ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
const PLAYWRIGHT_CACHE = '/opt/pw-browsers';

/** The first browser found: the one passed with --browser, known paths, then the newest Playwright Chromium in the image. */
export function findBrowser(override) {
  if (override && existsSync(override)) return override;
  for (const p of BROWSER_CANDIDATES) if (existsSync(p)) return p;
  if (existsSync(PLAYWRIGHT_CACHE)) {
    const dirs = readdirSync(PLAYWRIGHT_CACHE).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
    for (const d of dirs) {
      for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
        const p = join(PLAYWRIGHT_CACHE, d, sub);
        if (existsSync(p)) return p;
      }
    }
  }
  return undefined;
}

function parseArgs(argv) {
  const [command, file, ...rest] = argv;
  const opts = { command, file };
  for (let i = 0; i < rest.length; i += 2) opts[rest[i].replace(/^--/, '')] = rest[i + 1];
  return opts;
}

/** Starts the browser and resolves its DevTools WebSocket address. */
function launch(browser) {
  const profile = mkdtempSync(join(tmpdir(), 'feima-render-'));
  const args = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-color-profile=srgb', '--disable-gpu', 'about:blank'];
  // Sandboxes like claude.ai's run as root, where Chrome needs --no-sandbox.
  if (process.getuid?.() === 0) args.unshift('--no-sandbox');
  const child = spawn(browser, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  return new Promise((resolveWs, reject) => {
    let err = '';
    const timer = setTimeout(() => reject(new Error(`the browser didn't start in 20 s: ${err.slice(-300)}`)), 20000);
    child.stderr.on('data', (chunk) => {
      err += chunk;
      const m = err.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) {
        clearTimeout(timer);
        resolveWs({ ws: m[1], child, profile });
      }
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`the browser exited (${code}): ${err.slice(-300)}`));
    });
  });
}

/** A small DevTools client: send(method, params, sessionId) and event listeners. */
async function connect(wsUrl) {
  const socket = new WebSocket(wsUrl);
  await new Promise((ok, fail) => {
    socket.addEventListener('open', ok, { once: true });
    socket.addEventListener('error', () => fail(new Error('could not connect to the browser')), { once: true });
  });
  let nextId = 1;
  const pending = new Map();
  const listeners = [];
  socket.addEventListener('message', (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id && pending.has(msg.id)) {
      const { ok, fail } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) fail(new Error(msg.error.message));
      else ok(msg.result);
    } else if (msg.method) {
      for (const l of listeners) l(msg);
    }
  });
  return {
    send(method, params = {}, sessionId) {
      const id = nextId++;
      socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
      return new Promise((ok, fail) => pending.set(id, { ok, fail }));
    },
    on(fn) {
      listeners.push(fn);
    },
    close() {
      socket.close();
    },
  };
}

/** Runs in the page: findings for the check. Kept as plain DOM code, readable on its own. */
const PAGE_CHECKS = String.raw`(async () => {
  const findings = [];
  await document.fonts.ready;
  for (const face of document.fonts) {
    if (face.status === 'error') findings.push({ rule: 'font-not-loaded', message: 'Font "' + face.family + '" failed to load (the sandbox may block its host); the page shows a fallback font.' });
  }
  const used = new Set();
  for (const el of document.querySelectorAll('body *')) {
    const fam = getComputedStyle(el).fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '');
    if (fam && !['serif', 'sans-serif', 'monospace', 'system-ui', 'cursive', 'fantasy'].includes(fam)) used.add(fam);
  }
  // A font is missing when text set in it measures the same as in both generic fallbacks.
  const ctx2d = document.createElement('canvas').getContext('2d');
  const width = (font) => { ctx2d.font = font; return ctx2d.measureText('Hamburgefonstiv 0123456789').width; };
  for (const fam of used) {
    const missing = ['monospace', 'serif'].every((g) => width('32px "' + fam + '", ' + g) === width('32px ' + g));
    if (missing) findings.push({ rule: 'font-missing', message: 'Font "' + fam + '" is not available here, so a fallback font is shown. Embed it, or use a font the sandbox has.' });
  }
  const vw = document.documentElement.clientWidth;
  const doc = document.documentElement;
  if (doc.scrollWidth > vw + 1) findings.push({ rule: 'overflow-x', message: 'The page is ' + doc.scrollWidth + 'px wide in a ' + vw + 'px viewport.' });
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    if (cs.overflow === 'visible' && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && el.children.length === 0 && el.textContent.trim()) {
      findings.push({ rule: 'text-overflow', message: 'Text overflows its box: "' + el.textContent.trim().slice(0, 40) + '"' });
    }
  }
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0.5 && getComputedStyle(e).backgroundImage === 'none') return c; if (getComputedStyle(e).backgroundImage !== 'none') return null; } return { r: 255, g: 255, b: 255, a: 1 }; };
  let low = 0;
  for (const el of document.querySelectorAll('body *')) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const cs = getComputedStyle(el);
    const fg = parse(cs.color); const bg = bgOf(el);
    if (!fg || !bg) continue;
    const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
    const ratio = (a + 0.05) / (b + 0.05);
    const large = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && Number(cs.fontWeight) >= 700);
    if (ratio < (large ? 3 : 4.5) && low++ < 10) findings.push({ rule: 'contrast', message: 'Contrast ' + ratio.toFixed(2) + ':1 for "' + el.textContent.trim().slice(0, 40) + '" (needs ' + (large ? 3 : 4.5) + ':1).' });
  }
  for (const el of document.querySelectorAll('a, button, [role=button], input, select')) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && (r.width < 24 || r.height < 24)) findings.push({ rule: 'tap-target', message: 'Tap target ' + Math.round(r.width) + 'x' + Math.round(r.height) + 'px is under 24px: "' + (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 40) + '"' });
  }
  return { title: document.title, width: doc.scrollWidth, height: doc.scrollHeight, findings };
})()`;

/** Opens the page in a fresh tab at the given size and collects load errors. */
async function openPage(cdp, file, width, height, scale = 1) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const errors = [];
  cdp.on((msg) => {
    if (msg.sessionId !== sessionId) return;
    if (msg.method === 'Runtime.exceptionThrown') errors.push({ rule: 'script-error', message: msg.params.exceptionDetails?.exception?.description?.split('\n')[0] ?? msg.params.exceptionDetails?.text ?? 'script error' });
    if (msg.method === 'Network.loadingFailed' && !msg.params.canceled) errors.push({ rule: 'load-failed', message: `${msg.params.type ?? 'resource'} failed: ${msg.params.errorText}` });
    if (msg.method === 'Network.responseReceived' && msg.params.response.status >= 400) errors.push({ rule: 'load-failed', message: `${msg.params.response.url} answered ${msg.params.response.status}` });
  });
  await cdp.send('Runtime.enable', {}, sessionId);
  await cdp.send('Network.enable', {}, sessionId);
  await cdp.send('Page.enable', {}, sessionId);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false }, sessionId);
  const loaded = new Promise((ok) => cdp.on((msg) => msg.sessionId === sessionId && msg.method === 'Page.loadEventFired' && ok()));
  await cdp.send('Page.navigate', { url: pathToFileURL(resolve(file)).href }, sessionId);
  await Promise.race([loaded, new Promise((ok) => setTimeout(ok, 15000))]);
  await new Promise((ok) => setTimeout(ok, 300));
  return { sessionId, errors };
}

async function screenshot(cdp, sessionId, out, fullPage) {
  let clip;
  if (fullPage) {
    const { cssContentSize } = await cdp.send('Page.getLayoutMetrics', {}, sessionId);
    clip = { x: 0, y: 0, width: Math.ceil(cssContentSize.width), height: Math.ceil(cssContentSize.height), scale: 1 };
  }
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: Boolean(fullPage), ...(clip ? { clip } : {}) }, sessionId);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(data, 'base64'));
}

export async function run(opts) {
  if (opts.command === 'find-browser') {
    const browser = findBrowser(opts.browser);
    return browser ? { status: 'ok', browser } : { status: 'no-browser' };
  }
  if (!['check', 'png', 'pdf'].includes(opts.command) || !opts.file) throw new Error('usage: render.mjs check|png|pdf <page.html> [--out path] [--width n --height n] [--browser path]');
  if (!existsSync(opts.file)) throw new Error(`no such file: ${opts.file}`);
  const browser = findBrowser(opts.browser);
  if (!browser) return { status: 'no-browser', message: 'No Chrome or Chromium in this sandbox, so checks and exports are skipped.' };
  // The DevTools client uses Node's built-in WebSocket (Node 22 and later).
  if (typeof globalThis.WebSocket !== 'function') return { status: 'no-browser', message: `Node ${process.versions.node} has no built-in WebSocket (Node 22 or later does), so checks and exports are skipped.` };
  const width = Number(opts.width ?? 1280);
  const height = Number(opts.height ?? 800);
  const { ws, child, profile } = await launch(browser);
  const cdp = await connect(ws);
  try {
    if (opts.command === 'check') {
      const { sessionId, errors } = await openPage(cdp, opts.file, width, height);
      const { result } = await cdp.send('Runtime.evaluate', { expression: PAGE_CHECKS, awaitPromise: true, returnByValue: true }, sessionId);
      const report = result.value ?? { findings: [] };
      const out = join(opts.out ?? join(dirname(opts.file), '.checks'), 'check.png');
      await screenshot(cdp, sessionId, out, true);
      const findings = [...errors, ...report.findings];
      return { status: findings.length ? 'findings' : 'ok', browser, title: report.title, size: { width: report.width, height: report.height }, screenshot: out, findings };
    }
    if (!opts.out) throw new Error('pass --out <file>');
    if (opts.command === 'png') {
      const { sessionId, errors } = await openPage(cdp, opts.file, width, height, Number(opts.scale ?? 2));
      await screenshot(cdp, sessionId, opts.out, !opts.height);
      return { status: 'ok', browser, out: opts.out, findings: errors };
    }
    const { sessionId, errors } = await openPage(cdp, opts.file, width, height);
    const { data } = await cdp.send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, ...(opts.height ? { paperWidth: width / 96, paperHeight: height / 96, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 } : {}) }, sessionId);
    mkdirSync(dirname(opts.out), { recursive: true });
    writeFileSync(opts.out, Buffer.from(data, 'base64'));
    return { status: 'ok', browser, out: opts.out, findings: errors };
  } finally {
    cdp.close();
    const exited = new Promise((ok) => child.once('exit', ok));
    child.kill('SIGKILL');
    await Promise.race([exited, new Promise((ok) => setTimeout(ok, 3000))]);
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
    } catch {
      // A temporary profile left behind is harmless.
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  run(parseArgs(process.argv.slice(2)))
    .then((result) => {
      console.log(JSON.stringify(result, null, 2));
      process.exit(result.status === 'no-browser' ? 3 : 0);
    })
    .catch((err) => {
      console.log(JSON.stringify({ status: 'error', message: err.message }));
      process.exit(1);
    });
}
````
