// Fidelity check for imported designs (openspec add-canva-design-import, shared
// by add-design-file-import): each rebuilt page is rendered at its own size and
// compared with a reference picture of the source (Canva's PNG export, a PDF
// page's own render, the picture itself) on a grid of cells. Cells that differ
// are mapped back to the element boxes they fall in, so a finding names what to
// fix ("the headline", not "pixel 812,340").

import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { PNG } from 'pngjs';
import type { Finding } from '../poster/preflight';
import { findBrowser } from '../export/browserDiscovery';
import { openArtifactPage } from '../export/artifactPage';
import type { ImportedPage } from './layoutWriter';

/** Cells along the longer side of the page. */
export const FIDELITY_GRID = 48;
/** Mean channel difference (0-255) above which a cell counts as different. */
export const FIDELITY_CELL_THRESHOLD = 28;
/** Share of matching cells under which the page gets a warning. */
export const FIDELITY_PAGE_MIN = 0.9;
/** Share of an element's cells that may differ before it is named. */
export const FIDELITY_ELEMENT_MAX = 0.35;

export interface FidelityBox {
  id: string;
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface PageFidelity {
  page: number;
  /** Share of matching cells, 0-1. */
  score: number;
  /** Elements, innermost first, whose cells differ most. */
  elements: Array<{ id: string; differing: number }>;
}

function sample(png: PNG, x: number, y: number): [number, number, number] {
  const px = Math.min(png.width - 1, Math.max(0, Math.floor(x)));
  const py = Math.min(png.height - 1, Math.max(0, Math.floor(y)));
  const i = (py * png.width + px) * 4;
  const a = png.data[i + 3]! / 255;
  // Transparent pixels read as white, like Canva's PNG background.
  return [png.data[i]! * a + 255 * (1 - a), png.data[i + 1]! * a + 255 * (1 - a), png.data[i + 2]! * a + 255 * (1 - a)];
}

/** The comparison grid: cells along each side and which cells differ, row by row. */
export interface CellGrid {
  cols: number;
  rows: number;
  /** Cell size in the page's own units. */
  cw: number;
  ch: number;
  differing: boolean[];
}

/** Compares a render with the reference cell by cell, both mapped onto the page's own size. Pure: no browser. */
export function compareCells(rendered: PNG, reference: PNG, page: { width: number; height: number }): CellGrid {
  const cell = Math.max(page.width, page.height) / FIDELITY_GRID;
  const cols = Math.max(1, Math.round(page.width / cell));
  const rows = Math.max(1, Math.round(page.height / cell));
  const cw = page.width / cols;
  const ch = page.height / rows;
  const steps = 4;
  const differing: boolean[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let sum = 0;
      for (let sy = 0; sy < steps; sy++) {
        for (let sx = 0; sx < steps; sx++) {
          const ux = (c + (sx + 0.5) / steps) * cw;
          const uy = (r + (sy + 0.5) / steps) * ch;
          const a = sample(rendered, (ux / page.width) * rendered.width, (uy / page.height) * rendered.height);
          const b = sample(reference, (ux / page.width) * reference.width, (uy / page.height) * reference.height);
          sum += (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])) / 3;
        }
      }
      differing.push(sum / (steps * steps) > FIDELITY_CELL_THRESHOLD);
    }
  }
  return { cols, rows, cw, ch, differing };
}

/**
 * Compares a render with the reference, both mapped onto the page's own size
 * (width × height in the page's own units). Pure: no browser.
 */
export function comparePageImages(rendered: PNG, reference: PNG, page: { page: number; width: number; height: number; boxes: FidelityBox[] }, options: { elementMax?: number } = {}): PageFidelity {
  const { cols, rows, cw, ch, differing } = compareCells(rendered, reference, page);
  const matching = differing.filter((d) => !d).length;
  // Each differing cell is blamed on the smallest box holding its centre.
  const blame = new Map<string, { total: number; bad: number; area: number }>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) * cw;
      const y = (r + 0.5) * ch;
      let best: FidelityBox | undefined;
      for (const b of page.boxes) {
        if (x < b.left || x > b.left + b.width || y < b.top || y > b.top + b.height) continue;
        if (!best || b.width * b.height < best.width * best.height) best = b;
      }
      if (!best) continue;
      const e = blame.get(best.id) ?? { total: 0, bad: 0, area: best.width * best.height };
      e.total++;
      if (differing[r * cols + c]) e.bad++;
      blame.set(best.id, e);
    }
  }
  const elements = [...blame.entries()]
    .filter(([, e]) => e.total >= 2 && e.bad / e.total > (options.elementMax ?? FIDELITY_ELEMENT_MAX))
    .sort((a, b) => b[1].bad - a[1].bad)
    .map(([id, e]) => ({ id, differing: e.bad / e.total }));
  return { page: page.page, score: matching / (rows * cols), elements };
}

export interface FidelityLabels {
  /** What the reference is, as in "matches Canva's PNG export". */
  reference: string;
  /** The usual causes, for the warning. */
  causes: string;
}

export const CANVA_FIDELITY_LABELS: FidelityLabels = { reference: "Canva's PNG export", causes: 'font stand-ins and flattened effects are the usual causes' };

export function fidelityFindings(results: PageFidelity[], labels: FidelityLabels = CANVA_FIDELITY_LABELS, referenceFiles: Map<number, string> = new Map()): Finding[] {
  const out: Finding[] = [];
  for (const r of results) {
    const pct = Math.round(r.score * 100);
    const named = r.elements.slice(0, 5).map((e) => `${e.id} (${Math.round(e.differing * 100)}% of it differs)`);
    if (r.score < FIDELITY_PAGE_MIN) {
      out.push({ check: 'import-fidelity', severity: 'warning', message: `Page ${r.page}: ${pct}% of the page matches ${labels.reference}.${named.length ? ` Differs most at: ${named.join(', ')}.` : ''} Compare the page with ${referenceFiles.get(r.page) ?? `assets/page-${r.page}.png`} and fix those elements (${labels.causes}).` });
    } else {
      out.push({ check: 'import-fidelity', severity: 'info', message: `Page ${r.page}: ${pct}% of the page matches ${labels.reference}.${named.length ? ` Still differs at: ${named.join(', ')}.` : ''}` });
    }
  }
  return out;
}

/** Renders each imported page and compares it with its reference PNG. Returns findings; a missing browser is one info finding. */
export async function checkImportFidelity(workspaceRoot: string, pages: ImportedPage[], options: { browserPath?: string; labels?: FidelityLabels } = {}): Promise<Finding[]> {
  const labels = options.labels ?? CANVA_FIDELITY_LABELS;
  const withRef = pages.filter((p) => p.referencePng);
  if (!withRef.length) return [];
  const browser = await findBrowser({ explicitPath: options.browserPath });
  if (!browser.ok) return [{ check: 'import-fidelity', severity: 'info', message: `No browser was found, so the rebuild was not compared with ${labels.reference}. Run check_feima_design_artifact later.` }];
  const results: PageFidelity[] = [];
  // Pages in one entry (a deck) share a session.
  const byEntry = new Map<string, ImportedPage[]>();
  for (const p of withRef) byEntry.set(p.entryPath, [...(byEntry.get(p.entryPath) ?? []), p]);
  for (const [entry, entryPages] of byEntry) {
    const session = await openArtifactPage({ workspaceRoot, relEntry: entry, executablePath: browser.executablePath });
    try {
      const { page } = session;
      const widest = Math.max(...entryPages.map((p) => p.width));
      await page.setViewport({ width: Math.ceil(widest), height: Math.ceil(entryPages[0]!.height), deviceScaleFactor: 1 });
      await page.goto(session.url, { waitUntil: 'networkidle0', timeout: 30000 }).catch(() => undefined);
      await page.evaluate('document.fonts ? document.fonts.ready : null').catch(() => undefined);
      const handles = await page.$$('[data-canva-page], [data-od-import-page]');
      for (const [i, p] of entryPages.entries()) {
        const handle = entryPages.length === 1 ? handles[0] : handles[i];
        if (!handle) continue;
        const shot = Buffer.from(await handle.screenshot({ type: 'png', captureBeyondViewport: true }));
        const reference = PNG.sync.read(await fs.readFile(path.join(workspaceRoot, p.referencePng!)));
        results.push(comparePageImages(PNG.sync.read(shot), reference, { page: p.page, width: p.width, height: p.height, boxes: p.boxes }));
      }
    } catch (err) {
      return [{ check: 'import-fidelity', severity: 'info', message: `The rebuild couldn't be compared with ${labels.reference} (${err instanceof Error ? err.message : String(err)}).` }];
    } finally {
      await session.close();
    }
  }
  return fidelityFindings(results, labels, new Map(withRef.map((p) => [p.page, `assets/${path.posix.basename(p.referencePng!)}`] as [number, string])));
}
