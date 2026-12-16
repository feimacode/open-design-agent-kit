# pack.mjs

Readable Node script for the feima-design skill. It uses Node's built-in modules only and reaches no network. Before first use, SKILL.md's setup step writes the code below to `~/feima/.tools/pack.mjs` and runs it from there.

````js
#!/usr/bin/env node
// Feima Design serverless: pack a design folder into its own page, so one
// Claude artifact is both what the person sees and the saved copy
// (openspec add-claude-serverless-plugin, artifact-sync).
//
// Node built-ins only. The page gets one
// <script type="application/od-sync+json" id="od-sync"> block holding the
// design's working files, in the same format the local Feima Design kit reads
// (its restore tool), so a design moves between the two.
//
//   node pack.mjs <design-folder> [--entry <name>.html] [--out page.html] [--budget 300000]
//
// The restore budget (default 300 KB) keeps a restore cheap: every packed byte
// passes through the chat twice. exports/ and .checks/ are never packed (the
// sandbox makes them again). Files past the budget are listed by path, size
// and hash under "omitted", and restoring reports them as needs-attachment.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

export const SYNC_BUNDLE_TYPE = 'application/od-sync+json';
export const DEFAULT_BUDGET = 300 * 1024;
const TEXT_EXT = new Set(['.html', '.htm', '.json', '.md', '.css', '.js', '.mjs', '.svg', '.txt', '.csv', '.xml', '.yaml', '.yml']);
const SKIP_DIRS = new Set(['exports', '.checks', 'node_modules', '.git']);
const BLOCK_RE = /<script\b[^>]*\btype\s*=\s*["']?application\/od-sync\+json["']?[^>]*>[\s\S]*?<\/script\s*>/gi;

export function hash(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function listFiles(dir) {
  const out = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (e.name.startsWith('.')) continue;
      const abs = join(d, e.name);
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) walk(abs);
      } else if (e.isFile()) out.push(abs);
    }
  };
  walk(dir);
  return out;
}

function encode(rel, bytes) {
  const isText = TEXT_EXT.has(extname(rel).toLowerCase()) && Buffer.from(bytes.toString('utf8'), 'utf8').equals(bytes);
  return { path: rel, encoding: isText ? 'utf8' : 'base64', bytes: bytes.length, sha256: hash(bytes), content: isText ? bytes.toString('utf8') : bytes.toString('base64') };
}

/** The block's JSON, written so it can't end the script element early. */
export function encodeBlock(bundle) {
  const json = JSON.stringify(bundle).replace(/<\//g, '<\\/').replace(/<!--/g, '\\u003c!--');
  return `<script type="${SYNC_BUNDLE_TYPE}" id="od-sync">${json}</script>`;
}

/** The manifest the local kit expects for an HTML design, when the folder has none. */
export function defaultManifest(entryHtml, name) {
  const title = (entryHtml.match(/<title>([^<]*)<\/title>/i)?.[1] ?? name).trim() || name;
  return { kind: 'html', renderer: 'html', title, exports: ['html', 'standalone', 'site', 'png', 'jpeg', 'pdf', 'svg'] };
}

/** Packs `dir` and returns { page, bundle, omitted }. The entry is the design's page; its manifest is made if missing. */
export function pack(dir, opts = {}) {
  const name = basename(dir.replace(/[\\/]+$/, ''));
  const entryName = opts.entry ?? (existsSync(join(dir, `${name}.html`)) ? `${name}.html` : readdirSync(dir).find((f) => f.endsWith('.html')));
  if (!entryName || !existsSync(join(dir, entryName))) throw new Error(`no HTML page in ${dir}; pass --entry`);
  const budget = Number(opts.budget ?? DEFAULT_BUDGET);
  const entryRel = `${name}/${entryName}`;
  const manifestRel = `${entryRel}.artifact.json`;
  const files = [];
  const omitted = [];
  let used = 0;
  const entryHtml = readFileSync(join(dir, entryName), 'utf8').replace(BLOCK_RE, '');
  const add = (rel, bytes, required) => {
    const file = encode(rel, bytes);
    const cost = file.content.length;
    if (!required && used + cost > budget) {
      omitted.push({ path: rel, bytes: bytes.length, sha256: file.sha256 });
      return;
    }
    used += cost;
    files.push(file);
  };
  // The page and its manifest always go in; the rest by size, text first.
  add(entryRel, Buffer.from(entryHtml, 'utf8'), true);
  const manifestAbs = join(dir, `${entryName}.artifact.json`);
  const manifest = existsSync(manifestAbs) ? readFileSync(manifestAbs) : Buffer.from(JSON.stringify(defaultManifest(entryHtml, name), null, 2) + '\n');
  add(manifestRel, manifest, true);
  const rest = listFiles(dir)
    .map((abs) => ({ abs, rel: `${name}/${relative(dir, abs).split(sep).join('/')}` }))
    .filter((f) => f.rel !== entryRel && f.rel !== manifestRel)
    .sort((a, b) => Number(!TEXT_EXT.has(extname(a.rel))) - Number(!TEXT_EXT.has(extname(b.rel))) || statSync(a.abs).size - statSync(b.abs).size);
  for (const f of rest) add(f.rel, readFileSync(f.abs), false);
  const bundle = { version: 1, entry: entryRel, createdAt: (opts.now ?? new Date()).toISOString(), files, ...(omitted.length ? { omitted } : {}) };
  const block = encodeBlock(bundle);
  const close = entryHtml.toLowerCase().lastIndexOf('</body');
  const page = close >= 0 ? entryHtml.slice(0, close) + block + entryHtml.slice(close) : entryHtml + block;
  return { page, bundle, omitted, packedBytes: used };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [dir, ...rest] = process.argv.slice(2);
  const opts = {};
  for (let i = 0; i < rest.length; i += 2) opts[rest[i].replace(/^--/, '')] = rest[i + 1];
  try {
    if (!dir) throw new Error('usage: pack.mjs <design-folder> [--entry page.html] [--out page.html] [--budget bytes]');
    const { page, bundle, omitted, packedBytes } = pack(dir, opts);
    const out = opts.out ?? join(dir, '.feima', 'artifact.html');
    if (!opts.out) {
      const { mkdirSync } = await import('node:fs');
      mkdirSync(join(dir, '.feima'), { recursive: true });
    }
    writeFileSync(out, page);
    console.log(JSON.stringify({ status: 'ok', page: out, pageBytes: Buffer.byteLength(page), packedBytes, files: bundle.files.map((f) => f.path), omitted }, null, 2));
  } catch (err) {
    console.log(JSON.stringify({ status: 'error', message: err.message }));
    process.exit(1);
  }
}
````
