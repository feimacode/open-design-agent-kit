// import_feima_design_board and export_feima_design_board (openspec
// add-board-bridge): files the kit reads and writes itself (Excalidraw,
// tldraw, Mermaid), and boards the agent carries to and from services with
// its own connectors (Miro, Claude Whiteboards, FigJam).
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { createBoard, readBoard, updateBoard, withBoardLock, writeBoard, boardEntryPath } from '../store';
import type { Board } from '../schema';
import { BRIDGE_SERVICES, importOps, type BridgeService, type ExportResult, type ImportResult, type NotCarried } from './common';
import { boardToExcalidraw, excalidrawToBoard } from './excalidraw';
import { boardToMermaid, mermaidToBoard } from './mermaid';
import { boardToTldraw, tldrawToBoard } from './tldraw';
import { boardToMiroSvg, boardToNeutral, neutralToBoard, svgToBoard } from './generic';

export * from './common';
export { boardToExcalidraw, excalidrawToBoard } from './excalidraw';
export { boardToTldraw, tldrawToBoard, richText, richTextWords, TLDRAW_SCHEMA } from './tldraw';
export { boardToMermaid, mermaidToBoard } from './mermaid';
export { boardToMiroSvg, boardToNeutral, neutralToBoard, svgToBoard, type NeutralElement } from './generic';

const SERVICE_NAMES: Record<BridgeService, string> = { excalidraw: 'Excalidraw', tldraw: 'tldraw', mermaid: 'Mermaid', miro: 'Miro', 'claude-whiteboard': 'Claude Whiteboard', figjam: 'FigJam' };
const MAX_IMPORT_BYTES = 20 * 1024 * 1024;

export interface ImportBoardInput {
  workspaceRoot: string;
  outputDir: string;
  from: string;
  /** A workspace file: .excalidraw, .tldr, .mmd/.md, .svg or .json. */
  path?: string;
  /** Or the content itself: what the agent read with a connector (SVG, JSON or Mermaid). */
  content?: string;
  /** The board to bring it into (a re-import updates elements that came from the same source). Default: a new board. */
  entryPath?: string;
  title?: string;
  /** The board's address in the service, recorded in origin. */
  url?: string;
}

export type ImportBoardResult = { ok: true; entryPath: string; created: boolean; added: number; updated: number; notCarried: NotCarried[]; service: BridgeService } | { ok: false; error: string };

function serviceOf(v: string): BridgeService | undefined {
  const s = v.toLowerCase().replace(/\s+/g, '-');
  if ((BRIDGE_SERVICES as readonly string[]).includes(s)) return s as BridgeService;
  if (s === 'claude' || s === 'whiteboard' || s === 'claude-whiteboards') return 'claude-whiteboard';
  if (s === 'figma') return 'figjam';
  return undefined;
}

function parse(service: BridgeService, text: string): ImportResult {
  switch (service) {
    case 'excalidraw':
      return excalidrawToBoard(text);
    case 'tldraw':
      return tldrawToBoard(text);
    case 'mermaid':
      return mermaidToBoard(text.replace(/^```(?:mermaid)?\s*\n([\s\S]*?)```\s*$/m, '$1'));
    case 'miro':
      return text.trimStart().startsWith('<') ? svgToBoard(text, 'miro') : neutralToBoard(text);
    case 'claude-whiteboard':
    case 'figjam':
      if (/^\s*(flowchart|graph|mindmap)\b/.test(text)) return mermaidToBoard(text);
      return text.trimStart().startsWith('<') ? svgToBoard(text, service) : neutralToBoard(text);
  }
}

function titleFromFile(p?: string): string | undefined {
  if (!p) return undefined;
  const base = path.basename(p).replace(/\.(excalidraw|tldr|mmd|md|svg|json)$/i, '');
  return base ? base.replace(/[-_]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : undefined;
}

export async function importBoard(input: ImportBoardInput): Promise<ImportBoardResult> {
  const service = serviceOf(input.from ?? '');
  if (!service) return { ok: false, error: `Pass from: ${BRIDGE_SERVICES.join(', ')}.` };
  let text = input.content;
  if (text === undefined) {
    if (!input.path) return { ok: false, error: 'Pass path (a workspace file) or content (what you read from the service).' };
    const abs = path.resolve(input.workspaceRoot, input.path);
    const rel = path.relative(path.resolve(input.workspaceRoot), abs);
    if (rel.startsWith('..') || path.isAbsolute(rel)) return { ok: false, error: `${input.path} is outside the workspace.` };
    const st = await fs.stat(abs).catch(() => undefined);
    if (!st?.isFile()) return { ok: false, error: `No file at ${input.path}.` };
    if (st.size > MAX_IMPORT_BYTES) return { ok: false, error: `${input.path} is over 20 MB.` };
    text = await fs.readFile(abs, 'utf8');
  }
  let parsed: ImportResult;
  try {
    parsed = parse(service, text);
  } catch (err) {
    return { ok: false, error: `Couldn't read it as ${SERVICE_NAMES[service]}: ${err instanceof Error ? err.message : String(err)}` };
  }
  if (!parsed.elements.length) return { ok: false, error: `Nothing on it to bring in.${parsed.notCarried.length ? ` ${parsed.notCarried.map((n) => n.reason).join('; ')}.` : ''}` };
  const origin = { service: SERVICE_NAMES[service], url: input.url, importedAt: new Date().toISOString() };

  // An existing board: given, or one already imported from the same address.
  let target = input.entryPath ? boardEntryPath(input.entryPath) : undefined;
  if (target) {
    const read = await readBoard({ workspaceRoot: input.workspaceRoot, entryPath: target });
    if ('error' in read) return { ok: false, error: read.error };
    const { ops, added, updated } = importOps(read.board, service, parsed);
    const result = await updateBoard({ workspaceRoot: input.workspaceRoot, outputDir: input.outputDir, entryPath: target, ops, by: `import from ${SERVICE_NAMES[service]}` });
    if (!result.ok) return { ok: false, error: result.errors.join(' ') };
    await setOrigin(input.workspaceRoot, target, { ...origin, url: input.url ?? read.board.origin?.url });
    return { ok: true, entryPath: target, created: false, added, updated, notCarried: parsed.notCarried, service };
  }
  const { ops, added } = importOps(undefined, service, parsed);
  const created = await createBoard({ workspaceRoot: input.workspaceRoot, outputDir: input.outputDir, title: input.title ?? parsed.title ?? titleFromFile(input.path) ?? `From ${SERVICE_NAMES[service]}`, ops, by: `import from ${SERVICE_NAMES[service]}` });
  if (!created.ok) return { ok: false, error: created.errors.join(' ') };
  target = created.entryPath;
  await setOrigin(input.workspaceRoot, target, origin);
  return { ok: true, entryPath: target, created: true, added, updated: 0, notCarried: parsed.notCarried, service };
}

/** Records where a board came from and the version it was at, so an export back sends only what changed. */
async function setOrigin(workspaceRoot: string, entryPath: string, origin: { service: string; url?: string; importedAt: string }): Promise<void> {
  await withBoardLock(`${path.resolve(workspaceRoot)}::${entryPath}`, async () => {
    const read = await readBoard({ workspaceRoot, entryPath });
    if ('error' in read) return;
    read.board.origin = { ...origin, ...(origin.url ? {} : { url: undefined }), version: read.board.version } as Board['origin'];
    await writeBoard({ workspaceRoot, entryPath }, read.board);
  });
}

export function formatImportBoard(r: ImportBoardResult): string {
  if (!r.ok) return `Not imported: ${r.error}`;
  const lines = [`${r.created ? 'Imported into a new board' : 'Brought into the board'} from ${SERVICE_NAMES[r.service]}: ${r.entryPath} (${r.added} added${r.updated ? `, ${r.updated} updated in place` : ''}).`];
  if (r.notCarried.length) {
    lines.push('Changed shape or left out:');
    const counts = new Map<string, number>();
    for (const n of r.notCarried) counts.set(n.reason, (counts.get(n.reason) ?? 0) + 1);
    for (const [reason, n] of counts) lines.push(`- ${reason}${n > 1 ? ` (${n})` : ''}`);
  } else lines.push('Everything came across.');
  lines.push('Show it with show_feima_design_artifact; read it with get_feima_design_board.');
  return lines.join('\n');
}

export interface ExportBoardInput {
  workspaceRoot: string;
  entryPath: string;
  to: string;
  page?: string;
}

export type ExportBoardResult = { ok: true; service: BridgeService; path: string; result: ExportResult; changedSinceImport?: string[]; payload?: string } | { ok: false; error: string };

/** Elements changed on the board since it was imported from `service`: what an export back should send. */
function changedSince(board: Board, service: BridgeService): string[] | undefined {
  const origin = board.origin as (Board['origin'] & { version?: number }) | undefined;
  if (!origin || origin.service !== SERVICE_NAMES[service] || typeof origin.version !== 'number') return undefined;
  const ids = new Set<string>();
  for (const e of board.changeLog ?? []) if (e.version > origin.version) for (const id of [...e.added, ...e.changed]) ids.add(id);
  return [...ids].filter((id) => board.elements.some((e) => e.id === id));
}

export async function exportBoardTo(input: ExportBoardInput): Promise<ExportBoardResult> {
  const service = serviceOf(input.to ?? '');
  if (!service) return { ok: false, error: `Pass to: ${BRIDGE_SERVICES.join(', ')}.` };
  const read = await readBoard(input);
  if ('error' in read) return { ok: false, error: read.error };
  const board = read.board;
  if (input.page && !board.pages.some((p) => p.id === input.page)) return { ok: false, error: `No page ${input.page}.` };
  let result: ExportResult;
  let payload: string | undefined;
  switch (service) {
    case 'excalidraw':
      result = boardToExcalidraw(board, input.page);
      break;
    case 'tldraw':
      result = boardToTldraw(board);
      break;
    case 'mermaid':
      result = boardToMermaid(board, input.page);
      payload = result.content;
      break;
    case 'miro':
      result = boardToMiroSvg(board, input.page);
      payload = result.content;
      break;
    case 'figjam': {
      // Figma's diagram tool takes Mermaid; the element list is there for anything Mermaid can't say.
      result = boardToMermaid(board, input.page);
      result = { ...result, extension: 'figjam.mmd' };
      payload = result.content;
      break;
    }
    case 'claude-whiteboard': {
      const { elements, notCarried } = boardToNeutral(board, 'claude-whiteboard', input.page);
      const content = JSON.stringify({ title: board.title, elements }, null, 1);
      result = { content, mime: 'application/json', extension: 'whiteboard.json', notCarried };
      payload = content;
      break;
    }
  }
  const dir = path.posix.join(path.posix.dirname(boardEntryPath(read.entryPath)), 'exports');
  const rel = path.posix.join(dir, `board${input.page ? `-${input.page}` : ''}.${result.extension}`);
  await fs.mkdir(path.resolve(input.workspaceRoot, dir), { recursive: true });
  await fs.writeFile(path.resolve(input.workspaceRoot, rel), result.content, 'utf8');
  return { ok: true, service, path: rel, result, changedSinceImport: changedSince(board, service), payload };
}

const AGENT_STEPS: Partial<Record<BridgeService, string>> = {
  miro: "To put it on Miro, use the Miro connector's canvas tools: read Miro's canvas guidance first (canvas_get_canvas_composer_skill), then canvas_create_from_svg with this SVG for a new board, or canvas_update_from_svg for the board it came from (elements with data-miro-id update in place). If there is no Miro connector here, say the Miro connector is needed and offer an Excalidraw or tldraw file instead.",
  'claude-whiteboard': "To put it on a Claude Whiteboard, make or open the Whiteboard with your Artifact tool and follow the Whiteboard type's own instructions to add these elements (frames, notes, shapes, text, connectors; x, y, width and height in board units; elements with sourceId update in place). Outside Claude, say Claude Whiteboards are only in Claude and offer an Excalidraw or tldraw file instead.",
  figjam: "To put it in FigJam, pass this Mermaid to the Figma connector's generate_diagram tool (it lays the diagram out). If there is no Figma connector here, say the Figma connector is needed and offer an Excalidraw or tldraw file instead.",
};

export function formatExportBoard(r: ExportBoardResult): string {
  if (!r.ok) return `Not exported: ${r.error}`;
  const name = SERVICE_NAMES[r.service];
  const lines = [`Exported for ${name}: ${r.path}.`];
  if (r.service === 'excalidraw') lines.push('Open it at excalidraw.com (Open, or drag the file in) or in any Excalidraw app.');
  if (r.service === 'tldraw') lines.push('Open it at tldraw.com (Open file) or in a tldraw app.');
  if (r.changedSinceImport) lines.push(r.changedSinceImport.length ? `Changed since it came from ${name}: ${r.changedSinceImport.join(', ')} (send only these back).` : `Nothing changed since it came from ${name}.`);
  if (r.result.notCarried.length) {
    lines.push('Changes shape or left out:');
    const counts = new Map<string, number>();
    for (const n of r.result.notCarried) counts.set(n.reason, (counts.get(n.reason) ?? 0) + 1);
    for (const [reason, n] of counts) lines.push(`- ${reason}${n > 1 ? ` (${n})` : ''}`);
  }
  const steps = AGENT_STEPS[r.service];
  if (steps) lines.push(steps);
  if (r.payload !== undefined) {
    const fence = r.service === 'miro' ? 'svg' : r.service === 'claude-whiteboard' ? 'json' : 'mermaid';
    if (r.payload.length <= 200_000) lines.push(`\`\`\`${fence}`, r.payload, '```');
    else lines.push(`It is ${Math.round(r.payload.length / 1024)} KB; read it from ${r.path}.`);
  }
  return lines.join('\n');
}
