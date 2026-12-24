#!/usr/bin/env node
// Builds packages/claude-plugin-serverless (openspec add-claude-serverless-plugin):
// the Claude directory plugin with no file-handling server. One skill carries
// readable Node scripts, a small offline set of design systems and examples,
// the craft notes and an index of every design system; the only server it
// declares is the read-only catalogue connector.
//
// Plugins from orgs the directory hasn't verified may hold only Markdown, text,
// JSON, YAML and images (plus LICENSE/README), with non-image files at most
// 500 KiB in all. So the scripts ship as Markdown, one fenced ```js block each
// (SKILL.md writes them out to ~/feima/.tools before first use), design tokens
// as tokens.md with a ```css block, and examples come only from the catalogue.
//
// The build fails when the plugin breaks the directory's limits: a file type
// outside that list, a dotfile with no extension, more than 500 KiB of
// non-image files, more than 512 files, a non-image file of 256 KiB or more,
// a minified script, or a script that reaches the network.
//
//   node scripts/build-serverless-plugin.mjs [--check]
//   (--check: build into a temp folder, check the limits, and fail if the
//   committed packages/claude-plugin-serverless differs from a fresh build)
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SURFACES } from '../packages/content/serverless/scripts/brief.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = join(REPO, 'packages', 'content');
const ASSETS = join(CONTENT, 'assets', 'open-design');
const SOURCE = join(CONTENT, 'serverless');
const HOSTED_PLUGIN = join(REPO, 'packages', 'claude-plugin');
export const CATALOGUE_URL = 'https://open-design.feimacode.com/catalogue/mcp';
/** The catalogue connector's tools, read from CATALOGUE_TOOLS in packages/mcp-server/src/remote.ts. */
export const CATALOGUE_TOOL_NAMES = [
  ...(/CATALOGUE_TOOLS = new Set\(\[([\s\S]*?)\]\)/.exec(readFileSync(join(REPO, 'packages', 'mcp-server', 'src', 'remote.ts'), 'utf8'))?.[1] ?? '').matchAll(/'([a-z_]+)'/g),
].map((m) => m[1]);
if (CATALOGUE_TOOL_NAMES.length === 0) throw new Error('found no CATALOGUE_TOOLS in packages/mcp-server/src/remote.ts');

/** The offline set: used when the catalogue connector is off (openspec decision 4). */
export const OFFLINE_DESIGN_SYSTEMS = ['kami', 'minimal', 'editorial', 'vibrant', 'corporate'];
/** The example to start from for each kind of design; its files come from the catalogue. */
export const STARTER_EXAMPLES = {
  poster: 'magazine-poster',
  'social-post': 'social-carousel',
  slides: 'simple-deck',
  'landing-page': 'saas-landing',
  dashboard: 'dashboard',
  prototype: 'mobile-app',
  document: 'exec-briefing-memo',
};
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico']);
const TEXT_EXT = new Set(['.md', '.txt', '.json', '.yaml', '.yml']);
const PLAIN_NAMES = new Set(['LICENSE', 'README', 'NOTICE', 'CHANGELOG']);
/** The fence around each script's code in scripts/<name>.md; SKILL.md's setup command matches it exactly. */
const FENCE_OPEN = '````js';
const FENCE_CLOSE = '````';

export const LIMITS = { files: 512, fileBytes: 256 * 1024, textBytes: 500 * 1024, totalBytes: 10 * 1024 * 1024, lineChars: 1000 };

/** A script as Markdown: what it is, where SKILL.md writes it, and its code. */
export function scriptAsMarkdown(name, code) {
  return [
    `# ${name}`,
    '',
    `Readable Node script for the feima-design skill. It uses Node's built-in modules only and reaches no network. Before first use, SKILL.md's setup step writes the code below to \`~/feima/.tools/${name}\` and runs it from there.`,
    '',
    FENCE_OPEN,
    code.replace(/\n$/, ''),
    FENCE_CLOSE,
    '',
  ].join('\n');
}

/** What SKILL.md's setup command (awk between the fences) writes out. */
export function scriptFromMarkdown(text) {
  const out = [];
  let on = false;
  for (const line of text.split('\n')) {
    if (line === FENCE_OPEN) { on = true; continue; }
    if (line === FENCE_CLOSE) { on = false; continue; }
    if (on) out.push(line);
  }
  return out.join('\n') + '\n';
}

/** A CSS file as Markdown, read back by brief.mjs (cssFromMarkdown). */
function cssAsMarkdown(title, css) {
  return `# ${title}\n\n\`\`\`css\n${css.trim()}\n\`\`\`\n`;
}

function summaryOf(designMd) {
  // Past the DESIGN.md spec front matter, which shipped files carry (openspec add-catalogue-design-md-tokens).
  const body = designMd.replace(/^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n/, '');
  const line = body.split('\n').map((l) => l.trim()).find((l) => l && !l.startsWith('#') && !l.startsWith('---') && !l.startsWith('>') && !/^[a-z_]+:/i.test(l));
  return (line ?? '').replace(/[*_`]/g, '').slice(0, 180);
}

function designSystemIndex() {
  const dir = join(ASSETS, 'design-systems');
  const systems = readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(dir, e.name, 'DESIGN.md')))
    .map((e) => {
      const manifestPath = join(dir, e.name, 'manifest.json');
      const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
      return {
        id: e.name,
        name: manifest.name ?? e.name,
        category: manifest.category,
        summary: summaryOf(readFileSync(join(dir, e.name, 'DESIGN.md'), 'utf8')),
        bundled: OFFLINE_DESIGN_SYSTEMS.includes(e.name),
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
  return { note: 'Every Feima Design design system. bundled: true ones are in this folder; get the others from the catalogue connector.', systems };
}

function exampleIndex() {
  return {
    note: 'A good example to start from for each kind of design. Get its files with the catalogue connector (get_feima_design_example_files); none are carried in this folder.',
    examples: Object.entries(STARTER_EXAMPLES).map(([surface, id]) => ({ surface, id })),
  };
}

function listAll(dir) {
  const out = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const abs = join(d, e.name);
      if (e.isDirectory()) walk(abs);
      else out.push(abs);
    }
  };
  walk(dir);
  return out;
}

/** Directory limits and script rules; returns problems as strings. */
export function checkPlugin(root) {
  const problems = [];
  const files = listAll(root);
  let total = 0;
  let text = 0;
  if (files.length > LIMITS.files) problems.push(`${files.length} files (the directory holds plugins with more than ${LIMITS.files} for review)`);
  for (const abs of files) {
    const rel = relative(root, abs);
    const size = statSync(abs).size;
    total += size;
    const ext = extname(abs).toLowerCase();
    const base = rel.split(/[\\/]/).pop();
    if (!IMAGE_EXT.has(ext)) text += size;
    if (!IMAGE_EXT.has(ext) && !TEXT_EXT.has(ext) && !PLAIN_NAMES.has(base)) problems.push(`${rel}: only Markdown, text, JSON, YAML and images may ship`);
    if (base.startsWith('.') && !ext) problems.push(`${rel}: no dotfiles without an extension`);
    if (!IMAGE_EXT.has(ext) && size >= LIMITS.fileBytes) problems.push(`${rel} is ${Math.round(size / 1024)} KiB (non-image files must be under 256 KiB)`);
    if (rel.startsWith(join('skills', 'feima-design', 'scripts'))) {
      const code = scriptFromMarkdown(readFileSync(abs, 'utf8'));
      if (code.split('\n').some((l) => l.length > LIMITS.lineChars)) problems.push(`${rel} has a line over ${LIMITS.lineChars} characters (reads as minified)`);
      if (/\bfetch\(|node:https?\b|node:net\b|node:dgram\b|\brequire\(\s*['"]https?['"]/.test(code)) problems.push(`${rel} reaches the network`);
      if (/\bprocess\.env\b/.test(code)) problems.push(`${rel} reads environment variables`);
    }
    if (['package.json', 'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock'].includes(rel.split(/[\\/]/).pop())) problems.push(`${rel}: no package manifests or lockfiles`);
  }
  // The listing is checked as a small plugin: every tool its files name must be
  // one the catalogue connector serves, so no file points at tools that send,
  // publish or delete.
  for (const abs of files) {
    if (IMAGE_EXT.has(extname(abs).toLowerCase())) continue;
    for (const name of readFileSync(abs, 'utf8').match(/\b[a-z]+_feima_design(?:_[a-z_]+)?\b|\bset_active_design_system\b/g) ?? []) {
      if (!CATALOGUE_TOOL_NAMES.includes(name)) problems.push(`${relative(root, abs)} names ${name}, which the catalogue connector doesn't serve`);
    }
  }
  if (text > LIMITS.textBytes) problems.push(`${Math.round(text / 1024)} KiB of non-image files (at most ${LIMITS.textBytes / 1024} KiB)`);
  if (total > LIMITS.totalBytes) problems.push(`${Math.round(total / 1048576)} MB in all (keep under ${LIMITS.totalBytes / 1048576} MB)`);
  return { problems, files: files.length, bytes: total, textBytes: text };
}

export function build(out) {
  rmSync(out, { recursive: true, force: true });
  const skill = join(out, 'skills', 'feima-design');
  mkdirSync(join(out, '.claude-plugin'), { recursive: true });
  const hosted = JSON.parse(readFileSync(join(HOSTED_PLUGIN, '.claude-plugin', 'plugin.json'), 'utf8'));
  const manifest = {
    name: 'feima-design',
    description:
      'Make posters, social posts, slides, landing pages and prototypes in your chat. Claude builds them in its own sandbox from ready-made design systems, checks them, exports PNG and PDF, and saves each design as a private artifact in your Claude account. A read-only catalogue connector serves design systems and examples; it sends, publishes and deletes nothing, and nothing you make is sent to it. No branding or promotion is added to your designs.',
    version: hosted.version,
    author: hosted.author,
    license: hosted.license,
    privacyPolicyUrl: hosted.privacyPolicyUrl,
    keywords: hosted.keywords,
    icon: './assets/icon.png',
  };
  writeFileSync(join(out, '.claude-plugin', 'plugin.json'), JSON.stringify(manifest, null, 2) + '\n');
  writeFileSync(join(out, '.mcp.json'), JSON.stringify({ mcpServers: { 'feima-design-catalogue': { type: 'http', url: CATALOGUE_URL } } }, null, 2) + '\n');
  cpSync(join(HOSTED_PLUGIN, 'assets', 'icon.png'), join(out, 'assets', 'icon.png'));
  cpSync(join(REPO, 'LICENSE'), join(out, 'LICENSE'));
  cpSync(join(SOURCE, 'README.md'), join(out, 'README.md'));
  cpSync(join(SOURCE, 'skills'), join(out, 'skills'), { recursive: true });
  mkdirSync(join(skill, 'scripts'), { recursive: true });
  for (const name of readdirSync(join(SOURCE, 'scripts')).filter((n) => n.endsWith('.mjs')).sort()) {
    const code = readFileSync(join(SOURCE, 'scripts', name), 'utf8');
    if (code.split('\n').includes(FENCE_OPEN) || code.split('\n').includes(FENCE_CLOSE)) throw new Error(`${name} has a line that is a code fence`);
    const md = scriptAsMarkdown(name, code);
    if (scriptFromMarkdown(md) !== code.replace(/\n?$/, '\n')) throw new Error(`${name} doesn't come back out of its Markdown unchanged`);
    writeFileSync(join(skill, 'scripts', name.replace(/\.mjs$/, '.md')), md);
  }
  for (const id of OFFLINE_DESIGN_SYSTEMS) {
    const dir = join(ASSETS, 'design-systems', id);
    mkdirSync(join(skill, 'design-systems', id), { recursive: true });
    cpSync(join(dir, 'DESIGN.md'), join(skill, 'design-systems', id, 'DESIGN.md'));
    for (const [css, md, title] of [['tokens.css', 'tokens.md', 'Tokens'], ['tokens.override.css', 'tokens.override.md', 'Token overrides']]) {
      if (existsSync(join(dir, css))) writeFileSync(join(skill, 'design-systems', id, md), cssAsMarkdown(`${id}: ${title}`, readFileSync(join(dir, css), 'utf8')));
    }
  }
  writeFileSync(join(skill, 'design-systems', 'index.json'), JSON.stringify(designSystemIndex(), null, 1) + '\n');
  mkdirSync(join(skill, 'examples'), { recursive: true });
  writeFileSync(join(skill, 'examples', 'index.json'), JSON.stringify(exampleIndex(), null, 2) + '\n');
  // Only the craft notes brief.mjs uses: the others are written for the kit's
  // own tools, which this plugin doesn't have.
  mkdirSync(join(skill, 'craft'), { recursive: true });
  for (const name of new Set(Object.values(SURFACES).flatMap((s) => s.craft))) {
    cpSync(join(ASSETS, 'craft', `${name}.md`), join(skill, 'craft', `${name}.md`));
  }
  return checkPlugin(out);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const checkOnly = process.argv.includes('--check');
  const out = checkOnly ? mkdtempSync(join(tmpdir(), 'serverless-plugin-')) : join(REPO, 'packages', 'claude-plugin-serverless');
  const result = build(out);
  if (checkOnly) {
    const committed = join(REPO, 'packages', 'claude-plugin-serverless');
    const rel = (root) => (existsSync(root) ? listAll(root).map((f) => relative(root, f)).sort() : []);
    const fresh = rel(out);
    const have = rel(committed);
    const stale = [...new Set([...fresh, ...have])].filter((f) => !fresh.includes(f) || !have.includes(f) || !readFileSync(join(out, f)).equals(readFileSync(join(committed, f))));
    if (stale.length) result.problems.push(`packages/claude-plugin-serverless is out of date (${stale.slice(0, 5).join(', ')}${stale.length > 5 ? '…' : ''}); run node scripts/build-serverless-plugin.mjs`);
    rmSync(out, { recursive: true, force: true });
  }
  if (result.problems.length) {
    console.error(`Serverless plugin breaks the directory limits:\n- ${result.problems.join('\n- ')}`);
    process.exit(1);
  }
  console.log(`${checkOnly ? 'Checked' : 'Built'} packages/claude-plugin-serverless: ${result.files} files, ${Math.round(result.bytes / 1024)} KB (${Math.round(result.textBytes / 1024)} KiB non-image).`);
}
