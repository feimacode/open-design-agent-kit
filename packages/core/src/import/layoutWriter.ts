// The shared writer for imported designs (openspec add-design-file-import,
// moved out of the Canva import): each rebuilt page becomes one fixed-size
// HTML design (or one slide of a deck), registered with metadata.origin and
// a hash per page, so importing the same source again reports new, changed
// and unchanged pages. The Canva import and the file import both write
// through here; what differs is only how each reads its source into pages.
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import type { Finding } from '../poster/preflight';
import { readArtifact, writeArtifactManifest } from '../vendored/artifactCreate';
import type { JsonRecord } from '../vendored/artifactManifest';
import { googleFontLinks } from './importFonts';
import { writeImportSource, type SourceElement } from './importSource';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
export const escHtml = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const escAttr = (s: string): string => escHtml(s).replace(/"/g, '&quot;');
export const px = (n: number): string => `${Math.round(n * 100) / 100}px`;

/** Stable JSON for hashing: keys sorted. */
export function stableJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableJson).join(',')}]`;
  if (isRecord(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stableJson(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

export function slugifyPart(text: string, fallback: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48)
      .replace(/-+$/, '') || fallback
  );
}

/** One page as a fixed-size HTML document. */
export function pageDocument(input: { title: string; lang?: string; width: number; height: number; families: Iterable<string>; source: string; pageClass: string; body: string }): string {
  const fontsLink = googleFontLinks([...input.families].sort());
  return `<!doctype html>
<html lang="${escAttr(input.lang ?? 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${Math.round(input.width)}">
<title>${escHtml(input.title)}</title>
${fontsLink}<style>html,body{margin:0}body{width:${px(input.width)};min-height:${px(input.height)}}.${input.pageClass} p{margin:0}</style>
</head>
<body data-od-source="${escAttr(input.source)}">
${input.body}
</body>
</html>
`;
}

/** Several pages as one deck: each page's root becomes a slide. */
export function deckDocument(input: { title: string; lang?: string; width: number; height: number; families: Iterable<string>; source: string; pageClass: string; bodies: string[] }): string {
  const fontsLink = googleFontLinks([...input.families].sort());
  return `<!doctype html>
<html lang="${escAttr(input.lang ?? 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(input.title)}</title>
${fontsLink}<style>html,body{margin:0;background:#e9e9e9}.${input.pageClass}{margin:0 auto 24px}.${input.pageClass} p{margin:0}</style>
</head>
<body data-od-source="${escAttr(input.source)}" data-od-deck-size="${Math.round(input.width)}x${Math.round(input.height)}">
${input.bodies.map((b) => b.replace(`class="${input.pageClass}"`, `class="${input.pageClass} slide"`)).join('\n')}
</body>
</html>
`;
}

export interface ImportBox {
  id: string;
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface ImportedPage {
  page: number;
  entryPath: string;
  status: 'new' | 'changed' | 'unchanged';
  width: number;
  height: number;
  /** Element boxes, for the fidelity check. */
  boxes: ImportBox[];
  /** The reference picture, workspace-relative. */
  referencePng?: string;
}

export interface PageToWrite {
  number: number;
  width: number;
  height: number;
  title: string;
  /** The page's whole document (one design per page). */
  html: string;
  /** The page's root element (a slide of a deck). */
  body: string;
  families: string[];
  hash: string;
  boxes: ImportBox[];
  /** The reference picture, relative to the import folder. */
  referencePng?: string;
  /** Source values of the rebuilt elements, for the import review (import-source.json). */
  source?: SourceElement[];
  /** Every value was read off a picture. */
  estimate?: boolean;
}

export interface WriteImportedInput {
  workspaceRoot: string;
  /** The import folder, workspace-relative. */
  dirRel: string;
  title: string;
  lang?: string;
  deck: boolean;
  collectionId?: string;
  source: string;
  pageClass: string;
  pages: PageToWrite[];
  /** Fonts the source named that stand-ins replace. */
  fonts: string[];
  /** metadata.origin for one design: its pages, hash and (a deck) the hash of each page. */
  origin: (info: { pages: number[]; hash: string; pageHashes?: string[]; previous?: Record<string, unknown> }) => Record<string, unknown>;
  /** More metadata to merge in (after the previous version's). */
  metadata?: JsonRecord;
  /** The route, for import-source.json (canva, pptx, pdf, svg, picture). */
  route?: string;
}

/** Writes each page as a design (or all as one deck) and registers it; returns each page with its status. */
export async function writeImportedDesigns(input: WriteImportedInput): Promise<ImportedPage[]> {
  const out: ImportedPage[] = [];
  const ref = (p: PageToWrite) => (p.referencePng ? path.posix.join(input.dirRel, p.referencePng) : undefined);
  if (input.deck) {
    const entryPath = path.posix.join(input.dirRel, 'deck.html');
    const first = input.pages[0]!;
    const families = new Set(input.pages.flatMap((p) => p.families));
    const html = deckDocument({ title: input.title, lang: input.lang, width: first.width, height: first.height, families, source: input.source, pageClass: input.pageClass, bodies: input.pages.map((p) => p.body) });
    const hash = createHash('sha256').update(input.pages.map((p) => p.hash).join(',')).digest('hex').slice(0, 16);
    const previous = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath }).catch(() => null);
    const prevMeta = isRecord(previous?.manifest?.metadata) ? (previous!.manifest!.metadata as JsonRecord) : {};
    const prevOrigin = isRecord(prevMeta.origin) ? prevMeta.origin : undefined;
    const prevHashes = Array.isArray(prevOrigin?.pageHashes) ? (prevOrigin!.pageHashes as unknown[]) : [];
    for (const [i, p] of input.pages.entries()) {
      out.push({ page: p.number, entryPath, status: !previous ? 'new' : prevHashes[i] === p.hash ? 'unchanged' : 'changed', width: p.width, height: p.height, boxes: p.boxes, referencePng: ref(p) });
    }
    await fs.writeFile(path.join(input.workspaceRoot, entryPath), html);
    await writeArtifactManifest({
      workspaceRoot: input.workspaceRoot,
      entryPath,
      artifactManifest: {
        kind: 'deck',
        renderer: 'html',
        exports: ['html', 'standalone', 'site', 'png', 'jpeg', 'pdf', 'pptx'],
        title: input.title,
        supportingFiles: ['assets'],
        metadata: {
          ...prevMeta,
          ...(input.metadata ?? {}),
          size: { width: first.width, height: first.height },
          fonts: input.fonts,
          origin: input.origin({ pages: input.pages.map((p) => p.number), hash, pageHashes: input.pages.map((p) => p.hash), previous: prevOrigin }),
        } as JsonRecord,
      },
    });
    await writeSourceFor(input, input.pages.map((p, i) => ({ p, entryPath, index: i })));
    return out;
  }
  const placed: Array<{ p: PageToWrite; entryPath: string; index: number }> = [];
  for (const [i, p] of input.pages.entries()) {
    const entryPath = path.posix.join(input.dirRel, `page-${p.number}.html`);
    const previous = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath }).catch(() => null);
    const prevMeta = isRecord(previous?.manifest?.metadata) ? (previous!.manifest!.metadata as JsonRecord) : {};
    const prevOrigin = isRecord(prevMeta.origin) ? prevMeta.origin : undefined;
    const status: ImportedPage['status'] = !previous ? 'new' : prevOrigin?.hash === p.hash ? 'unchanged' : 'changed';
    await fs.writeFile(path.join(input.workspaceRoot, entryPath), p.html);
    await writeArtifactManifest({
      workspaceRoot: input.workspaceRoot,
      entryPath,
      artifactManifest: {
        kind: 'html',
        renderer: 'html',
        exports: ['html', 'standalone', 'site', 'png', 'jpeg', 'pdf'],
        title: p.title,
        supportingFiles: ['assets'],
        ...(input.collectionId ? { collectionId: input.collectionId, collectionName: input.title, screenIndex: i } : {}),
        metadata: {
          ...prevMeta,
          ...(input.metadata ?? {}),
          size: { width: p.width, height: p.height },
          fonts: input.fonts,
          origin: input.origin({ pages: [p.number], hash: p.hash, previous: prevOrigin }),
        } as JsonRecord,
      },
    });
    out.push({ page: p.number, entryPath, status, width: p.width, height: p.height, boxes: p.boxes, referencePng: ref(p) });
    placed.push({ p, entryPath, index: 0 });
  }
  await writeSourceFor(input, placed);
  return out;
}

/** import-source.json for the pages just written (openspec add-import-diff-review). */
async function writeSourceFor(input: WriteImportedInput, placed: Array<{ p: PageToWrite; entryPath: string; index: number }>): Promise<void> {
  if (!input.route) return;
  await writeImportSource(input.workspaceRoot, input.dirRel, {
    route: input.route,
    writtenAt: new Date().toISOString(),
    pages: placed.map(({ p, entryPath, index }) => ({
      page: p.number,
      entryPath,
      index,
      width: p.width,
      height: p.height,
      ...(p.referencePng ? { reference: path.posix.join(input.dirRel, p.referencePng) } : {}),
      ...(p.estimate ? { estimate: true } : {}),
      elements: p.source ?? [],
    })),
  });
}

/** One line per page for elements shown as pictures, not one per element. */
export function groupFlattened(findings: Finding[]): Finding[] {
  const out: Finding[] = [];
  const counts = new Map<string, { n: number; first: Finding }>();
  for (const f of findings) {
    if (f.check !== 'import-flattened') {
      out.push(f);
      continue;
    }
    const key = `${f.severity}:${/^Page \d+/.exec(f.message)?.[0] ?? ''}`;
    const c = counts.get(key);
    if (c) c.n++;
    else counts.set(key, { n: 1, first: f });
  }
  for (const { n, first } of counts.values()) out.push(n === 1 ? first : { ...first, message: `${first.message} (and ${n - 1} more like it on this page)` });
  return out;
}

/** Counts by status, for replies. */
export function statusCounts(pages: ImportedPage[]): string {
  const n = (s: ImportedPage['status']) => pages.filter((p) => p.status === s).length;
  return `${n('new')} new, ${n('changed')} changed, ${n('unchanged')} unchanged`;
}
