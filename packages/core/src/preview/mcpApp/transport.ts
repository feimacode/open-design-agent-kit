/// <reference lib="dom" />
// The preview's third host transport (openspec add-mcp-app-preview): the
// browser preview talks to its server over fetch, the VS Code preview over
// postMessage, and the MCP App over the MCP Apps bridge, calling the
// server's app-only tools and posting messages into the chat.
import type { App } from '@modelcontextprotocol/ext-apps';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { ArtifactComment } from '../../workspace/artifactCommentTypes';
import type { BoardReply, BoardRequest } from '../board/protocol';
import { BOARD_EDITS_TOOL, BOARD_VIEW_TOOL, PREVIEW_APP_VIEWS, PREVIEW_STATE_TOOL, SAVE_COMMENT_TOOL, type PreviewAppAskImage, type PreviewAppDesignSystemPreview, type PreviewAppExamplePreview, type PreviewAppHomeRecent, type PreviewAppState, type ShowTarget } from './protocol';

export interface MessageOptions {
  target?: 'active' | 'new';
  send?: boolean;
}

export interface McpAppTransport {
  /** A view's data from get_feima_design_preview_state: the design with its comments, or one page of a picker (`cursor` for the next). */
  loadState(target: ShowTarget, cursor?: string): Promise<PreviewAppState>;
  /** The shown design's revision, which changes when it does (openspec inline-preview-in-place). */
  loadRevision(target: ShowTarget): Promise<string>;
  /** One gallery card's preview. */
  loadExamplePreview(exampleId: string): Promise<PreviewAppExamplePreview>;
  /** A recent design's page, by its path (the home page). */
  loadDesignPreview(designPath: string): Promise<{ html?: string; image?: string; fallback?: string }>;
  /** The home page's recent designs, fetched again. */
  loadHomeRecent(): Promise<PreviewAppHomeRecent[]>;
  /** One design system's Visualize page. */
  loadDesignSystemPreview(designSystemId: string): Promise<PreviewAppDesignSystemPreview>;
  /** One question option's picture, by its imageRef. */
  loadAskImage(imageRef: string): Promise<PreviewAppAskImage>;
  /** Persists the comment controller's changes: one save_feima_design_comment call per comment. */
  persist(entryPath: string, changed: ArtifactComment[], deletedIds: string[]): Promise<void>;
  /**
   * Posts a message into the chat as the user. `target: "new"` starts a new chat and `send: false`
   * leaves it as a draft, where the host offers OpenAI's message extension (openspec add-sidebar-home-page).
   */
  sendToChat(text: string, options?: MessageOptions): Promise<void>;
  /** Whether the host takes `target: "new"` (OpenAI's message extension), and drafts (`send: false`). */
  messageOptions(): { newChat: boolean; draft: boolean };
  /** Whether the host opens external links for the app. */
  canOpenLinks(): boolean;
  /** Asks the host to open an external link. */
  openLink(url: string): Promise<void>;
  /** The hosted gateway's project handle (openspec add-mcp-gateway), passed on every tool call once known. */
  setProject(project: string | undefined): void;
  /** A board canvas request (openspec add-board-canvas): view reports go to their own tool, the rest to the edits tool. */
  boardRequest(entryPath: string, request: BoardRequest): Promise<BoardReply>;
}

function resultText(result: CallToolResult): string {
  return result.content
    .filter((c): c is { type: 'text'; text: string } => c.type === 'text')
    .map((c) => c.text)
    .join('\n');
}

// The hosted gateway's project handle, from the show tool's arguments or result (openspec add-mcp-gateway).
let projectHandle: string | undefined;

async function callTool(app: App, name: string, args: Record<string, unknown>): Promise<CallToolResult> {
  const result = await app.callServerTool({ name, arguments: projectHandle ? { project: projectHandle, ...args } : args });
  if (result.isError) throw new Error(resultText(result) || `${name} failed.`);
  return result;
}

/** get_feima_design_preview_state's arguments for a target: the show tool's target, minus its title. */
export function stateArgs(target: ShowTarget, cursor?: string): Record<string, unknown> {
  switch (target.view) {
    case 'artifact':
      return { entryPath: target.entryPath };
    case 'exploration':
      return { explorationId: target.explorationId };
    case 'campaign':
      return { view: 'campaign', entryPath: target.entryPath };
    default: {
      const args: Record<string, unknown> = { ...target };
      delete args.title;
      if (cursor) args.cursor = cursor;
      return args;
    }
  }
}

async function structured<T>(app: App, args: Record<string, unknown>): Promise<T> {
  const result = await callTool(app, PREVIEW_STATE_TOOL, args);
  return (result.structuredContent ?? JSON.parse(resultText(result))) as unknown as T;
}

export function createMcpAppTransport(app: App): McpAppTransport {
  return {
    setProject(project) {
      if (project) projectHandle = project;
    },
    async loadState(target, cursor) {
      const state = await structured<PreviewAppState>(app, stateArgs(target, cursor));
      if (!state || !PREVIEW_APP_VIEWS.includes(state.view) || state.view !== target.view) throw new Error('The preview state was malformed.');
      return state;
    },
    async loadRevision(target) {
      const result = await structured<{ revision?: unknown }>(app, { ...stateArgs(target), revisionOnly: true });
      if (typeof result?.revision !== 'string') throw new Error('The revision was malformed.');
      return result.revision;
    },
    async loadExamplePreview(exampleId) {
      return structured<PreviewAppExamplePreview>(app, { exampleId });
    },
    async loadDesignPreview(designPath) {
      return structured<{ html?: string; image?: string; fallback?: string }>(app, { designPath });
    },
    async loadHomeRecent() {
      const r = await structured<{ recent?: PreviewAppHomeRecent[] }>(app, { homeRecent: true });
      return Array.isArray(r?.recent) ? r.recent : [];
    },
    async loadDesignSystemPreview(designSystemId) {
      return structured<PreviewAppDesignSystemPreview>(app, { designSystemId });
    },
    async loadAskImage(imageRef) {
      return structured<PreviewAppAskImage>(app, { imageRef });
    },
    async persist(entryPath, changed, deletedIds) {
      for (const comment of changed) await callTool(app, SAVE_COMMENT_TOOL, { entryPath, comment });
      for (const deleteId of deletedIds) await callTool(app, SAVE_COMMENT_TOOL, { entryPath, deleteId });
    },
    async sendToChat(text, options) {
      const meta = options && (options.target || options.send === false) ? { _meta: { 'openai/message': options } } : {};
      const result = await app.sendMessage({ role: 'user', content: [{ type: 'text', text }], ...meta } as Parameters<App['sendMessage']>[0]);
      if (result.isError) throw new Error('The chat refused the message.');
    },
    messageOptions() {
      const ext = (app.getHostCapabilities()?.experimental as Record<string, unknown> | undefined)?.['openai/message'] as { draft?: unknown } | undefined;
      return { newChat: !!ext, draft: !!ext?.draft };
    },
    async boardRequest(entryPath, request) {
      const result = await callTool(app, request.kind === 'view' ? BOARD_VIEW_TOOL : BOARD_EDITS_TOOL, request.kind === 'view' ? { entryPath, view: request.view } : { entryPath, request });
      return (result.structuredContent ?? JSON.parse(resultText(result))) as unknown as BoardReply;
    },
    canOpenLinks() {
      return !!app.getHostCapabilities()?.openLinks;
    },
    async openLink(url) {
      const result = await app.openLink({ url });
      if (result.isError) throw new Error('The host refused to open the link.');
    },
  };
}
