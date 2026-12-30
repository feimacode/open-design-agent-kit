// Claude artifact and Claude Design export import (openspec add-claude-artifact-import).
// Three inputs, one result: a kit design under <outputDir>/imports/<name>/,
// registered with metadata.source so it remembers where it came from.
//
// - kind "artifact": a Claude artifact the agent read with its own Artifact
//   tool and saved in the workspace (an HTML page, or a React .jsx/.tsx
//   component), with its claude.ai link. The kit never fetches the link.
// - kind "html": a plain HTML file the person says came from Claude, no link.
// - kind "export-zip": Claude Design's HTML export ZIP, which is a plain file,
//   so this route works in every host (ChatGPT, Copilot, Codex as well).
//
// HTML is kept as it is: inline data: images become files under assets/, the
// title and lang stay, remote references and Claude-only APIs are reported.
// A React component is wrapped in a small runnable page (pinned CDN builds
// through an import map, Babel standalone compiling it in the page, the
// Tailwind CDN for its class names), so every kit tool works on it as an
// ordinary html design. Imports the kit can't map are stubbed so the page
// still renders, and named in `import-partial` findings. `flatten` renders the
// page once and keeps the DOM without scripts. Both formats belong to
// Anthropic and can change: what can't be converted is reported, not guessed.
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { parse as babelParse } from '@babel/parser';
import * as cheerio from 'cheerio';
import JSZip from 'jszip';
import type { Finding } from '../poster/preflight';
import { isAllowedInArtifact, type RemoteRefKind } from '../export/artifactPreflight';
import { openArtifactPage } from '../export/artifactPage';
import { findBrowser } from '../export/browserDiscovery';
import { lineageFromHtml, stripCreditHeadTags, type LineageEntry } from '../workspace/lineage';
import { readArtifact, writeArtifactManifest } from '../vendored/artifactCreate';
import type { JsonRecord } from '../vendored/artifactManifest';
import { IMPORTS_DIR, slugifyCanvasPart } from './claudeDesignCanvas';

export type ClaudeImportKind = 'artifact' | 'export-zip' | 'html';
export type ClaudeSourceKind = 'claude-artifact' | 'claude-design-export';

/** Limits for an export ZIP, which comes from outside the kit. */
export const ZIP_LIMITS = { maxBytes: 100 * 1024 * 1024, maxFiles: 2000 } as const;
/** File types kept from an export ZIP; anything else is skipped and reported. */
const ZIP_KEEP = new Set(['.html', '.htm', '.css', '.js', '.mjs', '.json', '.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.ico', '.woff', '.woff2', '.ttf', '.otf', '.txt', '.md', '.mp4', '.webm', '.mp3', '.wav']);
/** Standalone and print page names seen in Claude Design exports. Filled in by the probe (task 1.1); until then the largest top-level page is used. */
export const KNOWN_STANDALONE_PAGES: readonly string[] = ['index.html', 'standalone.html'];
const PRINT_PAGE = /print/i;
const REACT_EXT = new Set(['.jsx', '.tsx', '.js', '.ts', '.mjs']);
const MAX_INLINE_ASSETS = 200;
const MAX_INLINE_ASSET_BYTES = 20 * 1024 * 1024;

const JSD = 'https://cdn.jsdelivr.net/npm';
/**
 * The pinned runtime of the React wrapper. React stays on 18.3.1, the last 18.x:
 * the pinned libraries below declare React up to ^18, so their jsDelivr builds
 * import exactly `/npm/react@18.3.1/+esm`, the URL "react" maps to, and the page
 * holds one copy of React.
 */
export const REACT_RUNTIME = {
  react: '18.3.1',
  babel: 'https://unpkg.com/@babel/standalone@7.26.4/babel.min.js',
  tailwind: 'https://cdn.tailwindcss.com/3.4.1',
} as const;

interface MappedLibrary {
  version: string;
  /** The URL for the package itself (sub undefined) or one of its subpaths. */
  url?: (sub: string | undefined) => string;
}

/** Libraries a Claude React artifact commonly imports, pinned. Anything not here is stubbed and reported, never guessed. */
export const REACT_LIBRARIES: Readonly<Record<string, MappedLibrary>> = {
  react: { version: REACT_RUNTIME.react },
  'react-dom': { version: REACT_RUNTIME.react },
  'lucide-react': { version: '0.383.0' },
  recharts: { version: '2.12.7' },
  lodash: { version: '4.17.21' },
  d3: { version: '7.9.0' },
  // Claude's React runtime ships three r128; its addons import the build file by relative path, so it stays one copy.
  three: {
    version: '0.128.0',
    url: (sub) => (sub ? `${JSD}/three@0.128.0/examples/jsm/${sub.replace(/^(addons|examples\/jsm)\//, '')}${/\.js$/.test(sub) ? '' : '.js'}` : `${JSD}/three@0.128.0/build/three.module.js`),
  },
  mathjs: { version: '12.4.2' },
  papaparse: { version: '5.4.1' },
  'chart.js': { version: '4.4.1' },
};

export interface ClaudeArtifactImportInput {
  workspaceRoot: string;
  outputDir?: string;
  kind: ClaudeImportKind;
  /** Workspace-relative path of the saved artifact file, the HTML file or the ZIP. */
  path: string;
  /** The artifact's claude.ai link (kind "artifact"; optional for the others). */
  url?: string;
  /** Folder name under imports/. Default: from the page title, the link or the file name. */
  name?: string;
  /** Render once and keep the DOM without scripts. */
  flatten?: boolean;
  /** Export ZIP: the page to make the main design (as inspectClaudeExport lists it). Default: picked by name and size. */
  main?: string;
  browserPath?: string;
  now?: Date;
}

export type ClaudeArtifactImportResult =
  | {
      ok: true;
      entryPath: string;
      dir: string;
      title: string;
      sourceKind: ClaudeSourceKind;
      status: 'new' | 'changed' | 'unchanged';
      react: boolean;
      flattened: boolean;
      /** The original component file kept beside a React design. */
      originalFile?: string;
      /** The print version of an export ZIP, kept as a supporting file. */
      printPage?: string;
      /** An export ZIP's other pages (a phone version, more screens), each imported as its own design in one collection with the main page. */
      otherDesigns?: Array<{ entryPath: string; title: string; phone: boolean; status: 'new' | 'changed' | 'unchanged' }>;
      collectionId?: string;
      assets: string[];
      findings: Finding[];
    }
  | { ok: false; error: string };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const sha256 = (data: Buffer | string): string => createHash('sha256').update(data).digest('hex');
const escapeHtml = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function insideWorkspace(rootAbs: string, rel: string): string | undefined {
  const abs = path.resolve(rootAbs, rel);
  const r = path.relative(rootAbs, abs);
  return r && !r.startsWith('..') && !path.isAbsolute(r) ? abs : undefined;
}

// ---------------------------------------------------------------- React

/** Splits `@scope/pkg/sub/path` into the package and the subpath. */
export function splitSpecifier(spec: string): { pkg: string; sub?: string } {
  const parts = spec.split('/');
  const n = spec.startsWith('@') ? 2 : 1;
  const pkg = parts.slice(0, n).join('/');
  const sub = parts.slice(n).join('/');
  return sub ? { pkg, sub } : { pkg };
}

/** The pinned URL for a specifier, or undefined when the kit doesn't map it. */
export function mappedUrl(spec: string): string | undefined {
  if (spec === 'react/jsx-runtime' || spec === 'react/jsx-dev-runtime') return `${JSD}/react@${REACT_RUNTIME.react}/jsx-runtime/+esm`;
  const { pkg, sub } = splitSpecifier(spec);
  const lib = REACT_LIBRARIES[pkg];
  if (!lib) return undefined;
  if (lib.url) return lib.url(sub);
  return sub ? `${JSD}/${pkg}@${lib.version}/${sub}/+esm` : `${JSD}/${pkg}@${lib.version}/+esm`;
}

export interface ReactImport {
  source: string;
  /** Named imports, plus "default" for a default import. */
  names: string[];
  namespace: boolean;
}

/** The component's imports, read with Babel's parser (JSX and TypeScript). */
export function readReactImports(source: string, typescript: boolean): { ok: true; imports: ReactImport[]; componentName?: string } | { ok: false; error: string } {
  let ast: ReturnType<typeof babelParse>;
  try {
    ast = babelParse(source, { sourceType: 'module', plugins: typescript ? ['jsx', 'typescript'] : ['jsx'], errorRecovery: true });
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message.split('\n')[0] : String(err) };
  }
  const bySource = new Map<string, ReactImport>();
  let componentName: string | undefined;
  for (const node of ast.program.body) {
    if (node.type === 'ImportDeclaration') {
      if (node.importKind === 'type') continue;
      const entry = bySource.get(node.source.value) ?? { source: node.source.value, names: [], namespace: false };
      for (const s of node.specifiers) {
        if (s.type === 'ImportDefaultSpecifier') entry.names.push('default');
        else if (s.type === 'ImportNamespaceSpecifier') entry.namespace = true;
        else if (s.importKind !== 'type') entry.names.push(s.imported.type === 'Identifier' ? s.imported.name : s.imported.value);
      }
      bySource.set(entry.source, entry);
    } else if ((node.type === 'ExportNamedDeclaration' || node.type === 'ExportAllDeclaration') && node.source) {
      const entry = bySource.get(node.source.value) ?? { source: node.source.value, names: [], namespace: false };
      bySource.set(entry.source, entry);
    } else if (node.type === 'ExportDefaultDeclaration') {
      const d = node.declaration;
      if ((d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') && d.id) componentName = d.id.name;
      else if (d.type === 'Identifier') componentName = d.name;
    }
  }
  return { ok: true, imports: [...bySource.values()], componentName };
}

/** A module standing in for an import the kit can't map: components render their children in a plain div, lower-case helpers join class names. */
function stubModule(spec: string, imp: ReactImport): string {
  const names = [...new Set(imp.names.filter((n) => n !== 'default' && /^[A-Za-z_$][\w$]*$/.test(n)))];
  const lines = [
    "import * as R from 'react';",
    'const React = R.default ?? R;',
    `const SPEC = ${JSON.stringify(spec)};`,
    "const component = (name) => { const C = React.forwardRef(function Stub(props, ref) { const p = props || {}; return React.createElement('div', { ref, className: p.className, style: p.style, 'data-od-missing': SPEC + '#' + name }, p.children); }); C.displayName = name; return C; };",
    "const helper = () => (...args) => args.filter((a) => typeof a === 'string' && a).join(' ');",
    "const make = (name) => (/^[a-z]/.test(name) ? helper() : component(name));",
    "export default make('Default');",
    ...names.map((n) => `export const ${n} = make(${JSON.stringify(n)});`),
  ];
  return `data:text/javascript;charset=utf-8,${encodeURIComponent(lines.join('\n'))}`;
}

export interface ReactWrapper {
  html: string;
  importMap: Record<string, string>;
  findings: Finding[];
}

/** The runnable page for a React artifact. */
export function buildReactWrapper(input: { source: string; fileName: string; title: string; lang?: string }): ReactWrapper {
  const ext = path.extname(input.fileName).toLowerCase();
  const typescript = ext === '.tsx' || ext === '.ts';
  const findings: Finding[] = [];
  const read = readReactImports(input.source, typescript);
  const imports = read.ok ? read.imports : [];
  if (!read.ok) findings.push({ check: 'import-partial', severity: 'warning', message: `The component couldn't be read for its imports (${read.error}); the page may not render. Check it before going on.` });

  const importMap: Record<string, string> = {};
  for (const spec of ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime']) importMap[spec] = mappedUrl(spec)!;
  const unmapped: ReactImport[] = [];
  for (const imp of imports) {
    const url = mappedUrl(imp.source);
    if (url) importMap[imp.source] = url;
    else unmapped.push(imp);
  }
  for (const imp of unmapped) {
    importMap[imp.source] = stubModule(imp.source, imp);
    const shadcn = /^@\/components\/ui\//.test(imp.source);
    const what = imp.names.filter((n) => n !== 'default');
    findings.push({
      check: 'import-partial',
      severity: 'warning',
      message: shadcn
        ? `${imp.source} (shadcn/ui${what.length ? `: ${what.join(', ')}` : ''}) isn't on a CDN, so each component renders as a plain <div> holding its children (marked data-od-missing). Replace them with plain elements (a <div>, <button>, <input>) styled with the active design system's tokens, then check again.`
        : imp.source.startsWith('.') || imp.source.startsWith('@/')
          ? `${imp.source} is a file from the artifact's own project, which a single artifact doesn't include; ${what.length ? what.join(', ') : 'it'} renders as a plain stand-in (marked data-od-missing). Write it into the component, or replace its uses with plain markup.`
          : `${imp.source} isn't one of the libraries the kit maps to a pinned build, so ${what.length ? what.join(', ') : 'it'} renders as a plain stand-in (marked data-od-missing)${imp.namespace ? '; a namespace import (import * as) gets no members and may stop the page' : ''}. Replace its uses with plain markup or a mapped library.`,
    });
  }

  const presets = typescript ? "[['react', { runtime: 'automatic' }], ['typescript', { isTSX: true, allExtensions: true }]]" : "[['react', { runtime: 'automatic' }]]";
  const sourceJson = JSON.stringify(input.source).replace(/</g, '\\u003c');
  const html = `<!doctype html>
<html lang="${escapeHtml(input.lang ?? 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(input.title)}</title>
<!-- A Claude React artifact (${escapeHtml(input.fileName)}), wrapped by Feima Design so it runs as a page: pinned builds through the import map, Babel compiles the component below in the page, Tailwind CDN for its class names. -->
<script src="${REACT_RUNTIME.tailwind}"></script>
<script type="importmap">
${JSON.stringify({ imports: importMap }, null, 2)}
</script>
<script src="${REACT_RUNTIME.babel}"></script>
<style>html,body{margin:0}#od-react-error{font:14px/1.5 system-ui,sans-serif;color:#7a1010;background:#fff4f4;border:1px solid #f0c4c4;margin:16px;padding:12px 16px;white-space:pre-wrap}</style>
</head>
<body data-od-source="claude-artifact">
<div id="root"></div>
<script type="application/json" id="od-react-source">${sourceJson}</script>
<script type="module">
import * as ReactNS from 'react';
import { createRoot } from 'react-dom/client';
const React = ReactNS.default ?? ReactNS;
const fail = (err) => {
  const message = err && err.message ? err.message : String(err);
  document.documentElement.setAttribute('data-od-react-error', message);
  const box = document.createElement('pre');
  box.id = 'od-react-error';
  box.textContent = 'This component did not render: ' + message;
  document.body.prepend(box);
  console.error(err);
};
try {
  const source = JSON.parse(document.getElementById('od-react-source').textContent);
  const code = Babel.transform(source, { filename: ${JSON.stringify(input.fileName)}, presets: ${presets} }).code;
  const mod = await import(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
  const App = mod.default ?? Object.values(mod).find((v) => typeof v === 'function');
  if (!App) throw new Error('The artifact exports no component.');
  createRoot(document.getElementById('root')).render(React.createElement(App));
  requestAnimationFrame(() => setTimeout(() => document.documentElement.setAttribute('data-od-react-ready', ''), 100));
} catch (err) {
  fail(err);
}
</script>
</body>
</html>
`;
  return { html, importMap, findings };
}

/** Whether a saved artifact is a React component rather than an HTML page. */
export function looksLikeReact(fileName: string, text: string): boolean {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === '.html' || ext === '.htm') return false;
  if (REACT_EXT.has(ext)) return true;
  const head = text.slice(0, 2000).trimStart().toLowerCase();
  return !/^<(!doctype|html|head|body|div|main|section|svg)/.test(head) && /\bexport\s+default\b/.test(text);
}

// ---------------------------------------------------------------- HTML intake

const DATA_URI = /data:((?:image|font)\/[\w.+-]+|application\/(?:x-)?font-[\w.+-]+|application\/font-woff2?);base64,([A-Za-z0-9+/=\s]+)/g;
const EXT_BY_MIME: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
  'font/woff': 'woff',
  'font/woff2': 'woff2',
  'font/ttf': 'ttf',
  'font/otf': 'otf',
  'application/font-woff': 'woff',
  'application/font-woff2': 'woff2',
  'application/x-font-ttf': 'ttf',
  'application/x-font-otf': 'otf',
};

/** Claude runtime features that only work inside Claude, with what to tell the person. */
const CLAUDE_ONLY: Array<{ re: RegExp; message: string }> = [
  { re: /window\.claude\.complete|\bclaude\.complete\s*\(/, message: 'The page asks Claude for answers (window.claude.complete), which only works inside Claude; those parts won\'t respond here. Replace them with fixed sample content or remove them.' },
  { re: /window\.fs\.readFile/, message: 'The page reads files uploaded to the Claude chat (window.fs.readFile), which only works inside Claude. Save those files beside the design and load them by relative path, or paste their data into the page.' },
  { re: /window\.storage\.(get|set|list|delete)\b/, message: 'The page keeps data with Claude\'s artifact storage (window.storage), which only works inside Claude; it starts empty here.' },
];

export interface HtmlIntakeResult {
  html: string;
  title?: string;
  lang?: string;
  /** Files written under assets/, relative to the design's folder. */
  assets: string[];
  findings: Finding[];
  /** The designs the page says it was remixed from, when the kit exported it. */
  lineage?: LineageEntry[];
}

function remoteKind(tag: string, attr: string, rel?: string): RemoteRefKind {
  if (tag === 'script') return 'script';
  if (tag === 'link') return /stylesheet/i.test(rel ?? '') ? 'stylesheet' : /preload/i.test(rel ?? '') ? 'other' : 'image';
  if (tag === 'img' || tag === 'image' || (tag === 'source' && attr === 'srcset')) return 'image';
  if (tag === 'iframe') return 'frame';
  if (tag === 'video' || tag === 'audio' || tag === 'source') return 'media';
  return 'other';
}

const KIND_WORD: Record<RemoteRefKind, string> = { script: 'scripts', stylesheet: 'stylesheets', font: 'fonts', image: 'images', media: 'media', frame: 'frames', 'css-asset': 'CSS files', fetch: 'data', other: 'files' };

/**
 * Keeps the page as it is, with data: images and fonts moved into files under
 * `<dirAbs>/assets/`, and reports remote references and Claude-only APIs.
 */
export async function intakeHtml(html: string, dirAbs: string): Promise<HtmlIntakeResult> {
  const findings: Finding[] = [];
  const assets: string[] = [];
  const written = new Map<string, string>();
  let skipped = 0;
  const moveDataUris = async (text: string): Promise<string> => {
    const matches = [...text.matchAll(DATA_URI)];
    if (!matches.length) return text;
    let out = text;
    for (const m of matches) {
      const ext = EXT_BY_MIME[m[1].toLowerCase()];
      const data = Buffer.from(m[2].replace(/\s+/g, ''), 'base64');
      if (!ext || data.length === 0 || data.length > MAX_INLINE_ASSET_BYTES || (written.size >= MAX_INLINE_ASSETS && !written.has(sha256(data)))) {
        skipped++;
        continue;
      }
      const hash = sha256(data);
      let rel = written.get(hash);
      if (!rel) {
        rel = `assets/${m[1].startsWith('image/') ? 'image' : 'font'}-${hash.slice(0, 12)}.${ext}`;
        await fs.mkdir(path.join(dirAbs, 'assets'), { recursive: true });
        await fs.writeFile(path.join(dirAbs, rel), data);
        written.set(hash, rel);
        assets.push(rel);
      }
      out = out.split(m[0]).join(rel);
    }
    return out;
  };

  // A page the kit exported names the designs it was remixed from; the chain moves to the manifest (openspec add-remix-credit).
  const lineage = lineageFromHtml(html);
  const $ = cheerio.load(lineage.length ? stripCreditHeadTags(html) : html);
  for (const el of $('*').toArray()) {
    const attribs = (el as unknown as { attribs?: Record<string, string> }).attribs ?? {};
    for (const [k, v] of Object.entries(attribs)) if (v.includes('data:') && v.includes(';base64,')) attribs[k] = await moveDataUris(v);
  }
  for (const s of $('style').toArray()) {
    const css = $(s).html() ?? '';
    if (css.includes(';base64,')) $(s).text(await moveDataUris(css));
  }
  if (skipped) findings.push({ check: 'import-partial', severity: 'info', message: `${skipped} inline data: file${skipped === 1 ? ' was' : 's were'} left in the page (an unknown type, too large, or past ${MAX_INLINE_ASSETS} files).` });

  // Remote references: what loads from other sites, and what Claude's viewer would have blocked.
  const remote = new Map<string, Set<string>>();
  const blocked = new Map<string, Set<string>>();
  const note = (raw: string, kind: RemoteRefKind) => {
    let u: URL;
    try {
      u = new URL(raw.startsWith('//') ? `https:${raw}` : raw);
    } catch {
      return;
    }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return;
    (remote.get(u.hostname) ?? remote.set(u.hostname, new Set()).get(u.hostname)!).add(KIND_WORD[kind]);
    if (!isAllowedInArtifact(u, kind)) (blocked.get(u.hostname) ?? blocked.set(u.hostname, new Set()).get(u.hostname)!).add(KIND_WORD[kind]);
  };
  $('script[src], link[href], img[src], image[href], source[src], source[srcset], video[src], audio[src], iframe[src]').each((_, el) => {
    const $el = $(el);
    const tag = (el as unknown as { tagName: string }).tagName.toLowerCase();
    for (const attr of ['src', 'href', 'srcset']) {
      const v = $el.attr(attr);
      if (!v) continue;
      for (const part of attr === 'srcset' ? v.split(',').map((p) => p.trim().split(/\s+/)[0]) : [v]) note(part, remoteKind(tag, attr, $el.attr('rel')));
    }
  });
  const cssText = $('style').toArray().map((s) => $(s).html() ?? '').join('\n') + '\n' + $('[style]').toArray().map((e) => $(e).attr('style') ?? '').join('\n');
  for (const m of cssText.matchAll(/url\(\s*['"]?(https?:\/\/[^'")\s]+)/g)) note(m[1], /\.(woff2?|ttf|otf)(\?|$)/i.test(m[1]) ? 'font' : 'css-asset');
  for (const m of cssText.matchAll(/@import\s+(?:url\()?\s*['"]?(https?:\/\/[^'")\s;]+)/g)) note(m[1], 'stylesheet');
  if (remote.size) {
    const list = [...remote].slice(0, 8).map(([h, kinds]) => `${h} (${[...kinds].join(', ')})`).join(', ');
    findings.push({ check: 'import-remote', severity: 'info', message: `The page loads files from other sites: ${list}${remote.size > 8 ? ` and ${remote.size - 8} more` : ''}. Checks and exports fetch them over the network; save them into assets/ for a page that works offline.` });
  }
  if (blocked.size) {
    const list = [...blocked].slice(0, 8).map(([h, kinds]) => `${h} (${[...kinds].join(', ')})`).join(', ');
    findings.push({ check: 'import-blocked-host', severity: 'warning', message: `Claude's artifact viewer blocks ${list}, so those probably never loaded in Claude. They load here, so the design can look different from what you saw there. Compare before going on.` });
  }

  const scriptText = $('script').toArray().map((s) => $(s).html() ?? '').join('\n');
  for (const c of CLAUDE_ONLY) if (c.re.test(scriptText)) findings.push({ check: 'import-partial', severity: 'warning', message: c.message });

  if (!$('head meta[charset]').length) $('head').prepend('<meta charset="utf-8">');
  if (!$('head meta[name="viewport"]').length) $('head').append('<meta name="viewport" content="width=device-width, initial-scale=1">');
  const title = $('head title').first().text().trim() || undefined;
  const lang = $('html').attr('lang') || undefined;
  const doctype = /^\s*<!doctype[^>]*>/i.exec(html)?.[0] ?? '<!doctype html>';
  return { html: `${doctype}\n${$.html().replace(/^\s*<!doctype[^>]*>\s*/i, '')}`, title, lang, assets, findings, ...(lineage.length ? { lineage } : {}) };
}

// ---------------------------------------------------------------- ZIP

export interface UnpackedZip {
  /** Files written, relative to the target folder. */
  files: string[];
  findings: Finding[];
}

/** A ZIP entry name as a safe relative path, or undefined when it would leave the folder. */
export function safeZipPath(name: string): string | undefined {
  const unified = name.replace(/\\/g, '/');
  if (unified.startsWith('/') || /^[a-zA-Z]:/.test(unified) || unified.includes('\0')) return undefined;
  const parts: string[] = [];
  for (const part of unified.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') return undefined;
    parts.push(part);
  }
  return parts.length ? parts.join('/') : undefined;
}

/** Unpacks an untrusted ZIP into `targetAbs`: no paths outside it, no symlinks, size and file-count limits, expected file types only. A single top folder is dropped. */
export async function unpackZip(data: Buffer, targetAbs: string, limits: { maxBytes: number; maxFiles: number } = ZIP_LIMITS): Promise<{ ok: true; unpacked: UnpackedZip } | { ok: false; error: string }> {
  if (data.length > limits.maxBytes) return { ok: false, error: `The ZIP is ${(data.length / 1048576).toFixed(1)} MB; at most ${limits.maxBytes / 1048576} MB is imported.` };
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data, { createFolders: false });
  } catch {
    return { ok: false, error: 'The file is not a ZIP archive the kit can read.' };
  }
  const entries = Object.values(zip.files).filter((f) => !f.dir);
  if (entries.length > limits.maxFiles) return { ok: false, error: `The ZIP holds ${entries.length} files; at most ${limits.maxFiles} are imported.` };
  const findings: Finding[] = [];
  const unsafe: string[] = [];
  const links: string[] = [];
  const otherTypes = new Set<string>();
  const safe: Array<{ rel: string; file: JSZip.JSZipObject }> = [];
  for (const f of entries) {
    // JSZip already strips "../" from names; judge the name as written in the archive.
    const original = (f as unknown as { unsafeOriginalName?: string }).unsafeOriginalName ?? f.name;
    const rel = safeZipPath(original) && safeZipPath(f.name);
    if (!rel) {
      unsafe.push(original);
      continue;
    }
    const mode = typeof f.unixPermissions === 'number' ? f.unixPermissions : 0;
    if ((mode & 0o170000) === 0o120000) {
      links.push(rel);
      continue;
    }
    if (rel.split('/').some((p) => p === '__MACOSX' || p === '.DS_Store')) continue;
    const ext = path.posix.extname(rel).toLowerCase();
    if (!ZIP_KEEP.has(ext)) {
      otherTypes.add(ext || path.posix.basename(rel));
      continue;
    }
    safe.push({ rel, file: f });
  }
  // A ZIP made from a folder wraps everything in it: drop that one top folder.
  const tops = new Set(safe.map((s) => s.rel.split('/')[0]));
  if (tops.size === 1 && safe.every((s) => s.rel.includes('/'))) {
    const top = [...tops][0];
    for (const s of safe) s.rel = s.rel.slice(top.length + 1);
  }
  let total = 0;
  const files: string[] = [];
  for (const { rel, file } of safe) {
    const declared = (file as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
    if (total + declared > limits.maxBytes) return { ok: false, error: `The ZIP unpacks to more than ${limits.maxBytes / 1048576} MB; nothing past that is imported.` };
    const bytes = Buffer.from(await file.async('uint8array'));
    total += bytes.length;
    if (total > limits.maxBytes) return { ok: false, error: `The ZIP unpacks to more than ${limits.maxBytes / 1048576} MB; nothing past that is imported.` };
    const dest = path.join(targetAbs, ...rel.split('/'));
    const back = path.relative(targetAbs, dest);
    if (!back || back.startsWith('..') || path.isAbsolute(back)) {
      unsafe.push(file.name);
      continue;
    }
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.writeFile(dest, bytes);
    files.push(rel);
  }
  if (unsafe.length) findings.push({ check: 'import-unsafe-path', severity: 'warning', message: `Skipped ${unsafe.length} ZIP entr${unsafe.length === 1 ? 'y' : 'ies'} whose path would leave the import folder: ${unsafe.slice(0, 5).join(', ')}.` });
  if (links.length) findings.push({ check: 'import-unsafe-path', severity: 'warning', message: `Skipped ${links.length} symbolic link${links.length === 1 ? '' : 's'} in the ZIP: ${links.slice(0, 5).join(', ')}.` });
  if (otherTypes.size) findings.push({ check: 'import-partial', severity: 'info', message: `Skipped files of types a design doesn't use: ${[...otherTypes].slice(0, 8).join(', ')}.` });
  return { ok: true, unpacked: { files, findings } };
}

/** The standalone page and the print page of an unpacked export. */
export async function chooseExportPages(dirAbs: string, files: string[], preferred?: string): Promise<{ standalone?: string; print?: string; others: string[]; guessed: boolean }> {
  const pages = files.filter((f) => /\.html?$/i.test(f));
  const top = pages.filter((f) => !f.includes('/'));
  const print = top.find((f) => PRINT_PAGE.test(f)) ?? pages.find((f) => PRINT_PAGE.test(path.posix.basename(f)));
  const candidates = (top.length ? top : pages).filter((f) => f !== print);
  if (!candidates.length) return { standalone: print, print: undefined, others: [], guessed: true };
  const chosen = preferred ? candidates.find((f) => f === preferred || f.toLowerCase() === preferred.toLowerCase()) : undefined;
  const known = chosen ?? KNOWN_STANDALONE_PAGES.map((n) => candidates.find((f) => f.toLowerCase() === n)).find(Boolean);
  // The main page: a known name, else a page named for desktop, else the largest page that isn't named for a phone.
  const sized = await Promise.all(candidates.map(async (f) => ({ f, size: (await fs.stat(path.join(dirAbs, f)).catch(() => ({ size: 0 }))).size })));
  sized.sort((a, b) => b.size - a.size);
  const standalone = known ?? candidates.find((f) => DESKTOP_PAGE.test(f)) ?? sized.find((x) => !PHONE_PAGE.test(x.f))?.f ?? sized[0].f;
  // Every other top-level page (a phone version, more screens) is a design too.
  const others = sized.map((x) => x.f).filter((f) => f !== standalone && !f.includes('/')).sort((a, b) => a.localeCompare(b));
  return { standalone, print, others, guessed: !known };
}

const PHONE_PAGE = /mobile|phone|iphone|android|\bapp\b/i;
const DESKTOP_PAGE = /desktop|web\b/i;

/** Whether a page is laid out for a phone: named for one, or its body or main wrapper fixed at a phone width. */
export function isPhonePage(fileName: string, html: string): boolean {
  if (PHONE_PAGE.test(fileName)) return true;
  const css = html.match(/<style[^>]*>[\s\S]*?<\/style>/gi)?.join('\n') ?? '';
  return /(?:^|[}\s,])(?:body|html|\.(?:phone|mobile|device|screen|frame)[\w-]*|#app|#root)\s*\{[^}]*?(?:max-)?width\s*:\s*(3[2-9]\d|4[0-3]\d)px/i.test(css);
}

/** Whether a page has any responsive CSS (a media or container query). */
export function hasResponsiveCss(html: string): boolean {
  return /@media[^{]*(?:width|orientation)|@container/i.test(html);
}

export interface ExportPageInfo {
  page: string;
  title?: string;
  /** The design it becomes on import: the main one, another design in the same collection, or the print version kept beside the main one. */
  role: 'main' | 'design' | 'print';
  phone: boolean;
  responsive: boolean;
  bytes: number;
}

export type ExportInspection = { ok: true; zip: string; pages: ExportPageInfo[]; skipped: Finding[] } | { ok: false; error: string };

/** Looks inside an export ZIP and lists its pages and what each would become, writing nothing to the workspace. */
export async function inspectClaudeExport(input: { workspaceRoot: string; path: string; main?: string }): Promise<ExportInspection> {
  const rootAbs = path.resolve(input.workspaceRoot);
  const fileAbs = typeof input.path === 'string' && input.path.trim() ? insideWorkspace(rootAbs, input.path.trim()) : undefined;
  if (!fileAbs) return { ok: false, error: 'path must be a file inside the workspace.' };
  const data = await fs.readFile(fileAbs).catch(() => undefined);
  if (!data) return { ok: false, error: `No ZIP at ${input.path}. Save the Claude Design export ZIP in the workspace first.` };
  if (!(data[0] === 0x50 && data[1] === 0x4b)) return { ok: false, error: `${input.path} is not a ZIP file.` };
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'od-claude-export-'));
  try {
    const unpacked = await unpackZip(data, tmp);
    if (!unpacked.ok) return { ok: false, error: unpacked.error };
    const choice = await chooseExportPages(tmp, unpacked.unpacked.files, input.main);
    if (!choice.standalone) return { ok: false, error: 'The ZIP holds no HTML page. Export the design as HTML (a ZIP with the page in it).' };
    const roles: Array<[string, ExportPageInfo['role']]> = [[choice.standalone, 'main'], ...choice.others.map((p): [string, ExportPageInfo['role']] => [p, 'design']), ...(choice.print ? [[choice.print, 'print'] as [string, ExportPageInfo['role']]] : [])];
    const pages: ExportPageInfo[] = [];
    for (const [page, role] of roles) {
      const html = await fs.readFile(path.join(tmp, page), 'utf8').catch(() => '');
      pages.push({ page, title: cheerio.load(html)('head title').first().text().trim() || undefined, role, phone: isPhonePage(page, html), responsive: hasResponsiveCss(html), bytes: Buffer.byteLength(html) });
    }
    return { ok: true, zip: path.relative(rootAbs, fileAbs).split(path.sep).join('/'), pages, skipped: unpacked.unpacked.findings };
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
}

export function formatExportInspection(result: ExportInspection): string {
  if (!result.ok) return `Not inspected: ${result.error}`;
  const lines = [`${result.zip} holds ${result.pages.length} page${result.pages.length === 1 ? '' : 's'}. Nothing was imported yet. On import:`];
  for (const p of result.pages) {
    const role = p.role === 'main' ? 'the main design' : p.role === 'print' ? 'kept beside the main design as its print version' : 'its own design, in the same collection';
    lines.push(`- ${p.page}${p.title ? ` ("${p.title}")` : ''}: ${role}; ${p.phone ? 'laid out for a phone' : 'laid out for a wide screen'}${p.responsive ? ', responsive' : ', not responsive'}`);
  }
  for (const f of result.skipped) lines.push(`${f.severity.toUpperCase()} [${f.check}] ${f.message}`);
  lines.push(`Tell the user in a line which pages you found and which is the main one, then import with kind "export-zip" (pass main to make another page the main design). Ask first only if what they asked for names one page and the export has several.`);
  return lines.join('\n');
}

// ---------------------------------------------------------------- flatten

/** Renders the design once in the kit's browser and returns the DOM without scripts. */
export async function flattenRendered(input: { workspaceRoot: string; entryPath: string; browserPath?: string }): Promise<{ ok: true; html: string; renderError?: string } | { ok: false; error: string }> {
  const found = await findBrowser({ explicitPath: input.browserPath });
  if (!found.ok) return { ok: false, error: found.message.split('\n')[0] };
  let session: Awaited<ReturnType<typeof openArtifactPage>> | undefined;
  try {
    session = await openArtifactPage({ workspaceRoot: input.workspaceRoot, relEntry: input.entryPath, executablePath: found.executablePath });
    const { page } = session;
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
    await page.goto(session.url, { waitUntil: 'networkidle0', timeout: 30000 }).catch(() => undefined);
    const react = await page.evaluate(() => !!document.getElementById('od-react-source'));
    if (react) await page.waitForFunction(() => document.documentElement.hasAttribute('data-od-react-ready') || document.documentElement.hasAttribute('data-od-react-error'), { timeout: 20000 }).catch(() => undefined);
    await new Promise((r) => setTimeout(r, 300));
    const renderError = await page.evaluate(() => document.documentElement.getAttribute('data-od-react-error') ?? (document.getElementById('od-react-source') && !document.documentElement.hasAttribute('data-od-react-ready') ? 'The component did not finish rendering in time.' : null));
    const html = await page.evaluate(() => {
      document.querySelectorAll('script, link[rel="modulepreload"], link[rel="preload"][as="script"], noscript').forEach((e) => e.remove());
      for (const el of Array.from(document.querySelectorAll('*'))) {
        for (const a of Array.from(el.attributes)) {
          if (/^on/i.test(a.name) || (/^(href|src|action|formaction)$/i.test(a.name) && /^\s*javascript:/i.test(a.value))) el.removeAttribute(a.name);
        }
      }
      document.documentElement.removeAttribute('data-od-react-ready');
      document.body?.setAttribute('data-od-flattened', '');
      return `<!doctype html>\n${document.documentElement.outerHTML}`;
    });
    return { ok: true, html, ...(renderError ? { renderError } : {}) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  } finally {
    await session?.close();
  }
}

// ---------------------------------------------------------------- import

interface PreviousImport {
  entryPath: string;
  sha256?: string;
}

/** An earlier import of the same source: same link, else same content, else the same folder name for an import without a link. */
async function findPrevious(rootAbs: string, importsRel: string, match: { url?: string; sha256: string; name: string; sourceKind: ClaudeSourceKind }): Promise<PreviousImport | undefined> {
  const importsAbs = path.join(rootAbs, importsRel);
  const byName: PreviousImport[] = [];
  let byHash: PreviousImport | undefined;
  for (const dir of await fs.readdir(importsAbs, { withFileTypes: true }).catch(() => [])) {
    if (!dir.isDirectory()) continue;
    for (const f of await fs.readdir(path.join(importsAbs, dir.name)).catch(() => [] as string[])) {
      if (!f.endsWith('.artifact.json')) continue;
      let manifest: unknown;
      try {
        manifest = JSON.parse(await fs.readFile(path.join(importsAbs, dir.name, f), 'utf8'));
      } catch {
        continue;
      }
      const meta = isRecord(manifest) && isRecord(manifest.metadata) ? manifest.metadata : undefined;
      const src = meta && isRecord(meta.source) ? meta.source : undefined;
      // An export's extra pages follow their main page; only the main page identifies the import.
      if (!src || (src.kind !== 'claude-artifact' && src.kind !== 'claude-design-export') || src.part === 'page') continue;
      const found: PreviousImport = { entryPath: path.posix.join(importsRel, dir.name, f.slice(0, -'.artifact.json'.length)), sha256: typeof src.sha256 === 'string' ? src.sha256 : undefined };
      if (match.url && src.url === match.url) return found;
      if (!byHash && src.sha256 === match.sha256 && (!match.url || !src.url)) byHash = found;
      if (dir.name === match.name && src.kind === match.sourceKind && !src.url && !match.url) byName.push(found);
    }
  }
  return byHash ?? byName[0];
}

/** A folder name under imports/ that no other design uses. */
async function freeName(rootAbs: string, importsRel: string, name: string): Promise<string> {
  for (let i = 1; i < 100; i++) {
    const candidate = i === 1 ? name : `${name}-${i}`;
    const exists = await fs.stat(path.join(rootAbs, importsRel, candidate)).then(() => true, () => false);
    if (!exists) return candidate;
  }
  return `${name}-${Date.now()}`;
}

function nameFromUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).pathname.split('/').filter(Boolean).pop();
  } catch {
    return undefined;
  }
}

const humanize = (id: string): string => id.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]+/g, ' ').trim();

export async function importClaudeArtifact(input: ClaudeArtifactImportInput): Promise<ClaudeArtifactImportResult> {
  const outputDir = input.outputDir ?? '.open-design';
  const rootAbs = path.resolve(input.workspaceRoot);
  const kind = input.kind;
  if (kind !== 'artifact' && kind !== 'export-zip' && kind !== 'html') return { ok: false, error: 'kind must be "artifact", "export-zip" or "html".' };
  const fileAbs = typeof input.path === 'string' && input.path.trim() ? insideWorkspace(rootAbs, input.path.trim()) : undefined;
  if (!fileAbs) return { ok: false, error: 'path must be a file inside the workspace.' };
  const url = input.url?.trim() || undefined;
  if (kind === 'artifact' && !url) return { ok: false, error: "Pass url: the artifact's claude.ai link. For a file with no link, use kind \"html\"." };
  if (url && !/^https:\/\/claude\.ai\//.test(url)) return { ok: false, error: "url must be the artifact's claude.ai link (https://claude.ai/...)." };
  const stat = await fs.stat(fileAbs).catch(() => undefined);
  if (!stat?.isFile()) {
    return {
      ok: false,
      error:
        kind === 'export-zip'
          ? `No ZIP at ${input.path}. Save the Claude Design export ZIP in the workspace first.`
          : `No file at ${input.path}. ${kind === 'artifact' ? 'Read the artifact with your Artifact tool and save it there first.' : 'Save the HTML file there first.'}`,
    };
  }
  if (kind === 'export-zip' && stat.size > ZIP_LIMITS.maxBytes) return { ok: false, error: `The ZIP is larger than ${ZIP_LIMITS.maxBytes / 1048576} MB.` };
  if (kind !== 'export-zip' && stat.size > 16 * 1024 * 1024) return { ok: false, error: 'The file is larger than 16 MB, more than any Claude artifact holds.' };
  const data = await fs.readFile(fileAbs);
  const hash = sha256(data);
  const sourceKind: ClaudeSourceKind = kind === 'export-zip' ? 'claude-design-export' : 'claude-artifact';
  const fileName = path.basename(fileAbs);
  const findings: Finding[] = [];
  const text = kind === 'export-zip' ? '' : data.toString('utf8');
  if (kind === 'export-zip' && !(data[0] === 0x50 && data[1] === 0x4b)) return { ok: false, error: `${input.path} is not a ZIP file.` };
  const react = kind !== 'export-zip' && looksLikeReact(fileName, text);
  if (kind === 'html' && react) findings.push({ check: 'import-react', severity: 'info', message: 'The file is a React component, not a page, so it was wrapped to run as one.' });

  // Name: given, else the page title or component, else the link, else the file.
  let titleGuess: string | undefined;
  if (kind !== 'export-zip') {
    if (react) {
      const r = readReactImports(text, /\.tsx?$/i.test(fileName));
      titleGuess = r.ok && r.componentName ? humanize(r.componentName) : undefined;
    } else titleGuess = cheerio.load(text)('head title').first().text().trim() || undefined;
  }
  const baseName = slugifyCanvasPart(input.name?.trim() || titleGuess || nameFromUrl(url) || fileName.replace(/\.[^.]+$/, ''), 'claude-artifact');
  const importsRel = path.posix.join(outputDir, IMPORTS_DIR);
  const previous = await findPrevious(rootAbs, importsRel, { url, sha256: hash, name: baseName, sourceKind });
  const status: 'new' | 'changed' | 'unchanged' = !previous ? 'new' : previous.sha256 === hash ? 'unchanged' : 'changed';
  const dirName = previous ? path.posix.basename(path.posix.dirname(previous.entryPath)) : await freeName(rootAbs, importsRel, baseName);
  const dirRel = path.posix.join(importsRel, dirName);
  const dirAbs = path.join(rootAbs, dirRel);
  await fs.mkdir(dirAbs, { recursive: true });

  let entryPath: string;
  let title: string;
  let lineage: LineageEntry[] | undefined;
  let originalFile: string | undefined;
  let printPage: string | undefined;
  let otherPages: string[] = [];
  const assets: string[] = [];

  if (kind === 'export-zip') {
    const unpacked = await unpackZip(data, dirAbs);
    if (!unpacked.ok) return { ok: false, error: unpacked.error };
    findings.push(...unpacked.unpacked.findings);
    const pages = await chooseExportPages(dirAbs, unpacked.unpacked.files, input.main);
    if (input.main && pages.standalone !== input.main) findings.push({ check: 'import-partial', severity: 'warning', message: `${input.main} isn't a page in the export, so ${pages.standalone} was taken as the main design.` });
    if (!pages.standalone) return { ok: false, error: 'The ZIP holds no HTML page. Export the design from Claude Design as HTML (a ZIP with the page in it).' };
    if (pages.guessed) findings.push({ check: 'import-format-unknown', severity: 'info', message: `The export's page names aren't ones the importer has seen, so ${pages.standalone} was taken as the main design${pages.others.length ? ` and ${pages.others.join(', ')} imported beside it` : ''}${pages.print ? `, with ${pages.print} kept as the print version` : ''}. Say if another page is the main one.` });
    otherPages = pages.others;
    printPage = pages.print ? path.posix.join(dirRel, pages.print) : undefined;
    entryPath = path.posix.join(dirRel, pages.standalone);
    const entryAbs = path.join(rootAbs, entryPath);
    const intake = await intakeHtml(await fs.readFile(entryAbs, 'utf8'), path.dirname(entryAbs));
    await fs.writeFile(entryAbs, intake.html);
    findings.push(...intake.findings);
    assets.push(...intake.assets.map((a) => path.posix.join(path.posix.dirname(pages.standalone!), a).replace(/^\.\//, '')));
    title = intake.title ?? humanize(dirName);
    lineage = intake.lineage;
  } else if (react) {
    originalFile = path.posix.join(dirRel, fileName.replace(/[^\w.-]+/g, '-'));
    if (path.resolve(rootAbs, originalFile) !== fileAbs) await fs.writeFile(path.join(rootAbs, originalFile), data);
    title = titleGuess ?? humanize(dirName);
    const wrapper = buildReactWrapper({ source: text, fileName: path.posix.basename(originalFile), title });
    findings.push(...wrapper.findings);
    const scan = await intakeHtml(`<html><head></head><body><script>${text.replace(/<\/script/gi, '<\\/script')}</script></body></html>`, dirAbs);
    findings.push(...scan.findings.filter((f) => f.check === 'import-partial' && /Claude/.test(f.message)));
    entryPath = path.posix.join(dirRel, `${dirName}.html`);
    await fs.writeFile(path.join(rootAbs, entryPath), wrapper.html);
  } else {
    const intake = await intakeHtml(text, dirAbs);
    findings.push(...intake.findings);
    assets.push(...intake.assets);
    title = intake.title ?? humanize(dirName);
    lineage = intake.lineage;
    entryPath = path.posix.join(dirRel, `${dirName}.html`);
    await fs.writeFile(path.join(rootAbs, entryPath), intake.html);
  }

  let flattened = false;
  if (input.flatten) {
    const flat = await flattenRendered({ workspaceRoot: rootAbs, entryPath, browserPath: input.browserPath });
    if (flat.ok && !flat.renderError) {
      await fs.writeFile(path.join(rootAbs, entryPath), flat.html);
      flattened = true;
      findings.push({ check: 'import-flattened', severity: 'info', message: 'Flattened: the page was rendered once and saved without scripts, so buttons, forms and anything that moved no longer respond. Import again without flatten to get them back.' });
    } else {
      findings.push({ check: 'import-partial', severity: 'warning', message: `Not flattened (${flat.ok ? flat.renderError : flat.error}); the design keeps its scripts.` });
    }
  }

  const supporting = (await fs.readdir(path.dirname(path.join(rootAbs, entryPath))).catch(() => [] as string[])).filter(
    (f) => f !== path.posix.basename(entryPath) && !f.startsWith(`${path.posix.basename(entryPath)}.`) && f !== 'exports' && !f.startsWith('.'),
  );
  const previousManifest = previous ? await readArtifact({ workspaceRoot: rootAbs, entryPath: previous.entryPath }).catch(() => null) : null;
  const prevMeta = isRecord(previousManifest?.manifest?.metadata) ? (previousManifest!.manifest!.metadata as JsonRecord) : {};
  await writeArtifactManifest({
    workspaceRoot: rootAbs,
    entryPath,
    artifactManifest: {
      kind: 'html',
      renderer: 'html',
      exports: ['png', 'pdf', 'html'],
      title,
      supportingFiles: supporting,
      metadata: {
        ...prevMeta,
        ...(lineage ? { lineage } : {}),
        source: {
          kind: sourceKind,
          ...(url ? { url } : {}),
          importedAt: (input.now ?? new Date()).toISOString(),
          sha256: hash,
          file: fileName,
          ...(react ? { react: true } : {}),
          ...(flattened ? { flattened: true } : {}),
          ...(printPage ? { printPage: path.posix.relative(path.posix.dirname(entryPath), printPage) } : {}),
        },
      },
    },
  });

  // An export with several pages (a desktop and a phone version, or more screens): each page is its own design, in one collection.
  const otherDesigns: Array<{ entryPath: string; title: string; phone: boolean; status: 'new' | 'changed' | 'unchanged' }> = [];
  let collectionId: string | undefined;
  if (otherPages.length) {
    collectionId = `claude-export-${dirName}`.slice(0, 64);
    const mainHtml = await fs.readFile(path.join(rootAbs, entryPath), 'utf8');
    const all = [{ rel: path.posix.basename(entryPath), main: true }, ...otherPages.map((rel) => ({ rel, main: false }))];
    for (const [index, page] of all.entries()) {
      const pageEntry = path.posix.join(dirRel, page.rel);
      const pageAbs = path.join(rootAbs, pageEntry);
      let html: string;
      let pageTitle = title;
      let pageLineage: LineageEntry[] | undefined;
      if (page.main) html = mainHtml;
      else {
        const raw = await fs.readFile(pageAbs, 'utf8');
        const intake = await intakeHtml(raw, path.dirname(pageAbs));
        html = intake.html;
        pageLineage = intake.lineage;
        await fs.writeFile(pageAbs, html);
        findings.push(...intake.findings.filter((f) => !findings.some((g) => g.check === f.check && g.message === f.message)));
        assets.push(...intake.assets.filter((a) => !assets.includes(a)));
        pageTitle = intake.title && intake.title !== title ? intake.title : `${title} (${humanize(page.rel.replace(/\.html?$/i, ''))})`;
      }
      const phone = isPhonePage(page.rel, html);
      const pageHash = sha256(html);
      const prev = await readArtifact({ workspaceRoot: rootAbs, entryPath: pageEntry }).catch(() => null);
      const prevPageMeta = isRecord(prev?.manifest?.metadata) ? (prev!.manifest!.metadata as JsonRecord) : {};
      const prevSource = isRecord(prevPageMeta.source) ? prevPageMeta.source : undefined;
      // The main page's manifest was just written above; keep its fields.
      const base = page.main && isRecord(prev?.manifest) ? (prev!.manifest as JsonRecord) : undefined;
      const baseSource = prevSource ?? {};
      await writeArtifactManifest({
        workspaceRoot: rootAbs,
        entryPath: pageEntry,
        artifactManifest: {
          kind: 'html',
          renderer: 'html',
          exports: ['png', 'pdf', 'html'],
          title: pageTitle,
          supportingFiles: page.main ? (base?.supportingFiles as string[] | undefined) ?? [] : supporting.filter((f) => f !== page.rel && !f.startsWith(`${page.rel}.`)),
          collectionId,
          collectionName: title,
          screenIndex: index,
          metadata: {
            ...prevPageMeta,
            ...(pageLineage ? { lineage: pageLineage } : {}),
            source: { ...baseSource, kind: sourceKind, ...(page.main ? {} : { part: 'page' }), ...(url ? { url } : {}), importedAt: (input.now ?? new Date()).toISOString(), sha256: page.main ? hash : pageHash, file: fileName, page: page.rel, ...(phone ? { viewport: 'phone' } : {}) },
          },
        },
      });
      if (!page.main) otherDesigns.push({ entryPath: pageEntry, title: pageTitle, phone, status: !prevSource ? 'new' : prevSource.sha256 === pageHash ? 'unchanged' : 'changed' });
    }
    const hasPhone = otherDesigns.some((d) => d.phone);
    if (hasPhone && !isPhonePage(path.posix.basename(entryPath), mainHtml) && !hasResponsiveCss(mainHtml)) {
      findings.push({ check: 'import-not-responsive', severity: 'info', message: `The export has a separate phone version, and ${path.posix.basename(entryPath)} has no responsive CSS, so it won't reflow on a phone. Judge the desktop page at desktop size and the phone page at phone size; the phone size check of the desktop page will show it squeezed.` });
    }
  }

  return { ok: true, entryPath, dir: dirRel, title, sourceKind, status, react, flattened, ...(originalFile ? { originalFile } : {}), ...(printPage ? { printPage } : {}), ...(otherDesigns.length ? { otherDesigns, collectionId } : {}), assets, findings };
}

export function formatClaudeArtifactImportResult(result: ClaudeArtifactImportResult, options: { activeDesignSystem?: boolean } = {}): string {
  if (!result.ok) return `Not imported: ${result.error}`;
  const what = result.sourceKind === 'claude-design-export' ? 'Claude Design export' : result.react ? 'React artifact' : 'Claude artifact';
  const lines = [
    `Imported the ${what} "${result.title}" as a design: ${result.entryPath} (${result.status}${result.status === 'unchanged' ? ': same content as the last import, comments and checks kept' : result.status === 'changed' ? ': updated in place, comments and checks kept' : ''}).`,
  ];
  if (result.react) lines.push(`It runs as a page: pinned React ${REACT_RUNTIME.react}, Babel and Tailwind load from CDNs when it renders. The original component is kept at ${result.originalFile}.`);
  if (result.flattened) lines.push('Flattened: saved without scripts, so it no longer responds to clicks.');
  if (result.otherDesigns?.length) {
    lines.push(`The export has ${result.otherDesigns.length + 1} pages, so each is its own design, in one collection "${result.collectionId}" with the main page:`);
    for (const d of result.otherDesigns) lines.push(`- ${d.title}: ${d.entryPath} (${d.status}${d.phone ? ', laid out for a phone' : ''})`);
  }
  if (result.printPage) lines.push(`The export's print version is kept beside it: ${result.printPage}.`);
  if (result.assets.length) lines.push(`Moved ${result.assets.length} inline image${result.assets.length === 1 ? '' : 's'} or font${result.assets.length === 1 ? '' : 's'} into assets/.`);
  for (const f of result.findings) lines.push(`${f.severity.toUpperCase()} [${f.check}] ${f.message}`);
  if (result.otherDesigns?.length) lines.push(`Next: check each design (check_feima_design_artifact with each entryPath; judge a phone page at phone size), then carry on with what the user asked. To present them together, build a showcase with collectionId "${result.collectionId}".`);
  else lines.push(`Next: check it (check_feima_design_artifact with entryPath "${result.entryPath}"), then carry on with what the user asked (resize, restyle, export).`);
  if (!options.activeDesignSystem) lines.push(`To make later designs match it, offer to take a design system from it: extract_feima_design_design_system with sources [{ kind: "html", path: "${result.entryPath}" }] (add the check's desktop screenshot as { kind: "screenshot" } for colours a stylesheet doesn't declare).`);
  return lines.join('\n');
}
