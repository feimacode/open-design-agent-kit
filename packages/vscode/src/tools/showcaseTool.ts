import * as vscode from 'vscode';
import { buildShowcase, formatShowcaseResult } from '@feimacode/open-design-agent-kit-core';
import { getOutputDirectory, getWorkspaceRoot } from '../workspace/artifactWriter';

interface ShowcaseInput {
  entryPaths?: string[];
  explorationId?: string;
  collectionId?: string;
  preset?: string;
  title?: string;
  name?: string;
  notes?: Record<string, string>;
  agency?: { name?: string; logo?: string; contact?: string };
  question?: string;
  badge?: boolean;
}

// Builds a design showcase (core showcase.ts, openspec add-design-showcase):
// 1 to 6 designs copied into one page, live in frames, with playable moments.
export class ShowcaseTool implements vscode.LanguageModelTool<ShowcaseInput> {
  async prepareInvocation(options: vscode.LanguageModelToolInvocationPrepareOptions<ShowcaseInput>): Promise<vscode.PreparedToolInvocation> {
    const what = options.input.explorationId ?? options.input.collectionId ?? `${options.input.entryPaths?.length ?? 0} design(s)`;
    return { invocationMessage: `Building a showcase of ${what}` };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<ShowcaseInput>): Promise<vscode.LanguageModelToolResult> {
    const badgeSetting = vscode.workspace.getConfiguration('openDesign').get<boolean>('share.badge', true);
    const result = await buildShowcase({ ...options.input, workspaceRoot: getWorkspaceRoot(), outputDir: getOutputDirectory(), badgeSetting });
    return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(formatShowcaseResult(result))]);
  }
}
