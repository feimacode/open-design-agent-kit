#!/usr/bin/env node
// Builds local/icons/lucide.json from an unpacked lucide-static package
// (openspec add-logo-and-icon-designs): `npm pack lucide-static@<version>`,
// unpack, then `node scripts/build-icon-set.mjs <path/to/package>`.
// One entry per icon: [inner SVG markup on the 24 grid, search tags]. The
// root attributes (stroke width, cap, join) are left out: get_feima_design_icons
// sets them from the design system. ISC licence: local/notices/LICENSE-lucide.txt.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = process.argv[2];
if (!src) {
  console.error('Usage: node scripts/build-icon-set.mjs <unpacked lucide-static package>');
  process.exit(1);
}
const pkg = JSON.parse(await fs.readFile(path.join(src, 'package.json'), 'utf8'));
const nodes = JSON.parse(await fs.readFile(path.join(src, 'icon-nodes.json'), 'utf8'));
const tags = JSON.parse(await fs.readFile(path.join(src, 'tags.json'), 'utf8'));
const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const icons = {};
for (const name of Object.keys(nodes).sort()) {
  const inner = nodes[name].map(([tag, attrs]) => `<${tag}${Object.entries(attrs).filter(([k]) => k !== 'key').map(([k, v]) => ` ${k}="${esc(v)}"`).join('')}/>`).join('');
  icons[name] = [inner, (tags[name] ?? []).slice(0, 16).join(',')];
}
const out = { set: 'lucide', version: pkg.version, license: 'ISC', source: 'https://lucide.dev', grid: 24, icons };
const target = path.join(here, '..', 'local', 'icons', 'lucide.json');
await fs.mkdir(path.dirname(target), { recursive: true });
await fs.writeFile(target, JSON.stringify(out).replace(/\],"/g, '],\n"') + '\n');
await fs.copyFile(path.join(src, 'LICENSE'), path.join(here, '..', 'local', 'notices', 'LICENSE-lucide.txt'));
console.log(`Wrote ${Object.keys(icons).length} icons (lucide ${pkg.version}) to ${path.relative(process.cwd(), target)}`);
