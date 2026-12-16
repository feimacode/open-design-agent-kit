# brief.mjs

Readable Node script for the feima-design skill. It uses Node's built-in modules only and reaches no network. Before first use, SKILL.md's setup step writes the code below to `~/feima/.tools/brief.mjs` and runs it from there.

````js
#!/usr/bin/env node
// Feima Design serverless: write the brief for one design from the request,
// the design system and the craft notes this plugin carries
// (openspec add-claude-serverless-plugin).
//
// Node built-ins only; reads craft/ and design-systems/ in the skill folder
// (--skill, default: the folder above this script), or a design system folder
// you name (one fetched from the catalogue).
//
//   node brief.mjs --skill <skill folder> --surface poster --request "Seed swap, Sat 10am" \
//     --design-system kami [--size 1080x1350] [--answers '{"tone":"warm"}'] --out brief.md
//
// --design-system takes a bundled id or a folder holding DESIGN.md and its
// tokens (tokens.css, or tokens.md with the CSS in a fenced block).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

/** What each kind of design is, its default size, and the craft notes that apply. */
export const SURFACES = {
  poster: { label: 'Poster or flyer', size: '1240x1754', craft: ['typography', 'color', 'anti-ai-slop', 'accessibility-baseline'] },
  'social-post': { label: 'Social post', size: '1080x1350', craft: ['typography', 'color', 'anti-ai-slop'] },
  slides: { label: 'Slide deck (one section per 1920x1080 slide)', size: '1920x1080', craft: ['typography-hierarchy', 'color', 'anti-ai-slop'] },
  'landing-page': { label: 'Landing page (responsive)', size: '1280x800', craft: ['typography-hierarchy', 'color', 'ux-writing', 'accessibility-baseline', 'anti-ai-slop'] },
  dashboard: { label: 'Dashboard', size: '1440x900', craft: ['dashboard-layout', 'color', 'typography-hierarchy', 'accessibility-baseline'] },
  prototype: { label: 'Clickable prototype', size: '390x844', craft: ['product-ui', 'action-states', 'state-coverage', 'laws-of-ux', 'accessibility-baseline'] },
  document: { label: 'Document (A4 pages)', size: '794x1123', craft: ['typography-hierarchy-editorial', 'typography', 'color'] },
};

/** The CSS inside a Markdown file's first ```css block (how the plugin carries tokens). */
export function cssFromMarkdown(text) {
  return /```css\n([\s\S]*?)```/.exec(text)?.[1].trim() ?? '';
}

function designSystemFiles(ref, skill) {
  const dir = existsSync(join(ref, 'DESIGN.md')) ? ref : join(skill, 'design-systems', ref);
  if (!existsSync(join(dir, 'DESIGN.md'))) throw new Error(`no design system "${ref}" here: pass a bundled id or a folder with DESIGN.md (fetch others with get_feima_design_design_system_files)`);
  const read = (f) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8').trim() : '');
  const tokens = read('tokens.css') || cssFromMarkdown(read('tokens.md'));
  const override = read('tokens.override.css') || cssFromMarkdown(read('tokens.override.md'));
  return { dir, design: read('DESIGN.md'), tokens: [tokens, override].filter(Boolean).join('\n\n') };
}

export function buildBrief(opts) {
  const surface = SURFACES[opts.surface];
  if (!surface) throw new Error(`unknown surface "${opts.surface}"; one of ${Object.keys(SURFACES).join(', ')}`);
  if (!opts.request) throw new Error('pass --request: what the person asked for');
  const skill = opts.skill ?? join(HERE, '..');
  const ds = designSystemFiles(opts['design-system'] ?? opts.designSystem ?? '', skill);
  const answers = opts.answers ? (typeof opts.answers === 'string' ? JSON.parse(opts.answers) : opts.answers) : {};
  const craft = surface.craft
    .map((name) => join(skill, 'craft', `${name}.md`))
    .filter((p) => existsSync(p))
    .map((p) => readFileSync(p, 'utf8').trim());
  const size = opts.size ?? surface.size;
  return [
    `# Brief: ${surface.label}`,
    '',
    `Request: ${opts.request}`,
    `Size: ${size} px (the page's own width and height; no scrollbars, nothing outside the frame).`,
    ...(Object.keys(answers).length ? ['Answers:', ...Object.entries(answers).map(([k, v]) => `- ${k}: ${v}`)] : []),
    '',
    'Write one self-contained HTML file: inline the CSS, set the design system tokens below as CSS variables and use them, use real words from the request (no lorem ipsum), and link no web fonts the sandbox cannot load (use the design system font stack; embed a font file only when it must match).',
    '',
    '## Design system',
    '',
    ds.design,
    '',
    '## Tokens',
    '',
    '```css',
    ds.tokens,
    '```',
    '',
    '## Craft notes',
    '',
    ...craft.flatMap((c) => [c, '']),
  ].join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const opts = {};
  for (let i = 0; i < args.length; i += 2) opts[args[i].replace(/^--/, '')] = args[i + 1];
  try {
    const brief = buildBrief(opts);
    if (opts.out) writeFileSync(opts.out, brief);
    console.log(JSON.stringify({ status: 'ok', out: opts.out ?? null, bytes: Buffer.byteLength(brief), ...(opts.out ? {} : { brief }) }, null, 2));
  } catch (err) {
    console.log(JSON.stringify({ status: 'error', message: err.message }));
    process.exit(1);
  }
}
````
