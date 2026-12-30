// Source-file examples (openspec add-source-file-examples): an example that
// carries its source (menu.json, or album.json with photos) remixes through
// its kind's render tool, so the copy is a working menu or photo book with
// its own metadata, checks and edit tool, not a dead HTML copy.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { renderMenuArtifact } from '../menu/menu';
import { menuSlug } from '../menu/plan';
import { importPhotos } from '../photos/importPhotos';
import { renderPhotoBookArtifact } from '../photobook/book';
import type { PrintHouse } from '../poster/printHouses';
import { readArtifact, writeArtifactManifest } from '../vendored/artifactCreate';
import { remixCreditNote, remixMetadata, type RemixSource } from './lineage';
import { insideExampleFolder as insideFolder, type ExampleSource, type ExampleSourceKind } from '../content/exampleSource';

const IMAGE_EXT = /\.(jpe?g|png|webp)$/i;

type DesignSystemFn = (id: string | undefined) => Promise<{ id: string; body: string; tokensCss?: string; tokensOverrideCss?: string } | undefined>;

export interface RemixSourceInput {
  workspaceRoot: string;
  outputDir: string;
  /** The content pool root the example's paths are relative to. */
  assetsRoot: string;
  skillId: string;
  name: string;
  brief?: string;
  source: ExampleSource;
  /** The example in the catalogue, for the credit chain (ContentIndex.getRemixSource). */
  remixSource?: RemixSource;
  designSystem?: DesignSystemFn;
  printHouse?: (id: string) => Promise<PrintHouse | undefined>;
  hosted?: boolean;
  browserPath?: string;
  /** Tests: no browser (menus still need one to fit; the result then says so). */
  noBrowser?: boolean;
}

export interface RemixSourceResult {
  ok: boolean;
  kind: ExampleSourceKind;
  /** The main output: the printed menu or the photo book. */
  entryPath?: string;
  /** The copied source in the workspace (menu.json or album.json). */
  sourcePath: string;
  /** Every registered output. */
  outputs: string[];
  instructions: string;
  errors?: string[];
}

const posix = (p: string) => p.split(path.sep).join('/');

async function freeDir(workspaceRoot: string, outputDir: string, slug: string): Promise<string> {
  for (let i = 1; i < 100; i++) {
    const dir = path.posix.join(posix(outputDir), i === 1 ? slug : `${slug}-${i}`);
    const exists = await fs.stat(path.resolve(workspaceRoot, dir)).then(() => true, () => false);
    if (!exists) return dir;
  }
  return path.posix.join(posix(outputDir), `${slug}-${Date.now()}`);
}

async function markRemixed(workspaceRoot: string, entryPath: string, skillId: string, remixSource: RemixSource | undefined): Promise<void> {
  const read = await readArtifact({ workspaceRoot, entryPath }).catch(() => null);
  if (!read?.manifest) return;
  const manifest = read.manifest as Record<string, unknown>;
  const metadata = remixMetadata(skillId, remixSource, (manifest.metadata as Record<string, unknown>) ?? {});
  await writeArtifactManifest({ workspaceRoot, entryPath, artifactManifest: { ...manifest, metadata, sourceSkillId: skillId } });
}

/** Remixes a source-file example: copy the source (and data file or photos), render with the kind's tool, register. */
export async function remixSourceExample(input: RemixSourceInput): Promise<RemixSourceResult> {
  return input.source.kind === 'menu' ? remixMenu(input) : remixPhotoBook(input);
}

async function remixMenu(input: RemixSourceInput): Promise<RemixSourceResult> {
  const srcAbs = path.join(input.assetsRoot, input.source.file);
  const exampleDir = path.dirname(srcAbs);
  const raw = JSON.parse(await fs.readFile(srcAbs, 'utf8')) as Record<string, unknown>;
  const dir = await freeDir(input.workspaceRoot, input.outputDir, `${menuSlug(String(raw.restaurant ?? input.name)) || 'menu'}-menu`);
  await fs.mkdir(path.resolve(input.workspaceRoot, dir), { recursive: true });
  // The data file the menu came from comes along, so a refresh from source works.
  const source = raw.source && typeof raw.source === 'object' ? { ...(raw.source as Record<string, unknown>) } : undefined;
  if (source && typeof source.data === 'string' && insideFolder(source.data)) {
    const name = path.posix.basename(source.data);
    await fs.copyFile(path.join(exampleDir, source.data), path.resolve(input.workspaceRoot, dir, name));
    raw.source = { ...source, data: path.posix.join(dir, name) };
  } else if (source) delete raw.source;
  // Outputs keep their kinds and files; a published link belongs to the example, not the copy.
  if (Array.isArray(raw.outputs)) raw.outputs = raw.outputs.map((o) => (o && typeof o === 'object' ? Object.fromEntries(Object.entries(o as Record<string, unknown>).filter(([k]) => k !== 'url' && k !== 'publishedAt')) : o));
  delete raw.qr;
  const menuPath = path.posix.join(dir, 'menu.json');
  await fs.writeFile(path.resolve(input.workspaceRoot, menuPath), JSON.stringify(raw, null, 2) + '\n');

  const rendered = await renderMenuArtifact({ workspaceRoot: input.workspaceRoot, outputDir: input.outputDir, menuPath,
    variants: Array.isArray(raw.variants) && raw.variants.length ? 'all' : undefined,
    designSystem: input.designSystem,
    browserPath: input.browserPath,
    noBrowser: input.noBrowser,
  });
  if (!rendered.ok) {
    return {
      ok: false,
      kind: 'menu',
      sourcePath: menuPath,
      outputs: [],
      errors: rendered.errors,
      instructions: `The "${input.name}" example's menu.json is copied to "${menuPath}", but rendering it here failed: ${(rendered.errors ?? []).join(' ')} Call render_feima_design_menu with menuPath "${menuPath}" to render it. Never write the menu's HTML by hand.`,
    };
  }
  const outputs = rendered.outputs.map((o) => o.entryPath);
  for (const o of outputs) await markRemixed(input.workspaceRoot, o, input.skillId, input.remixSource);
  const print = rendered.outputs.find((o) => o.kind === 'print' && !o.variant) ?? rendered.outputs[0];
  const errors = rendered.findings.filter((f) => f.severity === 'error').length;
  const instructions = [
    `Remixed the "${input.name}" example as a working restaurant menu, made from "${menuPath}" and rendered to: ${outputs.join(', ')}.`,
    'Change it to the user\'s restaurant with edit_feima_design_menu (entryPath: any of those outputs): restaurant name, sections, items, prices, marks, info, outputs. Every output renders again and stays in step. For a whole new menu, edit menu.json and call render_feima_design_menu with its menuPath.',
    'Never edit the HTML: the next render overwrites it.',
    remixCreditNote(input.remixSource) ?? '',
    input.brief ? `The example's brief, for reference: ${input.brief}` : '',
    errors ? `The render found ${errors} error(s); check_feima_design_artifact lists them.` : 'Run check_feima_design_artifact on the printed menu once it has the user\'s content.',
  ]
    .filter(Boolean)
    .join('\n\n');
  return { ok: true, kind: 'menu', entryPath: print?.entryPath, sourcePath: menuPath, outputs, instructions };
}

async function remixPhotoBook(input: RemixSourceInput): Promise<RemixSourceResult> {
  const srcAbs = path.join(input.assetsRoot, input.source.file);
  const plan = JSON.parse(await fs.readFile(srcAbs, 'utf8')) as Record<string, unknown>;
  const slug = menuSlug(String(plan.title ?? input.name)) || 'photo-book';
  const dir = await freeDir(input.workspaceRoot, input.outputDir, slug);
  await fs.mkdir(path.resolve(input.workspaceRoot, dir), { recursive: true });

  // Photos: copy them in (sorted by file name, so the plan's photo numbers hold), import as a new set, then drop the copies.
  const photosAbs = path.join(input.assetsRoot, input.source.photos ?? '');
  const files = (await fs.readdir(photosAbs)).filter((f) => IMAGE_EXT.test(f)).sort();
  const staging = path.posix.join(dir, '.example-photos');
  await fs.mkdir(path.resolve(input.workspaceRoot, staging), { recursive: true });
  for (const f of files) await fs.copyFile(path.join(photosAbs, f), path.resolve(input.workspaceRoot, staging, f));
  let setId = await (async () => {
    for (let i = 1; i < 100; i++) {
      const id = i === 1 ? slug : `${slug}-${i}`;
      const taken = await fs.stat(path.resolve(input.workspaceRoot, input.outputDir, 'photos', id)).then(() => true, () => false);
      if (!taken) return id;
    }
    return `${slug}-${Date.now()}`;
  })();
  const imported = await importPhotos({
    workspaceRoot: input.workspaceRoot,
    outputDir: input.outputDir,
    set: setId,
    title: typeof plan.title === 'string' ? plan.title : input.name,
    sources: files.map((f) => ({ kind: 'file', path: path.posix.join(staging, f) })),
    hosted: input.hosted,
    browserPath: input.browserPath,
    noBrowser: input.noBrowser,
  });
  await fs.rm(path.resolve(input.workspaceRoot, staging), { recursive: true, force: true });
  if (imported.set) setId = imported.set;
  plan.photoSet = setId;
  const planPath = path.posix.join(dir, 'album.json');
  await fs.writeFile(path.resolve(input.workspaceRoot, planPath), JSON.stringify(plan, null, 2) + '\n');
  if (!imported.ok) {
    return {
      ok: false,
      kind: 'photo-book',
      sourcePath: planPath,
      outputs: [],
      errors: [imported.error ?? 'The photo import failed.'],
      instructions: `The "${input.name}" example's album.json is copied to "${planPath}", but importing its photos failed: ${imported.error ?? 'unknown error'}.`,
    };
  }

  const rendered = await renderPhotoBookArtifact({
    workspaceRoot: input.workspaceRoot,
    outputDir: input.outputDir,
    planPath,
    designSystem: input.designSystem,
    printHouse: input.printHouse,
    browserPath: input.browserPath,
    noBrowser: input.noBrowser,
  });
  if (!rendered.ok || !rendered.entryPath) {
    return {
      ok: false,
      kind: 'photo-book',
      sourcePath: planPath,
      outputs: [],
      errors: rendered.errors,
      instructions: `The "${input.name}" example's album.json is copied to "${planPath}" and its photos imported as the set "${setId}", but rendering failed: ${(rendered.errors ?? []).join(' ')} Call render_feima_design_photo_book with planPath "${planPath}". Never write the book's HTML by hand.`,
    };
  }
  const outputs = [rendered.entryPath, ...(rendered.coverPath ? [rendered.coverPath] : [])];
  for (const o of outputs) await markRemixed(input.workspaceRoot, o, input.skillId, input.remixSource);
  const instructions = [
    `Remixed the "${input.name}" example as a working photo book: "${rendered.entryPath}" (${rendered.pages ?? '?'} pages), made from "${planPath}" with the example's photos imported as the set "${setId}".`,
    'To make it the user\'s own book, import their photos with import_feima_design_photos, then change the book with edit_feima_design_photo_book (swap photos, change layouts, move spreads, captions), or edit album.json and call render_feima_design_photo_book with its planPath. The example photos are public domain (see the example\'s NOTICES.md); replace them before printing a personal book.',
    'Never edit the HTML: the next render overwrites it.',
    remixCreditNote(input.remixSource) ?? '',
    input.brief ? `The example's brief, for reference: ${input.brief}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
  return { ok: true, kind: 'photo-book', entryPath: rendered.entryPath, sourcePath: planPath, outputs, instructions };
}
