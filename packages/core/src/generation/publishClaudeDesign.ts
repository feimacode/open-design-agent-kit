// publish_feima_design_artifact with provider "claude-design" (openspec
// add-claude-design-canvas-export): exports the design as a Design canvas
// (a deck as a Slides deck), then hands the agent the steps for its own
// Artifact tool: create or reuse the canvas, upload the listed files, call
// back with the upload URLs (the kit swaps them in), publish the folder,
// record the link. Never makes a network request itself.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { applyClaudeDesignUploads, claudeDesignExportDir, exportClaudeDesign, type ClaudeDesignExportResult, type ClaudeDesignFormat, type ClaudeDesignUpload } from '../export/claudeDesignExport';
import type { JsonRecord } from '../vendored/artifactManifest';
import { CLAUDE_DESIGN_PROVIDER, latestShareFor, type ShareRecord } from '../workspace/shareRecords';
import { PUBLISH_TOOL_NAME } from './publishInstructions';

export interface ClaudeDesignPublishInput {
  workspaceRoot: string;
  entryPath: string;
  manifest: JsonRecord;
  title?: string;
  records: ShareRecord[];
  /** Placeholder → /_blob/ URL, from upload_asset: the second call. */
  uploads?: Record<string, string>;
  outputDir?: string;
  browserPath?: string;
}

async function listExportFiles(workspaceRoot: string, dir: string, format: ClaudeDesignFormat): Promise<string[]> {
  const abs = path.join(workspaceRoot, dir, 'project');
  if (format === 'claude-slides') {
    const slides = (await fs.readdir(path.join(abs, 'slides')).catch(() => [])).filter((f) => f.endsWith('.html')).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    return ['project/deck.json', 'project/deck.css', ...slides.map((f) => `project/slides/${f}`)];
  }
  const boards = (await fs.readdir(abs).catch(() => [])).filter((f) => f.endsWith('.dc.html')).sort();
  return ['project/canvas.json', ...boards.map((f) => `project/${f}`)];
}

function publishStep(workspaceRoot: string, dir: string, files: string[], format: ClaudeDesignFormat, targetUrl: string | undefined): string {
  const entries = files.map((f) => `  { "as": "${f}", "path": "${path.join(workspaceRoot, dir, f)}" }`).join(',\n');
  const first = format === 'claude-slides' ? 'project/deck.json, project/deck.css and the first slides' : 'project/canvas.json and the artboards';
  return [
    `Call publish_files with the ${targetUrl ? `canvas's slug (from ${targetUrl})` : "new artifact's slug"}, base_version from your last result, mode "patch", and these files (${first}; split into calls of up to 15 files if your tool needs to, ${format === 'claude-slides' ? 'project/deck.json first' : 'project/canvas.json first'}):`,
    '',
    '```json',
    `[\n${entries}\n]`,
    '```',
    '',
    "Never send index.html or any file the type shipped. Publish the files as they are: don't read them into the conversation or rewrite them.",
    '',
    `Design system: if this design uses a saved design system that has a Claude Design build (list_artifacts with type "Design System" shows it), install it the way the ${format === 'claude-slides' ? 'Slides' : 'Design'} type's instructions say (a designSystems record in the index and project/ds/<folder>/tokens.json copied with copy_file), in the same call as the index. Skip this when there is none.`,
  ].join('\n');
}

function recordStep(entryPath: string, targetUrl: string | undefined): string {
  return `Give the user the link${targetUrl ? ' (the same one as before)' : ''} and say it is private until they share it from claude.ai, and that they can keep editing it there. Then record it by calling \`${PUBLISH_TOOL_NAME}\` with:\n\n\`\`\`json\n{ "entryPath": "${entryPath}", "published": { "provider": "${CLAUDE_DESIGN_PROVIDER}", "url": "<artifact url>" } }\n\`\`\`\n\nThe next publish then updates the same artifact, and import_feima_design_canvas on it names the artboards the person edited.`;
}

function uploadsTable(workspaceRoot: string, dir: string, uploads: ClaudeDesignUpload[]): string {
  return uploads.map((u) => `- ${u.placeholder}: ${path.join(workspaceRoot, dir, u.file)} (${u.mime}, ${(u.bytes / 1024).toFixed(0)} KB; used in ${u.usedIn.join(', ')})`).join('\n');
}

export async function prepareClaudeDesignPublish(input: ClaudeDesignPublishInput): Promise<{ ok: boolean; text: string }> {
  const format: ClaudeDesignFormat = input.manifest.kind === 'deck' ? 'claude-slides' : 'claude-design';
  const typeName = format === 'claude-slides' ? 'Slides' : 'Design';
  const target = latestShareFor(input.records, CLAUDE_DESIGN_PROVIDER);
  const targetUrl = target?.siteRef ?? target?.url;
  const name = input.title ? `"${input.title}" (\`${input.entryPath}\`)` : `\`${input.entryPath}\``;

  // Second call: the upload URLs are in; swap them in and publish.
  if (input.uploads) {
    const dir = claudeDesignExportDir(input.entryPath, format);
    const files = await listExportFiles(input.workspaceRoot, dir, format);
    if (files.length < 2) return { ok: false, text: `No ${format} export at ${dir}/. Call ${PUBLISH_TOOL_NAME} with provider "${CLAUDE_DESIGN_PROVIDER}" and no uploads first.` };
    const applied = await applyClaudeDesignUploads(input.workspaceRoot, dir, files, input.uploads);
    if (!applied.ok) return { ok: false, text: `Not published (invalid-args): ${applied.error}` };
    if (applied.missing.length) return { ok: false, text: `Not published: no URL for ${applied.missing.join(', ')}. Upload those files from ${dir}/uploads.json too and call again with every placeholder in uploads.` };
    return {
      ok: true,
      text: `# Publish ${name} to Claude Design: the files\n\nThe uploads are in the files now.\n\n## Publish\n\n${publishStep(input.workspaceRoot, dir, files, format, targetUrl)}\n\n## Report and record\n\n${recordStep(input.entryPath, targetUrl)}`,
    };
  }

  const exported: ClaudeDesignExportResult = await exportClaudeDesign({ workspaceRoot: input.workspaceRoot, entryPath: input.entryPath, format, outputDir: input.outputDir, browserPath: input.browserPath });
  if (!exported.ok) return { ok: false, text: `${exported.error}\n\nNothing was published.` };
  const parts: string[] = [];
  parts.push(
    `# Publish ${name} to Claude Design\n\nThe design was exported as a Claude ${format === 'claude-slides' ? 'Slides deck' : 'Design canvas'} at \`${exported.dir}/\` (a local export; nothing is online yet). A ${typeName} artifact is private to the user until they share it from claude.ai, so there is no confirmation step.`,
  );
  if (exported.findings.length) parts.push(`\n\n## What changes on the ${format === 'claude-slides' ? 'deck' : 'canvas'}\n\nTell the user about the warnings with the link:\n${exported.findings.map((f) => `- ${f.severity.toUpperCase()} [${f.check}] ${f.message}`).join('\n')}`);
  if (exported.interactive) parts.push('\n\nThis design is mainly interactive: its scripts don\'t run on the canvas. Say so, and offer provider "claude-artifact" (a plain page that keeps it working) as well.');
  parts.push(`\n\n## Stage 1 — check you can publish\n\nThis needs your own Artifact tool (Claude Code or Claude Desktop, signed in to claude.ai). Without one, tell the user the export is at \`${path.join(input.workspaceRoot, exported.dir)}\`, offer another provider, and stop.`);
  parts.push(
    targetUrl
      ? `\n\n## Stage 2 — the ${typeName.toLowerCase()} artifact\n\nThis design already has one: ${targetUrl}. Publish to it; don't create another. First keep the person's edits: list_files on it, then read_file each ${format === 'claude-slides' ? 'slide' : 'artboard'} this export also has. ${format === 'claude-slides' ? 'Compare each slide with the same file in the export folder' : 'Each artboard root carries data-od-export="<kit design>#<hash>". Compare each artboard with the same file in the export folder'}, ignoring /_blob/ URLs and the upload placeholders. One that differs in any other way (words, a colour, a moved element, a deleted part) or lost its mark was edited by the person on the ${format === 'claude-slides' ? 'deck' : 'canvas'}: name each such one to the user and ask before replacing it. Leave out of the publish those they want to keep.`
      : `\n\n## Stage 2 — create the ${typeName.toLowerCase()} artifact\n\nCall list_types (query "${typeName}") and create_from_type with the ${typeName} type's slug and the title ${JSON.stringify(input.title ?? path.posix.basename(input.entryPath, '.html'))}. Use the slug it returns below. You don't need to read the type's instructions to publish this export: the files already follow its format.`,
  );
  if (exported.uploads.length) {
    parts.push(
      `\n\n## Stage 3 — upload the files\n\nCall upload_asset with the artifact's slug and one files entry per file below (name: the file's own name, path: its absolute path). Then call \`${PUBLISH_TOOL_NAME}\` again with the same entryPath, provider "${CLAUDE_DESIGN_PROVIDER}", and uploads mapping each placeholder to the url upload_asset returned for it, for example { "${exported.uploads[0]!.placeholder}": "/_blob/<id>" }. It swaps them into the files and gives you the publish step.\n\n${uploadsTable(input.workspaceRoot, exported.dir, exported.uploads)}\n\nIf upload_asset refuses a file, tell the user which file couldn't be uploaded and stop: nothing is published.`,
    );
  } else {
    parts.push(`\n\n## Stage 3 — publish\n\n${publishStep(input.workspaceRoot, exported.dir, exported.files, format, targetUrl)}\n\n## Stage 4 — report and record\n\n${recordStep(input.entryPath, targetUrl)}`);
  }
  return { ok: true, text: parts.join('') };
}
