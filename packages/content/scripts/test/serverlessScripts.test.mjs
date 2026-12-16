// The serverless Claude plugin's scripts (openspec add-claude-serverless-plugin),
// run as the plugin runs them: Node built-ins only, no node_modules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pack } from '../../serverless/scripts/pack.mjs';
import { unpack, readBundle } from '../../serverless/scripts/unpack.mjs';
import { recommend, run as dsRun } from '../../serverless/scripts/design-systems.mjs';
import { buildBrief } from '../../serverless/scripts/brief.mjs';
import { findBrowser, run as render } from '../../serverless/scripts/render.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPTS = join(HERE, '..', '..', 'serverless', 'scripts');

function designFolder() {
  const root = mkdtempSync(join(tmpdir(), 'feima-sl-'));
  const dir = join(root, 'seed-swap');
  mkdirSync(join(dir, 'exports'), { recursive: true });
  mkdirSync(join(dir, '.checks'), { recursive: true });
  writeFileSync(join(dir, 'seed-swap.html'), '<!doctype html><html><head><title>Seed swap</title></head><body><h1>Seed swap</h1></body></html>');
  writeFileSync(join(dir, 'style.css'), 'h1{color:#123}');
  writeFileSync(join(dir, 'photo.jpg'), Buffer.alloc(400 * 1024, 7));
  writeFileSync(join(dir, 'exports', 'seed-swap.pdf'), 'pdf');
  writeFileSync(join(dir, '.checks', 'check.png'), 'png');
  return { root, dir };
}

test('pack keeps the page, manifest and small files, leaves out exports, checks and what is over the budget', () => {
  const { root, dir } = designFolder();
  try {
    const { page, bundle, omitted } = pack(dir, { now: new Date('2026-12-15T00:00:00Z') });
    assert.equal(bundle.entry, 'seed-swap/seed-swap.html');
    assert.deepEqual(bundle.files.map((f) => f.path).sort(), ['seed-swap/seed-swap.html', 'seed-swap/seed-swap.html.artifact.json', 'seed-swap/style.css']);
    assert.deepEqual(omitted.map((o) => o.path), ['seed-swap/photo.jpg']);
    assert.match(page, /<h1>Seed swap<\/h1><script type="application\/od-sync\+json" id="od-sync">/);
    assert.ok(!page.includes('seed-swap/exports/') && !page.includes('.checks/'), 'no exports or checks');
    // Packing the packed page again doesn't nest blocks.
    writeFileSync(join(dir, 'seed-swap.html'), page);
    assert.equal(pack(dir).page.match(/od-sync\+json/g).length, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('unpack restores from a page read in parts, checks hashes, and asks for left-out files', () => {
  const { root, dir } = designFolder();
  try {
    const { page } = pack(dir);
    const dest = mkdtempSync(join(tmpdir(), 'feima-sl-dest-'));
    const mid = Math.floor(page.length / 2);
    const parts = [page.slice(0, mid), page.slice(mid)].map((text, i) => {
      const p = join(dest, `part-${i + 1}.html`);
      writeFileSync(p, text);
      return p;
    });
    const out = JSON.parse(execFileSync(process.execPath, [join(SCRIPTS, 'unpack.mjs'), ...parts, '--dest', dest], { encoding: 'utf8' }));
    assert.equal(out.status, 'needs-attachment');
    assert.deepEqual(out.needsAttachment.map((n) => n.path), ['seed-swap/photo.jpg']);
    assert.equal(readFileSync(join(dest, 'seed-swap', 'style.css'), 'utf8'), 'h1{color:#123}');
    assert.throws(() => readBundle(page.slice(0, mid)), /cut off|no Feima Design files/);
    const damaged = page.replace('h1{color:#123}', 'h1{color:#999}');
    assert.throws(() => readBundle(damaged), /doesn't match its hash/);
    writeFileSync(join(dest, 'seed-swap', 'style.css'), 'changed');
    assert.equal(unpack(page, { dest }).status, 'conflicts');
    assert.equal(unpack(page, { dest, overwrite: true }).conflicts.length, 0);
    rmSync(dest, { recursive: true, force: true });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('design systems and briefs come from the files beside the scripts', () => {
  const root = mkdtempSync(join(tmpdir(), 'feima-sl-ds-'));
  try {
    mkdirSync(join(root, 'kami'));
    writeFileSync(join(root, 'kami', 'DESIGN.md'), '# Kami\nWarm paper editorial.');
    writeFileSync(join(root, 'kami', 'tokens.css'), ':root{--paper:#f5efe4}');
    writeFileSync(join(root, 'index.json'), JSON.stringify({ systems: [
      { id: 'kami', name: 'Kami', category: 'Editorial & Print', summary: 'Warm paper editorial', bundled: true },
      { id: 'neon', name: 'Neon', category: 'Bold', summary: 'Glowing night club', bundled: false },
    ] }));
    assert.equal(recommend(JSON.parse(readFileSync(join(root, 'index.json'), 'utf8')), 'warm editorial poster')[0].id, 'kami');
    assert.equal(dsRun(['show', 'neon'], root).status, 'not-bundled');
    assert.equal(dsRun(['show', 'kami'], root).files.length, 2);
    const brief = buildBrief({ surface: 'poster', request: 'Seed swap Saturday', 'design-system': join(root, 'kami') });
    assert.match(brief, /Request: Seed swap Saturday/);
    assert.match(brief, /--paper:#f5efe4/);
    assert.match(brief, /Size: 1240x1754/);
    assert.throws(() => buildBrief({ surface: 'billboard', request: 'x', 'design-system': join(root, 'kami') }), /unknown surface/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('tokens carried as Markdown and a skill folder passed with --skill work like tokens.css beside the scripts', () => {
  const skill = mkdtempSync(join(tmpdir(), 'feima-sl-skill-'));
  try {
    mkdirSync(join(skill, 'design-systems', 'kami'), { recursive: true });
    mkdirSync(join(skill, 'craft'));
    writeFileSync(join(skill, 'design-systems', 'kami', 'DESIGN.md'), '# Kami\nWarm paper editorial.');
    writeFileSync(join(skill, 'design-systems', 'kami', 'tokens.md'), '# kami: Tokens\n\n```css\n:root{--paper:#f5efe4}\n```\n');
    writeFileSync(join(skill, 'craft', 'color.md'), '# Colour craft marker');
    writeFileSync(join(skill, 'design-systems', 'index.json'), JSON.stringify({ systems: [{ id: 'kami', name: 'Kami', summary: 'Warm', bundled: true }] }));
    const brief = buildBrief({ skill, surface: 'poster', request: 'Seed swap', 'design-system': 'kami' });
    assert.match(brief, /--paper:#f5efe4/);
    assert.match(brief, /Colour craft marker/);
    const out = JSON.parse(execFileSync(process.execPath, [join(SCRIPTS, 'design-systems.mjs'), 'show', 'kami', '--skill', skill], { encoding: 'utf8' }));
    assert.equal(out.status, 'ok');
  } finally {
    rmSync(skill, { recursive: true, force: true });
  }
});

test('scripts reach no network and stay readable', () => {
  for (const name of ['render.mjs', 'pack.mjs', 'unpack.mjs', 'brief.mjs', 'design-systems.mjs']) {
    const text = readFileSync(join(SCRIPTS, name), 'utf8');
    assert.ok(!/\bfetch\(|node:https?\b|node:net\b/.test(text), `${name} reaches the network`);
    assert.ok(text.split('\n').every((l) => l.length <= 1000), `${name} has a minified line`);
    assert.ok(!/from ['"](?!node:|\.)/.test(text), `${name} imports a package`);
    assert.ok(!/\bprocess\.env\b/.test(text), `${name} reads environment variables`);
  }
});

test('render checks and exports with a browser already present, or says there is none', { skip: (!findBrowser() && 'no browser here') || (typeof globalThis.WebSocket !== 'function' && 'Node without a built-in WebSocket') }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'feima-sl-render-'));
  try {
    const page = join(root, 'p.html');
    writeFileSync(page, '<!doctype html><title>T</title><style>body{margin:0;font-family:"Zorblax Display",sans-serif}.l{color:#ccc}</style><h1 class="l">Faint</h1><button style="width:10px;height:10px">x</button>');
    const check = await render({ command: 'check', file: page, width: '600', height: '400' });
    const rules = check.findings.map((f) => f.rule);
    for (const rule of ['font-missing', 'contrast', 'tap-target']) assert.ok(rules.includes(rule), `${rule} in ${rules}`);
    assert.ok(existsSync(check.screenshot));
    const png = await render({ command: 'png', file: page, out: join(root, 'p.png'), width: '600', height: '400' });
    assert.equal(readFileSync(png.out).subarray(1, 4).toString(), 'PNG');
    const pdf = await render({ command: 'pdf', file: page, out: join(root, 'p.pdf') });
    assert.equal(readFileSync(pdf.out).subarray(0, 4).toString(), '%PDF');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
