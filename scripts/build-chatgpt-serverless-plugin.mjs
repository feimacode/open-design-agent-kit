#!/usr/bin/env node
// Builds the ChatGPT web plugin (openspec add-chatgpt-serverless-plugin): a
// plugin with only skills, which ChatGPT on the web accepts as an upload, where
// ChatGPT writes small Python scripts into its own sandbox and makes the design
// there. No MCP server, no app, nothing fetched at run time.
//
// The layout copies the zip ChatGPT itself exports for a plugin: only
// .codex-plugin/plugin.json (naming ./skills/) and the skill folders. Anything
// that declares a server (mcp.json, .mcp.json, .app.json) would make ChatGPT
// mark it Desktop only, so the build fails on one.
//
// Skill files aren't on the sandbox's disk: ChatGPT reads them with its skill
// reader and copies each script into the sandbox itself. A 120 KB file failed
// that copy in the probe, so every script must stay under SCRIPT_BUDGET bytes,
// and SKILL.md lists each one's SHA-256 so a broken copy is caught.
//
//   node scripts/build-chatgpt-serverless-plugin.mjs --out <dir> [--zip <file.zip>] [--version x.y.z]
//   node scripts/build-chatgpt-serverless-plugin.mjs --check   (build into a temp folder and check the limits)
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SURFACES } from '../packages/content/serverless/scripts/brief.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = join(REPO, 'packages', 'content', 'assets', 'open-design');
const SOURCE = join(REPO, 'packages', 'content', 'serverless-chatgpt');
const CLAUDE_RENDER = join(REPO, 'packages', 'content', 'serverless', 'scripts', 'render.mjs');
const ICON = join(REPO, 'packages', 'claude-plugin', 'assets', 'icon.png');
const GALLERY_SITE = JSON.parse(readFileSync(join(REPO, 'packages', 'content', 'local', 'gallery-site.json'), 'utf8')).url;

/** Design systems carried in full: the Claude plugin's offline five plus well-known brands and looks. */
export const BUNDLED_DESIGN_SYSTEMS = ['kami', 'minimal', 'editorial', 'vibrant', 'corporate', 'cafe', 'duolingo', 'notion', 'linear-app', 'stripe', 'apple', 'spotify'];
/** One starter example per kind of design, read for structure (not copied whole). */
export const STARTER_EXAMPLES = {
  poster: 'magazine-poster',
  'social-post': 'social-carousel',
  slides: 'simple-deck',
  'landing-page': 'saas-landing',
  dashboard: 'dashboard',
  prototype: 'mobile-app',
  document: 'exec-briefing-memo',
};
/** Largest script ChatGPT is asked to copy into its sandbox: half of the largest size the copy-budget probe passed (64 KB, three tries each, 18 Dec 2026). */
export const SCRIPT_BUDGET = 32 * 1024;
/** Whole plugin, uncompressed; the upload limit is unknown (task 1.2), Claude's is 30 MB. */
export const TOTAL_BUDGET = 5 * 1024 * 1024;
const SERVER_FILES = new Set(['mcp.json', '.mcp.json', '.app.json', '.codex-mcp.json']);

/** The hash SKILL.md lists and the setup check computes: LF line ends, exactly one final newline. */
export function scriptHash(text) {
  return createHash('sha256').update(text.replace(/\r\n/g, '\n').replace(/\n+$/, '') + '\n').digest('hex');
}

/** The in-page checks, taken from the Claude serverless plugin's render.mjs so both plugins check the same things. */
// The comment layer's one source (openspec add-comments-on-every-route), shared with the local and hosted previews.
const COMMENT_LAYER = join(REPO, 'packages', 'core', 'src', 'preview', 'feedback', 'commentLayer.ts');

export function commentLayer() {
  const m = /export const COMMENT_LAYER_JS = String\.raw`([\s\S]*?)`;/.exec(readFileSync(COMMENT_LAYER, 'utf8'));
  if (!m) throw new Error('found no COMMENT_LAYER_JS in packages/core/src/preview/feedback/commentLayer.ts');
  return m[1];
}

export function pageChecks() {
  const m = /const PAGE_CHECKS = String\.raw`([\s\S]*?)`;/.exec(readFileSync(CLAUDE_RENDER, 'utf8'));
  if (!m) throw new Error('found no PAGE_CHECKS in packages/content/serverless/scripts/render.mjs');
  return `// In-page checks for render.py, from Feima Design's Claude serverless render.mjs.\n${m[1]}\n`;
}

function summaryOf(designMd) {
  // Past the DESIGN.md spec front matter, which shipped files carry (openspec add-catalogue-design-md-tokens).
  const body = designMd.replace(/^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n/, '');
  const line = body.split('\n').map((l) => l.trim()).find((l) => l && !l.startsWith('#') && !l.startsWith('---') && !l.startsWith('>') && !/^[a-z_]+:/i.test(l));
  return (line ?? '').replace(/[*_`|]/g, '').slice(0, 140);
}

function designSystemsIndex() {
  const dir = join(ASSETS, 'design-systems');
  const rows = readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(dir, e.name, 'DESIGN.md')))
    .map((e) => {
      const manifestPath = join(dir, e.name, 'manifest.json');
      const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
      return { id: e.name, name: String(manifest.name ?? e.name).replace(/\|/g, '/'), category: manifest.category ?? '', summary: summaryOf(readFileSync(join(dir, e.name, 'DESIGN.md'), 'utf8')) };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
  const bundled = rows.filter((r) => BUNDLED_DESIGN_SYSTEMS.includes(r.id));
  const line = (r) => `| \`${r.id}\` | ${r.name} | ${r.category} | ${r.summary} | ${GALLERY_SITE}design-systems/${r.id}/ |`;
  return [
    '# Design systems',
    '',
    `Every Feima Design design system. The ${bundled.length} under **Bundled** are in this skill (\`design-systems/<id>/\`) and can be used here. The others can be seen in the gallery; to use one here, the person downloads its DESIGN.md and tokens.css from its gallery page and attaches them.`,
    '',
    `Compare two to four side by side: ${GALLERY_SITE}design-systems/compare/#ids=<id>,<id>`,
    '',
    '## Bundled',
    '',
    '| id | name | category | summary | gallery |',
    '|---|---|---|---|---|',
    ...bundled.map(line),
    '',
    '## All others (gallery only)',
    '',
    '| id | name | category | summary | gallery |',
    '|---|---|---|---|---|',
    ...rows.filter((r) => !BUNDLED_DESIGN_SYSTEMS.includes(r.id)).map(line),
    '',
  ].join('\n');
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

/** The plugin's limits; returns problems as strings. */
export function checkPlugin(root) {
  const problems = [];
  const files = listAll(root);
  let total = 0;
  for (const abs of files) {
    const rel = relative(root, abs);
    const base = rel.split(/[\\/]/).pop();
    total += statSync(abs).size;
    if (SERVER_FILES.has(base)) problems.push(`${rel} declares a server or app: ChatGPT would mark the plugin Desktop only`);
    if (rel.split(/[\\/]/).includes('scripts')) {
      const size = statSync(abs).size;
      if (size > SCRIPT_BUDGET) problems.push(`${rel} is ${size} bytes; scripts must stay under ${SCRIPT_BUDGET} so ChatGPT can copy them into its sandbox`);
      const code = readFileSync(abs, 'utf8');
      if (/\burllib\.request\b|\bimport (?:requests|socket|httpx|aiohttp)\b|\bhttp\.client\b|\bfetch\(|XMLHttpRequest/.test(code)) problems.push(`${rel} reaches the network`);
      if (code.split('\n').some((l) => l.length > 1000)) problems.push(`${rel} has a line over 1000 characters (reads as minified)`);
    }
  }
  const manifest = join(root, '.codex-plugin', 'plugin.json');
  if (!existsSync(manifest)) problems.push('no .codex-plugin/plugin.json');
  else if (JSON.parse(readFileSync(manifest, 'utf8')).skills !== './skills/') problems.push('.codex-plugin/plugin.json must name "./skills/"');
  if (total > TOTAL_BUDGET) problems.push(`${Math.round(total / 1024)} KB in all (keep under ${TOTAL_BUDGET / 1024} KB)`);
  const skill = readFileSync(join(root, 'skills', 'feima-design', 'SKILL.md'), 'utf8');
  if (/\{\{[A-Z_]+\}\}/.test(skill)) problems.push('SKILL.md still has a {{placeholder}}');
  return { problems, files: files.length, bytes: total };
}

export function build(out, version) {
  rmSync(out, { recursive: true, force: true });
  const skill = join(out, 'skills', 'feima-design');
  mkdirSync(join(out, '.codex-plugin'), { recursive: true });
  mkdirSync(join(skill, 'scripts'), { recursive: true });

  // Scripts: the Python sources plus the shared in-page checks.
  const scripts = {};
  for (const name of readdirSync(join(SOURCE, 'scripts')).filter((n) => n.endsWith('.py') || n.endsWith('.js')).sort()) scripts[name] = readFileSync(join(SOURCE, 'scripts', name), 'utf8');
  scripts['page_checks.js'] = pageChecks();
  scripts['comments.js'] = commentLayer();
  for (const [name, text] of Object.entries(scripts)) writeFileSync(join(skill, 'scripts', name), text);
  const hashes = Object.fromEntries(Object.entries(scripts).map(([name, text]) => [name, scriptHash(text)]));
  const purpose = { 'inline.py': 'puts a page\'s own files inside it (used by render.py)', 'render.py': 'check, preview, PNG and PDF', 'deck.py': 'PowerPoint from slide pictures', 'bundle.py': 'pack the design as a zip, unpack it in a new chat', 'page_checks.js': 'the in-page checks render.py runs', 'comments.js': 'the comment layer render.py adds to preview.html' };
  const scriptsTable = ['| File | What it does |', '|---|---|', ...Object.keys(scripts).map((n) => `| \`${n}\` | ${purpose[n] ?? ''} |`)].join('\n');
  const surfacesTable = ['| Kind | What | Size (px) | Craft notes |', '|---|---|---|---|', ...Object.entries(SURFACES).map(([id, s]) => `| \`${id}\` | ${s.label} | ${s.size} | ${s.craft.map((c) => `\`${c}\``).join(', ')} |`)].join('\n');
  const skillMd = readFileSync(join(SOURCE, 'skills', 'feima-design', 'SKILL.md'), 'utf8')
    .replace('{{HASHES_DICT}}', JSON.stringify(hashes, null, 4).replace(/\n}$/, ',\n}').replace(/,\n}$/, '\n}'))
    .replace('{{SCRIPTS_TABLE}}', scriptsTable)
    .replace('{{SURFACES_TABLE}}', surfacesTable);
  writeFileSync(join(skill, 'SKILL.md'), skillMd);

  // Craft notes the kinds of design use.
  mkdirSync(join(skill, 'craft'), { recursive: true });
  for (const name of new Set(Object.values(SURFACES).flatMap((s) => s.craft))) cpSync(join(ASSETS, 'craft', `${name}.md`), join(skill, 'craft', `${name}.md`));

  // Design systems: the index of all, and the bundled ones in full (overrides appended to tokens.css).
  mkdirSync(join(skill, 'design-systems'), { recursive: true });
  writeFileSync(join(skill, 'design-systems', 'index.md'), designSystemsIndex());
  for (const id of BUNDLED_DESIGN_SYSTEMS) {
    const from = join(ASSETS, 'design-systems', id);
    if (!existsSync(join(from, 'DESIGN.md'))) throw new Error(`no bundled design system "${id}"`);
    mkdirSync(join(skill, 'design-systems', id), { recursive: true });
    cpSync(join(from, 'DESIGN.md'), join(skill, 'design-systems', id, 'DESIGN.md'));
    const css = ['tokens.css', 'tokens.override.css'].filter((f) => existsSync(join(from, f))).map((f) => readFileSync(join(from, f), 'utf8').trim());
    if (css.length) writeFileSync(join(skill, 'design-systems', id, 'tokens.css'), css.join('\n\n') + '\n');
  }

  // Starter examples, read for structure.
  const exampleRows = [];
  for (const [surface, id] of Object.entries(STARTER_EXAMPLES)) {
    const from = join(ASSETS, 'examples', id);
    if (!existsSync(join(from, 'example.html'))) throw new Error(`no starter example "${id}"`);
    mkdirSync(join(skill, 'examples', id), { recursive: true });
    cpSync(join(from, 'example.html'), join(skill, 'examples', id, 'example.html'));
    if (existsSync(join(from, 'assets'))) cpSync(join(from, 'assets'), join(skill, 'examples', id, 'assets'), { recursive: true });
    exampleRows.push(`| \`${surface}\` | \`examples/${id}/example.html\` | ${GALLERY_SITE}examples/${id}/ |`);
  }
  writeFileSync(
    join(skill, 'examples', 'index.md'),
    ['# Starter examples', '', 'One finished example per kind of design. Read it for structure and proportions, then write the new design fresh in the chosen design system. More examples are in the gallery.', '', '| Kind | File | Gallery |', '|---|---|---|', ...exampleRows, ''].join('\n'),
  );

  // Manifest, in the layout ChatGPT exports for a plugin.
  const manifest = {
    name: 'feima-design',
    version,
    description: 'Make posters, social posts, slides, landing pages and more in ChatGPT, from ready-made design systems, checked and exported to PNG, PDF and PowerPoint in ChatGPT\'s own sandbox.',
    author: { name: 'Feng Xu', url: 'https://github.com/feimacode' },
    homepage: 'https://github.com/feimacode/open-design-agent-kit',
    license: 'MIT',
    skills: './skills/',
    interface: {
      displayName: 'Feima Design',
      shortDescription: 'Posters, decks, pages, posts',
      longDescription:
        'Feima Design gives ChatGPT design recipes, ready-made design systems and starter examples. Ask for a poster, a pitch deck, a landing page or an Instagram carousel: ChatGPT builds it as a real page in one consistent style in its own sandbox, checks it in a browser, shows a preview and exports PNG, PDF or PowerPoint. Nothing is sent anywhere. Each design is kept as a zip you can attach in a new chat.',
      developerName: 'Feng Xu',
      category: 'Creativity',
      capabilities: [],
      websiteURL: 'https://github.com/feimacode/open-design-agent-kit',
      privacyPolicyURL: 'https://github.com/feimacode/open-design-agent-kit/blob/main/docs/legal/privacy.md',
      termsOfServiceURL: 'https://github.com/feimacode/open-design-agent-kit/blob/main/docs/legal/terms.md',
      defaultPrompt: ['Make a poster for our café\'s Saturday jazz night', 'Design a 5-slide pitch deck for a dog-walking app', 'Design an Instagram carousel announcing our spring sale'],
      brandColor: '#FF5A1F',
      composerIcon: './assets/icon.png',
      logo: './assets/icon.png',
    },
  };
  writeFileSync(join(out, '.codex-plugin', 'plugin.json'), JSON.stringify(manifest, null, 2) + '\n');
  cpSync(ICON, join(out, 'assets', 'icon.png'));
  cpSync(join(REPO, 'LICENSE'), join(out, 'LICENSE'));
  return checkPlugin(out);
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--check') opts.check = true;
    else opts[argv[i].replace(/^--/, '')] = argv[++i];
  }
  return opts;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const opts = parseArgs(process.argv.slice(2));
  const version = opts.version ?? JSON.parse(readFileSync(join(REPO, 'packages', 'mcp-server', 'package.json'), 'utf8')).version;
  const out = opts.check || !opts.out ? mkdtempSync(join(tmpdir(), 'chatgpt-web-plugin-')) : resolve(opts.out);
  const result = build(out, version);
  if (result.problems.length) {
    console.error(`ChatGPT web plugin breaks its limits:\n- ${result.problems.join('\n- ')}`);
    process.exit(1);
  }
  if (opts.zip) {
    const zip = resolve(opts.zip);
    rmSync(zip, { force: true });
    mkdirSync(dirname(zip), { recursive: true });
    execFileSync('zip', ['-qr', '-X', zip, '.'], { cwd: out });
  }
  if (opts.check || !opts.out) rmSync(out, { recursive: true, force: true });
  console.log(`${opts.check ? 'Checked' : 'Built'} the ChatGPT web plugin ${version}: ${result.files} files, ${Math.round(result.bytes / 1024)} KB${opts.zip ? ` -> ${opts.zip}` : ''}.`);
}
