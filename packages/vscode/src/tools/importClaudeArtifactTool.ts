import * as vscode from 'vscode';
import { formatClaudeArtifactImportResult, formatExportInspection, importClaudeArtifact, inspectClaudeExport } from '@feimacode/open-design-agent-kit-core';
import { getOutputDirectory, getWorkspaceRoot } from '../workspace/artifactWriter';

interface ImportClaudeArtifactInput {
  kind?: 'export-zip' | 'html';
  path?: string;
  url?: string;
  name?: string;
  flatten?: boolean;
  inspect?: boolean;
  main?: string;
}

// Imports a Claude Design export ZIP or an HTML (or React) file from Claude as one
// design (core import/claudeArtifact.ts, openspec add-claude-artifact-import).
// VS Code has no Artifact tool, so only the ZIP and file routes are offered.
export class ImportClaudeArtifactTool implements vscode.LanguageModelTool<ImportClaudeArtifactInput> {
  async prepareInvocation(options: vscode.LanguageModelToolInvocationPrepareOptions<ImportClaudeArtifactInput>): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: `Importing ${options.input.path ?? 'a file'} from Claude` };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<ImportClaudeArtifactInput>): Promise<vscode.LanguageModelToolResult> {
    const { kind, path, url, name, flatten, inspect, main } = options.input;
    if (kind !== 'export-zip' && kind !== 'html') {
      return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart('Pass kind: "export-zip" for a Claude Design export ZIP, or "html" for an HTML page or React component saved from Claude.')]);
    }
    if (inspect === true && kind === 'export-zip') {
      return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(formatExportInspection(await inspectClaudeExport({ workspaceRoot: getWorkspaceRoot(), path: path ?? '', main })))]);
    }
    const result = await importClaudeArtifact({ workspaceRoot: getWorkspaceRoot(), outputDir: getOutputDirectory(), kind, path: path ?? '', url, name, flatten: flatten === true, main });
    return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(formatClaudeArtifactImportResult(result))]);
  }
}
