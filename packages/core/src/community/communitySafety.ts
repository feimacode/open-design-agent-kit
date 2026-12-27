// The safety check on a community design's files (openspec add-community-designs):
// nothing loads from another host, calls out, runs text as code or hides a script.
// It catches carelessness and the common tricks; a maintainer still reads the code,
// and the gallery shows the page in a sandboxed frame with a content policy.
import { parse } from '@babel/parser';
import * as cheerio from 'cheerio';
import * as path from 'node:path';

export interface SafetyProblem {
  file: string;
  line: number;
  message: string;
}

export interface CommunityFile {
  path: string;
  data: Buffer;
}

const FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
/** Names that reach the network, start another context or turn text into code. */
const BLOCKED: Readonly<Record<string, string>> = {
  fetch: 'makes a network call (fetch)',
  XMLHttpRequest: 'makes a network call (XMLHttpRequest)',
  WebSocket: 'makes a network call (WebSocket)',
  WebTransport: 'makes a network call (WebTransport)',
  EventSource: 'makes a network call (EventSource)',
  RTCPeerConnection: 'makes a network call (RTCPeerConnection)',
  sendBeacon: 'makes a network call (sendBeacon)',
  serviceWorker: 'installs a service worker',
  importScripts: 'loads a script (importScripts)',
  Worker: 'starts a worker',
  SharedWorker: 'starts a worker',
  eval: 'runs text as code (eval)',
  Function: 'runs text as code (Function)',
  atob: 'decodes hidden text (atob)',
  unescape: 'decodes hidden text (unescape)',
};
/** Blocked as a member of anything: `navigator.sendBeacon`, `document.write`, `x.constructor("…")`. */
const BLOCKED_MEMBERS: Readonly<Record<string, string>> = {
  sendBeacon: BLOCKED.sendBeacon,
  serviceWorker: BLOCKED.serviceWorker,
  constructor: 'reaches the Function constructor (constructor)',
  __proto__: 'reaches the Function constructor (__proto__)',
  write: 'writes markup into the page (document.write)',
  writeln: 'writes markup into the page (document.writeln)',
  srcdoc: 'builds a frame (srcdoc)',
  cookie: 'reads cookies',
};
const GLOBALS = new Set(['window', 'globalThis', 'self', 'top', 'parent', 'frames', 'document', 'navigator', 'location', 'opener']);

const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

type Node = { type: string; loc?: { start: { line: number } }; [key: string]: unknown };
const isNode = (v: unknown): v is Node => !!v && typeof v === 'object' && typeof (v as Node).type === 'string';

/** An address on another host, or undefined. SVG's own namespace names aren't addresses. */
function remoteHost(value: string): string | undefined {
  // Browsers drop tabs and newlines inside an address and read a backslash as a slash.
  const m = /^\s*(?:https?:|wss?:|ftp:)?[\\/]{2}([^\\/\s"'?#)]+)/i.exec(value.replace(/[\t\n\r]/g, ''));
  if (!m) return /^\s*(?:https?|wss?|ftp):/i.test(value) ? value.trim().slice(0, 60) : undefined;
  const host = m[1].toLowerCase();
  return host === 'www.w3.org' ? undefined : host;
}

function scriptProblems(code: string, file: string, firstLine: number, handler = false): SafetyProblem[] {
  const out: SafetyProblem[] = [];
  let ast: Node;
  try {
    ast = parse(code, { sourceType: 'unambiguous', allowReturnOutsideFunction: handler, startLine: firstLine }).program as unknown as Node;
  } catch (err) {
    return [{ file, line: firstLine, message: `script that can't be read: ${err instanceof Error ? err.message : String(err)}` }];
  }
  const nameOf = (n: unknown): string | undefined => (isNode(n) && n.type === 'Identifier' ? (n.name as string) : undefined);
  const text = (n: unknown): string | undefined => {
    if (!isNode(n)) return undefined;
    if (n.type === 'StringLiteral') return n.value as string;
    if (n.type === 'TemplateLiteral') return (n.quasis as Array<{ value: { cooked?: string } }>).map((q) => q.value.cooked ?? '').join('');
    if (n.type === 'BinaryExpression' && n.operator === '+') {
      const [l, r] = [text(n.left), text(n.right)];
      return l === undefined && r === undefined ? undefined : `${l ?? ''}${r ?? ''}`;
    }
    return undefined;
  };
  const member = (n: Node): string | undefined => (n.computed ? text(n.property) : nameOf(n.property));
  const root = (n: unknown): string | undefined => (isNode(n) && /MemberExpression$/.test(n.type) ? root(n.object) : nameOf(n));
  const visit = (n: Node, parent?: Node, key?: string): void => {
    const add = (message: string): void => void out.push({ file, line: n.loc?.start.line ?? firstLine, message });
    if (n.type === 'Identifier') {
      const name = n.name as string;
      const isName = parent && ((/MemberExpression$/.test(parent.type) && key === 'property' && !parent.computed) || (/^(Object|Class)(Property|Method)$/.test(parent.type) && key === 'key' && !parent.computed));
      if (!isName && has(BLOCKED, name)) add(BLOCKED[name]);
    } else if (/MemberExpression$/.test(n.type)) {
      const name = member(n);
      const onGlobal = GLOBALS.has(nameOf(n.object) ?? '');
      if (name === undefined) {
        if (n.computed && onGlobal) add('looks up a built-in by a computed name');
      } else if (has(BLOCKED_MEMBERS, name) && !(name === 'write' && root(n.object) !== 'document' && !onGlobal)) {
        add(BLOCKED_MEMBERS[name]);
      } else if (onGlobal && has(BLOCKED, name)) add(BLOCKED[name]);
      else if (onGlobal && name === 'open') add('opens another page (window.open)');
    } else if (n.type === 'ImportExpression' || (n.type === 'CallExpression' && isNode(n.callee) && n.callee.type === 'Import')) {
      add('loads a script (dynamic import)');
    } else if (/^(Import|ExportNamed|ExportAll)Declaration$/.test(n.type) && isNode(n.source)) {
      add('imports another file; put the script in the page');
    } else if (n.type === 'CallExpression' || n.type === 'NewExpression') {
      const callee = isNode(n.callee) && /MemberExpression$/.test(n.callee.type) ? member(n.callee) : nameOf(n.callee);
      const args = n.arguments as unknown[];
      if (/^set(Timeout|Interval)$/.test(callee ?? '') && text(args[0]) !== undefined) add(`runs text as code (${callee} with a string)`);
      if (nameOf(n.callee) === 'open') add('opens another page (window.open)');
      if (isNode(n.callee) && /MemberExpression$/.test(n.callee.type) && /^(assign|replace)$/.test(callee ?? '') && /(^|\.)location$/.test(chain(n.callee.object))) add('sends the visitor to another page (location)');
    } else if (n.type === 'AssignmentExpression') {
      const target = chain(n.left);
      if (/(^|\.)location(\.href)?$/.test(target)) add('sends the visitor to another page (location)');
    }
    if (n.type === 'StringLiteral' || n.type === 'TemplateElement') {
      const value = n.type === 'StringLiteral' ? (n.value as string) : ((n.value as { cooked?: string }).cooked ?? '');
      const at = /(?:https?|wss?|ftp):[\\/]{2}[^\s"'<>)]+|^\s*\/\/[\w-]+\.[^\s"'<>)]+/gi;
      for (const m of value.matchAll(at)) {
        const host = remoteHost(m[0]);
        if (host) add(`names another host in a script (${host})`);
      }
      if (/<\s*(script|iframe|object|embed)\b|javascript:/i.test(value)) add('builds a script or a frame from text');
      // A drawn QR code is a long row of 0s and 1s; anything else this long is hiding something.
      if (/^[A-Za-z0-9+/=_-]{400,}$/.test(value.trim()) && !/^[01]+$/.test(value.trim())) add('holds a long encoded text');
    }
    for (const [k, v] of Object.entries(n)) {
      if (k === 'loc' || k === 'extra') continue;
      if (Array.isArray(v)) v.forEach((c) => isNode(c) && visit(c, n, k));
      else if (isNode(v)) visit(v, n, k);
    }
  };
  const chain = (n: unknown): string => {
    if (!isNode(n)) return '';
    if (/MemberExpression$/.test(n.type)) return `${chain(n.object)}.${member(n) ?? '?'}`;
    return nameOf(n) ?? '';
  };
  visit(ast);
  return out;
}

function styleProblems(css: string, file: string, firstLine: number): SafetyProblem[] {
  const out: SafetyProblem[] = [];
  // Comments go but keep their lines; escapes are read as the browser reads them.
  const plain = css
    .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ''))
    .replace(/\\([0-9a-f]{1,6})\s?/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/\\([^\n0-9a-f])/gi, '$1');
  for (const m of plain.matchAll(/(?:url\(\s*|["'])\s*["']?((?:(?:https?|wss?|ftp):)?[\\/]{2}[^\s"')]+)/gi)) {
    const host = remoteHost(m[1]);
    if (host && !FONT_HOSTS.has(host)) out.push({ file, line: firstLine + plain.slice(0, m.index).split('\n').length - 1, message: `loads from another host in a style (${host})` });
  }
  return out;
}

/** Tags that hold another page or change how addresses are read. */
const BLOCKED_TAGS = new Set(['iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'base', 'portal', 'fencedframe']);
const DATA_SCRIPTS = /^application\/(ld\+)?json$/i;
const CODE_SCRIPTS = /^(|module|text\/javascript|application\/javascript|text\/ecmascript|application\/ecmascript|text\/od-sound)$/i;

function markupProblems(html: string, file: string, svg: boolean, scripting = false): SafetyProblem[] {
  const out: SafetyProblem[] = [];
  const $ = cheerio.load(html, { sourceCodeLocationInfo: true, scriptingEnabled: scripting, ...(svg ? { xml: { xmlMode: true, withStartIndices: true } } : {}) } as cheerio.CheerioOptions);
  const lineOf = (el: unknown): number => {
    const e = el as { sourceCodeLocation?: { startLine: number } | null; startIndex?: number | null };
    return e.sourceCodeLocation?.startLine ?? (typeof e.startIndex === 'number' ? html.slice(0, e.startIndex).split('\n').length : 1);
  };
  const walk = $('*').toArray();
  // A <template>'s content is outside the tree cheerio searches.
  for (const t of $('template').toArray()) walk.push(...$((t as unknown as { children: typeof walk }).children).find('*').addBack().toArray().filter((n) => (n as unknown as { type: string }).type !== 'text'));
  for (const el of new Set(walk)) {
    const e = el as unknown as { name?: string; attribs?: Record<string, string> };
    const tag = (e.name ?? '').toLowerCase().replace(/^svg:/, '');
    const attrs = e.attribs ?? {};
    const line = lineOf(el);
    const add = (message: string): void => void out.push({ file, line, message });
    if (BLOCKED_TAGS.has(tag)) add(`<${tag}> isn't allowed`);
    if (svg && (tag === 'script' || tag === 'foreignobject')) add(`<${tag}> isn't allowed in an SVG file`);
    if (tag === 'meta' && /^\s*(refresh|content-security-policy)/i.test(attrs['http-equiv'] ?? '')) add(`<meta http-equiv="${attrs['http-equiv']}"> isn't allowed`);
    if (tag === 'script' && !svg) {
      const type = (attrs.type ?? '').trim();
      if (!attrs.src && CODE_SCRIPTS.test(type)) out.push(...scriptProblems($(el).text() || ($(el).html() ?? ''), file, line));
      else if (!attrs.src && !DATA_SCRIPTS.test(type)) add(`<script type="${type}"> isn't allowed`);
      if (attrs.src && /^\s*data:/i.test(attrs.src)) add('script in a data: address');
    }
    if (tag === 'style') out.push(...styleProblems($(el).text() || ($(el).html() ?? ''), file, line));
    for (const [rawName, value] of Object.entries(attrs)) {
      const name = rawName.toLowerCase();
      if (name.startsWith('xmlns')) continue;
      if (name.startsWith('on')) out.push(...scriptProblems(value, file, line, true).map((x) => ({ ...x, line })));
      if (name === 'style') out.push(...styleProblems(value, file, line).map((x) => ({ ...x, line })));
      if (name === 'srcdoc' || name === 'ping') add(`the ${name} attribute isn't allowed`);
      // eslint-disable-next-line no-control-regex
      const bare = value.replace(/[\u0000-\u0020]/g, '').toLowerCase();
      if (/^(javascript|vbscript):/.test(bare)) add('script in an address');
      if (/^data:text\/html|^data:application\/(xhtml|javascript)/.test(bare)) add('a page or script in a data: address');
      if (/^(src|href|xlink:href|poster|data|background|manifest|action|formaction|srcset|imagesrcset|values|from|to)$/.test(name)) {
        const addresses = name.endsWith('srcset') ? value.split(',') : [value];
        for (const a of addresses) {
          const host = remoteHost(a);
          if (!host) continue;
          // A link a visitor can click is fine; what the page loads or sends isn't.
          if (tag === 'a' || tag === 'area') continue;
          if (tag === 'link' && /^(stylesheet|preconnect|dns-prefetch|preload)$/i.test((attrs.rel ?? '').trim()) && FONT_HOSTS.has(host)) continue;
          add(name === 'action' || name === 'formaction' ? `sends a form to another host (${host})` : `loads from another host (${host})`);
        }
      }
    }
  }
  return out;
}

const PICTURES = /\.(png|jpe?g|webp|gif|avif)$/i;
/** What a design's folder may hold, and how the first bytes of a picture or font begin. */
const MAGIC: ReadonlyArray<[RegExp, (b: Buffer) => boolean]> = [
  [/\.png$/i, (b) => b.toString('latin1', 1, 4) === 'PNG'],
  [/\.jpe?g$/i, (b) => b[0] === 0xff && b[1] === 0xd8],
  [/\.webp$/i, (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP'],
  [/\.gif$/i, (b) => b.toString('latin1', 0, 3) === 'GIF'],
  [/\.avif$/i, (b) => b.toString('latin1', 4, 8) === 'ftyp'],
  [/\.woff2$/i, (b) => b.toString('latin1', 0, 4) === 'wOF2'],
];
const TEXT = /\.(html|css|js|svg|json|csv|md|txt)$/i;

export function isPicture(file: string): boolean {
  return PICTURES.test(file);
}

/** Every safety problem in a design's files, with its file and line. */
export function communitySafetyProblems(files: readonly CommunityFile[]): SafetyProblem[] {
  const out: SafetyProblem[] = [];
  for (const { path: file, data } of files) {
    if (!/^[A-Za-z0-9][\w.-]*(\/[A-Za-z0-9][\w.-]*)*$/.test(file)) out.push({ file, line: 1, message: 'file names use letters, digits, dots, dashes and underscores' });
    const magic = MAGIC.find(([re]) => re.test(file));
    if (magic) {
      if (!magic[1](data)) out.push({ file, line: 1, message: `isn't really a ${path.extname(file)} file` });
      continue;
    }
    if (!TEXT.test(file)) {
      out.push({ file, line: 1, message: 'this kind of file is not allowed' });
      continue;
    }
    const text = data.toString('utf8');
    if (text.includes('\0')) out.push({ file, line: 1, message: "isn't plain text" });
    if (/\.html$/i.test(file)) {
      // <noscript> holds text with scripts on and markup with them off, and each reading can hide something from the other.
      out.push(...markupProblems(text, file, false, true), ...markupProblems(text, file, false, false));
    } else if (/\.svg$/i.test(file)) out.push(...markupProblems(text, file, true));
    else if (/\.css$/i.test(file)) out.push(...styleProblems(text, file, 1));
    else if (/\.js$/i.test(file)) out.push(...scriptProblems(text, file, 1));
  }
  const seen = new Set<string>();
  return out.filter((x) => {
    const k = `${x.file}:${x.line}:${x.message}`;
    return !seen.has(k) && !!seen.add(k);
  });
}
