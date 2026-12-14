import * as vscode from 'vscode';
import { proofPrint } from '@feimacode/open-design-agent-kit-core';
import { getWorkspaceRoot } from '../workspace/artifactWriter';

// proof_feima_design_print (openspec add-print-proof): print preflight plus
// proofreading flags, Ignore decisions, approval and a proof PDF.

interface ProofPrintArgs {
  entryPath: string;
  ignore?: string[];
  unignore?: string[];
  accept?: boolean;
  pdf?: boolean;
  sheet?: 'a4' | 'letter';
}

export class ProofPrintTool implements vscode.LanguageModelTool<ProofPrintArgs> {
  async prepareInvocation(): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: 'Proofing the print design' };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<ProofPrintArgs>): Promise<vscode.LanguageModelToolResult> {
    const input = options.input;
    const result = await proofPrint({
      workspaceRoot: getWorkspaceRoot(),
      entryPath: input.entryPath,
      ignore: Array.isArray(input.ignore) ? input.ignore : undefined,
      unignore: Array.isArray(input.unignore) ? input.unignore : undefined,
      accept: input.accept === true,
      pdf: input.pdf === true,
      sheet: input.sheet === 'letter' || input.sheet === 'a4' ? input.sheet : undefined,
      browserPath: vscode.workspace.getConfiguration('openDesign').get<string>('export.browserPath', '') || undefined,
    });
    return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(result.ok ? result.text : result.error)]);
  }
}
