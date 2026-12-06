import * as vscode from 'vscode';
import { createBoard, formatBoardWrite, getBoardContext, updateBoard } from '@feimacode/open-design-agent-kit-core';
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
    return text(await getBoardContext({ workspaceRoot: getWorkspaceRoot(), entryPath, detail: detail === 'full' ? 'full' : 'outline', ids, sinceVersion, page }));
  }
}

interface UpdateBoardInput {
  entryPath?: string;
  ops?: unknown[];
  claim?: { label?: string; region?: { x: number; y: number; w: number; h: number; page?: string }; ids?: string[] };
  release?: boolean;
}

export class UpdateBoardTool implements vscode.LanguageModelTool<UpdateBoardInput> {
  async prepareInvocation(options: vscode.LanguageModelToolInvocationPrepareOptions<UpdateBoardInput>): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: `Changing the board (${options.input.ops?.length ?? 0} op${options.input.ops?.length === 1 ? '' : 's'})` };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<UpdateBoardInput>): Promise<vscode.LanguageModelToolResult> {
    const { entryPath, ops, claim, release } = options.input;
    if (!entryPath) return text("Pass entryPath: the board's folder, its board.json or its index.html.");
    if (!Array.isArray(ops)) return text('Pass ops: an array of ops (add, update, move, remove, order, group, layout, page).');
    const result = await updateBoard({ workspaceRoot: getWorkspaceRoot(), outputDir: getOutputDirectory(), entryPath, ops, by: 'agent', claim, release: release === true });
    return text(formatBoardWrite(result, 'updated'));
  }
}
