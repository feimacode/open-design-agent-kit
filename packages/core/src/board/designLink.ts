// A design made from a board (openspec add-board-recipes): the board stays the
// source. The design records which board and elements it came from and the
// board's version then; reading the design later says when the board changed.
import { readBoard, boardEntryPath } from './store';
import { isRecord } from './schema';

export interface BoardSourceRecord {
  entryPath: string;
  elementIds: string[];
  version: number;
}

/** Validates register's `board` argument against the board on disk. */
export async function boardSourceRecord(workspaceRoot: string, input: unknown): Promise<{ ok: true; value: BoardSourceRecord } | { ok: false; error: string }> {
  if (!isRecord(input) || typeof input.entryPath !== 'string') return { ok: false, error: 'board needs entryPath (the board it came from) and elementIds.' };
  const read = await readBoard({ workspaceRoot, entryPath: input.entryPath });
  if ('error' in read) return { ok: false, error: `board: ${read.error}` };
  const ids = Array.isArray(input.elementIds) ? input.elementIds.filter((i): i is string => typeof i === 'string') : [];
  const missing = ids.filter((id) => !read.board.elements.some((e) => e.id === id));
  if (missing.length) return { ok: false, error: `board: no element ${missing.join(', ')} on ${read.entryPath}.` };
  return { ok: true, value: { entryPath: read.entryPath, elementIds: ids, version: read.board.version } };
}

/** "Source changed on the board" for a design whose board moved on since it was made, naming the elements that changed. */
export async function boardSourceStatus(workspaceRoot: string, metadata: unknown): Promise<{ board: string; changed: boolean; changedElements?: string[]; note?: string } | undefined> {
  const rec = isRecord(metadata) && isRecord(metadata.board) ? metadata.board : undefined;
  if (!rec || typeof rec.entryPath !== 'string') return undefined;
  const read = await readBoard({ workspaceRoot, entryPath: boardEntryPath(rec.entryPath) });
  if ('error' in read) return { board: rec.entryPath, changed: false, note: `The board this was made from is gone (${rec.entryPath}).` };
  const version = typeof rec.version === 'number' ? rec.version : 0;
  const ids = Array.isArray(rec.elementIds) ? (rec.elementIds as unknown[]).filter((i): i is string => typeof i === 'string') : [];
  const touched = new Set<string>();
  for (const entry of read.board.changeLog ?? []) {
    if (entry.version <= version) continue;
    for (const id of [...entry.changed, ...entry.removed]) if (!ids.length || ids.includes(id)) touched.add(id);
  }
  const changed = ids.length ? touched.size > 0 : read.board.version > version;
  if (!changed) return { board: read.entryPath, changed: false };
  return {
    board: read.entryPath,
    changed: true,
    changedElements: [...touched],
    note: `Source changed on the board since this was made (board version ${version} → ${read.board.version}${touched.size ? `; changed: ${[...touched].join(', ')}` : ''}). Tell the user and offer to update the design; don't update it unasked.`,
  };
}
