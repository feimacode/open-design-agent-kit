// ChatGPT web plugin (openspec add-chatgpt-serverless-plugin): the build's
// layout and limits, the hash table in SKILL.md, and the Python scripts run as
// ChatGPT's sandbox runs them. The Python tests skip where python3 (or
// Playwright and a browser for render.py) isn't installed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { promises as fs, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build, checkPlugin, scriptHash, SCRIPT_BUDGET, BUNDLED_DESIGN_SYSTEMS } from '../build-chatgpt-serverless-plugin.mjs';

const python = spawnSync('python3', ['--version']).status === 0;
const playwright = python && spawnSync('python3', ['-c', 'import playwright.sync_api']).status === 0;

const out = await fs.mkdtemp(path.join(os.tmpdir(), 'chatgpt-web-'));
const result = build(out, '0.0.0-test');
const skill = path.join(out, 'skills', 'feima-design');
const scripts = path.join(skill, 'scripts');

test('the build has only skills, in the layout ChatGPT exports, within its limits', async () => {
  assert.deepEqual(result.problems, []);
  const manifest = JSON.parse(await fs.readFile(path.join(out, '.codex-plugin', 'plugin.json'), 'utf8'));
  assert.equal(manifest.skills, './skills/');
  assert.equal(manifest.version, '0.0.0-test');
  assert.equal(manifest.mcpServers, undefined);
  assert.equal(manifest.apps, undefined);
  for (const f of ['mcp.json', '.mcp.json', '.app.json']) assert.ok(!existsSync(path.join(out, f)), `no ${f}`);
  for (const id of BUNDLED_DESIGN_SYSTEMS) await fs.access(path.join(skill, 'design-systems', id, 'tokens.css'));
  const index = await fs.readFile(path.join(skill, 'design-systems', 'index.md'), 'utf8');
  assert.match(index, /## All others \(gallery only\)/);
  assert.match(index, /design-systems\/compare\/#ids=/);
});

test('SKILL.md lists the hash of every script, with no placeholder left', async () => {
  const md = await fs.readFile(path.join(skill, 'SKILL.md'), 'utf8');
  assert.doesNotMatch(md, /\{\{[A-Z_]+\}\}/);
  for (const name of await fs.readdir(scripts)) {
    const text = await fs.readFile(path.join(scripts, name), 'utf8');
    assert.ok(Buffer.byteLength(text) <= SCRIPT_BUDGET, `${name} within the copy budget`);
    assert.ok(md.includes(`"${name}": "${scriptHash(text)}"`), `${name} hash listed`);
  }
  // A copy that lost its final newline or gained CRLF still passes; a changed line doesn't.
  const render = await fs.readFile(path.join(scripts, 'render.py'), 'utf8');
  assert.equal(scriptHash(render.replace(/\n/g, '\r\n').trimEnd()), scriptHash(render));
  assert.notEqual(scriptHash(render.replace('import', 'import ')), scriptHash(render));
});

test('the check fails on a server file and a network call', async () => {
  const bad = await fs.mkdtemp(path.join(os.tmpdir(), 'chatgpt-web-bad-'));
  await fs.cp(out, bad, { recursive: true });
  await fs.writeFile(path.join(bad, '.app.json'), '{}');
  await fs.writeFile(path.join(bad, 'skills', 'feima-design', 'scripts', 'fetch.py'), 'import urllib.request\n');
  const problems = checkPlugin(bad).problems.join('\n');
  assert.match(problems, /\.app\.json declares a server/);
  assert.match(problems, /fetch\.py reaches the network/);
});

async function designFolder() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chatgpt-web-design-'));
  const design = path.join(dir, 'poster');
  await fs.mkdir(path.join(design, 'img'), { recursive: true });
  await fs.writeFile(path.join(design, 'tokens.css'), ':root { --bg: #fff8ee; --fg: #1d1a16; }\n');
  // A 1x1 PNG.
  await fs.writeFile(path.join(design, 'img', 'dot.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
  await fs.writeFile(
    path.join(design, 'poster.html'),
    '<!doctype html><html><head><link rel="stylesheet" href="tokens.css"><style>body{margin:0;background:var(--bg);color:var(--fg);font:48px Inter,sans-serif}</style></head><body><h1>Jazz night</h1><img src="img/dot.png" alt=""><img src="https://remote.invalid/x.png" alt="remote"><a href="https://shop.invalid/">Shop</a></body></html>',
  );
  return { dir, design };
}

test('inline.py puts the page\'s own files inside it and lists remote ones', { skip: !python && 'no python3' }, async () => {
  const { design } = await designFolder();
  const code = `import sys, json; sys.path.insert(0, ${JSON.stringify(scripts)}); import inline; html, remote = inline.inline_page(${JSON.stringify(path.join(design, 'poster.html'))}); print(json.dumps({"html": html, "remote": remote}))`;
  const res = JSON.parse(execFileSync('python3', ['-I', '-c', code], { encoding: 'utf8' }));
  assert.match(res.html, /--bg: #fff8ee/);
  assert.match(res.html, /src="data:image\/png;base64,/);
  assert.deepEqual(res.remote, ['https://remote.invalid/x.png'], 'a link is not a file to load');
});

test('bundle.py packs a design and unpacks it with a hash check', { skip: !python && 'no python3' }, async () => {
  const { dir, design } = await designFolder();
  await fs.mkdir(path.join(design, 'exports'), { recursive: true });
  await fs.writeFile(path.join(design, 'exports', 'poster.png'), 'big');
  const packed = JSON.parse(execFileSync('python3', ['-I', path.join(scripts, 'bundle.py'), 'pack', design], { encoding: 'utf8' }));
  assert.equal(packed.status, 'ok');
  const listing = execFileSync('unzip', ['-l', packed.out], { encoding: 'utf8' });
  assert.match(listing, /\.feima\/bundle\.json/);
  assert.doesNotMatch(listing, /exports\//);

  const dest = path.join(dir, 'restored');
  const unpacked = JSON.parse(execFileSync('python3', ['-I', path.join(scripts, 'bundle.py'), 'unpack', packed.out, '--dest', dest], { encoding: 'utf8' }));
  assert.equal(unpacked.status, 'ok');
  assert.equal(await fs.readFile(path.join(unpacked.folder, 'tokens.css'), 'utf8'), await fs.readFile(path.join(design, 'tokens.css'), 'utf8'));

  // Unpacking over a changed file reports a conflict instead of overwriting it.
  await fs.writeFile(path.join(unpacked.folder, 'tokens.css'), ':root{}');
  const again = JSON.parse(execFileSync('python3', ['-I', path.join(scripts, 'bundle.py'), 'unpack', packed.out, '--dest', dest], { encoding: 'utf8' }));
  assert.equal(again.status, 'conflicts');
  assert.equal(await fs.readFile(path.join(unpacked.folder, 'tokens.css'), 'utf8'), ':root{}');
});

test('render.py checks, previews and exports offline', { skip: !playwright && 'no Playwright for Python', timeout: 120_000 }, async (t) => {
  const { design } = await designFolder();
  const page = path.join(design, 'poster.html');
  const run = (...args) => JSON.parse(execFileSync('python3', ['-I', path.join(scripts, 'render.py'), ...args], { encoding: 'utf8' }));
  const check = run('check', page, '--width', '600', '--height', '800');
  if (check.status === 'no-browser') return t.skip(check.message);
  assert.ok(check.findings.some((f) => f.rule === 'blocked-offline'), 'remote image reported');
  await fs.access(path.join(design, '.checks', 'check.png'));
  const png = run('png', page, '--out', path.join(design, 'exports', 'poster.png'), '--width', '600', '--height', '800', '--scale', '1');
  assert.equal(png.status, 'ok');
  const pdf = run('pdf', page, '--out', path.join(design, 'exports', 'poster.pdf'), '--width', '600', '--height', '800');
  assert.equal(pdf.status, 'ok');
  assert.equal((await fs.readFile(path.join(design, 'exports', 'poster.pdf'))).subarray(0, 4).toString(), '%PDF');
  const preview = run('preview', page);
  assert.equal(preview.comments, true);
  const previewHtml = await fs.readFile(path.join(design, 'preview.html'), 'utf8');
  assert.doesNotMatch(previewHtml, /href="tokens\.css"/);
  assert.match(previewHtml, /<html data-feima-page="poster\.html"/);
  assert.match(previewHtml, /feima-toggle/, 'comment layer in the preview');
  assert.doesNotMatch(await fs.readFile(page, 'utf8'), /feima-toggle/, 'never in the design itself');
});
