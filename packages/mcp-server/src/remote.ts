// The remote profile (openspec add-remote-mcp-server, add-mcp-gateway): what
// changes when the tools run in the hosted gateway (packages/mcp-gateway) for
// the Claude connector and ChatGPT plugin directory listings, instead of a
// local stdio process.
//
// - Tools that need the user's own disk, a browser window on their machine, a
//   token of theirs, or that would fetch arbitrary URLs from the server, are
//   hidden (REMOTE_HIDDEN_TOOLS). Every tool must be classified here.
// - Per-project limits and the export-link helpers. The HTTP side, project
//   handles, signed links and sweeps live in packages/mcp-gateway.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { browserMeasureLoader, browserMeasureScript, MAX_MEASURED_SOURCES, zipFiles, zipFolder } from '@feimacode/open-design-agent-kit-core';
import { parseCanvaUrl, parseFigmaUrl } from '@feimacode/open-design-agent-kit-core';

export const REMOTE_PROFILE = 'remote';

export function isRemoteProfile(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.OPEN_DESIGN_PROFILE?.trim() === REMOTE_PROFILE;
}

/** Tools a remote session offers. */
export const REMOTE_AVAILABLE_TOOLS = new Set([
  'list_feima_design_skills',
  'list_feima_design_design_systems',
  'get_feima_design_icons',
  'build_feima_design_font',
  'recommend_feima_design_design_systems',
  'prepare_feima_design_brief',
  'showcase_feima_design',
  'import_feima_design_canvas',
  'import_feima_design_claude_artifact',
  'import_feima_design_canva_design',
  'import_feima_design_file',
  'sync_feima_design_folder',
  'get_feima_design_design_system_files',
  'get_feima_design_example_files',
  'request_feima_design_upload',
  'list_feima_design_uploads',
  'create_feima_design_board',
  'get_feima_design_board',
  'update_feima_design_board',
  'import_feima_design_board',
  'share_feima_design_board',
  'stop_sharing_feima_design_board',
  'export_feima_design_board',
  'create_feima_design_design_system',
  'export_feima_design_design_system',
  'extract_feima_design_design_system',
  'get_feima_design_artifact',
  'show_feima_design_artifact',
  'show_feima_design_examples',
  'show_feima_design_design_systems',
  'show_feima_design_questions',
  'get_feima_design_preview_state',
  'open_feima_design_home',
  'open_feima_design_home_tab',
  'save_feima_design_comment',
  'apply_feima_design_board_edits',
  'report_feima_design_board_view',
  'list_feima_design_integrations',
  'list_feima_design_print_houses',
  'find_feima_design_3d_assets',
  'prepare_feima_design_exploration',
  'compare_feima_design_exploration',
  'choose_feima_design_direction',
  'register_feima_design_artifact',
  'set_active_design_system',
  'remix_feima_design_example',
  'export_feima_design_artifact',
  'add_feima_design_diagram_runtime',
  'check_feima_design_artifact',
  'adapt_feima_design_artifact',
  'prepare_feima_design_edit',
  'create_feima_design_qr_code',
  'use_feima_design_managed_workspace',
  'write_feima_design_file',
  'publish_feima_design_artifact',
  'save_feima_design_project',
  'save_feima_design_portfolio_target',
  'get_feima_design_portfolio',
  'review_feima_design_workspace',
  'list_feima_design_libraries',
  'find_feima_design_designs',
  'get_feima_design_history',
  'restore_feima_design_version',
  'import_feima_design_work',
  'import_feima_design_comments',
  'import_feima_design_photos',
  'get_feima_design_photo_set',
  'render_feima_design_photo_book',
  'edit_feima_design_photo_book',
  'render_feima_design_menu',
  'edit_feima_design_menu',
  'sync_feima_design_menu',
  'proof_feima_design_print',
  'review_feima_design_import',
  'save_feima_design_template',
  'fill_feima_design_template',
  'preview_feima_design_for_gallery',
]);

/**
 * The read-only catalogue (openspec add-claude-serverless-plugin): the only
 * tools a catalogue session lists. No projects, nothing written, nothing
 * uploaded; the serverless Claude plugin's connector.
 */
export const CATALOGUE_TOOLS = new Set([
  'list_feima_design_skills',
  'list_feima_design_design_systems',
  'recommend_feima_design_design_systems',
  'show_feima_design_design_systems',
  'show_feima_design_examples',
  'get_feima_design_icons',
  'get_feima_design_design_system_files',
  'get_feima_design_example_files',
]);

/** Tools a remote session hides, with why. */
export const REMOTE_HIDDEN_TOOLS: Record<string, string> = {
  set_feima_design_workspace: "a folder on the user's computer",
  set_up_feima_design_browser_pane: "Claude Desktop's Code tab on the user's computer",
  open_feima_design_preview: "a browser window on the user's computer",
  port_feima_design_artifact_to_app: "the user's code project",
  scan_feima_design_app: "the user's code project",
  prepare_feima_design_component_library: "the user's code project",
  share_feima_design_artifact_to_community: "the user's own GitHub sign-in",
  read_feima_design_source: "documents on the user's computer",
  start_feima_design_job_run: 'scheduled jobs on the user’s computer',
  finish_feima_design_job_run: 'scheduled jobs on the user’s computer',
  pull_feima_design_figma_frame: "the user's own Figma token",
  push_feima_design_artifact_to_figma: "the user's own Figma token",
  publish_feima_design_artifact_to_canva: "the user's own Canva connector",
  publish_feima_design_artifact_to_shop: "the user's own shop connector",
  restore_feima_design_artifact: 'a Claude artifact read on the user’s side',
  audit_feima_design_site: 'rendering any website from the server',
  compare_feima_design_before_after: 'a redesign of a live website, which the hosted server doesn\'t render',
  set_up_feima_design_library: "libraries on the user's computer (each hosted project is its own library)",
  add_to_feima_design_library: "libraries on the user's computer (each hosted project is its own library)",
  sync_feima_design_library: "git and the user's GitHub sign-in on their computer",
  inspect_feima_design_reference_video: "a video file on the user's computer (the hosted server takes no video uploads)",
};

/** What a hosted listing depends on: whether the gateway has a viewer (OPEN_DESIGN_USERCONTENT_URL) and whether the client is ChatGPT. */
export interface HostedListing {
  viewer: boolean;
  chatgpt: boolean;
}

/**
 * Hosted tools that only work when the gateway serves pages on its user-content
 * domain (OPEN_DESIGN_USERCONTENT_URL): share links and live shared boards.
 * Without one they aren't listed, so no tool promises a link the server can't
 * make. Claude keeps publish, for its Claude-artifact route.
 */
export function hostedUnavailable(l: HostedListing): Record<string, string> {
  if (l.viewer) return {};
  return {
    share_feima_design_board: "live board sharing, which this server offers only when its design viewer is set up (it isn't). Export the board instead",
    stop_sharing_feima_design_board: "live board sharing, which this server offers only when its design viewer is set up (it isn't)",
    ...(l.chatgpt ? { publish_feima_design_artifact: 'share links, which this server makes only when its design viewer is set up (it isn\'t). Export the design instead (for example format "standalone" or "pdf") and give the user the download link' } : {}),
  };
}

/**
 * Hosted tools ChatGPT doesn't list (ChatGPT directory review, guideline 6.2a:
 * each tool works on its own): ones that only work with another app's
 * connector (Canva, Figma) or with a Claude product.
 */
export const CHATGPT_UNAVAILABLE: Record<string, string> = {
  import_feima_design_canva_design: "Canva's connector, which this server doesn't rely on in ChatGPT. Download the design from Canva (Share › Download, PDF or PowerPoint) and import the file with import_feima_design_file",
  import_feima_design_canvas: 'Claude Design, which is part of Claude',
  import_feima_design_claude_artifact: 'Claude artifacts, which are part of Claude',
  export_feima_design_design_system: "Claude Design's design system format, which is for Claude",
  list_feima_design_integrations: "other apps' connectors, which this server doesn't rely on in ChatGPT",
};

/** Every hosted tool this listing leaves out, with why. */
export function hostedHidden(l: HostedListing): Record<string, string> {
  return { ...hostedUnavailable(l), ...(l.chatgpt ? CHATGPT_UNAVAILABLE : {}) };
}

/**
 * Hosted tool descriptions (ChatGPT directory review, guideline 6.1): a hosted
 * list must not send the model to a tool it hides, or promise what the hosted
 * server doesn't do. Each edit replaces text in the tool's description or in a
 * description inside its input schema; a unit test checks every `from` still
 * matches, and the gateway test checks no hosted description names a tool the
 * host doesn't list.
 */
const NO_REFERENCE_VIDEO = 'Not used on the hosted server, which takes no reference videos.';
const ENTRY_PATH = { type: 'string', description: "Workspace-relative path to the registered design's entry file." };
export const HOSTED_DESCRIPTIONS: Record<string, string> = {
  use_feima_design_managed_workspace:
    "Creates, or reopens, one design's folder inside a Feima Design project on this hosted server, and makes it where that design's files go. Call it once per design, after start_feima_design_project and before writing any file: pass the project handle and a short name for the design (e.g. \"Coffee poster\"). Passing the same name again, in this chat or a later one, reopens that design with its existing files. The result gives the folder name (e.g. coffee-poster/) that file paths start with; then save every file of the design with write_feima_design_file and register, check, show and export it as usual. The files are kept on the server, not on the user's computer, so never give the user a path: they see the design through the viewer and export links the other tools return. Creates an empty folder at most; never deletes or overwrites anything.",
};

/**
 * extract_feima_design_design_system in ChatGPT: the hosted server opens no
 * websites and ChatGPT's listing relies on no other app, so it drafts only
 * from material the user hands over (ChatGPT review, 6.1 and 6.2a).
 */
const CHATGPT_EXTRACT =
  'Drafts a design system (colour roles, fonts, text sizes, radii, spacing) from brand material the user gives you, so new designs can match their brand. Use when the user wants a design system or brand kit that matches their brand, site or slides. Pass up to 6 sources: a screenshot (PNG), CSS (custom properties, a Tailwind theme or design-tokens JSON), page HTML, a brand guide (PDF, DOCX, PPTX or Markdown) or a PowerPoint template (.pptx, .potx). This server does not open websites or design-tool links: for a website, ask the user for a screenshot of it, and its CSS or page source if they have them (or pass the HTML and CSS you fetched yourself). Each value comes back with its source and how sure it is (declared for CSS and templates, stated for brand guides, sampled for screenshots, whose fonts need confirming with the user); where sources disagree, the surer value wins and the other is listed under conflicts. Writes an evidence bundle (evidence.json and one crop per colour role) in the project and returns its bundleDir with the draft tokens; it does not write DESIGN.md or tokens.css. Next, write both from the draft with write_feima_design_file, keeping values as drafted and leaving out what nothing gave, then save it with create_feima_design_design_system (kind and evidenceDir: the bundleDir).';
const CHATGPT_EXTRACT_SOURCES = 'Up to 6 sources to draft from (at least one): a screenshot, CSS, page HTML, a brand guide or a PowerPoint template, each by path, as text, or as base64 data.';
const CHATGPT_SOURCE_KINDS = ['screenshot', 'css', 'html', 'brandGuide', 'template'];
const CHATGPT_SOURCE_KIND = 'screenshot: a PNG of the site or app. css: a stylesheet, a Tailwind theme or W3C design-tokens JSON. html: page source. brandGuide: a PDF, DOCX, PPTX or Markdown guide with colour codes and fonts. template: a PowerPoint template (.pptx or .potx).';

/** The ChatGPT extract schema: only sources the user hands over (no url, Figma, Canva or browser-measured input). */
function chatgptExtractSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const props = (schema.properties ?? {}) as Record<string, Record<string, unknown>>;
  const sources = JSON.parse(JSON.stringify(props.sources ?? {})) as Record<string, unknown>;
  const items = (sources.items ?? {}) as Record<string, unknown>;
  const itemProps = (items.properties ?? {}) as Record<string, Record<string, unknown>>;
  const keep: Record<string, Record<string, unknown>> = {};
  for (const k of ['kind', 'path', 'text', 'data', 'name']) if (itemProps[k]) keep[k] = itemProps[k];
  keep.kind = { type: 'string', enum: CHATGPT_SOURCE_KINDS, description: CHATGPT_SOURCE_KIND };
  if (keep.data) keep.data = { type: 'string', description: 'For a screenshot, template or brand guide: the file as base64 (screenshot at most 4 MB, template 20 MB).' };
  items.properties = keep;
  sources.items = items;
  sources.description = CHATGPT_EXTRACT_SOURCES;
  sources.minItems = 1;
  return { type: 'object', properties: { sources }, required: ['sources'] };
}

/** Hosted publish (session.ts remotePublish): a viewer share link, and for Claude also a private Claude artifact. Never a third-party deploy. */
function hostedPublish(l: HostedListing): { description: string; inputSchema: Record<string, unknown> } {
  const link = 'Without provider, makes a read-only share link for the design, served by the hosted Feima Design viewer, to give the user: it shows the design as it is at that moment (publish again after later edits) and stops working when the project is deleted.';
  const attach = 'For a file to attach or send, use export_feima_design_artifact instead (format "standalone" for one HTML file, or "pdf").';
  if (l.chatgpt) {
    return {
      description: `Makes a read-only share link for a registered design, served by the hosted Feima Design viewer, so the user can show it to teammates or stakeholders. Use when the user asks to share, publish or "get a link" for a design. Pass entryPath; returns the link to give the user. The link shows the design as it is at that moment (publish again after later edits) and stops working when the project is deleted. ${attach} Changes no design files.`,
      inputSchema: { type: 'object', properties: { entryPath: ENTRY_PATH }, required: ['entryPath'] },
    };
  }
  return {
    description: `Shares a registered design. Use when the user asks to share, publish or "get a link" for a design. ${l.viewer ? link : "This server has no share links, so pass provider."} With provider claude-artifact (only if you have an Artifact tool), returns the design as one standalone page and instructions to publish it as a private Claude artifact with your Artifact tool; the artifact stays private until the user shares it. After publishing, call again with published: { provider: "claude-artifact", url } to record the link, so the next publish updates the same artifact. ${attach} Changes no design files.`,
    inputSchema: {
      type: 'object',
      properties: {
        entryPath: ENTRY_PATH,
        provider: { type: 'string', enum: ['claude-artifact'], description: l.viewer ? 'claude-artifact to publish as a Claude artifact; omit for a share link.' : 'claude-artifact: publish as a Claude artifact.' },
        sync: { type: 'boolean', description: "claude-artifact only: also carry the design's working files in the page, so it can be picked up again in another session. Turn it on only after the user agrees." },
        published: {
          type: 'object',
          description: 'Record mode: the Claude artifact link after publishing. Builds nothing.',
          properties: { provider: { type: 'string', enum: ['claude-artifact'] }, url: { type: 'string', description: 'The https://claude.ai/... artifact link.' } },
          required: ['provider', 'url'],
        },
      },
      required: l.viewer ? ['entryPath'] : ['entryPath', 'provider'],
    },
  };
}

export const HOSTED_TEXT_EDITS: Record<string, Array<[from: string, to: string]>> = {
  prepare_feima_design_brief: [
    [' (an image, or a screenshot of its URL)', ' (an image)'],
    [", or its URL (e.g. the app's dev server page, captured in a browser)", ''],
    ['yourself with your normal file-editing tools', 'yourself with write_feima_design_file'],
    ["A reference video the user attached, inspected with inspect_feima_design_reference_video: adds", `${NO_REFERENCE_VIDEO} Elsewhere it adds`],
    [" and the audit_feima_design_site findings if the site was audited,", ''],
  ],
  check_feima_design_artifact: [["A reference video inspected with inspect_feima_design_reference_video: also pairs", `${NO_REFERENCE_VIDEO} Elsewhere it also pairs`]],
  prepare_feima_design_exploration: [[', so compare_feima_design_before_after works on it, and', ', and']],
  show_feima_design_artifact: [
    [' in hosts that render MCP Apps (Claude Desktop Chat).', ' in hosts that render MCP Apps.'],
    ['hosts without MCP Apps are told to use open_feima_design_preview.', 'hosts without MCP Apps get a text result to pass on, with a viewer link when this server has a viewer.'],
    ['In Claude Desktop Chat call it after', 'In a host that renders MCP Apps, call it after'],
  ],
  // The hosted publish takes no claude-design provider.
  export_feima_design_artifact: [[' Put either in Claude with publish_feima_design_artifact, provider claude-design.', '']],
  set_active_design_system: [[' Not for setting up a design library (where designs and their versions are kept): that is set_up_feima_design_library.', ' Not for design libraries (where designs and their versions are kept): on the hosted server each project is its own library.']],
  create_feima_design_design_system: [
    ['not a design library, which set_up_feima_design_library makes', 'not a design library'],
    [' If sourceUrl is given, performs a best-effort extraction of candidate colors/fonts from that page.', ' The hosted server opens no websites: describe the brand in brief, or draft it first with extract_feima_design_design_system.'],
  ],
  // The hosted server opens no pages itself: a url gets the measurement script for the agent's own browser.
  extract_feima_design_design_system: [
    [
      'Renders a website in an installed Chrome, Edge or Chromium (consent banners and chat launchers hidden, never clicked; each page scrolled once) and measures its design system:',
      "Measures a website's design system. The hosted server opens no page itself: with a url it returns a measurement script to run in your own browser tool (for example Claude in Chrome), whose result you pass back as a measured source; without a browser tool, pass other sources. It measures",
    ],
    [' With no browser installed, falls back to reading the page source and stylesheets and marks the result partial.', ''],
  ],
  save_feima_design_project: [['; a design from another library is copied in first with add_to_feima_design_library', '']],
  get_feima_design_portfolio: [['to set up, list or search design libraries use set_up_feima_design_library, list_feima_design_libraries and find_feima_design_designs.', 'to list or search design libraries use list_feima_design_libraries and find_feima_design_designs.']],
  find_feima_design_designs: [['Each result names its library; one from another library comes with the workspace to open (set_feima_design_workspace) before working on it.', 'Each result names its library.']],
};

/** Hosted properties a tool's schema leaves out, because the hosted server refuses them. */
const HOSTED_DROPPED_PROPS: Record<string, string[]> = {
  create_feima_design_design_system: ['sourceUrl'],
};

/** More edits in ChatGPT, which lists no tool that relies on another app's connector (see CHATGPT_UNAVAILABLE). */
export const CHATGPT_TEXT_EDITS: Record<string, Array<[from: string, to: string]>> = {
  import_feima_design_file: [
    [", including a Canva download (Share › Download) when the Canva connector isn't connected", ', including a design downloaded from Canva (Share › Download)'],
    [' HTML files go to import_feima_design_claude_artifact; a Canva design link to import_feima_design_canva_design.', ' HTML files and design links (Canva, Figma) are not imported here: download the design as a PDF or PowerPoint and import that.'],
  ],
  write_feima_design_file: [['(a .zip is a Claude Design export for import_feima_design_claude_artifact; a .pdf', '(a .pdf']],
  review_feima_design_import: [[' or import_feima_design_canva_design)', ')']],
};
const CHATGPT_DROPPED_PROPS: Record<string, string[]> = {
  import_feima_design_file: ['fileUrl'],
};

/** More edits where publish isn't listed (ChatGPT, no viewer). */
export const NO_PUBLISH_TEXT_EDITS: Record<string, Array<[from: string, to: string]>> = {
  export_feima_design_artifact: [[' (to publish — prefer publish_feima_design_artifact, which builds it for you)', ' (to publish)']],
  showcase_feima_design: [['; publish_feima_design_artifact picks the channel for the host.', '.']],
};

/** Applies one edit to every description in a tool (its own and its schema's); returns how many it changed. */
function editDescriptions(node: unknown, from: string, to: string): number {
  if (!node || typeof node !== 'object') return 0;
  let n = 0;
  const obj = node as Record<string, unknown>;
  for (const [k, v] of Object.entries(obj)) {
    if (k === 'description' && typeof v === 'string' && v.includes(from)) {
      obj[k] = v.split(from).join(to);
      n++;
    } else if (v && typeof v === 'object') n += editDescriptions(v, from, to);
  }
  return n;
}

/** A tool as the hosted server lists it: its hosted description, and no mention of tools the hosted server hides. */
export function hostedTool<T extends { name: string; description?: string }>(tool: T, l: HostedListing = { viewer: true, chatgpt: false }): T {
  const noPublish = 'publish_feima_design_artifact' in hostedUnavailable(l) ? NO_PUBLISH_TEXT_EDITS[tool.name] : undefined;
  const chatgptExtract = l.chatgpt && tool.name === 'extract_feima_design_design_system';
  const edits = chatgptExtract ? [] : [...(HOSTED_TEXT_EDITS[tool.name] ?? []), ...(noPublish ?? []), ...((l.chatgpt && CHATGPT_TEXT_EDITS[tool.name]) || [])];
  const dropped = [...(HOSTED_DROPPED_PROPS[tool.name] ?? []), ...((l.chatgpt && CHATGPT_DROPPED_PROPS[tool.name]) || [])];
  const publish = tool.name === 'publish_feima_design_artifact' ? hostedPublish(l) : undefined;
  const replaced = publish?.description ?? (chatgptExtract ? CHATGPT_EXTRACT : HOSTED_DESCRIPTIONS[tool.name]);
  if (!edits.length && !dropped.length && replaced === undefined) return tool;
  const copy = JSON.parse(JSON.stringify(tool)) as T;
  const withSchema = copy as unknown as { inputSchema?: Record<string, unknown> };
  if (replaced !== undefined) copy.description = replaced;
  if (publish) withSchema.inputSchema = publish.inputSchema;
  if (chatgptExtract && withSchema.inputSchema) withSchema.inputSchema = chatgptExtractSchema(withSchema.inputSchema);
  const props = withSchema.inputSchema?.properties as Record<string, unknown> | undefined;
  for (const k of dropped) if (props) delete props[k];
  for (const [from, to] of edits) editDescriptions(copy, from, to);
  return copy;
}

/** Edits that no longer match their tool's text (for the unit test). */
export function staleHostedEdits(tools: Array<{ name: string; description?: string }>): string[] {
  const stale: string[] = [];
  for (const [name, edits] of [...Object.entries(HOSTED_TEXT_EDITS), ...Object.entries(NO_PUBLISH_TEXT_EDITS), ...Object.entries(CHATGPT_TEXT_EDITS)]) {
    const tool = tools.find((t) => t.name === name);
    for (const [from] of edits) if (!tool || editDescriptions(JSON.parse(JSON.stringify(tool)), from, '') === 0) stale.push(`${name}: ${from}`);
  }
  for (const name of [...Object.keys(HOSTED_DESCRIPTIONS), ...Object.keys(HOSTED_DROPPED_PROPS), ...Object.keys(CHATGPT_DROPPED_PROPS), ...Object.keys(CHATGPT_UNAVAILABLE), 'publish_feima_design_artifact', 'extract_feima_design_design_system']) if (!tools.some((t) => t.name === name)) stale.push(`${name}: no such tool`);
  return stale;
}

/**
 * The hosted refusal of a website (openspec add-browser-measured-source):
 * measure the page in the agent's own browser with the kit's script, or fall
 * back to sources; never estimate.
 */
export function browserMeasureRefusal(url: string | undefined, scriptUrl?: string): string {
  const script = browserMeasureScript();
  const page = url || 'the page';
  const block = {
    scriptVersion: script.version,
    ...(scriptUrl ? { loader: browserMeasureLoader(scriptUrl) } : {}),
    script: script.source,
    next: `extract_feima_design_design_system with no url and sources: [{ kind: "measured", url: "${url || '<the page>'}", data: <the text the script returned, unchanged>, screenshot: <optional PNG base64 of the viewport at the top> }]`,
  };
  return [
    'The hosted Feima Design server does not fetch websites. Measure the page in your own browser instead, with the Feima Design measurement script below. Use it only if you have a browser tool that runs JavaScript in a page (for example Claude in Chrome\'s javascript_tool):',
    `1. Open ${page} at desktop width (about 1280px) and wait for it to load. Don't sign in, accept cookies or click anything.`,
    `2. Run ${scriptUrl ? 'the loader (if the page blocks it, run the script itself)' : 'the script'} as one expression. It hides cookie banners, scrolls the page once in about 2 seconds, and resolves to a JSON text. It only reads styles and adds data-od-* marker attributes; reloading the page removes them.`,
    '3. If your browser tool can return a screenshot as base64 PNG, take one of the viewport at the top of the page.',
    `4. Call ${block.next}. Up to ${MAX_MEASURED_SOURCES} pages of the same site, one measured source each (a pricing or product page from its navigation helps).`,
    'Without a browser tool, fetch the page yourself and pass its HTML and stylesheets as sources ({ kind: "html", text } and { kind: "css", text }), or ask the user for a screenshot, the CSS, a brand guide or a PowerPoint template.',
    'Never estimate a value you didn\'t measure: leave the token out so its default applies, and tell the user which ones were not measured.',
    '',
    `browserMeasure: ${JSON.stringify(block)}`,
  ].join('\n');
}

/** Why a remote call with these arguments is refused, or undefined when it's fine. */
export function remoteArgRefusal(tool: string, args: Record<string, unknown>, options: { measureScriptUrl?: string; chatgpt?: boolean } = {}): string | undefined {
  if (tool === 'prepare_feima_design_brief' && typeof args.baseScreen === 'string' && /^https?:/i.test(args.baseScreen.trim())) {
    return 'The hosted Feima Design server does not open websites, so it can\'t capture baseScreen from a URL. Ask the user for a screenshot of the screen, save it in the project, and pass its path as baseScreen.';
  }
  if (options.chatgpt && tool === 'extract_feima_design_design_system') {
    const sources = Array.isArray(args.sources) ? (args.sources as Array<Record<string, unknown> | null>) : [];
    const url = typeof args.url === 'string' ? args.url.trim() : '';
    if (url || sources.some((s) => s?.kind === 'figma' || s?.kind === 'measured' || s?.fileUrl !== undefined) || ['extraUrls', 'compareTo', 'content'].some((k) => args[k] !== undefined && args[k] !== '' && args[k] !== false)) {
      return 'This server does not open websites or design-tool links. Ask the user for a screenshot of the site or design, and its CSS, page source, brand guide or PowerPoint template if they have one, then call again with those as sources ({ kind: "screenshot", data }, { kind: "css", text }, { kind: "html", text }, { kind: "brandGuide", path or data }, { kind: "template", path or data }).';
    }
  }
  if (options.chatgpt && tool === 'import_feima_design_file' && args.fileUrl !== undefined) {
    return 'This server does not download from other apps. Ask the user to download the design (for example from Canva: Share › Download, PDF or PowerPoint) and attach it, then pass it as file.';
  }
  if (tool === 'create_feima_design_design_system' && typeof args.sourceUrl === 'string' && args.sourceUrl.trim()) {
    return 'The hosted Feima Design server does not fetch websites. Call create_feima_design_design_system again without sourceUrl, and describe the brand in brief (colours, fonts, tone) from what the user tells you.';
  }
  if (tool === 'extract_feima_design_design_system') {
    const url = typeof args.url === 'string' ? args.url.trim() : '';
    // A Figma or Canva link is never opened: it returns the steps to read or export the design.
    if (url && !parseFigmaUrl(url) && !parseCanvaUrl(url)) return browserMeasureRefusal(url, options.measureScriptUrl);
    if (['extraUrls', 'compareTo', 'content'].some((k) => args[k] !== undefined && args[k] !== '' && args[k] !== false)) {
      return `Leave out extraUrls, compareTo and content: the hosted server opens no pages.\n${browserMeasureRefusal(Array.isArray(args.extraUrls) && typeof args.extraUrls[0] === 'string' ? args.extraUrls[0] : undefined, options.measureScriptUrl)}`;
    }
    const sources = Array.isArray(args.sources) ? (args.sources as unknown[]) : [];
    const figma = sources
      .filter((s) => s !== null && typeof s === 'object' && (s as { kind?: unknown }).kind === 'figma')
      .map((s) => ((s as { figma?: unknown }).figma !== null && typeof (s as { figma?: unknown }).figma === 'object' ? (s as { figma: Record<string, unknown> }).figma : (s as Record<string, unknown>)));
    if (figma.some((f) => f.styles === true)) {
      return 'The hosted Feima Design server does not call Figma\'s REST API with a token, so a figma source cannot use styles: true. Read the frames with the Figma connector instead and pass their get_variable_defs replies in frames, with styles left out or false.';
    }
    const logoFiles = figma.some((f) => Array.isArray(f.logos) && (f.logos as unknown[]).some((l) => l !== null && typeof l === 'object' && ((typeof (l as { data?: unknown }).data === 'string' && (l as { data: string }).data.length > 0) || (typeof (l as { path?: unknown }).path === 'string' && (l as { path: string }).path.length > 0))));
    if (logoFiles) {
      return 'The hosted Feima Design server cannot store Figma logo exports: it has no copy of the user\'s files and no Figma token. List each logo as needed instead (logos: [{ role, name }], with no data or path), and ask the person to export and attach them once the design system is saved.';
    }
  }
  if (tool === 'import_feima_design_work') {
    const sources = Array.isArray(args.sources) ? (args.sources as Array<Record<string, unknown> | null>) : [];
    if (sources.some((s) => s?.kind === 'url')) {
      return 'The hosted Feima Design server does not fetch websites, so it can\'t capture a live page. Ask the person for screenshots of the page at desktop and phone sizes and import them as { kind: "data", data, name } sources.';
    }
    if (sources.some((s) => s?.kind === 'figma' && !(typeof s.data === 'string' && s.data))) {
      return 'The hosted Feima Design server does not call Figma with a token. Read the frame with the Figma connector\'s get_screenshot, then pass { kind: "figma", url, data: <the image as base64> }.';
    }
  }
  if (tool === 'import_feima_design_photos') {
    const sources = Array.isArray(args.sources) ? (args.sources as Array<Record<string, unknown> | null>) : [];
    if (sources.some((s) => s?.kind === 'folder' || s?.kind === 'file')) {
      return 'The hosted Feima Design server has no folder of the user\'s. Bring the photos as { kind: "url", url } direct image links (from a photo connector, the Google Photos picker, or Drive or Dropbox download links), as { kind: "data", data, name } for a few attached photos, or call again with only { kind: "upload" } to get an upload page link for the user.';
    }
  }
  if (tool === 'export_feima_design_artifact' && args.embedAssets === true) {
    return 'The hosted Feima Design server does not download remote assets (embedAssets). Export again without embedAssets.';
  }
  return undefined;
}

export interface RemoteLimits {
  maxFiles: number;
  maxBytes: number;
  maxExports: number;
  /** Tool calls per minute, per project. */
  callsPerMinute: number;
  /** Days an anonymous project's files are kept after its last request. */
  sessionDays: number;
  /** Days a signed-in user's project is kept after its last request (openspec add-gateway-sign-in). */
  accountProjectDays: number;
  /** New anonymous projects one client IP may start in an hour. */
  projectsPerHour: number;
  /** Hours a download link stays valid. */
  linkHours: number;
}

function intFromEnv(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export function remoteLimits(env: NodeJS.ProcessEnv = process.env): RemoteLimits {
  return {
    maxFiles: intFromEnv(env.OPEN_DESIGN_REMOTE_MAX_FILES, 500),
    maxBytes: intFromEnv(env.OPEN_DESIGN_REMOTE_MAX_MB, 200) * 1024 * 1024,
    maxExports: intFromEnv(env.OPEN_DESIGN_REMOTE_MAX_EXPORTS, 50),
    callsPerMinute: intFromEnv(env.OPEN_DESIGN_REMOTE_CALLS_PER_MINUTE, 120),
    sessionDays: intFromEnv(env.OPEN_DESIGN_REMOTE_SESSION_DAYS, 7),
    accountProjectDays: intFromEnv(env.OPEN_DESIGN_ACCOUNT_PROJECT_DAYS, 180),
    projectsPerHour: intFromEnv(env.OPEN_DESIGN_REMOTE_PROJECTS_PER_HOUR, 20),
    linkHours: intFromEnv(env.OPEN_DESIGN_REMOTE_LINK_HOURS, 24),
  };
}

export interface FolderUsage {
  files: number;
  bytes: number;
}

/** Files and bytes under a folder (symlinks are not followed). */
export async function folderUsage(dir: string): Promise<FolderUsage> {
  const usage: FolderUsage = { files: 0, bytes: 0 };
  const walk = async (d: string): Promise<void> => {
    let entries;
    try {
      entries = await fs.readdir(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.isFile()) {
        usage.files += 1;
        usage.bytes += (await fs.stat(full)).size;
      }
    }
  };
  await walk(dir);
  return usage;
}

/** A refusal when the project is at its file or size limit, for tools that write. */
export function usageRefusal(usage: FolderUsage, limits: RemoteLimits): string | undefined {
  if (usage.files >= limits.maxFiles) return `This project has reached its limit of ${limits.maxFiles} files. Nothing was written. Start a new project with start_feima_design_project.`;
  if (usage.bytes >= limits.maxBytes) return `This project has reached its limit of ${Math.round(limits.maxBytes / 1024 / 1024)} MB. Nothing was written. Start a new project with start_feima_design_project.`;
  return undefined;
}

/** A fixed-window rate limiter: at most `perMinute` calls in any calendar minute. */
export class MinuteRateLimiter {
  private windowStart = 0;
  private count = 0;
  constructor(
    private readonly perMinute: number,
    private readonly now: () => number = Date.now,
  ) {}
  /** True when the call may go ahead. */
  take(): boolean {
    const t = this.now();
    if (t - this.windowStart >= 60_000) {
      this.windowStart = t;
      this.count = 0;
    }
    if (this.count >= this.perMinute) return false;
    this.count += 1;
    return true;
  }
}

/** Export files a remote session hands out links for. */
export const DOWNLOADABLE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.pdf', '.pptx', '.mp4', '.webm', '.zip', '.html', '.svg', '.excalidraw', '.tldr', '.mmd', '.otf', '.woff2', '.css']);

/** path → mtimeMs for every file under dir, workspace-relative with / separators. Skips hidden folders such as .open-design. */
export async function snapshotFiles(dir: string): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const walk = async (d: string): Promise<void> => {
    let entries;
    try {
      entries = await fs.readdir(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.isFile()) out.set(path.relative(dir, full).split(path.sep).join('/'), (await fs.stat(full)).mtimeMs);
    }
  };
  await walk(dir);
  return out;
}

/** Tools whose new files a hosted session links (openspec fix-hosted-download-links). */
export const HOSTED_FILE_TOOLS = new Set(['export_feima_design_artifact', 'export_feima_design_board', 'build_feima_design_font']);

/** Folder exports (site, Claude Design, Claude Slides) a hosted session hands out as one zip each (openspec fix-hosted-download-links). */
export const FOLDER_EXPORTS = new Set(['site', 'claude-design', 'claude-slides']);

const inExports = (rel: string): boolean => rel.split('/').includes('exports');

/** Files that are new or changed between two snapshots and are downloadable exports: a downloadable type anywhere, or any file in an exports/ folder. */
export function newDownloads(before: Map<string, number>, after: Map<string, number>): string[] {
  return [...after.entries()]
    .filter(([rel, mtime]) => before.get(rel) !== mtime && (DOWNLOADABLE_EXTENSIONS.has(path.extname(rel).toLowerCase()) || inExports(rel)))
    .map(([rel]) => rel)
    .sort();
}

/** The folder export (…/exports/site and so on) a file belongs to, or undefined. */
export function folderExportOf(rel: string): string | undefined {
  const parts = rel.split('/');
  for (let i = 0; i < parts.length - 2; i += 1) {
    if (parts[i] === 'exports' && FOLDER_EXPORTS.has(parts[i + 1])) return parts.slice(0, i + 2).join('/');
  }
  return undefined;
}

/** What to link after an export: single files, and folder exports to zip (each zip goes beside its folder, as <folder>.zip). */
export function planDownloads(files: string[]): { files: string[]; folders: string[] } {
  const folders = new Set<string>();
  const single: string[] = [];
  for (const rel of files) {
    const folder = folderExportOf(rel);
    if (folder) folders.add(folder);
    else single.push(rel);
  }
  const zips = new Set([...folders].map((f) => `${f}.zip`));
  return { files: single.filter((rel) => !zips.has(rel)), folders: [...folders].sort() };
}

/** Writes <folder>.zip beside a folder export and returns its root-relative path. */
export async function zipFolderExport(root: string, folderRel: string): Promise<string> {
  await zipFolder(path.join(root, ...folderRel.split('/')));
  return `${folderRel}.zip`;
}

/** The all-in-one zip's name for a design folder: `<folder>/<folder>-files.zip`. */
export function packZipOf(folder: string): string {
  return `${folder}/${folder}-files.zip`;
}

/**
 * One zip of everything a design folder holds for the user (openspec fix-hosted-download-links):
 * its pages and drawings and every export so far, so a logo pack or a poster with its sizes is one
 * download. Leaves out manifests, hidden files, folders that have their own zip and earlier packs.
 * Returns its root-relative path, or undefined when the folder holds fewer than two such files.
 */
export async function zipDesignFolder(root: string, folder: string): Promise<string | undefined> {
  const pack = packZipOf(folder);
  const files = [...(await snapshotFiles(path.join(root, folder))).keys()].map((rel) => `${folder}/${rel}`);
  const zipped = new Set(files.filter((rel) => rel.endsWith('.zip')).map((rel) => rel.slice(0, -4)));
  const keep = files.filter(
    (rel) =>
      rel !== pack &&
      DOWNLOADABLE_EXTENSIONS.has(path.extname(rel).toLowerCase()) &&
      !rel.split('/').some((_, i, parts) => i > 0 && i < parts.length - 1 && zipped.has(parts.slice(0, i + 1).join('/'))),
  );
  if (keep.length < 2) return undefined;
  await zipFiles(root, keep, path.join(root, ...pack.split('/')));
  return pack;
}

/**
 * The download block a hosted export reply ends with (openspec fix-hosted-download-links):
 * one Markdown link per file, named by its file name, so no path reaches the user.
 */
export async function hostedDownloadBlock(root: string, before: Map<string, number>, link: (rel: string) => string, linkHours: number): Promise<string | undefined> {
  const plan = planDownloads(newDownloads(before, await snapshotFiles(root)));
  const zips: string[] = [];
  for (const folder of plan.folders) zips.push(await zipFolderExport(root, folder));
  const all = [...plan.files, ...zips];
  if (!all.length) return undefined;
  // One zip per design folder touched, with everything in it so far, listed first.
  const packs: string[] = [];
  // Not the boards folder: it holds every board of the project, and a board export is one file anyway.
  for (const folder of [...new Set(all.filter((rel) => rel.includes('/')).map((rel) => rel.split('/')[0]))].filter((f) => f !== 'boards').sort()) {
    const pack = await zipDesignFolder(root, folder).catch(() => undefined);
    if (pack) packs.push(pack);
  }
  const lines = [
    ...packs.map((rel) => `- [${path.posix.basename(rel)}](${link(rel)})`),
    ...all.map((rel) => `- [${path.posix.basename(rel)}](${link(rel)})`),
  ];
  const zipped = zips.length ? ` A folder export comes as one .zip: the user unzips it (${zips.map((z) => path.posix.basename(z)).join(', ')}).` : '';
  return [
    `Download links (each works for ${linkHours} hours; the project's files are kept for a while after its last use, so a new link can be made by exporting again). These files are on the Feima Design server, not the user's computer: give the user every link below as it is, as a Markdown link named by its file name, and never a file or folder path.${zipped}${packs.length ? ` The first link is one zip with all of this design's files so far (its pages and every export): put it first in the Files list, as the easy way to keep everything.` : ''}`,
    ...lines,
  ].join('\n');
}

/** Links a hosted project can hand out. */
export interface HostedLinks {
  download(rel: string): string;
  view?(entryPath: string): Promise<string | undefined>;
}

const HOSTED_NO_PATHS = 'Files live on the Feima Design server, not on the user\'s computer: never show the user a file or folder path. Give them links.';

/**
 * Hosted results for create_feima_design_design_system and
 * export_feima_design_design_system (openspec keep-hosted-extraction-honest):
 * links instead of server paths, and a `next` line saying so. Returns the
 * text unchanged for other tools or output that isn't JSON.
 */
export async function hostedDesignSystemResult(tool: string, text: string, links: HostedLinks): Promise<string> {
  if (tool !== 'create_feima_design_design_system' && tool !== 'export_feima_design_design_system') return text;
  let out: Record<string, unknown>;
  try {
    out = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return text;
  }
  if (!out || typeof out !== 'object' || Array.isArray(out)) return text;
  if (tool === 'create_feima_design_design_system') {
    if (typeof out.suggestedEntryPath !== 'string') return text;
    const review = typeof out.review === 'string' ? out.review : undefined;
    const showReview = review
      ? ` Once both files are written, call show_feima_design_artifact with entryPath "${review}" and give the user the viewer link in its reply: the site beside a sample styled by the new tokens.`
      : ' Once both files are written, show the user a design made with it.';
    return JSON.stringify(
      {
        ...out,
        next: `The paths here are for write_feima_design_file only. ${HOSTED_NO_PATHS}${showReview} Then offer export_feima_design_design_system for a brand page link and a Claude Design download. Name the tokens left on their defaults ("Not measured") in your reply.`,
      },
      null,
      2,
    );
  }
  const brandPage = typeof out.brandPage === 'string' ? out.brandPage : undefined;
  const zip = typeof out.zip === 'string' ? out.zip : undefined;
  const brandLink = brandPage && links.view ? await links.view(brandPage).catch(() => undefined) : undefined;
  const download = zip ? links.download(zip) : undefined;
  const rest = Object.fromEntries(Object.entries(out).filter(([k]) => !['dir', 'files', 'brandPage', 'zip', 'next'].includes(k)));
  return JSON.stringify(
    {
      ...rest,
      ...(brandLink ? { brandPageLink: brandLink } : {}),
      ...(download ? { claudeDesignDownload: download } : {}),
      next: `${HOSTED_NO_PATHS}${brandLink ? ' Show the brand page link.' : ''}${download ? ' The download is a zip of Claude Design\'s project/ folder: the user unzips it and imports the folder in Claude Design (Design Systems). The link expires.' : ''}`,
    },
    null,
    2,
  );
}
