// Restaurant menus from the command line (openspec add-menu-format,
// add-menu-channels): render a menu from menu.json or a data file, and keep
// its outputs in sync. Check and export route menus through the usual
// `check` and `export` commands.
import * as path from 'node:path';
import {
  ContentIndex,
  checkMenu,
  exportMenu,
  formatCheckMenuResult,
  formatExportMenuResult,
  formatRenderMenuResult,
  formatSyncMenuResult,
  renderMenuArtifact,
  syncMenu,
  type MenuOutputKind,
} from '@feimacode/open-design-agent-kit-core';
import { getContentAssetsRoot } from './env';
import { cliCreditLine, photoWorkspace, type PhotoCliOptions } from './photoCommands';

export interface MenuCliOptions extends PhotoCliOptions {
  entry?: string;
  outputs?: string;
  variants?: string;
  sheet?: string;
  restaurant?: string;
  currency?: string;
}

function designSystems() {
  const contentIndex = new ContentIndex(getContentAssetsRoot());
  return async (id: string | undefined) => {
    if (!id) return undefined;
    const detail = await contentIndex.getDesignSystem(id);
    return detail ? { id, body: detail.body, tokensCss: detail.tokensCss, tokensOverrideCss: detail.tokensOverrideCss } : undefined;
  };
}

/** `menu render <file>`: a menu.json, or a CSV, XLSX or JSON of items. */
export async function runMenuRender(file: string, flags: MenuCliOptions, cwd = process.cwd()): Promise<number> {
  const { root, outputDir } = await photoWorkspace(flags, cwd);
  const rel = path.relative(root, path.resolve(cwd, file));
  const isMenuFile = path.basename(rel).toLowerCase() === 'menu.json';
  const outputs = flags.outputs?.split(',').map((s) => s.trim()).filter((s): s is MenuOutputKind => s === 'print' || s === 'web' || s === 'board');
  const result = await renderMenuArtifact({
    workspaceRoot: root,
    outputDir,
    ...(isMenuFile ? { menuPath: rel } : { data: rel, menu: { restaurant: flags.restaurant ?? path.basename(rel, path.extname(rel)), currency: flags.currency ?? 'USD' } }),
    sheet: flags.sheet,
    entryPath: flags.entry ? path.relative(root, path.resolve(cwd, flags.entry)) : undefined,
    outputs,
    variants: flags.variants === 'all' ? 'all' : flags.variants?.split(',').map((s) => s.trim()).filter(Boolean),
    designSystem: designSystems(),
    browserPath: flags.browser,
  });
  console.log(formatRenderMenuResult(result));
  return result.ok ? 0 : 1;
}

/** `menu sync <entry>`: every output again from menu.json. */
export async function runMenuSync(entry: string, flags: PhotoCliOptions & { url?: string; fromSource?: boolean; force?: boolean }, cwd = process.cwd()): Promise<number> {
  const { root, outputDir } = await photoWorkspace(flags, cwd);
  const result = await syncMenu({ workspaceRoot: root, outputDir, entryPath: path.relative(root, path.resolve(cwd, entry)), url: flags.url, fromSource: flags.fromSource === true, force: flags.force === true, designSystem: designSystems(), browserPath: flags.browser });
  console.log(formatSyncMenuResult(result));
  return result.ok ? 0 : 1;
}

export async function runMenuCheck(workspaceRoot: string, outputDir: string, entryPath: string, flags: { browser?: string; json?: boolean }): Promise<number> {
  const result = await checkMenu({ workspaceRoot, outputDir, entryPath, browserPath: flags.browser });
  if (flags.json) console.log(JSON.stringify({ ok: result.ok, error: result.error, kind: result.kind, findings: result.findings }));
  else console.log(formatCheckMenuResult(result, entryPath));
  return result.ok && !result.findings.some((f) => f.severity === 'error') ? 0 : 1;
}

export async function runMenuExport(workspaceRoot: string, outputDir: string, entryPath: string, flags: { cropMarks?: boolean; browser?: string }): Promise<number> {
  const result = await exportMenu({ workspaceRoot, outputDir, entryPath, cropMarks: flags.cropMarks, browserPath: flags.browser });
  console.log(formatExportMenuResult(result));
  const credit = result.ok ? await cliCreditLine(workspaceRoot, entryPath) : undefined;
  if (credit) console.log(credit);
  return result.ok ? 0 : 1;
}
