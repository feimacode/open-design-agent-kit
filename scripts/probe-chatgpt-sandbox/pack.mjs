#!/usr/bin/env node
// Builds the ChatGPT sandbox probe plugins (openspec add-chatgpt-serverless-plugin
// tasks 1.1 and 1.4) as zips to upload under Plugins in ChatGPT on the web.
// Generated test files (the render probe's 120 KB big.md, the copy probe's
// 8 to 64 KB scripts) are written here rather than kept in git.
//
//   node scripts/probe-chatgpt-sandbox/pack.mjs [out dir]   (default: dist/probe-chatgpt-sandbox)
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(process.argv[2] ?? join(HERE, '..', '..', 'dist', 'probe-chatgpt-sandbox'));
const WORDS = ['token', 'colour', 'type', 'spacing', 'radius', 'accent', 'surface', 'heading', 'body', 'caption', 'card', 'button', 'grid', 'scale', 'contrast'];

// A small deterministic generator, so every build has the same files.
function words(seed, n) {
  let x = seed;
  const out = [];
  for (let i = 0; i < n; i++) {
    x = (x * 1103515245 + 12345) % 2147483648;
    out.push(WORDS[x % WORDS.length]);
  }
  return out.join(' ');
}

function bigMd() {
  const lines = ['# Big test file (about 120 KB)'];
  for (let i = 1; lines.join('\n').length < 120_000; i++) lines.push(`${String(i).padStart(5, '0')} ${words(i, 14)}`);
  lines.push('END-OF-BIG-FILE marker 7f3a');
  return lines.join('\n') + '\n';
}

// Plain Python that looks like the plugin's scripts: a table of tokens and small functions.
function copyScript(bytes) {
  const body = ['"""Copy budget probe file. Not meant to run for a result; it only has to arrive byte-exact."""', 'import json', '', 'TOKENS = {'];
  for (let i = 1; body.join('\n').length < bytes - 400; i++) body.push(`    "t${String(i).padStart(4, '0')}": "${words(i * 7, 5)}",`);
  body.push('}', '', '', 'def main():', '    print(json.dumps({"tokens": len(TOKENS)}))', '', '', 'if __name__ == "__main__":', '    main()');
  const text = body.join('\n') + '\n';
  return `# sha256 ${createHash('sha256').update(text).digest('hex')}\n${text}`;
}

mkdirSync(OUT, { recursive: true });
const work = mkdtempSync(join(tmpdir(), 'probe-chatgpt-sandbox-'));
const plugins = {
  'sandbox-probe': () => {},
  'render-probe': (dir) => writeFileSync(join(dir, 'skills', 'feima-render-probe', 'assets', 'big.md'), bigMd()),
  'comment-probe': () => {},
  'copy-budget-probe': (dir) => {
    const assets = join(dir, 'skills', 'feima-copy-budget-probe', 'assets');
    mkdirSync(assets, { recursive: true });
    for (const kb of [8, 16, 32, 64]) writeFileSync(join(assets, `copy-${kb}k.py`), copyScript(kb * 1024));
  },
};
for (const [name, extra] of Object.entries(plugins)) {
  const dir = join(work, name);
  cpSync(join(HERE, name), dir, { recursive: true });
  extra(dir);
  const zip = join(OUT, `feima-${name}.zip`);
  rmSync(zip, { force: true });
  execFileSync('zip', ['-qr', '-X', zip, '.'], { cwd: dir });
  console.log(`wrote ${zip}`);
}
rmSync(work, { recursive: true, force: true });
