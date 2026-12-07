import * as vscode from 'vscode';
import { createBoard, exportBoardTo, formatBoardWrite, formatExportBoard, formatImportBoard, getBoardContext, importBoard, updateBoard } from '@feimacode/open-design-agent-kit-core';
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
