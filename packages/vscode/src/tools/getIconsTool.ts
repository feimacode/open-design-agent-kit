import * as path from 'node:path';
import * as vscode from 'vscode';
import type { ContentIndex } from '@feimacode/open-design-agent-kit-core';
import { formatIconsResult, getIcons, resolveActiveDesignSystem } from '@feimacode/open-design-agent-kit-core';
import { vscodeActiveDesignSystemStore } from '../workspace/activeDesignSystem';
import { getOutputDirectory, getWorkspaceRoot } from '../workspace/artifactWriter';

interface GetIconsInput {
  names?: string[];
  search?: string;
  size?: number;
  stroke?: number;
  designSystem?: string;
}

// get_feima_design_icons (openspec add-logo-and-icon-designs): Lucide or the
// design system's own icons/, with its icon settings.
export class GetIconsTool implements vscode.LanguageModelTool<GetIconsInput> {
  constructor(
    private readonly contentIndex: ContentIndex,
    private readonly assetsRoot: string,
  ) {}

  async prepareInvocation(options: vscode.LanguageModelToolInvocationPrepareOptions<GetIconsInput>): Promise<vscode.PreparedToolInvocation> {
    const what = options.input.names?.length ? options.input.names.join(', ') : options.input.search ?? '';
    return { invocationMessage: `Getting icons: ${what}` };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<GetIconsInput>): Promise<vscode.LanguageModelToolResult> {
    const text = (value: string) => new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(value)]);
    const input = options.input;
    try {
      const resolution = await resolveActiveDesignSystem(input.designSystem?.trim() || undefined, vscodeActiveDesignSystemStore, (id) => this.contentIndex.getDesignSystem(id));
      if (resolution.unknownExplicitId) return text(`No design system "${resolution.unknownExplicitId}". list_feima_design_design_systems lists them.`);
      const detail = resolution.designSystem;
      let ownIconsDir: string | undefined;
      if (detail?.source === 'user') {
        try {
          ownIconsDir = path.join(getWorkspaceRoot(), getOutputDirectory(), 'design-systems', detail.id.replace(/^user:/, ''), 'icons');
        } catch {
          ownIconsDir = undefined;
        }
      }
      const tokensCss = detail ? [detail.tokensCss, detail.tokensOverrideCss].filter(Boolean).join('\n') : undefined;
      const result = await getIcons({ assetsRoot: this.assetsRoot, input, tokensCss, ownIconsDir, designSystemId: detail?.id });
      return text(formatIconsResult(result));
    } catch (err) {
      return text(err instanceof Error ? err.message : String(err));
    }
  }
}
