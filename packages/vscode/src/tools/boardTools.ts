import * as vscode from 'vscode';
import {
  createBoard,
  defaultRoomServer,
  exportBoardTo,
  formatBoardWrite,
  formatExportBoard,
  formatImportBoard,
  formatParticipants,
  getBoardContext,
  importBoard,
  commentIdsFrom,
  resolveBoardComments,
  pullRoom,
  roomSettings,
  shareBoard,
  stopSharingBoard,
  updateBoard,
  updateRoomBoard,
} from '@feimacode/open-design-agent-kit-core';
import { getOutputDirectory, getWorkspaceRoot } from '../workspace/artifactWriter';

// Boards (openspec add-board-format): the same three tools as the MCP server,
// over core's board store. The canvas in the preview edits the same board.json.

const text = (s: string) => new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(s)]);

interface CreateBoardInput {
  title?: string;
  summary?: string;
  name?: string;
  ops?: unknown[];
}

export class CreateBoardTool implements vscode.LanguageModelTool<CreateBoardInput> {
  async prepareInvocation(options: vscode.LanguageModelToolInvocationPrepareOptions<CreateBoardInput>): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: `Starting the board "${options.input.title ?? 'Board'}"` };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<CreateBoardInput>): Promise<vscode.LanguageModelToolResult> {
    const { title, summary, name, ops } = options.input;
    const result = await createBoard({ workspaceRoot: getWorkspaceRoot(), outputDir: getOutputDirectory(), title: title ?? '', summary, name, ops: Array.isArray(ops) ? ops : undefined });
    return text(formatBoardWrite(result, 'created'));
  }
}

interface GetBoardInput {
  entryPath?: string;
  detail?: 'outline' | 'full';
  ids?: string[];
  sinceVersion?: number;
  page?: string;
}

export class GetBoardTool implements vscode.LanguageModelTool<GetBoardInput> {
  async prepareInvocation(): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: 'Reading the board' };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<GetBoardInput>): Promise<vscode.LanguageModelToolResult> {
    const { entryPath, detail, ids, sinceVersion, page } = options.input;
    if (!entryPath) return text("Pass entryPath: the board's folder, its board.json or its index.html.");
    const pulled = await pullRoom({ workspaceRoot: getWorkspaceRoot(), entryPath });
    const note = pulled && 'error' in pulled ? `\n(${pulled.error})` : pulled ? `\n${formatParticipants(pulled.participants)}` : '';
    return text((await getBoardContext({ workspaceRoot: getWorkspaceRoot(), entryPath, detail: detail === 'full' ? 'full' : 'outline', ids, sinceVersion, page })) + note);
  }
}

interface UpdateBoardInput {
  entryPath?: string;
  ops?: unknown[];
  claim?: { label?: string; region?: { x: number; y: number; w: number; h: number; page?: string }; ids?: string[] };
  release?: boolean;
  resolvedCommentIds?: string[];
}

export class UpdateBoardTool implements vscode.LanguageModelTool<UpdateBoardInput> {
  async prepareInvocation(options: vscode.LanguageModelToolInvocationPrepareOptions<UpdateBoardInput>): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: `Changing the board (${options.input.ops?.length ?? 0} op${options.input.ops?.length === 1 ? '' : 's'})` };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<UpdateBoardInput>): Promise<vscode.LanguageModelToolResult> {
    const { entryPath, ops, claim, release } = options.input;
    if (!entryPath) return text("Pass entryPath: the board's folder, its board.json or its index.html.");
    const commentIds = commentIdsFrom(options.input.resolvedCommentIds);
    // Only resolving comments: no ops to apply (openspec fix-board-comment-picking).
    if ((!Array.isArray(ops) || ops.length === 0) && commentIds.length) return text(`No changes.${await resolveBoardComments(getWorkspaceRoot(), entryPath, commentIds)}`);
    if (!Array.isArray(ops)) return text('Pass ops: an array of ops (add, update, move, remove, order, group, layout, page).');
    const shared = await updateRoomBoard({ workspaceRoot: getWorkspaceRoot(), entryPath, ops, claim, release: release === true });
    if (shared) return text(formatBoardWrite(shared, 'updated') + (shared.ok ? await resolveBoardComments(getWorkspaceRoot(), entryPath, commentIds) : ''));
    const result = await updateBoard({ workspaceRoot: getWorkspaceRoot(), outputDir: getOutputDirectory(), entryPath, ops, by: 'agent', claim, release: release === true });
    return text(formatBoardWrite(result, 'updated') + (result.ok ? await resolveBoardComments(getWorkspaceRoot(), entryPath, commentIds) : ''));
  }
}

interface ImportBoardInput {
  from?: string;
  path?: string;
  content?: string;
  entryPath?: string;
  title?: string;
  url?: string;
}

export class ImportBoardTool implements vscode.LanguageModelTool<ImportBoardInput> {
  async prepareInvocation(options: vscode.LanguageModelToolInvocationPrepareOptions<ImportBoardInput>): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: `Bringing in a board from ${options.input.from ?? 'another tool'}` };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<ImportBoardInput>): Promise<vscode.LanguageModelToolResult> {
    const { from, path, content, entryPath, title, url } = options.input;
    if (!from) return text('Pass from: excalidraw, tldraw, mermaid, miro, claude-whiteboard or figjam.');
    return text(formatImportBoard(await importBoard({ workspaceRoot: getWorkspaceRoot(), outputDir: getOutputDirectory(), from, path, content, entryPath, title, url })));
  }
}

interface ExportBoardInput {
  entryPath?: string;
  to?: string;
  page?: string;
}

export class ExportBoardTool implements vscode.LanguageModelTool<ExportBoardInput> {
  async prepareInvocation(options: vscode.LanguageModelToolInvocationPrepareOptions<ExportBoardInput>): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: `Taking the board to ${options.input.to ?? 'another tool'}` };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<ExportBoardInput>): Promise<vscode.LanguageModelToolResult> {
    const { entryPath, to, page } = options.input;
    if (!entryPath) return text("Pass entryPath: the board's folder, its board.json or its index.html.");
    if (!to) return text('Pass to: excalidraw, tldraw, mermaid, miro, claude-whiteboard or figjam.');
    return text(formatExportBoard(await exportBoardTo({ workspaceRoot: getWorkspaceRoot(), entryPath, to, page })));
  }
}

interface ShareBoardInput {
  entryPath?: string;
  viewOnly?: boolean;
  rotate?: 'edit' | 'view' | 'both';
  people?: boolean;
}

/** share_feima_design_board (openspec add-board-sharing): a live room on the Feima Design server, reached over HTTPS. */
export class ShareBoardTool implements vscode.LanguageModelTool<ShareBoardInput> {
  async prepareInvocation(): Promise<vscode.PreparedToolInvocation> {
    return {
      invocationMessage: 'Sharing the board',
      confirmationMessages: { title: 'Share this board?', message: 'The board goes to the Feima Design server as a live room that anyone with the link can open, kept while shared and for 7 days after the last activity.' },
    };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<ShareBoardInput>): Promise<vscode.LanguageModelToolResult> {
    const { entryPath, viewOnly, rotate, people } = options.input;
    if (!entryPath) return text("Pass entryPath: the board's folder, its board.json or its index.html.");
    const ws = getWorkspaceRoot();
    if (rotate || people) {
      const out = await roomSettings({ workspaceRoot: ws, entryPath, viewOnly, rotate });
      return text(out.ok ? `Edit link: ${out.links.editUrl}\nView link: ${out.links.viewUrl}\n${formatParticipants(out.participants)}` : `Not changed: ${out.error}`);
    }
    const result = await shareBoard({ workspaceRoot: ws, entryPath, server: defaultRoomServer(), viewOnly });
    if (!result.ok) return text(`Not shared: ${result.error}`);
    return text(
      `${result.created ? 'Shared the board as a live room.' : 'The board is already shared.'}\nEdit link: ${result.links.editUrl}\nView link (look, vote and comment): ${result.links.viewUrl}\nWhile shared, get_feima_design_board and update_feima_design_board read and change the room; stop_sharing_feima_design_board brings it back.`,
    );
  }
}

interface StopSharingInput {
  entryPath?: string;
}

export class StopSharingBoardTool implements vscode.LanguageModelTool<StopSharingInput> {
  async prepareInvocation(): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: 'Stopping sharing and bringing the board back' };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<StopSharingInput>): Promise<vscode.LanguageModelToolResult> {
    if (!options.input.entryPath) return text("Pass entryPath: the board's folder, its board.json or its index.html.");
    const result = await stopSharingBoard({ workspaceRoot: getWorkspaceRoot(), entryPath: options.input.entryPath });
    return text(result.ok ? `Stopped sharing: the links no longer work, and the board is back at version ${result.board.version}. ${formatParticipants(result.participants)}` : `Not stopped: ${result.error}`);
  }
}
