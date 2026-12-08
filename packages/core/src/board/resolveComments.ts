// Resolving preview comments from update_feima_design_board (openspec
// fix-board-comment-picking): a board is changed by ops, never re-registered,
// so its comments are marked done here.
import { resolveArtifactComments } from '../workspace/artifactComments';
import { boardEntryPath } from './store';

/** The comment ids in a tool's resolvedCommentIds, strings only. */
export function commentIdsFrom(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && v.trim() !== '').map((v) => v.trim()) : [];
}

/** Resolves the board's comments with these ids; returns a line for the reply ('' when none were passed). */
export async function resolveBoardComments(workspaceRoot: string, entryPath: string, ids: readonly string[]): Promise<string> {
  if (!ids.length) return '';
  const { resolved, unknown } = await resolveArtifactComments(workspaceRoot, boardEntryPath(entryPath), ids);
  const parts: string[] = [];
  if (resolved.length) parts.push(`Resolved ${resolved.length} comment${resolved.length === 1 ? '' : 's'}: ${resolved.join(', ')}.`);
  if (unknown.length) parts.push(`No open comment on this board with id ${unknown.join(', ')}.`);
  return `\n${parts.join(' ')}`;
}
