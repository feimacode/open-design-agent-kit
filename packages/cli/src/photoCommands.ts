// Photo albums from the command line (openspec add-photo-intake,
// add-photo-book-layout, add-photo-book-print): import photos into a set, see
// it, and lay out a photo book from an album.json. Export and check route photo
// books through the usual `export` and `check` commands.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import {
  ContentIndex,
  checkPhotoBook,
  exportPhotoBook,
  formatCheckPhotoBookResult,
  creditLineNote,
  exportCredit,
  formatExportPhotoBookResult,
  formatImportPhotosResult,
  formatRenderPhotoBookResult,
  getPhotoSet,
  importPhotos,
  renderPhotoBookArtifact,
} from '@feimacode/open-design-agent-kit-core';
import { getContentAssetsRoot } from './env';

export interface PhotoCliOptions {
  workspace?: string;
  outputDir?: string;
  browser?: string;
}

/** The workspace (--workspace or the current folder) and its designs folder: --output-dir, else "Open Design" when it exists, else .open-design. */
export async function photoWorkspace(flags: PhotoCliOptions, cwd: string): Promise<{ root: string; outputDir: string }> {
  const root = path.resolve(cwd, flags.workspace ?? '.');
  if (flags.outputDir) return { root, outputDir: flags.outputDir };
  const visible = await fs.stat(path.join(root, 'Open Design')).then((s) => s.isDirectory()).catch(() => false);
  return { root, outputDir: visible ? 'Open Design' : '.open-design' };
}

export async function runPhotosImport(set: string, paths: string[], flags: PhotoCliOptions & { title?: string; allowPlace?: boolean }, cwd = process.cwd()): Promise<number> {
  const { root, outputDir } = await photoWorkspace(flags, cwd);
  const sources = [];
  for (const p of paths) {
    if (/^https?:\/\//i.test(p)) {
      sources.push({ kind: 'url', url: p });
      continue;
    }
    const abs = path.resolve(cwd, p);
    const rel = path.relative(root, abs);
    if (rel.startsWith('..') || path.isAbsolute(rel)) {
      console.error(`${p} is outside the workspace ${root}. Pass --workspace, or copy the photos into it.`);
      return 1;
    }
    const isDir = await fs.stat(abs).then((s) => s.isDirectory()).catch(() => false);
    sources.push({ kind: isDir ? 'folder' : 'file', path: rel });
  }
  const result = await importPhotos({ workspaceRoot: root, outputDir, set, title: flags.title, allowPlace: flags.allowPlace === true, sources, browserPath: flags.browser });
  console.log(formatImportPhotosResult(result));
  return result.ok ? 0 : 1;
}

export async function runPhotosShow(set: string | undefined, flags: PhotoCliOptions, cwd = process.cwd()): Promise<number> {
  const { root, outputDir } = await photoWorkspace(flags, cwd);
  const result = await getPhotoSet({ workspaceRoot: root, outputDir, set, sheets: [], noBrowser: true });
  console.log(result.text);
  return 0;
}

export async function runPhotoBookRender(planFile: string, flags: PhotoCliOptions & { entry?: string }, cwd = process.cwd()): Promise<number> {
  const { root, outputDir } = await photoWorkspace(flags, cwd);
  const contentIndex = new ContentIndex(getContentAssetsRoot());
  const result = await renderPhotoBookArtifact({
    workspaceRoot: root,
    outputDir,
    planPath: path.relative(root, path.resolve(cwd, planFile)),
    entryPath: flags.entry ? path.relative(root, path.resolve(cwd, flags.entry)) : undefined,
    designSystem: async (id) => {
      if (!id) return undefined;
      const detail = await contentIndex.getDesignSystem(id);
      return detail ? { id, body: detail.body, tokensCss: detail.tokensCss, tokensOverrideCss: detail.tokensOverrideCss } : undefined;
    },
    printHouse: (id) => contentIndex.getPrintHouse(id),
  });
  console.log(formatRenderPhotoBookResult(result));
  return result.ok ? 0 : 1;
}

/** `export` of a photo book: pdf (interior and cover) or photo-order. */
export async function runPhotoBookExport(workspaceRoot: string, outputDir: string, entryPath: string, format: string | undefined, flags: { cropMarks?: boolean; browser?: string }): Promise<number> {
  const f = format ?? 'pdf';
  if (f !== 'pdf' && f !== 'photo-order') {
    console.error(`A photo book exports as --format pdf or photo-order, not ${f}.`);
    return 1;
  }
  const contentIndex = new ContentIndex(getContentAssetsRoot());
  const result = await exportPhotoBook({ workspaceRoot, outputDir, entryPath, format: f, cropMarks: flags.cropMarks, browserPath: flags.browser, printHouse: (id) => contentIndex.getPrintHouse(id) });
  if (!result.ok) {
    console.error(formatExportPhotoBookResult(result));
    return 1;
  }
  for (const file of result.files) console.log(path.join(workspaceRoot, file.path));
  console.error(formatExportPhotoBookResult(result));
  const credit = await cliCreditLine(workspaceRoot, entryPath);
  if (credit) console.error(credit);
  return 0;
}

/** `check` of a photo book: its findings, failing on errors. */
export async function runPhotoBookCheck(workspaceRoot: string, outputDir: string, entryPath: string, flags: { browser?: string; json?: boolean }): Promise<number> {
  const contentIndex = new ContentIndex(getContentAssetsRoot());
  const result = await checkPhotoBook({ workspaceRoot, outputDir, entryPath, browserPath: flags.browser, printHouse: (id) => contentIndex.getPrintHouse(id) });
  if (flags.json) console.log(JSON.stringify({ ok: result.ok, error: result.error, findings: result.findings, pages: result.pages }));
  else console.log(formatCheckPhotoBookResult(result, entryPath));
  return result.ok && !result.findings.some((f) => f.severity === 'error') ? 0 : 1;
}

/** The credit line a remixed community design needs (openspec add-remix-credit), as text to print. */
export async function cliCreditLine(workspaceRoot: string, entryPath: string): Promise<string | undefined> {
  const contentIndex = new ContentIndex(getContentAssetsRoot());
  const credit = await exportCredit({ workspaceRoot, entryPath, remixSource: (id) => contentIndex.getRemixSource(id) });
  return credit ? creditLineNote(credit) : undefined;
}
