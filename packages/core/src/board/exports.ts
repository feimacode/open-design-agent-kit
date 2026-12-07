// Board exports and checks the generic artifact path doesn't cover
// (openspec add-board-format): SVG and Markdown from board.json, and the
// board's own findings next to the rendered check.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { boardFindings, formatBoardFindings, type BoardFinding } from './checks';
import { boardMarkdown, boardSvg } from './outline';
import { boardEntryPath, readBoard, type BoardRef } from './store';
import { membersOf } from './geometry';
import type { Board } from './schema';

export type BoardExportFormat = 'svg' | 'markdown';

export interface BoardExportInput extends BoardRef {
  format: BoardExportFormat;
  /** A page id; default the first page (SVG) or every page (Markdown). */
  page?: string;
  /** A section id: only that section and what is in it. */
  section?: string;
}

export type BoardExportResult = { ok: true; path: string; bytes: number; format: BoardExportFormat; note?: string } | { ok: false; error: string };

/** The board cut down to one section and its members (arrows between them kept). */
function sectionOnly(board: Board, id: string): Board | undefined {
  const s = board.elements.find((e) => e.id === id && e.type === 'section');
  if (!s) return undefined;
  const keep = new Set<string>([s.id]);
  const walk = (sec: typeof s) => {
    for (const m of membersOf(board, sec)) {
      keep.add(m.id);
      if (m.type === 'section') walk(m);
    }
  };
  walk(s);
  for (const e of board.elements) {
    if (e.type === 'arrow' && typeof e.from === 'string' && typeof e.to === 'string' && keep.has(e.from) && keep.has(e.to)) keep.add(e.id);
    if (e.type === 'vote' && typeof e.on === 'string' && keep.has(e.on)) keep.add(e.id);
  }
  return { ...board, title: `${board.title}: ${String(s.text ?? 'section')}`, elements: board.elements.filter((e) => keep.has(e.id)) };
}

export async function exportBoard(input: BoardExportInput): Promise<BoardExportResult> {
  const read = await readBoard(input);
  if ('error' in read) return { ok: false, error: read.error };
  let board = read.board;
  if (input.section) {
    const cut = sectionOnly(board, input.section);
    if (!cut) return { ok: false, error: `${input.section} is not a section on this board.` };
    board = cut;
  }
  if (input.page && !board.pages.some((p) => p.id === input.page)) return { ok: false, error: `No page ${input.page}; pages: ${board.pages.map((p) => `${p.id} "${p.name}"`).join(', ')}.` };
  const dir = path.posix.join(path.posix.dirname(boardEntryPath(read.entryPath)), 'exports');
  const stem = input.section ? `board-${input.section}` : input.page ? `board-${input.page}` : 'board';
  const ext = input.format === 'svg' ? 'svg' : 'md';
  const rel = path.posix.join(dir, `${stem}.${ext}`);
  const body = input.format === 'svg' ? boardSvg(board, input.page ?? (input.section ? board.elements[0]?.page : undefined)) : boardMarkdown(board, { pages: input.page ? [input.page] : undefined });
  const absPath = path.resolve(input.workspaceRoot, rel);
  await fs.mkdir(path.dirname(absPath), { recursive: true });
  await fs.writeFile(absPath, body, 'utf8');
  const note = input.format === 'svg' && board.pages.length > 1 && !input.page && !input.section ? `This is page ${board.pages[0].name}; pass page for the others.` : undefined;
  return { ok: true, path: rel, bytes: Buffer.byteLength(body), format: input.format, note };
}

export function formatBoardExport(result: BoardExportResult): string {
  if (!result.ok) return `Not exported: ${result.error}`;
  const what = result.format === 'svg' ? 'SVG (vector, opens in Figma, Illustrator and browsers)' : 'Markdown outline (sections as headings, notes as bullets, votes and open questions; other skills take it as a brief)';
  return [`Exported ${what}: ${result.path} (${result.bytes.toLocaleString('en')} bytes).`, result.note].filter(Boolean).join('\n');
}

/** The board's own findings, as text to put above the rendered check. */
export async function checkBoardText(ref: BoardRef): Promise<{ text: string; findings: BoardFinding[] } | undefined> {
  const read = await readBoard(ref);
  if ('error' in read) return undefined;
  const findings = boardFindings(read.board);
  return { text: formatBoardFindings(findings), findings };
}

