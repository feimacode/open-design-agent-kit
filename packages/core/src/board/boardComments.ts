// Board comments (openspec fix-board-comment-picking): a board is rendered
// again after every change, so a comment keeps the board element it is on (or
// the point on the page), and its message asks for board ops, never an HTML
// edit. Free of node: imports: the previews use it.
import type { ArtifactComment, BoardAnchor } from '../workspace/artifactCommentTypes';

export const UPDATE_BOARD_TOOL = 'update_feima_design_board';
export const GET_BOARD_TOOL = 'get_feima_design_board';

type BoardComment = Pick<ArtifactComment, 'id' | 'note'> & Partial<Pick<ArtifactComment, 'board' | 'elementId' | 'kind'>>;

export function isBoardComment(c: Partial<Pick<ArtifactComment, 'board'>>): boolean {
  return Boolean(c.board);
}

/** Where a board comment is, for the Comments list. */
export function boardAnchorLabel(a: BoardAnchor): string {
  if (a.elementId) return `${a.type ? `${a.type[0].toUpperCase()}${a.type.slice(1)}` : 'Element'}${a.text ? ` “${a.text.slice(0, 60)}”` : ''}`;
  return typeof a.x === 'number' ? 'A spot on the board' : 'The whole board';
}

function where(c: BoardComment): string {
  const a = c.board;
  if (!a) return c.elementId ? ` [element ${c.elementId}]` : '';
  if (a.elementId) return ` [${a.type ?? 'element'} ${a.elementId}${a.text ? ` "${a.text.slice(0, 60)}"` : ''}]`;
  if (typeof a.x === 'number' && typeof a.y === 'number') return ` [point ${a.x},${a.y}${a.page ? ` on page ${a.page}` : ''}]`;
  return ' [the whole board]';
}

export function boardCommentLine(c: BoardComment): string {
  return `- ${c.id}${where(c)}: ${c.note}`;
}

/** The chat message for board comments: board ops through the board tool, never HTML edits. */
export function boardCommentsMessage(entryPath: string, comments: BoardComment[]): string {
  return `Apply my ${comments.length === 1 ? 'comment' : `${comments.length} comments`} on the Feima Design board "${entryPath}":\n${comments.map(boardCommentLine).join('\n')}\n\nThis is a board: call ${GET_BOARD_TOOL} for it, then change it with ${UPDATE_BOARD_TOOL} (elements by the ids given; a point is where to add something), never by editing index.html or board.json, which the next render overwrites. Pass the comment ids as its resolvedCommentIds so they are marked done.`;
}

/** What get_feima_design_artifact says about a board, so an agent never edits its HTML. */
export const BOARD_ARTIFACT_NOTE = `This is a board: read it with ${GET_BOARD_TOOL} and change it with ${UPDATE_BOARD_TOOL} (open comments carry the board element ids in board.elementId, or a point in board.x/board.y), never by editing index.html or board.json. Pass the ids of comments you addressed as resolvedCommentIds to ${UPDATE_BOARD_TOOL}.`;
