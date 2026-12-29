import * as vscode from 'vscode';
import { getOutputDirectory, getWorkspaceRoot } from '../workspace/artifactWriter';
import { checkArtifact, previewForGallery, type ContentIndex, type GalleryPreviewInput } from '@feimacode/open-design-agent-kit-core';

/** The design as the gallery would show it, with the readiness list (openspec add-gallery-preview-skill); shares nothing. */
export class PreviewForGalleryTool implements vscode.LanguageModelTool<GalleryPreviewInput> {
  constructor(private readonly contentIndex: ContentIndex) {}

  async prepareInvocation(options: vscode.LanguageModelToolInvocationPrepareOptions<GalleryPreviewInput>): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: `Previewing ${options.input.entryPath} in the gallery` };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<GalleryPreviewInput>): Promise<vscode.LanguageModelToolResult> {
    const workspaceRoot = getWorkspaceRoot();
    const outputDir = getOutputDirectory();
    const text = await previewForGallery(
      {
        workspaceRoot,
        outputDir,
        remixSource: (id) => this.contentIndex.getRemixSource(id),
        check: async (entryPath) => {
          const result = await checkArtifact({ entryPath, workspaceRoot, outputDir, maxImages: 0, saveRun: false });
          if (!result.ok) return { errors: [], failure: `${result.code}: ${result.error}` };
          return { errors: result.findings.filter((f) => f.severity === 'error').map((f) => `${f.check}: ${f.message}`) };
        },
      },
      options.input,
    );
    return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(text)]);
  }
}
