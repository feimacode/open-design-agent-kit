import * as vscode from 'vscode';
import { getOutputDirectory, getWorkspaceRoot } from '../workspace/artifactWriter';
import { shareToCommunity, type CommunityShareInput, type ContentIndex } from '@feimacode/open-design-agent-kit-core';

/** Packs and checks a gallery submission in the workspace (openspec add-community-designs); the model publishes it with its own terminal, after the user agrees. */
export class ShareToCommunityTool implements vscode.LanguageModelTool<CommunityShareInput> {
  constructor(private readonly contentIndex: ContentIndex) {}

  async prepareInvocation(options: vscode.LanguageModelToolInvocationPrepareOptions<CommunityShareInput>): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: `Preparing to share ${options.input.entryPath} to the community` };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<CommunityShareInput>): Promise<vscode.LanguageModelToolResult> {
    const text = await shareToCommunity({ workspaceRoot: getWorkspaceRoot(), outputDir: getOutputDirectory(), remixSource: (id) => this.contentIndex.getRemixSource(id) }, options.input);
    return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(text)]);
  }
}
