import * as vscode from 'vscode';
import type { ContentIndex, MenuOutputKind } from '@feimacode/open-design-agent-kit-core';
import { editMenu, formatEditMenuResult, formatRenderMenuResult, formatSyncMenuResult, renderMenuArtifact, syncMenu } from '@feimacode/open-design-agent-kit-core';
import { getOutputDirectory, getWorkspaceRoot } from '../workspace/artifactWriter';
import { getActiveDesignSystemId } from '../workspace/activeDesignSystem';

// Restaurant menus (openspec add-menu-format, add-menu-channels): one
// menu.json to a printed menu, web menu and board; edits and sync. Check and
// export route menus themselves.

export function browserPath(): string | undefined {
  return vscode.workspace.getConfiguration('openDesign').get<string>('export.browserPath', '') || undefined;
}

const text = (t: string) => new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(t)]);

export function designSystems(contentIndex: ContentIndex) {
  return async (id: string | undefined) => {
    const wanted = id ?? getActiveDesignSystemId();
    if (!wanted) return undefined;
    const detail = await contentIndex.getDesignSystem(wanted);
    return detail ? { id: wanted, body: detail.body, tokensCss: detail.tokensCss, tokensOverrideCss: detail.tokensOverrideCss } : undefined;
  };
}

interface RenderMenuArgs {
  menu?: unknown;
  menuPath?: string;
  data?: string;
  columns?: Record<string, string>;
  sheet?: string;
  entryPath?: string;
  outputs?: string[];
  variants?: string[] | 'all';
}

/** render_feima_design_menu. */
export class RenderMenuTool implements vscode.LanguageModelTool<RenderMenuArgs> {
  constructor(private readonly contentIndex: ContentIndex) {}

  async prepareInvocation(): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: 'Making the menu' };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<RenderMenuArgs>): Promise<vscode.LanguageModelToolResult> {
    const i = options.input;
    const result = await renderMenuArtifact({
      workspaceRoot: getWorkspaceRoot(),
      outputDir: getOutputDirectory(),
      menu: i.menu,
      menuPath: i.menuPath?.trim() || undefined,
      data: i.data?.trim() || undefined,
      columns: i.columns,
      sheet: i.sheet,
      entryPath: i.entryPath?.trim() || undefined,
      outputs: i.outputs?.filter((k): k is MenuOutputKind => k === 'print' || k === 'web' || k === 'board'),
      variants: i.variants,
      designSystem: designSystems(this.contentIndex),
      browserPath: browserPath(),
    });
    return text(formatRenderMenuResult(result));
  }
}

interface EditMenuArgs {
  entryPath: string;
  edits?: unknown[];
  undo?: number;
  resolvedCommentIds?: string[];
}

/** edit_feima_design_menu. */
export class EditMenuTool implements vscode.LanguageModelTool<EditMenuArgs> {
  constructor(private readonly contentIndex: ContentIndex) {}

  async prepareInvocation(): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: 'Editing the menu' };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<EditMenuArgs>): Promise<vscode.LanguageModelToolResult> {
    const result = await editMenu({
      workspaceRoot: getWorkspaceRoot(),
      outputDir: getOutputDirectory(),
      entryPath: options.input.entryPath,
      edits: options.input.edits,
      undo: options.input.undo,
      resolvedCommentIds: options.input.resolvedCommentIds,
      browserPath: browserPath(),
      designSystem: designSystems(this.contentIndex),
    });
    const out = formatEditMenuResult(result, options.input.entryPath);
    return result.check?.images.length ? new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(out), ...result.check.images.map((im) => vscode.LanguageModelDataPart.image(im.data, im.mime))]) : text(out);
  }
}

interface SyncMenuArgs {
  entryPath: string;
  url?: string;
  fromSource?: boolean;
  force?: boolean;
}

/** sync_feima_design_menu. */
export class SyncMenuTool implements vscode.LanguageModelTool<SyncMenuArgs> {
  constructor(private readonly contentIndex: ContentIndex) {}

  async prepareInvocation(): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: 'Syncing the menu\'s outputs' };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<SyncMenuArgs>): Promise<vscode.LanguageModelToolResult> {
    const result = await syncMenu({
      workspaceRoot: getWorkspaceRoot(),
      outputDir: getOutputDirectory(),
      entryPath: options.input.entryPath,
      url: options.input.url,
      fromSource: options.input.fromSource === true,
      force: options.input.force === true,
      browserPath: browserPath(),
      designSystem: designSystems(this.contentIndex),
    });
    return text(formatSyncMenuResult(result));
  }
}
