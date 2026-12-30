// Design facts for views (openspec add-design-views), read on the server from
// the manifest, the canvas format table and the entry HTML, so the previews
// and export capture all draw the same view.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { getFormat, mmToPx } from '../../poster/formats';
import { parseDevice } from '../deviceShell';
import { cardPx } from './registry';
import { ownMockupProblem } from './scenes';
import type { DesignChannel, DesignFacts, OriginalOverlay, OwnMockup } from './types';

type JsonRecord = Record<string, unknown>;

const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

function decode(t: string): string {
  return t
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Screen formats that are not posts in a feed: they get the paper sheet, not a feed card. */
const NOT_FEED = /^(?:email-header|banner-)/;

/** Whether the page is an HTML email: an email skill, or the table layout emails use. */
export function looksLikeEmail(html: string, sourceSkillId: string | undefined): boolean {
  if (sourceSkillId && /email/i.test(sourceSkillId)) return true;
  return /<table\b[^>]*role\s*=\s*["']presentation["']/i.test(html) && /max-width:\s*6[0-6]0px|width\s*=\s*["']6[0-6]0["']/i.test(html);
}

/** The subject, preheader and sender an inbox shows: the title, a preheader element or meta, and meta od-sender. */
export function emailHeader(html: string): { subject?: string; preheader?: string; sender?: string } {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  const pre = /<([a-z]+)\b[^>]*class\s*=\s*["'][^"']*preheader[^"']*["'][^>]*>([\s\S]*?)<\/\1>/i.exec(html)?.[2];
  const meta = (name: string): string | undefined => {
    const tag = new RegExp(`<meta\\b[^>]*name\\s*=\\s*["']${name}["'][^>]*>`, 'i').exec(html)?.[0];
    const m = tag ? /content\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag) : null;
    return m ? decode(m[1] ?? m[2] ?? '') || undefined : undefined;
  };
  const subject = title ? decode(title) : undefined;
  const preheader = pre ? decode(pre) : meta('preheader') ?? meta('description');
  const sender = meta('od-sender');
  return { ...(subject ? { subject } : {}), ...(preheader ? { preheader: preheader.slice(0, 140) } : {}), ...(sender ? { sender } : {}) };
}

/** A deck's stage size from <deck-stage width height>, else 1920×1080. */
function deckSize(html: string): { width: number; height: number } {
  const tag = /<deck-stage\b[^>]*>/i.exec(html)?.[0];
  const n = (name: string): number | undefined => {
    const v = tag ? new RegExp(`\\b${name}\\s*=\\s*["']?(\\d{3,4})`, 'i').exec(tag)?.[1] : undefined;
    return v ? Number(v) : undefined;
  };
  return { width: n('width') ?? 1920, height: n('height') ?? 1080 };
}

/** Builds the facts for a design from its manifest and entry HTML. */
export function designFacts(input: { manifest: JsonRecord | null | undefined; html: string }): DesignFacts {
  const manifest = input.manifest ?? {};
  const metadata = (manifest.metadata && typeof manifest.metadata === 'object' ? manifest.metadata : {}) as JsonRecord;
  const kind = str(manifest.kind);
  const title = str(manifest.title);
  const sourceSkillId = str(manifest.sourceSkillId);
  const device = parseDevice(input.html)?.device;
  const format = getFormat(str(metadata.format));
  const cardCount = Math.max(1, (input.html.match(/\bdata-od-card\b/g) ?? []).length);
  let channel: DesignChannel = 'page';
  if (device) channel = 'device';
  else if (kind === 'deck') channel = 'deck';
  else if (format?.medium === 'print') channel = 'print';
  else if (format && format.medium === 'screen') channel = NOT_FEED.test(format.id) ? 'screen-card' : 'social';
  else if (looksLikeEmail(input.html, sourceSkillId)) channel = 'email';
  const facts: DesignFacts = { channel, ...(kind ? { kind } : {}), ...(title ? { title } : {}), ...(device ? { device } : {}) };
  if (format) {
    facts.formatId = format.id;
    facts.formatLabel = format.label;
    if (format.medium === 'print') {
      const bleed = format.bleed ?? 0;
      facts.card = { width: cardPx(mmToPx(format.width + 2 * bleed)), height: cardPx(mmToPx(format.height + 2 * bleed)), count: cardCount };
      const panels = (format.fold ?? format.menu)?.panels[0] ?? [];
      const atMm: number[] = [];
      let acc = 0;
      for (const p of panels.slice(0, -1)) atMm.push((acc += p));
      facts.print = {
        trimWidthMm: format.width,
        trimHeightMm: format.height,
        bleedMm: bleed,
        safeMm: format.safeInset,
        folds: { axis: (format.fold ?? format.menu)?.axis ?? 'x', atMm },
        ...(format.cornerRadius ? { cornerRadiusMm: format.cornerRadius } : {}),
      };
    } else {
      facts.card = { width: format.width, height: format.height, count: format.multiCard ? cardCount : 1 };
    }
  } else if (channel === 'deck') {
    const s = deckSize(input.html);
    facts.card = { width: s.width, height: s.height, count: 1 };
  }
  if (channel === 'email') facts.email = emailHeader(input.html);
  return facts;
}

/** The person's own mockup photos for a design: views/mockups/<id>.json beside its entry, each naming an image beside it. Images are workspace-relative paths. */
export async function readOwnMockups(workspaceRoot: string, entryPath: string): Promise<{ mockups: OwnMockup[]; problems: string[] }> {
  const dir = path.join(path.dirname(path.resolve(workspaceRoot, entryPath)), 'views', 'mockups');
  const names = await fs.readdir(dir).catch(() => [] as string[]);
  const mockups: OwnMockup[] = [];
  const problems: string[] = [];
  for (const name of names.filter((n) => n.endsWith('.json')).sort()) {
    const id = name.slice(0, -5).replace(/[^A-Za-z0-9_-]/g, '-');
    try {
      const raw = JSON.parse(await fs.readFile(path.join(dir, name), 'utf8')) as Partial<OwnMockup>;
      const problem = ownMockupProblem(raw);
      if (problem) {
        problems.push(`views/mockups/${name} ${problem}.`);
        continue;
      }
      const image = path.resolve(dir, String(raw.image));
      if (!image.startsWith(dir + path.sep)) {
        problems.push(`views/mockups/${name}: the image must be in the same folder.`);
        continue;
      }
      await fs.access(image);
      mockups.push({
        id,
        label: str(raw.label) ?? id,
        image: path.relative(path.resolve(workspaceRoot), image).split(path.sep).join('/'),
        width: Number(raw.width),
        height: Number(raw.height),
        corners: raw.corners as [number, number][],
      });
    } catch (err) {
      problems.push(`views/mockups/${name}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return { mockups, problems };
}

/**
 * The Original overlay for an imported design (openspec add-import-diff-review): its first
 * page's reference picture and the last review's differences there. Paths are workspace-relative.
 */
export async function readOriginalOverlay(workspaceRoot: string, entryPath: string, manifest: JsonRecord | null | undefined): Promise<OriginalOverlay | undefined> {
  const metadata = (manifest?.metadata && typeof manifest.metadata === 'object' ? manifest.metadata : {}) as JsonRecord;
  if (!metadata.origin || typeof metadata.origin !== 'object') return undefined;
  const srcFile = path.join(path.dirname(path.resolve(workspaceRoot, entryPath)), 'import-source.json');
  const source = JSON.parse(await fs.readFile(srcFile, 'utf8').catch(() => '{}')) as { pages?: Array<{ entryPath?: string; index?: number; page?: number; width?: number; height?: number; reference?: string }> };
  const page = (source.pages ?? []).filter((p) => p.entryPath === entryPath).sort((a, b) => (a.index ?? 0) - (b.index ?? 0))[0];
  if (!page?.reference || !page.width || !page.height) return undefined;
  if (!(await fs.stat(path.resolve(workspaceRoot, page.reference)).then((st) => st.isFile()).catch(() => false))) return undefined;
  const review = (metadata.importReview && typeof metadata.importReview === 'object' ? metadata.importReview : {}) as { differences?: unknown; pictures?: unknown };
  const diffs = (Array.isArray(review.differences) ? review.differences : []) as Array<Record<string, unknown>>;
  const pictures = (Array.isArray(review.pictures) ? review.pictures : []) as Array<{ page?: number; heatmap?: string }>;
  const heatmap = pictures.find((p) => p.page === page.page)?.heatmap;
  const marks = diffs
    .filter((d) => d.page === page.page && (d.index ?? 0) === (page.index ?? 0) && d.box && typeof d.box === 'object')
    .slice(0, 60)
    .map((d) => {
      const b = d.box as { x: number; y: number; w: number; h: number };
      return { n: Number(d.n), fingerprint: String(d.fingerprint), label: String(d.label ?? ''), property: String(d.property ?? ''), original: String(d.original ?? ''), rebuilt: String(d.rebuilt ?? ''), open: d.open !== false, snap: d.snap === true, ...(typeof d.decision === 'string' ? { decision: d.decision } : {}), x: b.x, y: b.y, w: b.w, h: b.h };
    });
  return { image: page.reference, ...(heatmap ? { heatmap } : {}), width: page.width, height: page.height, marks };
}

/** Facts for a registered design on disk; own mockups keep workspace-relative image paths. */
export async function readDesignFacts(workspaceRoot: string, entryPath: string): Promise<DesignFacts | undefined> {
  const abs = path.resolve(workspaceRoot, entryPath);
  const html = await fs.readFile(abs, 'utf8').catch(() => undefined);
  if (html === undefined) return undefined;
  const manifest = JSON.parse(await fs.readFile(`${abs}.artifact.json`, 'utf8').catch(() => '{}')) as JsonRecord;
  const facts = designFacts({ manifest, html });
  const own = await readOwnMockups(workspaceRoot, entryPath);
  if (own.mockups.length > 0) facts.ownMockups = own.mockups;
  const original = await readOriginalOverlay(workspaceRoot, entryPath, manifest).catch(() => undefined);
  if (original) facts.original = original;
  return facts;
}
