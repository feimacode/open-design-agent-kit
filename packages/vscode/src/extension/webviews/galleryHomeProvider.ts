import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { defaultConfigDir, renderPreviewAppPage, type ContentIndex } from '@feimacode/open-design-agent-kit-core';
import { getActiveDesignSystemId } from '../../workspace/activeDesignSystem';
import { getOutputDirectory, getWorkspaceRoot } from '../../workspace/artifactWriter';
import { galleryHomeCall, galleryHomeResult, type GalleryHomeDeps } from '../../workspace/galleryHome';
import type { ILogService } from '../log/logService';

/**
 * The Gallery panel (openspec add-vscode-home-gallery): the home page and
 * gallery ChatGPT's sidebar shows ("What will you design today?", starters,
 * examples to remix, design systems, recent designs), in an editor tab. The
 * page itself is the shared MCP App (dist/webview/mcp-app.js); the webview
 * script around it (dist/webview/home.js) is its host. A singleton that
 * reveals itself when already open.
 */
export class GalleryHomeProvider {
  private static instance: GalleryHomeProvider | undefined;
  private readonly files = new Map<string, Promise<string>>();

  static open(context: vscode.ExtensionContext, contentIndex: ContentIndex, log: ILogService): void {
    if (GalleryHomeProvider.instance) {
      GalleryHomeProvider.instance.panel.reveal();
      return;
    }
    const panel = vscode.window.createWebviewPanel('openDesign.galleryHome', 'Feima Design Gallery', vscode.ViewColumn.One, {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'dist', 'webview')],
    });
    panel.iconPath = vscode.Uri.joinPath(context.extensionUri, 'assets', 'icons', 'gallery.svg');
    GalleryHomeProvider.instance = new GalleryHomeProvider(context, panel, contentIndex, log);
  }

  private constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly panel: vscode.WebviewPanel,
    private readonly contentIndex: ContentIndex,
    private readonly log: ILogService,
  ) {
    this.log.info('GalleryHomeProvider: opened');
    panel.webview.html = this.buildHtml(panel.webview);
    panel.webview.onDidReceiveMessage((message) => void this.onMessage(message));
    panel.onDidDispose(() => {
      this.log.debug('GalleryHomeProvider: disposed');
      GalleryHomeProvider.instance = undefined;
    });
  }

  /** A built webview file (dist/webview/<name>), read once. */
  private builtFile(name: string): Promise<string> {
    let file = this.files.get(name);
    if (!file) {
      file = fs.readFile(path.join(this.context.extensionUri.fsPath, 'dist', 'webview', name), 'utf8');
      file.catch(() => this.files.delete(name));
      this.files.set(name, file);
    }
    return file;
  }

  private deps(): GalleryHomeDeps {
    return {
      contentIndex: this.contentIndex,
      workspaceRoot: getWorkspaceRoot(),
      outputDir: getOutputDirectory(),
      configDir: defaultConfigDir(),
      activeDesignSystemId: getActiveDesignSystemId(),
      bridgeJs: () => this.builtFile('bridge.js'),
    };
  }

  private async onMessage(message: { type?: string; [key: string]: unknown } | undefined): Promise<void> {
    switch (message?.type) {
      case 'ready': {
        try {
          const html = renderPreviewAppPage(await this.builtFile('mcp-app.js'));
          await this.panel.webview.postMessage({ type: 'start', html, result: await galleryHomeResult(this.deps()) });
        } catch (err) {
          this.log.error(err, 'GalleryHomeProvider: could not start the gallery');
          void vscode.window.showErrorMessage(`Feima Design: couldn't open the gallery (${err instanceof Error ? err.message : String(err)}).`);
        }
        return;
      }
      case 'call': {
        const name = String(message.name);
        this.log.debug(`GalleryHomeProvider: ${name}`);
        const args = message.arguments && typeof message.arguments === 'object' ? (message.arguments as Record<string, unknown>) : {};
        const result = await galleryHomeCall(this.deps(), name, args);
        await this.panel.webview.postMessage({ type: 'call-result', id: message.id, result });
        return;
      }
      case 'message': {
        // A prefilled, editable chat message, as everywhere else in this extension: nothing runs until it's sent.
        const query = typeof message.text === 'string' ? message.text : '';
        if (!query) return;
        this.log.info('GalleryHomeProvider: opening a chat draft');
        if (message.newChat === true) await vscode.commands.executeCommand('workbench.action.chat.newChat').then(undefined, () => undefined);
        await vscode.commands.executeCommand('workbench.action.chat.open', { query, isPartialQuery: true });
        return;
      }
      case 'open-link': {
        const url = typeof message.url === 'string' ? message.url : '';
        if (/^https:\/\//i.test(url)) await vscode.env.openExternal(vscode.Uri.parse(url));
        else this.log.warn(`GalleryHomeProvider: refused to open ${url}`);
        return;
      }
    }
  }

  private buildHtml(webview: vscode.Webview): string {
    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(this.context.extensionUri, 'dist', 'webview', 'home.js'));
    // The gallery page runs in a srcdoc frame, which takes this page's policy: its inline script and
    // the designs in its cards (inline scripts, fonts and libraries from CDNs) need it this open. The
    // frame is sandboxed without allow-same-origin, so none of that reaches this page or VS Code's API.
    const csp = [
      `default-src 'none'`,
      `script-src ${webview.cspSource} 'unsafe-inline' 'unsafe-eval' https: data: blob:`,
      `style-src ${webview.cspSource} 'unsafe-inline' https:`,
      `font-src ${webview.cspSource} https: data:`,
      `img-src ${webview.cspSource} https: data: blob:`,
      `media-src https: data: blob:`,
      `connect-src https: data: blob:`,
      `worker-src blob: data:`,
      `frame-src * data: blob:`,
    ].join('; ');
    return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
</head>
<body>
<script src="${scriptUri}"></script>
</body>
</html>`;
  }
}

export function registerOpenGalleryCommand(context: vscode.ExtensionContext, contentIndex: ContentIndex, log: ILogService): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('openDesign.openGallery', () => {
      log.info('Command: openDesign.openGallery');
      GalleryHomeProvider.open(context, contentIndex, log);
    }),
  );
}
