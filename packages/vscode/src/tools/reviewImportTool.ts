import * as vscode from 'vscode';
import { reviewImport, type ImportDecision } from '@feimacode/open-design-agent-kit-core';
import { getWorkspaceRoot } from '../workspace/artifactWriter';

// review_feima_design_import (openspec add-import-diff-review): measure an
// imported design against the original, keep the person's decisions.

interface ReviewImportArgs {
  entryPath: string;
  profile?: 'loose' | 'strict';
  decisions?: ImportDecision[];
}

export class ReviewImportTool implements vscode.LanguageModelTool<ReviewImportArgs> {
  async prepareInvocation(): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: 'Reviewing the import against the original' };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<ReviewImportArgs>): Promise<vscode.LanguageModelToolResult> {
    const input = options.input;
    const result = await reviewImport({
      workspaceRoot: getWorkspaceRoot(),
      entryPath: input.entryPath,
      profile: input.profile === 'strict' || input.profile === 'loose' ? input.profile : undefined,
      decisions: Array.isArray(input.decisions) ? input.decisions.filter((d) => d && typeof d.fingerprint === 'string' && typeof d.action === 'string') : undefined,
      browserPath: vscode.workspace.getConfiguration('openDesign').get<string>('export.browserPath', '') || undefined,
    });
    return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(result.ok ? result.text : result.error)]);
  }
}
