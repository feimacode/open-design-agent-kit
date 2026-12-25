import * as vscode from 'vscode';
import { buildFont, formatFontBuildResult } from '@feimacode/open-design-agent-kit-core';
import { getWorkspaceRoot } from '../workspace/artifactWriter';

// build_feima_design_font (openspec add-display-fonts): a font folder of SVG
// glyphs to an OTF, a WOFF2, font.css and a registered specimen, checked.

interface BuildFontArgs {
  folder: string;
  installTo?: string;
}

export class BuildFontTool implements vscode.LanguageModelTool<BuildFontArgs> {
  async prepareInvocation(): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: 'Building the font' };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<BuildFontArgs>): Promise<vscode.LanguageModelToolResult> {
    const folder = options.input.folder?.trim();
    if (!folder) return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart('Pass folder: the font folder (font.json and glyphs/*.svg), workspace-relative.')]);
    const result = await buildFont({ workspaceRoot: getWorkspaceRoot(), folder, installTo: options.input.installTo?.trim() || undefined });
    return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(formatFontBuildResult(result))]);
  }
}
