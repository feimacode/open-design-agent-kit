import * as vscode from 'vscode';
import type { ContentIndex } from '@feimacode/open-design-agent-kit-core';
import { editPhotoBook, formatEditPhotoBookResult, formatImportPhotosResult, formatRenderPhotoBookResult, getPhotoSet, importPhotos, renderPhotoBookArtifact } from '@feimacode/open-design-agent-kit-core';
import { getOutputDirectory, getWorkspaceRoot } from '../workspace/artifactWriter';
import { getActiveDesignSystemId } from '../workspace/activeDesignSystem';

// Photo albums (openspec add-photo-intake, add-photo-book-layout): photos the
// agent brought in, a photo set with contact sheets, and the photo book laid
// out from an album plan. Export and check route photo books themselves.

function browserPath(): string | undefined {
  return vscode.workspace.getConfiguration('openDesign').get<string>('export.browserPath', '') || undefined;
}

const text = (t: string) => new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(t)]);
const withImages = (t: string, images: Array<{ data: Buffer; mime: string }>) =>
  new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(t), ...images.map((i) => vscode.LanguageModelDataPart.image(i.data, i.mime))]);

interface ImportPhotosArgs {
  set: string;
  title?: string;
  allowPlace?: boolean;
  sources: unknown[];
}

export class ImportPhotosTool implements vscode.LanguageModelTool<ImportPhotosArgs> {
  async prepareInvocation(options: vscode.LanguageModelToolInvocationPrepareOptions<ImportPhotosArgs>): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: `Importing photos into ${options.input.set}` };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<ImportPhotosArgs>, token: vscode.CancellationToken): Promise<vscode.LanguageModelToolResult> {
    const result = await importPhotos({
      workspaceRoot: getWorkspaceRoot(),
      outputDir: getOutputDirectory(),
      set: String(options.input.set ?? ''),
      title: options.input.title,
      allowPlace: options.input.allowPlace === true,
      sources: Array.isArray(options.input.sources) ? options.input.sources : [],
      browserPath: browserPath(),
    });
    if (token.isCancellationRequested) return text('Import cancelled.');
    return withImages(formatImportPhotosResult(result), result.sheetImages ?? []);
  }
}

export class GetPhotoSetTool implements vscode.LanguageModelTool<{ set?: string; sheets?: number[] }> {
  async prepareInvocation(options: vscode.LanguageModelToolInvocationPrepareOptions<{ set?: string }>): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: options.input.set ? `Reading the photo set ${options.input.set}` : 'Listing photo sets' };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<{ set?: string; sheets?: number[] }>): Promise<vscode.LanguageModelToolResult> {
    const result = await getPhotoSet({ workspaceRoot: getWorkspaceRoot(), outputDir: getOutputDirectory(), set: options.input.set, sheets: options.input.sheets, browserPath: browserPath() });
    return withImages(result.text, result.images);
  }
}

export class RenderPhotoBookTool implements vscode.LanguageModelTool<{ plan?: unknown; planPath?: string; entryPath?: string }> {
  constructor(private readonly contentIndex: ContentIndex) {}

  async prepareInvocation(): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: 'Laying out the photo book' };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<{ plan?: unknown; planPath?: string; entryPath?: string }>): Promise<vscode.LanguageModelToolResult> {
    const result = await renderPhotoBookArtifact({
      workspaceRoot: getWorkspaceRoot(),
      outputDir: getOutputDirectory(),
      plan: options.input.plan,
      planPath: options.input.planPath?.trim() || undefined,
      entryPath: options.input.entryPath?.trim() || undefined,
      designSystem: async (id) => {
        const wanted = id ?? getActiveDesignSystemId();
        if (!wanted) return undefined;
        const detail = await this.contentIndex.getDesignSystem(wanted);
        return detail ? { id: wanted, body: detail.body, tokensCss: detail.tokensCss, tokensOverrideCss: detail.tokensOverrideCss } : undefined;
      },
      printHouse: (id) => this.contentIndex.getPrintHouse(id),
    });
    return text(formatRenderPhotoBookResult(result));
  }
}

interface EditPhotoBookArgs {
  entryPath: string;
  edits?: unknown[];
  undo?: number;
  resolvedCommentIds?: string[];
}

/** edit_feima_design_photo_book (openspec add-photo-book-steering). */
export class EditPhotoBookTool implements vscode.LanguageModelTool<EditPhotoBookArgs> {
  constructor(private readonly contentIndex: ContentIndex) {}

  async prepareInvocation(): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: 'Editing the photo book' };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<EditPhotoBookArgs>): Promise<vscode.LanguageModelToolResult> {
    const result = await editPhotoBook({
      workspaceRoot: getWorkspaceRoot(),
      outputDir: getOutputDirectory(),
      entryPath: options.input.entryPath,
      edits: options.input.edits,
      undo: options.input.undo,
      resolvedCommentIds: options.input.resolvedCommentIds,
      browserPath: browserPath(),
      designSystem: async (id) => {
        const wanted = id ?? getActiveDesignSystemId();
        if (!wanted) return undefined;
        const detail = await this.contentIndex.getDesignSystem(wanted);
        return detail ? { id: wanted, body: detail.body, tokensCss: detail.tokensCss, tokensOverrideCss: detail.tokensOverrideCss } : undefined;
      },
      printHouse: (id) => this.contentIndex.getPrintHouse(id),
    });
    const textOut = formatEditPhotoBookResult(result, options.input.entryPath);
    return result.check?.images.length ? withImages(textOut, result.check.images) : text(textOut);
  }
}
