// import_feima_design_file (openspec add-design-file-import): a PowerPoint,
// PDF, SVG or picture rebuilt as kit designs that keep their layout. The
// format comes from the file's bytes, not its name. PowerPoint, PDF and SVG
// are read into layout pages (pptxLayout, pdfLayout, svgLayout) and written
// through the shared writer; a picture or a scanned page goes the picture
// route (pictureRebuild). HTML belongs to the Claude page import, a Canva
// design link to the Canva import. Every design records where it came from,
// so the same file imported again reports new, changed and unchanged pages,
// and a design from a file asks once whether the person owns it before it is
// published publicly, sold or saved as a template.
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import type { Finding } from '../poster/preflight';
import { readArtifact, writeArtifactManifest } from '../vendored/artifactCreate';
import type { JsonRecord } from '../vendored/artifactManifest';
import { DEFAULT_CANVA_EXPORT_HOSTS, fetchExportFile, isAllowedExportUrl, parseCanvaUrl } from '../generation/canvaLink';
import type { FidelityLabels } from './importFidelity';
import { pictureToPng, svgToPng } from './importBrowser';
import { layoutSourceElements, pictureSourceElements, REVIEW_OFFER } from './importSource';
import { layoutBoxes, renderLayoutPage, type LayoutPage, type LayoutRenderContext } from './layoutModel';
import { groupFlattened, pageDocument, slugifyPart, stableJson, statusCounts, writeImportedDesigns, type ImportedPage, type PageToWrite } from './layoutWriter';
import { MAX_PDF_PAGES, readPdfLayout } from './pdfLayout';
import { decodePng, encodePng, fillPlate, measurePlate, printSizes } from './cleanPlate';
import { acceptRebuildHtml, composeVisualRebuildSteps, designSizeFor, pictureColors, pictureSize, type PendingRebuild, type PlateInfo } from './pictureRebuild';
import { readPptxLayout } from './pptxLayout';
import { readSvgLayout } from './svgLayout';
import { HYPERFRAMES_RELEASE, readHyperframesProject } from '../export/motion/hyperframes';

export const DESIGN_FILE_IMPORT_TOOL = 'import_feima_design_file';
/** The largest file read. */
export const DESIGN_FILE_MAX_BYTES = 100 * 1024 * 1024;

export type DesignFileFormat = 'pptx' | 'pdf' | 'svg' | 'png' | 'jpeg' | 'webp' | 'html' | 'docx' | 'xlsx' | 'zip' | 'unknown';

/** The format from the file's first bytes (and, for a zip, its parts). */
export async function sniffDesignFile(data: Buffer): Promise<DesignFileFormat> {
  if (data.length >= 5 && data.toString('ascii', 0, 5) === '%PDF-') return 'pdf';
  if (data.length >= 8 && data.readUInt32BE(0) === 0x89504e47) return 'png';
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'jpeg';
  if (data.length >= 12 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (data.length >= 4 && data.readUInt32BE(0) === 0x504b0304) {
    const { default: JSZip } = await import('jszip');
    const zip = await JSZip.loadAsync(data).catch(() => null);
    if (!zip) return 'unknown';
    if (zip.file('ppt/presentation.xml')) return 'pptx';
    if (zip.file('word/document.xml')) return 'docx';
    if (zip.file('xl/workbook.xml')) return 'xlsx';
    return 'zip';
  }
  const head = data.subarray(0, 4096).toString('utf8').replace(/^\uFEFF/, '').trimStart();
  const noComments = head.replace(/<\?xml[\s\S]*?\?>/, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<!DOCTYPE svg[\s\S]*?>/i, '').trimStart();
  if (/^<svg[\s>]/i.test(noComments)) return 'svg';
  if (/^<!doctype html|^<html[\s>]|^<head[\s>]|^<body[\s>]/i.test(noComments)) return 'html';
  return 'unknown';
}

const EXTENSIONS: Record<string, DesignFileFormat[]> = {
  '.pptx': ['pptx'],
  '.potx': ['pptx'],
  '.ppsx': ['pptx'],
  '.pdf': ['pdf'],
  '.svg': ['svg'],
  '.png': ['png'],
  '.jpg': ['jpeg'],
  '.jpeg': ['jpeg'],
  '.webp': ['webp'],
  '.html': ['html'],
  '.htm': ['html'],
};

export interface DesignFileImportInput {
  workspaceRoot: string;
  outputDir?: string;
  /** Workspace-relative path. */
  path?: string;
  /** Base64, with fileName. */
  data?: string;
  fileName?: string;
  /** A Canva export link (Canva's export host only). */
  fileUrl?: string;
  /** Pages or slides to import (1-based). Default: all (a PDF: the first 20). */
  pages?: number[];
  /** Folder name under imports/. */
  name?: string;
  /** One deck with a slide per page (default: a PowerPoint with several slides). */
  asDeck?: boolean;
  /** Pictures of the pages to check against (PowerPoint has no render of its own). */
  reference?: Array<{ page?: number; path?: string; data?: string }>;
  /** The picture route's second call: the agent's page for each picture or scanned page. */
  rebuilds?: Array<{ page?: number; html: string; crops?: Array<{ name: string; x: number; y: number; w: number; h: number; type?: 'png' | 'jpeg' }> }>;
  /** The picture with its text removed (openspec add-clean-plate-rebuild): a workspace path or base64, for one page (default 1). */
  cleanPlate?: { page?: number; path?: string; data?: string; source?: 'editor' | 'canva' };
  /** Ask the kit to make the plate: text boxes in page px to fill from their surroundings. */
  plateFill?: Array<{ page?: number; x: number; y: number; w: number; h: number }>;
  /** Which tool made the picture, when the file doesn't say (the person's answer). */
  generator?: string;
  /** A Canva download: whether it holds Canva photos (the person's answer). */
  usesCanvaPhotos?: boolean;
  hosted?: boolean;
  browserPath?: string;
  fetchImpl?: typeof fetch;
  exportHosts?: readonly string[];
  now?: Date;
}

export type DesignFileImportResult =
  | {
      ok: true;
      kind: 'imported';
      format: 'pptx' | 'pdf' | 'svg' | 'picture';
      fileName: string;
      sha256: string;
      title: string;
      dir: string;
      deck: boolean;
      collectionId?: string;
      pages: ImportedPage[];
      approximatePages: number[];
      pending: PendingRebuild[];
      substitutions: Array<{ original: string; standIn: string }>;
      findings: Finding[];
      canvaFile: boolean;
      askCanvaPhotos: boolean;
      fidelityLabels: FidelityLabels;
      pageCount: number;
      /** Which tool made a picture: from its C2PA credentials or the person's answer. */
      generator?: { name: string; from: 'c2pa' | 'person' };
      /** A picture with no credentials and no answer: ask once which tool made it. */
      askGenerator: boolean;
      /** A rebuilt picture (AI-made, a screenshot, a photo of a print): offer the refine round (openspec add-ai-image-refine). */
      offerRefine: boolean;
    }
  | { ok: true; kind: 'handoff'; to: 'claude-artifact'; path: string; name?: string }
  /** A HyperFrames project ZIP (openspec refresh-hyperframes): one motion design. */
  | { ok: true; kind: 'hyperframes'; entryPath: string; origin: 'kit' | 'hyperframes'; files: string[]; motionDoc: boolean; notCarried: string[]; title: string }
  | { ok: false; error: string };

async function loadFile(input: DesignFileImportInput): Promise<{ data: Buffer; fileName: string; relPath?: string }> {
  if (input.fileUrl) {
    const canva = parseCanvaUrl(input.fileUrl);
    if (canva && !isAllowedExportUrl(input.fileUrl, input.exportHosts ?? DEFAULT_CANVA_EXPORT_HOSTS)) throw new Error('that is a Canva design link, not a file: use import_feima_design_canva_design with it (the Canva connector reads the design exactly), or download the design from Canva (Share › Download, PowerPoint or PDF) and import the file');
    if (!isAllowedExportUrl(input.fileUrl, input.exportHosts ?? DEFAULT_CANVA_EXPORT_HOSTS)) throw new Error(`only Canva export links (${(input.exportHosts ?? DEFAULT_CANVA_EXPORT_HOSTS).join(', ')}) are downloaded; save other files to the workspace and pass path`);
    const data = await fetchExportFile(input.fileUrl, { hosts: input.exportHosts, fetchImpl: input.fetchImpl });
    return { data, fileName: decodeURIComponent(new URL(input.fileUrl).pathname.split('/').pop() || 'canva-download') };
  }
  if (input.data) {
    const data = Buffer.from(input.data, 'base64');
    return { data, fileName: input.fileName?.trim() || 'file' };
  }
  if (input.path) {
    const abs = path.resolve(input.workspaceRoot, input.path);
    const rel = path.relative(input.workspaceRoot, abs);
    if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error(`${input.path} is outside the workspace`);
    const stat = await fs.stat(abs).catch(() => undefined);
    if (!stat?.isFile()) throw new Error(`there is no file at ${input.path}`);
    if (stat.size > DESIGN_FILE_MAX_BYTES) throw new Error(`${input.path} is ${Math.round(stat.size / 1048576)} MB; at most ${DESIGN_FILE_MAX_BYTES / 1048576} MB is read`);
    return { data: await fs.readFile(abs), fileName: path.basename(abs), relPath: rel.split(path.sep).join('/') };
  }
  throw new Error('pass path (a file in the workspace), data with fileName, or fileUrl (a Canva export link)');
}

async function loadReference(ref: { path?: string; data?: string }, input: DesignFileImportInput): Promise<Buffer> {
  if (ref.data) return Buffer.from(ref.data, 'base64');
  if (!ref.path) throw new Error('a reference needs path or data');
  const abs = path.resolve(input.workspaceRoot, ref.path);
  const rel = path.relative(input.workspaceRoot, abs);
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error(`${ref.path} is outside the workspace`);
  return fs.readFile(abs);
}

const cleanTitle = (t: string | undefined): string | undefined => {
  const s = t?.replace(/^Microsoft (Word|PowerPoint) - /, '').replace(/\.(pptx?|pdf|docx?)$/i, '').trim();
  return s && !/^(about:blank|untitled|presentation|powerpoint presentation)$/i.test(s) ? s : undefined;
};

/** Where a picture came from: an image model (chatgpt, gemini, other), not-ai (a photo, scan, screenshot or export), or unknown. */
export const GENERATOR_ANSWERS = ['chatgpt', 'gemini', 'other', 'not-ai', 'unknown'] as const;

/**
 * C2PA content credentials in a PNG (a caBX chunk) or JPEG (an APP11 JUMBF
 * segment), and the generator they name. Presence only: the claim isn't
 * validated, so it is a hint for provenance, never a proof.
 */
export function c2paGenerator(data: Buffer): { present: boolean; name?: 'chatgpt' | 'gemini' | 'other' } {
  let box: Buffer | undefined;
  if (data.length > 8 && data.readUInt32BE(0) === 0x89504e47) {
    let i = 8;
    while (i + 12 <= data.length) {
      const len = data.readUInt32BE(i);
      const type = data.toString('ascii', i + 4, i + 8);
      if (type === 'caBX') {
        box = data.subarray(i + 8, Math.min(data.length, i + 8 + len));
        break;
      }
      if (type === 'IEND') break;
      i += 12 + len;
    }
  } else if (data.length > 4 && data[0] === 0xff && data[1] === 0xd8) {
    let i = 2;
    const parts: Buffer[] = [];
    while (i + 4 < data.length && data[i] === 0xff) {
      const marker = data[i + 1]!;
      if (marker === 0xda || marker === 0xd9) break;
      const len = data.readUInt16BE(i + 2);
      if (marker === 0xeb) parts.push(data.subarray(i + 4, Math.min(data.length, i + 2 + len)));
      i += 2 + len;
    }
    const joined = Buffer.concat(parts);
    if (/jumb|c2pa/.test(joined.toString('latin1'))) box = joined;
  }
  if (!box) return { present: false };
  const text = box.toString('latin1');
  if (/openai|chatgpt|dall.?e|gpt-image/i.test(text)) return { present: true, name: 'chatgpt' };
  if (/google|gemini|imagen|synthid/i.test(text)) return { present: true, name: 'gemini' };
  return { present: true, name: 'other' };
}

/** A HyperFrames project ZIP becomes one motion design under <outputDir>/imports/hyperframes-<name>/; undefined for another ZIP. */
async function importHyperframesZip(workspaceRoot: string, outputDir: string, file: { data: Buffer; fileName: string }, name?: string): Promise<DesignFileImportResult | undefined> {
  const read = await readHyperframesProject(file.data).catch((err: unknown) => ({ error: err instanceof Error ? err.message : String(err) }));
  if ('error' in read) return undefined;
  const title = name?.trim() || read.name || path.basename(file.fileName, path.extname(file.fileName));
  const slug = slugifyPart(title, 'film');
  const dirRel = path.posix.join(outputDir, 'imports', `hyperframes-${slug}`.slice(0, 64));
  const dirAbs = path.join(workspaceRoot, dirRel);
  await fs.mkdir(dirAbs, { recursive: true });
  const entryPath = path.posix.join(dirRel, `${slug}.html`);
  await fs.writeFile(path.join(workspaceRoot, entryPath), read.html);
  for (const a of read.assets) {
    const out = path.join(dirAbs, a.path);
    if (!path.resolve(out).startsWith(path.resolve(dirAbs) + path.sep)) continue;
    await fs.mkdir(path.dirname(out), { recursive: true });
    await fs.writeFile(out, a.data);
  }
  if (read.motionDoc !== undefined) await fs.writeFile(path.join(dirAbs, 'MOTION.md'), read.motionDoc);
  const sha256 = createHash('sha256').update(file.data).digest('hex');
  await writeArtifactManifest({
    workspaceRoot,
    entryPath,
    artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title, sourceSkillId: 'video-hyperframes', metadata: { importedFrom: { tool: DESIGN_FILE_IMPORT_TOOL, format: 'hyperframes', fileName: file.fileName, sha256, origin: read.origin, release: HYPERFRAMES_RELEASE } } },
  });
  return { ok: true, kind: 'hyperframes', entryPath, origin: read.origin, files: read.assets.map((a) => a.path), motionDoc: read.motionDoc !== undefined, notCarried: read.notCarried, title };
}

/** Reads, rebuilds and writes the file's pages under <outputDir>/imports/file-<name>/. */
export async function importDesignFile(input: DesignFileImportInput): Promise<DesignFileImportResult> {
  const outputDir = input.outputDir ?? '.open-design';
  let file: { data: Buffer; fileName: string; relPath?: string };
  try {
    file = await loadFile(input);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
  const format = await sniffDesignFile(file.data);
  const findings: Finding[] = [];
  const ext = path.extname(file.fileName).toLowerCase();
  if (EXTENSIONS[ext] && !EXTENSIONS[ext]!.includes(format) && format !== 'unknown') findings.push({ check: 'import-name-mismatch', severity: 'info', message: `${file.fileName} is named like ${ext.slice(1).toUpperCase()} but holds ${format.toUpperCase()}, so it was read as ${format.toUpperCase()}.` });
  if (format === 'html') {
    let rel = file.relPath;
    if (!rel) {
      const dirRel = path.posix.join(outputDir, 'imports', `file-${slugifyPart(input.name || path.basename(file.fileName, ext), 'file')}`);
      await fs.mkdir(path.join(input.workspaceRoot, dirRel), { recursive: true });
      rel = path.posix.join(dirRel, 'source.html');
      await fs.writeFile(path.join(input.workspaceRoot, rel), file.data);
    }
    return { ok: true, kind: 'handoff', to: 'claude-artifact', path: rel, name: input.name };
  }
  if (format === 'docx' || format === 'xlsx') return { ok: false, error: `${file.fileName} is a ${format === 'docx' ? 'Word document' : 'spreadsheet'}, whose layout isn't rebuilt as a design. Save it as PDF and import that, or read its content with read_feima_design_source to make a new design from it.` };
  if (format === 'zip') {
    const hf = await importHyperframesZip(input.workspaceRoot, outputDir, file, input.name);
    if (hf) return hf;
  }
  if (format === 'zip') return { ok: false, error: `${file.fileName} is a ZIP. A HyperFrames project ZIP needs index.html and meta.json or hyperframes.json at its top. A Claude Design export ZIP goes to import_feima_design_claude_artifact (kind "export-zip"); for anything else, unpack it and import the file inside.` };
  if (format === 'unknown') return { ok: false, error: `${file.fileName} isn't a PowerPoint, PDF, SVG, PNG, JPEG or WebP file (checked from its content). Keynote and Google Slides files: export them as PowerPoint or PDF first. Illustrator and Photoshop files: export as PDF, SVG or PNG.` };

  const sha256 = createHash('sha256').update(file.data).digest('hex');
  const baseName = path.basename(file.fileName, ext) || 'file';
  const fmt = format === 'png' || format === 'jpeg' || format === 'webp' ? 'picture' : format;
  const substitutions = new Map<string, string>();
  const layouts: Array<{ layout: LayoutPage; reference?: Buffer; families?: string[] }> = [];
  const files: Array<{ file: string; data: Buffer }> = [];
  const pending: Array<PendingRebuild & { referenceData: Buffer }> = [];
  let title = baseName;
  let canvaFile = false;
  let pageCount = 1;
  let fidelityLabels: FidelityLabels = { reference: 'the original', causes: 'font stand-ins and parts shown as pictures are the usual causes' };

  try {
    if (format === 'pptx') {
      const read = await readPptxLayout(file.data, { pages: input.pages });
      findings.push(...read.findings);
      files.push(...read.media);
      canvaFile = /canva/i.test(read.application ?? '');
      title = cleanTitle(read.title) ?? title;
      pageCount = read.slideCount;
      const refs = new Map<number, Buffer>();
      for (const [i, r] of (input.reference ?? []).entries()) {
        try {
          const buf = await loadReference(r, input);
          if (buf.readUInt32BE(0) !== 0x89504e47) findings.push({ check: 'import-reference', severity: 'warning', message: `Reference ${r.path ?? i + 1} isn't a PNG, so it wasn't used.` });
          else refs.set(r.page ?? read.pages[i]?.number ?? i + 1, buf);
        } catch (err) {
          findings.push({ check: 'import-reference', severity: 'warning', message: err instanceof Error ? err.message : String(err) });
        }
      }
      for (const p of read.pages) layouts.push({ layout: p, reference: refs.get(p.number) });
      if (!refs.size) findings.push({ check: 'import-reference', severity: 'info', message: 'No pictures of the slides were passed, so the rebuild wasn\'t compared with the original. Export the slides as PNG (PowerPoint: File › Export; Canva: Download › PNG) and import again with reference to check it.' });
      fidelityLabels = { reference: 'the slide picture', causes: 'font stand-ins, effects and parts shown as placeholders are the usual causes' };
    } else if (format === 'pdf') {
      const read = await readPdfLayout(file.data, { pages: input.pages, browserPath: input.browserPath });
      findings.push(...read.findings);
      canvaFile = /canva/i.test(`${read.info.Producer ?? ''} ${read.info.Creator ?? ''}`);
      title = cleanTitle(read.info.Title) ?? title;
      pageCount = read.pageCount;
      for (const p of read.pages) {
        if (p.scan) {
          const size = { width: Math.round(p.width), height: Math.round(p.height) };
          pending.push({ page: p.number, ...size, reference: '', colors: pictureColors(p.reference), why: 'scan', referenceData: p.reference });
          continue;
        }
        files.push(...p.files);
        layouts.push({ layout: p.layout, reference: p.reference });
      }
      fidelityLabels = { reference: "the PDF page's own render", causes: 'font stand-ins, and drawing kept as a picture under the text, are the usual causes' };
    } else if (format === 'svg') {
      const read = readSvgLayout(file.data.toString('utf8'));
      findings.push(...read.findings);
      files.push(...read.files);
      read.substitutions.forEach((v, k) => substitutions.set(k, v));
      let reference: Buffer | undefined;
      try {
        reference = await svgToPng(read.cleaned, read.width, read.height, { browserPath: input.browserPath });
      } catch (err) {
        findings.push({ check: 'import-fidelity', severity: 'info', message: `The SVG couldn't be rendered for the check (${err instanceof Error ? err.message : String(err)}).` });
      }
      layouts.push({ layout: read.page, reference, families: read.families });
      fidelityLabels = { reference: "the SVG's own render", causes: 'font stand-ins are the usual cause' };
    } else {
      const contentType = format === 'png' ? 'image/png' : format === 'jpeg' ? 'image/jpeg' : 'image/webp';
      const pixels = pictureSize(file.data);
      let png = format === 'png' ? file.data : undefined;
      let size = pixels;
      if (!png) {
        const conv = await pictureToPng(file.data, contentType, [], { browserPath: input.browserPath });
        png = conv.png;
        size = { width: conv.width, height: conv.height };
      }
      if (!size) return { ok: false, error: `${file.fileName} couldn't be read as a picture.` };
      const page = designSizeFor(size);
      pending.push({ page: 1, width: page.width, height: page.height, reference: '', colors: pictureColors(png), why: 'picture', referenceData: png });
      fidelityLabels = { reference: 'the picture', causes: 'this is a reconstruction by eye: spacing, sizes and fonts are the usual differences' };
    }
  } catch (err) {
    return { ok: false, error: `${file.fileName} couldn't be read: ${err instanceof Error ? err.message : String(err)}` };
  }

  const slug = slugifyPart(input.name?.trim() || baseName, 'file');
  const dirRel = path.posix.join(outputDir, 'imports', `file-${slug}`.slice(0, 64));
  const dirAbs = path.join(input.workspaceRoot, dirRel);
  await fs.mkdir(path.join(dirAbs, 'assets'), { recursive: true });
  for (const f of files) await fs.writeFile(path.join(dirAbs, f.file), f.data);

  // The picture route: references written, rebuilt pages taken from the agent.
  const rebuilds = new Map((input.rebuilds ?? []).filter((r) => typeof r?.html === 'string' && r.html.trim()).map((r) => [r.page ?? 1, r] as [number, NonNullable<DesignFileImportInput['rebuilds']>[number]]));
  const rebuiltPages: Array<{ number: number; width: number; height: number; html: string; body: string; families: string[]; reference: string }> = [];
  const stillPending: PendingRebuild[] = [];
  const fills = (input.plateFill ?? []).filter((b) => b && [b.x, b.y, b.w, b.h].every((v) => typeof v === 'number' && Number.isFinite(v)) && b.w > 0 && b.h > 0);
  for (const p of pending) {
    const reference = `assets/page-${p.page}.png`;
    await fs.writeFile(path.join(dirAbs, reference), p.referenceData);
    p.reference = path.posix.join(dirRel, reference);
    p.plate = await preparePlate(p, { input, dirAbs, dirRel, fills: fills.filter((b) => (b.page ?? 1) === p.page), findings });
    const rebuild = rebuilds.get(p.page);
    if (!rebuild) {
      stillPending.push({ page: p.page, width: p.width, height: p.height, reference: p.reference, colors: p.colors, why: p.why, ...(p.plate ? { plate: p.plate } : {}) });
      continue;
    }
    const crops = (rebuild.crops ?? []).filter((c) => c && typeof c.name === 'string' && [c.x, c.y, c.w, c.h].every((v) => typeof v === 'number' && Number.isFinite(v)));
    if (crops.length) {
      // Crops are in page px; the reference is in its own pixels.
      const refSize = pictureSize(p.referenceData);
      const k = refSize ? refSize.width / p.width : 1;
      try {
        const cut = await pictureToPng(p.referenceData, 'image/png', crops.map((c) => ({ x: c.x * k, y: c.y * k, w: c.w * k, h: c.h * k, type: c.type })), { browserPath: input.browserPath });
        for (const [i, c] of crops.entries()) {
          const data = cut.crops[i];
          if (!data) {
            findings.push({ check: 'import-crop', severity: 'warning', message: `Page ${p.page}: the crop "${c.name}" is outside the picture, so it wasn't saved.` });
            continue;
          }
          await fs.writeFile(path.join(dirAbs, `assets/${slugifyPart(c.name, 'crop')}.${c.type === 'jpeg' ? 'jpg' : 'png'}`), data);
        }
      } catch (err) {
        findings.push({ check: 'import-crop', severity: 'warning', message: `Page ${p.page}: the crops couldn't be cut (${err instanceof Error ? err.message : String(err)}).` });
      }
    }
    const accepted = acceptRebuildHtml(rebuild.html, { number: p.page, width: p.width, height: p.height, title: pending.length > 1 ? `${title} (page ${p.page})` : title });
    if (accepted.notes.length) findings.push({ check: 'import-rebuild', severity: 'info', message: `Page ${p.page}: ${accepted.notes.join('; ')}.` });
    rebuiltPages.push({ number: p.page, width: p.width, height: p.height, html: accepted.html, body: accepted.body, families: accepted.families, reference });
  }

  // Render the read pages.
  const many = layouts.length + rebuiltPages.length > 1;
  const toWrite: PageToWrite[] = [];
  const renderFindings: Finding[] = [];
  for (const { layout, reference, families } of layouts) {
    let referencePng: string | undefined;
    if (reference) {
      referencePng = `assets/page-${layout.number}.png`;
      await fs.writeFile(path.join(dirAbs, referencePng), reference);
    }
    const ctx: LayoutRenderContext = { pageNumber: layout.number, referencePng, findings: renderFindings, usedFamilies: new Set(families ?? []), substitutions };
    const body = renderLayoutPage(layout, ctx);
    const pageTitle = many ? `${title} (page ${layout.number})` : title;
    const html = pageDocument({ title: pageTitle, width: layout.width, height: layout.height, families: ctx.usedFamilies, source: 'file', pageClass: 'od-import-page', body });
    toWrite.push({ number: layout.number, width: layout.width, height: layout.height, title: pageTitle, html, body, families: [...ctx.usedFamilies], hash: createHash('sha256').update(stableJson(layout)).digest('hex').slice(0, 16), boxes: layoutBoxes(layout.elements), referencePng, source: layoutSourceElements(layout.elements) });
  }
  for (const r of rebuiltPages) {
    const pageTitle = many ? `${title} (page ${r.number})` : title;
    toWrite.push({ number: r.number, width: r.width, height: r.height, title: pageTitle, html: r.html, body: r.body, families: r.families, hash: createHash('sha256').update(r.html).digest('hex').slice(0, 16), boxes: [], referencePng: r.reference, source: pictureSourceElements(r.html), estimate: true });
  }
  toWrite.sort((a, b) => a.number - b.number);
  findings.push(...groupFlattened(renderFindings));
  const approximatePages = rebuiltPages.map((r) => r.number);
  const usedPlate = pending.find((p) => rebuiltPages.some((r) => r.number === p.page) && p.plate?.src)?.plate;
  const c2pa = fmt === 'picture' ? c2paGenerator(file.data) : { present: false };
  const answered = typeof input.generator === 'string' && (GENERATOR_ANSWERS as readonly string[]).includes(input.generator) ? input.generator : undefined;
  const generator = c2pa.name ? { name: c2pa.name, from: 'c2pa' as const } : answered ? { name: answered, from: 'person' as const } : undefined;

  const deck = toWrite.length > 1 && (input.asDeck ?? format === 'pptx');
  const collectionId = !deck && toWrite.length > 1 ? `file-${slug}`.slice(0, 64) : undefined;
  const now = (input.now ?? new Date()).toISOString();
  let askCanvaPhotos = false;
  let pagesOut: ImportedPage[] = [];
  if (toWrite.length) {
    pagesOut = await writeImportedDesigns({
      workspaceRoot: input.workspaceRoot,
      dirRel,
      title,
      deck,
      collectionId,
      source: 'file',
      route: fmt,
      pageClass: 'od-import-page',
      pages: toWrite,
      fonts: [...substitutions.keys()],
      origin: ({ pages, hash, pageHashes, previous }) => {
        const approx = pages.filter((n) => approximatePages.includes(n));
        const canvaPhotos = input.usesCanvaPhotos ?? (typeof previous?.canvaPhotos === 'boolean' ? previous.canvaPhotos : undefined);
        if (canvaFile && canvaPhotos === undefined) askCanvaPhotos = true;
        return {
          kind: canvaFile ? 'canva-file' : 'file',
          format: fmt === 'picture' ? format : fmt,
          file: file.relPath ?? file.fileName,
          sha256,
          pages,
          importedAt: now,
          hash,
          ...(pageHashes ? { pageHashes } : {}),
          ...(approx.length ? { approximate: true, ...(pages.length > 1 ? { approximatePages: approx } : {}) } : {}),
          ...(canvaPhotos !== undefined ? { canvaPhotos } : {}),
          ...(canvaPhotos ? { stockMedia: ['canva-file'] } : {}),
          ...(previous?.ownership ? { ownership: previous.ownership } : {}),
          ...(usedPlate ? { plate: { source: usedPlate.source, drift: usedPlate.drift, blocks: usedPlate.blocks.filter((b) => b.kind === 'text').length } } : {}),
          ...(generator ? { generator } : {}),
        };
      },
    });
  }
  return {
    ok: true,
    kind: 'imported',
    format: fmt,
    fileName: file.relPath ?? file.fileName,
    sha256,
    title,
    dir: dirRel,
    deck,
    ...(collectionId ? { collectionId } : {}),
    pages: pagesOut,
    approximatePages,
    pending: stillPending,
    substitutions: [...substitutions.entries()].map(([original, standIn]) => ({ original, standIn })),
    findings,
    canvaFile,
    askCanvaPhotos,
    fidelityLabels,
    pageCount: format === 'pdf' ? Math.min(pageCount, input.pages?.length ? pageCount : MAX_PDF_PAGES) : pageCount,
    ...(generator ? { generator } : {}),
    askGenerator: fmt === 'picture' && !generator,
    offerRefine: rebuiltPages.length > 0 && fmt === 'picture',
  };
}

/**
 * The clean plate for one picture page: measured from the plate passed in,
 * made by the kit from fill boxes, or kept from an earlier call
 * (openspec add-clean-plate-rebuild).
 */
async function preparePlate(
  p: PendingRebuild & { referenceData: Buffer },
  ctx: { input: DesignFileImportInput; dirAbs: string; dirRel: string; fills: Array<{ x: number; y: number; w: number; h: number }>; findings: Finding[] },
): Promise<PlateInfo | undefined> {
  const { input, dirAbs, dirRel, findings } = ctx;
  const src = `assets/plate-${p.page}.png`;
  const meta = path.join(dirAbs, `assets/plate-${p.page}.json`);
  const page = { width: p.width, height: p.height };
  let info: PlateInfo | undefined;
  let platePng: Buffer | undefined;
  try {
    if (input.cleanPlate && (input.cleanPlate.page ?? 1) === p.page && (input.cleanPlate.path || input.cleanPlate.data)) {
      const raw = await loadReference(input.cleanPlate, input);
      const kind = await sniffDesignFile(raw);
      if (kind !== 'png' && kind !== 'jpeg' && kind !== 'webp') throw new Error('the clean plate isn\'t a PNG, JPEG or WebP picture');
      const png = kind === 'png' ? raw : (await pictureToPng(raw, kind === 'jpeg' ? 'image/jpeg' : 'image/webp', [], { browserPath: input.browserPath })).png;
      const m = measurePlate(decodePng(p.referenceData), decodePng(png), page);
      info = { source: input.cleanPlate.source === 'canva' ? 'canva' : 'editor', verdict: m.verdict, drift: m.drift, blocks: m.blocks };
      if (m.verdict !== 'redrawn') platePng = png;
      if (m.verdict === 'drift') findings.push({ check: 'plate-drift', severity: 'warning', message: `Page ${p.page}: the clean plate changed ${(m.drift * 100).toFixed(1)}% of the art outside the text. It is used, but compare the page with the original where the art matters.` });
      if (m.verdict === 'redrawn') findings.push({ check: 'plate-redrawn', severity: 'warning', message: `Page ${p.page}: the clean plate redrew the art (${(m.drift * 100).toFixed(1)}% changed outside the text${m.blocks.some((b) => b.kind === 'art') ? ', with large areas repainted' : ''}), so it wasn't used. Try another source below.` });
    } else if (ctx.fills.length) {
      const original = decodePng(p.referenceData);
      const r = fillPlate(original, ctx.fills, page);
      if (r.busy.length) findings.push({ check: 'plate-fill-busy', severity: 'warning', message: `Page ${p.page}: ${r.busy.length} box${r.busy.length === 1 ? '' : 'es'} sit on detailed art (${r.busy.map((b) => `${Math.round(b.x)},${Math.round(b.y)} ${Math.round(b.w)}×${Math.round(b.h)}`).join('; ')}), so the kit didn't fill ${r.busy.length === 1 ? 'it' : 'them'}: a fill there would smear. Ask an image editor or Canva for a clean plate instead.` });
      if (r.filled.length) {
        const m = measurePlate(original, r.plate, page);
        info = { source: 'kit-fill', verdict: 'ok', drift: m.drift, blocks: m.blocks.filter((b) => b.kind === 'text') };
        platePng = encodePng(r.plate);
      }
    } else {
      const kept = JSON.parse(await fs.readFile(meta, 'utf8').catch(() => 'null')) as PlateInfo | null;
      if (kept && kept.src && (await fs.stat(path.join(dirAbs, kept.src)).catch(() => undefined))) return kept;
      return undefined;
    }
  } catch (err) {
    findings.push({ check: 'plate-unreadable', severity: 'warning', message: `Page ${p.page}: the clean plate couldn't be used (${err instanceof Error ? err.message : String(err)}).` });
    return undefined;
  }
  if (!info) return undefined;
  if (platePng) {
    await fs.writeFile(path.join(dirAbs, src), platePng);
    info.src = src;
    info.path = path.posix.join(dirRel, src);
    const px = pictureSize(platePng);
    if (px) {
      const sizes = printSizes(px);
      findings.push({ check: 'plate-print-size', severity: 'info', message: `Page ${p.page}: the plate is ${px.width}×${px.height} px, enough to print up to about ${sizes.at150[0]}×${sizes.at150[1]} cm at 150 ppi (the minimum for print) or ${sizes.at300[0]}×${sizes.at300[1]} cm at 300 ppi. Screen and social sizes are fine.` });
    }
  }
  await fs.writeFile(meta, JSON.stringify(info, null, 2));
  return info;
}

// ── Ownership ────────────────────────────────────────────────────────────

export const OWNERSHIP_ANSWERS = ['own', 'licensed', 'not-mine'] as const;
export type OwnershipAnswer = (typeof OWNERSHIP_ANSWERS)[number];

/** Where a design came from, when it came from a file, and the person's answer about owning it. */
export function fileOriginOf(manifest: JsonRecord | null | undefined): { fromFile: boolean; file?: string; ownership?: OwnershipAnswer } {
  const meta = manifest?.metadata;
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return { fromFile: false };
  const origin = (meta as Record<string, unknown>).origin;
  if (!origin || typeof origin !== 'object' || Array.isArray(origin)) return { fromFile: false };
  const o = origin as Record<string, unknown>;
  if (o.kind !== 'file' && o.kind !== 'canva-file') return { fromFile: false };
  const own = o.ownership && typeof o.ownership === 'object' ? (o.ownership as Record<string, unknown>).answer : undefined;
  return { fromFile: true, file: typeof o.file === 'string' ? o.file : undefined, ownership: (OWNERSHIP_ANSWERS as readonly string[]).includes(String(own)) ? (own as OwnershipAnswer) : undefined };
}

export const FILE_OWNERSHIP_QUESTION =
  `This design was rebuilt from a file. Before it goes on a public link, into a shop or into a template, ask the person once whether they own it or have the right to reuse it, then record the answer with ${DESIGN_FILE_IMPORT_TOOL} (entryPath and ownership: "own", "licensed" or "not-mine").`;

export const FILE_NOT_OWNED_NOTE =
  'The person said they don\'t own this design (it was rebuilt from someone else\'s file). Keep it for private reference: don\'t publish it publicly, sell it or make it a template unless they get the rights.';

/** Records the person's answer on a design from a file. */
export async function recordFileOwnership(input: { workspaceRoot: string; entryPath: string; ownership: string; now?: Date }): Promise<string> {
  if (!(OWNERSHIP_ANSWERS as readonly string[]).includes(input.ownership)) return `ownership must be one of ${OWNERSHIP_ANSWERS.join(', ')}.`;
  const art = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: input.entryPath }).catch(() => null);
  if (!art?.manifest) return `No registered design at ${input.entryPath}.`;
  if (!fileOriginOf(art.manifest).fromFile) return `${input.entryPath} wasn't imported from a file, so there is nothing to record.`;
  const meta = art.manifest.metadata as JsonRecord;
  const origin = meta.origin as JsonRecord;
  await writeArtifactManifest({ workspaceRoot: input.workspaceRoot, entryPath: input.entryPath, artifactManifest: { ...art.manifest, metadata: { ...meta, origin: { ...origin, ownership: { answer: input.ownership, at: (input.now ?? new Date()).toISOString() } } } } });
  return input.ownership === 'not-mine' ? `Recorded: not theirs. ${FILE_NOT_OWNED_NOTE}` : `Recorded: ${input.ownership === 'own' ? 'theirs' : 'licensed to them'}. Public links, shops and templates now go ahead without asking.`;
}

// ── Reply ────────────────────────────────────────────────────────────────

/** The refine round offered after any picture is rebuilt (openspec add-ai-image-refine). */
export const REFINE_ROUND =
  'Refine round: a picture usually comes in to be made better, not only copied (skip this if they asked for a faithful copy). After the structure pass, offer one refine round and, if they agree: keep the art (the plate or the crops) as it is; set the type in the active design system (or one recommend_feima_design_design_systems suggests) instead of the stand-in fonts that copied the painted lettering; make one clear headline and readable details; put spacing on the system\'s scale. Then run check_feima_design_artifact (text over the art is checked for contrast; fix failures with a scrim, a shadow or a quieter spot, or the polish steering verb) and show compare_feima_design_before_after against the replica, which the library keeps as the first version. Don\'t judge the refined version by the import-fidelity score: it is meant to differ.';

const FORMAT_NAMES: Record<string, string> = { pptx: 'PowerPoint', pdf: 'PDF', svg: 'SVG', picture: 'picture' };

export function formatDesignFileImportResult(result: DesignFileImportResult, fidelity: Finding[] = [], options: { hosted?: boolean; callArgs?: string; canva?: boolean } = {}): string {
  if (!result.ok) return `Not imported: ${result.error}`;
  if (result.kind === 'handoff') return `This file is HTML: import it with import_feima_design_claude_artifact (kind "html", path "${result.path}").`;
  if (result.kind === 'hyperframes') {
    return [
      `Imported the HyperFrames project "${result.title}" as a motion design: ${result.entryPath}${result.origin === 'kit' ? ' (a Feima Design page kept inside the ZIP, restored as it was)' : ' (its composition, filmed on the kit\'s clock by seeking its timelines)'}, with ${result.files.length} other file(s)${result.motionDoc ? ' and its MOTION.md' : ''}.`,
      ...(result.notCarried.length ? ['Not carried:', ...result.notCarried.map((n) => `- ${n}`)] : []),
      'Next: check it with check_feima_design_artifact at a few times (at: [0, 2, 4]), then export mp4, or format "hyperframes" to send it back.',
    ].join('\n');
  }
  const lines: string[] = [];
  // Font stand-ins come first (openspec add-import-diff-review).
  if (result.substitutions.length) lines.push(`Fonts (tell the person these first): the file names fonts the kit can't link to, so these stand in (Google Fonts): ${result.substitutions.map((s) => `${s.original} → ${s.standIn}`).join(', ')}. If the person owns a font, save its file in the design's folder and pass it to review_feima_design_import (use-font).`);
  const what = `${result.canvaFile ? 'Canva ' : ''}${FORMAT_NAMES[result.format]} "${result.title}"`;
  if (result.pages.length) {
    const entries = [...new Set(result.pages.map((p) => p.entryPath))];
    lines.push(
      result.deck
        ? `Imported the ${what} as one deck (${result.pages.length} slides): ${entries[0]} (${statusCounts(result.pages)} slides).`
        : `Imported the ${what}: ${result.pages.length} page${result.pages.length === 1 ? '' : 's'} under ${result.dir} (${statusCounts(result.pages)})${result.collectionId ? `, one collection "${result.collectionId}"` : ''}.`,
    );
    if (!result.deck) for (const p of result.pages) lines.push(`- Page ${p.page}: ${p.entryPath}, ${Math.round(p.width)}×${Math.round(p.height)} px, ${p.status}${result.approximatePages.includes(p.page) ? ', a reconstruction from the picture' : ''}`);
    if (result.approximatePages.length) lines.push(`Reconstruction: page${result.approximatePages.length === 1 ? '' : 's'} ${result.approximatePages.join(', ')} were rebuilt by eye from a picture (origin.approximate). Tell the person it is a close copy, not the original file.`);
  }
  if (!result.pages.length && !result.pending.length) lines.push('No pages were read: check the pages you asked for.');
  for (const f of [...result.findings, ...fidelity]) lines.push(`${f.severity.toUpperCase()} [${f.check}] ${f.message}`);
  if (result.askCanvaPhotos) lines.push(`This is a Canva download. Ask the person once whether it uses photos or graphics from Canva's library (Canva licenses those for their own designs only), then import again with usesCanvaPhotos true or false. With true, it can't become a template and public links and shops get a licence note.`);
  if (result.format === 'picture') {
    if (result.generator) lines.push(`Made with: ${result.generator.name}${result.generator.from === 'c2pa' ? ' (from the picture\'s content credentials)' : ''}.`);
    else lines.push('Ask the person once where this picture came from: an image model (chatgpt, gemini, or other for Midjourney and the rest), not-ai (a photo, scan, screenshot or export of a design), or unknown; pass it as generator on the next call, so the design records where its art came from.');
    if (result.generator?.name !== 'not-ai') lines.push('If the picture has a visible watermark (such as Gemini\'s sparkle), keep it: don\'t crop, cover or remove it. That is the person\'s call.');
  }
  if (result.pending.length) {
    lines.push('', `Status: needs-visual-rebuild (${result.pending.length} page${result.pending.length === 1 ? '' : 's'})`, '', composeVisualRebuildSteps({ tool: DESIGN_FILE_IMPORT_TOOL, pending: result.pending, callArgs: options.callArgs ?? 'the same file (path or data)', hosted: options.hosted, canva: options.canva }));
  }
  if (result.pages.length) {
    lines.push('', `${REVIEW_OFFER}${result.approximatePages.length ? ' For a picture its values are estimates: under strict, say so, and that the original file is a better start for exact work.' : ''}`);
    lines.push(
      '',
      'Next: the structure pass, so the design can be remixed. The rebuild places every part at its box from the file, which looks right but resists resizing and steering. For each page: group the parts into named regions (headline, details, picture, footer…) with flex or grid inside the same fixed page, keep sizes, colours and positions, mark text and pictures that change from one use to the next with data-od-field, and give each region a data-od-id, keeping each part\'s data-od-import-id so the import review still finds it. Keep the replica as the first version (the library keeps it), then run compare_feima_design_before_after or check_feima_design_artifact to show nothing visible changed. Then steering edits, other sizes (adapt_feima_design_artifact), campaigns and exports work as on any kit design.',
      'Before a public link, a shop listing or a template, the kit asks whether the person owns the original file.',
    );
    if (result.offerRefine) lines.push('', REFINE_ROUND);
  }
  return lines.join('\n');
}
