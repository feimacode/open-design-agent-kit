// Builds the source-file examples (openspec add-source-file-examples): for
// each example under packages/content/local/examples whose open-design.json
// names od.source, render its menu.json or album.json with the kit's own
// tools in a scratch workspace, write the baked print render back as
// example.html and the rendered source (with its output records) back as the
// source file. Run `npm run apply-overlay -w packages/content` afterwards.
//
//   npx tsx scripts/build-source-examples.ts [id ...]
//
// Needs Chromium (OPEN_DESIGN_BROWSER_PATH, or one findBrowser finds).
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ContentIndex } from '../packages/core/src/content/contentIndex';
import { readExampleSource } from '../packages/core/src/content/exampleSource';
import { renderMenuArtifact, checkMenu } from '../packages/core/src/menu/menu';
import { importPhotos } from '../packages/core/src/photos/importPhotos';
import { renderPhotoBookArtifact, checkPhotoBook } from '../packages/core/src/photobook/book';

const repo = path.resolve(__dirname, '..');
const localExamples = path.join(repo, 'packages/content/local/examples');
const assetsRoot = path.join(repo, 'packages/content/assets/open-design');
const contentIndex = new ContentIndex(assetsRoot);

const designSystem = async (id: string | undefined) => {
  if (!id) return undefined;
  const d = await contentIndex.getDesignSystem(id);
  return d ? { id, body: d.body, tokensCss: d.tokensCss, tokensOverrideCss: d.tokensOverrideCss } : undefined;
};

async function buildMenu(id: string, file: string, outputs?: string[]): Promise<void> {
  const exDir = path.join(localExamples, id);
  const ws = await fs.mkdtemp(path.join(os.tmpdir(), `od-example-${id}-`));
  const dir = 'menu';
  await fs.mkdir(path.join(ws, dir));
  const raw = JSON.parse(await fs.readFile(path.join(exDir, file), 'utf8')) as Record<string, unknown>;
  const source = raw.source as { data?: string } | undefined;
  let data: string | undefined;
  if (source?.data) {
    await fs.copyFile(path.join(exDir, source.data), path.join(ws, dir, path.basename(source.data)));
    data = `${dir}/${path.basename(source.data)}`;
  }
  delete raw.source;
  await fs.writeFile(path.join(ws, dir, 'menu.json'), JSON.stringify(raw, null, 2));
  const r = await renderMenuArtifact({
    workspaceRoot: ws,
    outputDir: '.open-design',
    menuPath: `${dir}/menu.json`,
    data,
    outputs: outputs as Array<'print' | 'web' | 'board'> | undefined,
    variants: Array.isArray(raw.variants) && raw.variants.length ? 'all' : undefined,
    designSystem,
    now: new Date('2026-12-01T09:00:00Z'),
  });
  if (!r.ok) throw new Error(`${id}: ${(r.errors ?? []).join(' ')}`);
  const print = r.outputs.find((o) => o.kind === 'print' && !o.variant)!;
  const check = await checkMenu({ workspaceRoot: ws, outputDir: '.open-design', entryPath: print.entryPath, designSystem }).catch((e) => ({ error: String(e) }));
  const errs = ((check as { findings?: Array<{ severity: string; message: string }> }).findings ?? r.findings).filter((f) => f.severity === 'error');
  for (const f of r.findings) console.log(`  ${id} [${f.severity}] ${f.where ?? ""} ${f.message}`);
  for (const o of r.outputs) console.log(`  ${o.kind} ${o.variant ?? ""} ${JSON.stringify(o.fit ?? {}).slice(0, 200)}`);
  if (errs.length) throw new Error(`${id}: ${errs.length} check error(s): ${errs.map((e) => e.message).join(' | ')}`);
  const rendered = JSON.parse(await fs.readFile(path.join(ws, dir, 'menu.json'), 'utf8')) as Record<string, unknown>;
  if (source?.data) rendered.source = { ...(rendered.source as object), data: path.basename(source.data) };
  await fs.writeFile(path.join(exDir, file), JSON.stringify(rendered, null, 2) + '\n');
  await fs.copyFile(path.join(ws, print.entryPath), path.join(exDir, 'example.html'));
  console.log(`${id}: ${r.outputs.map((o) => `${o.kind}${o.variant ? `(${o.variant})` : ''}`).join(', ')}; fit ${JSON.stringify(print.fit ?? {})}`);
  await fs.rm(ws, { recursive: true, force: true });
}

async function buildBook(id: string, file: string, photos: string): Promise<void> {
  const exDir = path.join(localExamples, id);
  const ws = await fs.mkdtemp(path.join(os.tmpdir(), `od-example-${id}-`));
  const plan = JSON.parse(await fs.readFile(path.join(exDir, file), 'utf8')) as Record<string, unknown>;
  const files = (await fs.readdir(path.join(exDir, photos))).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort();
  await fs.mkdir(path.join(ws, 'in'));
  for (const f of files) await fs.copyFile(path.join(exDir, photos, f), path.join(ws, 'in', f));
  const set = String(plan.photoSet ?? 'example');
  const imp = await importPhotos({ workspaceRoot: ws, outputDir: '.open-design', set, sources: files.map((f) => ({ kind: 'file', path: `in/${f}` })) });
  if (!imp.ok) throw new Error(`${id}: ${imp.error}`);
  await fs.mkdir(path.join(ws, 'book'));
  await fs.writeFile(path.join(ws, 'book', 'album.json'), JSON.stringify({ ...plan, photoSet: imp.set ?? set }, null, 2));
  const r = await renderPhotoBookArtifact({ workspaceRoot: ws, outputDir: '.open-design', planPath: 'book/album.json', designSystem, printHouse: (h) => contentIndex.getPrintHouse(h) });
  if (!r.ok || !r.entryPath) throw new Error(`${id}: ${(r.errors ?? []).join(' ')}`);
  const check = await checkPhotoBook({ workspaceRoot: ws, outputDir: '.open-design', entryPath: r.entryPath, printHouse: (h) => contentIndex.getPrintHouse(h) }).catch(() => undefined);
  for (const f of (check as { findings?: Array<{ severity: string; message: string }> } | undefined)?.findings ?? r.findings) console.log(`  ${id} [${f.severity}] ${f.message}`);
  console.log(`${id}: ${r.pages} pages; open ${path.join(ws, r.entryPath)}`);
  // The baked book references its photos' screen copies; the example keeps the HTML only for the gallery.
  await fs.copyFile(path.join(ws, r.entryPath), path.join(exDir, 'example.html'));
}

async function main(): Promise<void> {
  const only = process.argv.slice(2);
  for (const id of (await fs.readdir(localExamples)).sort()) {
    if (only.length && !only.includes(id)) continue;
    const manifestPath = path.join(localExamples, id, 'open-design.json');
    const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8').catch(() => '{}'));
    const read = readExampleSource(id, manifest?.od);
    if (!read.source) continue;
    const rel = (p: string) => path.posix.relative(path.posix.join('examples', id), p);
    if (read.source.kind === 'menu') await buildMenu(id, rel(read.source.file), manifest.od.source.outputs);
    else await buildBook(id, rel(read.source.file), rel(read.source.photos!));
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
