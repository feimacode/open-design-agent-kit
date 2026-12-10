import * as vscode from 'vscode';
import { fillTemplate, saveTemplate } from '@feimacode/open-design-agent-kit-core';
import { getWorkspaceRoot } from '../workspace/artifactWriter';

// Brand templates with slots (openspec add-brand-template-slots).

const text = (t: string) => new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(t)]);

interface SaveTemplateArgs {
  entryPath: string;
  name?: string;
  slots?: Record<string, unknown>;
  confirm?: boolean;
}

/** save_feima_design_template. */
export class SaveTemplateTool implements vscode.LanguageModelTool<SaveTemplateArgs> {
  async prepareInvocation(): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: 'Saving the design as a template' };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<SaveTemplateArgs>): Promise<vscode.LanguageModelToolResult> {
    const i = options.input;
    const result = await saveTemplate({ workspaceRoot: getWorkspaceRoot(), entryPath: i.entryPath, name: i.name, slots: i.slots, confirm: i.confirm === true });
    return text(result.ok ? result.text : result.error);
  }
}

interface FillTemplateArgs {
  templatePath?: string;
  values?: Record<string, unknown>;
  dataPath?: string;
  sheet?: string;
  nameField?: string;
  entryPath?: string;
  refill?: string;
  detach?: string;
}

/** fill_feima_design_template. */
export class FillTemplateTool implements vscode.LanguageModelTool<FillTemplateArgs> {
  async prepareInvocation(): Promise<vscode.PreparedToolInvocation> {
    return { invocationMessage: 'Filling the template' };
  }

  async invoke(options: vscode.LanguageModelToolInvocationOptions<FillTemplateArgs>): Promise<vscode.LanguageModelToolResult> {
    const result = await fillTemplate({ workspaceRoot: getWorkspaceRoot(), ...options.input });
    return text(result.ok ? result.text : result.error);
  }
}
