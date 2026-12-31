// The Gallery panel's data (openspec add-vscode-home-gallery): the same home
// page and pickers ChatGPT's sidebar shows (packages/core/src/preview/mcpApp),
// answered here from core instead of over MCP. No `vscode` import, so the unit
// tests run it under plain Node.
import {
  buildArtifactPreviewState,
  buildDesignFilePreview,
  buildDesignSystemPreview,
  buildDesignSystemsState,
  buildExamplePreview,
  buildExamplesState,
  buildHomeState,
  listHomeRecentDesigns,
  PREVIEW_STATE_TOOL,
  previewRevision,
  SAVE_COMMENT_TOOL,
  saveCommentFromApp,
  type ContentIndex,
  type HomeRecentDesign,
} from '@feimacode/open-design-agent-kit-core';

/** Where the home page's footer links go in VS Code. */
export const GALLERY_HOME_DOCS_URL = 'https://github.com/feimacode/open-design-agent-kit/blob/main/docs/getting-started/vscode.md';
export const GALLERY_HOME_ISSUES_URL = 'https://github.com/feimacode/open-design-agent-kit/issues/new';

export interface GalleryHomeDeps {
  contentIndex: ContentIndex;
  workspaceRoot: string;
  outputDir: string;
  /** $XDG_CONFIG_HOME/open-design, where the person's other libraries are listed. */
  configDir?: string;
  activeDesignSystemId?: string;
  /** The preview bridge script, injected into a design opened from Recent designs. */
  bridgeJs: () => Promise<string>;
}

/** A tool result as the MCP Apps bridge hands it to the page. */
export interface GalleryCallResult {
  content: Array<{ type: 'text'; text: string }>;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

const ok = (text: string, structuredContent: Record<string, unknown>): GalleryCallResult => ({ content: [{ type: 'text', text }], structuredContent });
const fail = (text: string): GalleryCallResult => ({ content: [{ type: 'text', text }], isError: true });

function recent(deps: GalleryHomeDeps, limit = 6): Promise<HomeRecentDesign[]> {
  return listHomeRecentDesigns({ workspaceRoot: deps.workspaceRoot, outputDir: deps.outputDir, configDir: deps.configDir, limit }).catch(() => []);
}

/** The home page's show result: what open_feima_design_home returns in ChatGPT, opened from VS Code's sidebar. */
export async function galleryHomeResult(deps: GalleryHomeDeps): Promise<GalleryCallResult> {
  const home = await buildHomeState(deps.contentIndex, { entry: 'global', recent: await recent(deps), docsUrl: GALLERY_HOME_DOCS_URL, issuesUrl: GALLERY_HOME_ISSUES_URL });
  return ok('The Feima Design gallery is open in VS Code.', { view: 'home', title: 'Feima Design', ...home });
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

/** One call the page makes (get_feima_design_preview_state, save_feima_design_comment), answered like the MCP server would. */
export async function galleryHomeCall(deps: GalleryHomeDeps, name: string, args: Record<string, unknown>): Promise<GalleryCallResult> {
  try {
    if (name === SAVE_COMMENT_TOOL) {
      const entryPath = str(args.entryPath);
      if (!entryPath) return fail('Pass entryPath.');
      const saved = await saveCommentFromApp({ workspaceRoot: deps.workspaceRoot, entryPath, comment: args.comment, deleteId: str(args.deleteId) });
      return saved.ok ? ok(`Saved. ${saved.comments.length} comments on ${entryPath}.`, { comments: saved.comments }) : fail(saved.message);
    }
    if (name !== PREVIEW_STATE_TOOL) return fail(`${name} isn't available in VS Code's gallery.`);
    return await previewState(deps, args);
  } catch (err) {
    return fail(err instanceof Error ? err.message : String(err));
  }
}

async function previewState(deps: GalleryHomeDeps, args: Record<string, unknown>): Promise<GalleryCallResult> {
  const { contentIndex, workspaceRoot, outputDir } = deps;
  if (args.revisionOnly === true) {
    const entryPath = str(args.entryPath);
    if (!entryPath) return fail('Pass entryPath with revisionOnly.');
    const revision = await previewRevision({ workspaceRoot, outputDir, target: { entryPath, campaign: args.view === 'campaign' } });
    return ok(`Revision ${revision}.`, { revision });
  }
  if (args.homeRecent === true) {
    const list = (await recent(deps)).map(({ root: _root, rel: _rel, ...r }) => r);
    return ok(`${list.length} recent design(s).`, { recent: list });
  }
  const designPath = str(args.designPath);
  if (designPath) {
    // Only a design the libraries list, like the server.
    const found = (await recent(deps, 1000)).find((d) => d.path === designPath);
    if (!found) return fail('That design is not in your libraries.');
    const preview = await buildDesignFilePreview(found.root, found.rel, found.title);
    return ok(`Preview of ${found.title}.`, { designPath: found.path, ...(preview.html ? { html: preview.html } : { fallback: preview.fallback ?? 'No preview.' }) });
  }
  const exampleId = str(args.exampleId);
  if (exampleId) {
    const result = await buildExamplePreview(contentIndex, exampleId);
    return result.ok ? ok(`Example ${exampleId}.`, { ...result.preview }) : fail(result.message);
  }
  const designSystemId = str(args.designSystemId);
  if (designSystemId) {
    const result = await buildDesignSystemPreview(contentIndex, designSystemId);
    return result.ok ? ok(`Design system ${designSystemId}.`, { ...result.preview }) : fail(result.message);
  }
  if (args.view === 'examples') {
    const result = await buildExamplesState(contentIndex, {
      query: str(args.query),
      mode: str(args.mode),
      surface: str(args.surface),
      cursor: str(args.cursor),
    });
    return result.ok ? ok(`${result.state.examples.length} of ${result.state.total} examples.`, { ...result.state }) : fail(result.message);
  }
  if (args.view === 'design-systems') {
    const ids = Array.isArray(args.ids) ? args.ids.filter((id): id is string => typeof id === 'string') : undefined;
    const state = await buildDesignSystemsState(contentIndex, deps.activeDesignSystemId, { query: str(args.query), category: str(args.category), ...(ids?.length ? { ids } : {}) });
    return ok(`${state.systems.length} design systems.`, { ...state });
  }
  const entryPath = str(args.entryPath);
  if (entryPath && !args.view) {
    // A recent design in this workspace opens in the panel, with its comments.
    const result = await buildArtifactPreviewState({ workspaceRoot, outputDir, entryPath, bridgeJs: await deps.bridgeJs() });
    return result.ok ? ok(`${result.state.title} (${entryPath}).`, { ...result.state }) : fail(result.message);
  }
  return fail("That view isn't available in VS Code's gallery.");
}
