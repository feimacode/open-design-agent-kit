import type { ToolAnnotations } from '@modelcontextprotocol/sdk/types.js';

// MCP tool annotations for every tool (openspec inline-preview-in-place, "Tool
// Annotations"): hints a host uses to decide how much to ask before a call.
// Every listed tool must have an entry; a unit test checks it.

/** Only reads, or returns text such as instructions: changes nothing. */
const READS: ToolAnnotations = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
/** Reads, and looks things up outside this machine. */
const READS_ONLINE: ToolAnnotations = { readOnlyHint: true, destructiveHint: false, openWorldHint: true };
/** Writes in the workspace (or the session's settings), adding or updating its own files. */
const WRITES: ToolAnnotations = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };
/** Writes in the workspace and may replace a file's content. */
const OVERWRITES: ToolAnnotations = { readOnlyHint: false, destructiveHint: true, openWorldHint: false };
/** Writes, and reaches a service outside this machine (a website, a host, Figma, Canva, a shop). */
const WRITES_ONLINE: ToolAnnotations = { readOnlyHint: false, destructiveHint: false, openWorldHint: true };

export const TOOL_ANNOTATIONS: Record<string, ToolAnnotations> = {
  list_feima_design_skills: READS,
  list_feima_design_design_systems: READS,
  recommend_feima_design_design_systems: READS,
  scan_feima_design_app: READS,
  prepare_feima_design_brief: READS,
  create_feima_design_design_system: WRITES,
  port_feima_design_artifact_to_app: READS,
  pull_feima_design_figma_frame: READS,
  get_feima_design_artifact: READS,
  show_feima_design_artifact: READS,
  show_feima_design_examples: READS,
  show_feima_design_design_systems: READS,
  show_feima_design_questions: READS,
  get_feima_design_preview_state: READS,
  list_feima_design_integrations: READS,
  list_feima_design_print_houses: READS,
  find_feima_design_3d_assets: READS_ONLINE,

  read_feima_design_source: WRITES,
  prepare_feima_design_exploration: WRITES,
  compare_feima_design_exploration: WRITES,
  choose_feima_design_direction: WRITES,
  register_feima_design_artifact: WRITES,
  open_feima_design_preview: WRITES,
  save_feima_design_comment: WRITES,
  set_active_design_system: WRITES,
  prepare_feima_design_component_library: WRITES,
  remix_feima_design_example: WRITES,
  export_feima_design_artifact: WRITES,
  export_feima_design_design_system: WRITES,
  add_feima_design_diagram_runtime: WRITES,
  check_feima_design_artifact: WRITES,
  adapt_feima_design_artifact: WRITES,
  prepare_feima_design_edit: WRITES,
  create_feima_design_qr_code: WRITES,
  start_feima_design_job_run: WRITES,
  finish_feima_design_job_run: WRITES,
  set_feima_design_workspace: WRITES,
  use_feima_design_managed_workspace: WRITES,
  set_up_feima_design_browser_pane: WRITES,
  compare_feima_design_before_after: WRITES,
  showcase_feima_design: WRITES,
  import_feima_design_canvas: WRITES,
  inspect_feima_design_reference_video: WRITES,
  save_feima_design_project: WRITES,
  save_feima_design_portfolio_target: WRITES,
  get_feima_design_library: READS,
  import_feima_design_work: WRITES_ONLINE,
  import_feima_design_comments: WRITES,

  write_feima_design_file: OVERWRITES,

  extract_feima_design_design_system: WRITES_ONLINE,
  audit_feima_design_site: WRITES_ONLINE,
  publish_feima_design_artifact: WRITES_ONLINE,
  publish_feima_design_artifact_to_canva: WRITES_ONLINE,
  publish_feima_design_artifact_to_shop: WRITES_ONLINE,
  push_feima_design_artifact_to_figma: WRITES_ONLINE,
  restore_feima_design_artifact: { ...WRITES_ONLINE, destructiveHint: true },
};

// Human-readable titles (openspec add-mcp-gateway, "Directory Tool Metadata"):
// the Claude connector directory requires one on every tool, and hosts show
// them in confirmation prompts. Every tool must have one; a unit test checks it.
export const TOOL_TITLES: Record<string, string> = {
  list_feima_design_skills: 'List design recipes',
  list_feima_design_design_systems: 'List design systems',
  recommend_feima_design_design_systems: 'Recommend design systems',
  scan_feima_design_app: 'Scan the app',
  prepare_feima_design_brief: 'Prepare a design brief',
  create_feima_design_design_system: 'Create a design system',
  port_feima_design_artifact_to_app: 'Port a design to an app',
  pull_feima_design_figma_frame: 'Pull a Figma frame',
  get_feima_design_artifact: 'Get a design',
  show_feima_design_artifact: 'Show a design',
  show_feima_design_examples: 'Show examples',
  show_feima_design_design_systems: 'Show design systems',
  show_feima_design_questions: 'Ask design questions',
  get_feima_design_preview_state: 'Load the preview',
  list_feima_design_integrations: 'List integrations',
  list_feima_design_print_houses: 'List print services',
  find_feima_design_3d_assets: 'Find 3D assets',
  read_feima_design_source: 'Read a source document',
  prepare_feima_design_exploration: 'Prepare design directions',
  compare_feima_design_exploration: 'Compare design directions',
  choose_feima_design_direction: 'Choose a design direction',
  register_feima_design_artifact: 'Register a design',
  open_feima_design_preview: 'Open the browser preview',
  save_feima_design_comment: 'Save a comment',
  set_active_design_system: 'Set the design system',
  prepare_feima_design_component_library: 'Prepare a component library',
  remix_feima_design_example: 'Remix an example',
  export_feima_design_artifact: 'Export a design',
  export_feima_design_design_system: 'Export a design system for Claude Design',
  add_feima_design_diagram_runtime: 'Add the diagram runtime',
  check_feima_design_artifact: 'Check a design',
  adapt_feima_design_artifact: 'Adapt a design to new sizes',
  prepare_feima_design_edit: 'Steer one part of a design',
  create_feima_design_qr_code: 'Create a QR code',
  start_feima_design_job_run: 'Start a recurring job run',
  finish_feima_design_job_run: 'Finish a recurring job run',
  set_feima_design_workspace: 'Set the design folder',
  use_feima_design_managed_workspace: 'Open a design folder',
  set_up_feima_design_browser_pane: 'Set up the browser pane',
  write_feima_design_file: 'Write a design file',
  extract_feima_design_design_system: 'Extract a design system from a website',
  audit_feima_design_site: 'Audit a website',
  compare_feima_design_before_after: 'Compare a redesign before and after',
  showcase_feima_design: 'Build a design showcase',
  import_feima_design_canvas: 'Import a Claude Design canvas',
  inspect_feima_design_reference_video: 'Read a reference video',
  save_feima_design_project: 'Save to the work library',
  save_feima_design_portfolio_target: 'Save a tailored portfolio version',
  import_feima_design_comments: 'Import comments on a design',
  get_feima_design_library: 'Read the work library',
  import_feima_design_work: 'Import work into the library',
  publish_feima_design_artifact: 'Publish a design',
  publish_feima_design_artifact_to_canva: 'Send a design to Canva',
  publish_feima_design_artifact_to_shop: 'Send designs to a shop',
  push_feima_design_artifact_to_figma: 'Push a design to Figma',
  restore_feima_design_artifact: 'Restore a design from an artifact',
};
