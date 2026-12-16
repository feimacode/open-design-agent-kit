# unpack.mjs

Readable Node script for the feima-design skill. It uses Node's built-in modules only and reaches no network. Before first use, SKILL.md's setup step writes the code below to `~/feima/.tools/unpack.mjs` and runs it from there.

````js
#!/usr/bin/env node
// Feima Design serverless: restore a design folder from its Claude artifact
// page (openspec add-claude-serverless-plugin, artifact-sync).
//
// Node built-ins only. Give it the page as one file, or as several part files
// in order (the artifact read tool serves a long page in parts): they are
// joined before reading. Every file is checked against its hash before
// anything is written.
//
//   node unpack.mjs <page.html | part1 part2 ...> [--dest <folder>] [--overwrite]
//
// Files land in <dest>/<design>/ (default dest: the current folder). The JSON
// report lists written files, files edited outside the kit (sha256 null),
// files already there and different (kept unless --overwrite), and files the
// pack left out (needs-attachment: ask the person to attach them again).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const BLOCK_RE = /<script\b[^>]*\btype\s*=\s*["']?application\/od-sync\+json["']?[^>]*>([\s\S]*?)<\/script\s*>/gi;

function hash(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function unsafe(p) {
  if (typeof p !== 'string' || !p) return 'is empty';
  if (p.includes('\0')) return 'contains a NUL character';
  if (p.startsWith('/') || p.startsWith('\\') || /^[a-zA-Z]:/.test(p) || isAbsolute(p)) return 'is absolute';
  if (p.split(/[\\/]/).includes('..')) return 'contains ".."';
  return undefined;
}

/** Reads and checks the bundle in a page; throws with the reason when it can't be trusted. */
export function readBundle(html) {
  const blocks = [...html.matchAll(BLOCK_RE)];
  if (blocks.length === 0) throw new Error('the page has no Feima Design files (no od-sync block); it holds only the preview');
  if (blocks.length > 1) throw new Error('the page has more than one od-sync block');
  let bundle;
  try {
    bundle = JSON.parse(blocks[0][1]);
  } catch {
    throw new Error('the od-sync block is cut off or damaged; if the page was read in parts, pass every part in order');
  }
  if (bundle.version !== 1) throw new Error(`unknown bundle version ${bundle.version}`);
  const files = [];
  for (const f of bundle.files ?? []) {
    const problem = unsafe(f.path);
    if (problem) throw new Error(`file path "${f.path}" ${problem}`);
    const data = f.encoding === 'base64' ? Buffer.from(f.content, 'base64') : Buffer.from(f.content, 'utf8');
    if (f.sha256 !== null && hash(data) !== String(f.sha256).toLowerCase()) throw new Error(`${f.path} doesn't match its hash: the bundle is damaged`);
    files.push({ path: f.path, data, edited: f.sha256 === null });
  }
  for (const o of bundle.omitted ?? []) {
    const problem = unsafe(o.path);
    if (problem) throw new Error(`omitted path "${o.path}" ${problem}`);
  }
  return { entry: bundle.entry, createdAt: bundle.createdAt, files, omitted: bundle.omitted ?? [] };
}

export function unpack(html, opts = {}) {
  const dest = resolve(opts.dest ?? '.');
  const bundle = readBundle(html);
  const report = { status: 'ok', entry: bundle.entry, folder: join(dest, bundle.entry.split('/')[0]), written: [], unchanged: [], editedOutsideKit: [], conflicts: [], needsAttachment: [] };
  for (const f of bundle.files) {
    const abs = join(dest, f.path);
    if (!abs.startsWith(dest)) throw new Error(`${f.path} leaves the destination`);
    if (existsSync(abs)) {
      const here = readFileSync(abs);
      if (here.equals(f.data)) {
        report.unchanged.push(f.path);
        continue;
      }
      if (!opts.overwrite) {
        report.conflicts.push(f.path);
        continue;
      }
    }
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, f.data);
    report.written.push(f.path);
    if (f.edited) report.editedOutsideKit.push(f.path);
  }
  for (const o of bundle.omitted) {
    const abs = join(dest, o.path);
    if (!existsSync(abs) || hash(readFileSync(abs)) !== o.sha256) report.needsAttachment.push({ path: o.path, bytes: o.bytes });
  }
  if (report.conflicts.length) report.status = 'conflicts';
  else if (report.needsAttachment.length) report.status = 'needs-attachment';
  return report;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const opts = { overwrite: args.includes('--overwrite') };
  const parts = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--overwrite') continue;
    if (args[i] === '--dest') opts.dest = args[++i];
    else parts.push(args[i]);
  }
  try {
    if (!parts.length) throw new Error('usage: unpack.mjs <page.html | part1 part2 ...> [--dest folder] [--overwrite]');
    const html = parts.map((p) => readFileSync(p, 'utf8')).join('');
    console.log(JSON.stringify(unpack(html, opts), null, 2));
  } catch (err) {
    console.log(JSON.stringify({ status: 'error', message: err.message }));
    process.exit(1);
  }
}
````
