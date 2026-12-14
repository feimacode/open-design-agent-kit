import * as vscode from 'vscode';
import { checkImportFidelity, formatDesignFileImportResult, formatClaudeArtifactImportResult, importClaudeArtifact, importDesignFile, recordFileOwnership } from '@feimacode/open-design-agent-kit-core';
import { getOutputDirectory, getWorkspaceRoot } from '../workspace/artifactWriter';

interface ImportDesignFileInput {
  path?: string;
  pages?: number[];
  name?: string;
  asDeck?: boolean;
  reference?: Array<{ page?: number; path?: string }>;
  rebuilds?: Array<{ page?: number; html: string; crops?: Array<{ name: string; x: number; y: number; w: number; h: number; type?: 'png' | 'jpeg' }> }>;
  usesCanvaPhotos?: boolean;
  check?: boolean;
  entryPath?: string;
  ownership?: string;
}

// Rebuilds a PowerPoint, PDF, SVG or picture in the workspace as designs that keep
// their layout (core import/designFile.ts, openspec add-design-file-import).
export class ImportDesignFileTool implements vscode.LanguageModelTool<ImportDesignFileInput> {
  async prepareInvocation(options: vscode.LanguageModelToolInvocationPrepareOptions<ImportDesignFileInput>): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: options.input.entryPath ? `Recording ownership of ${options.input.entryPath}` : `Rebuilding ${options.input.path ?? 'a file'} as a design` };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<ImportDesignFileInput>): Promise<vscode.LanguageModelToolResult> {
    const input = options.input;
    const text = (t: string) => new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(t)]);
    const workspaceRoot = getWorkspaceRoot();
    if (input.entryPath) return text(await recordFileOwnership({ workspaceRoot, entryPath: input.entryPath, ownership: input.ownership ?? '' }));
    if (!input.path) return text('Pass path: a PowerPoint, PDF, SVG, PNG, JPEG or WebP file in the workspace.');
    const result = await importDesignFile({ workspaceRoot, outputDir: getOutputDirectory(), path: input.path, pages: input.pages, name: input.name, asDeck: input.asDeck, reference: input.reference, rebuilds: input.rebuilds, usesCanvaPhotos: input.usesCanvaPhotos });
    if (result.ok && result.kind === 'handoff') {
      return text(formatClaudeArtifactImportResult(await importClaudeArtifact({ workspaceRoot, outputDir: getOutputDirectory(), kind: 'html', path: result.path, name: result.name })));
    }
    const fidelity = result.ok && result.kind === 'imported' && input.check !== false ? await checkImportFidelity(workspaceRoot, result.pages, { labels: result.fidelityLabels }).catch(() => []) : [];
    return text(formatDesignFileImportResult(result, fidelity, { callArgs: `path "${input.path}"` }));
  }
}
