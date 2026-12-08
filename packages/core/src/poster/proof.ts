// The print proof (openspec add-print-proof): preflight for every card and
// side of a print design, proofreading flags, a proposed fix per finding,
// Ignore decisions remembered by fingerprint, an optional proof PDF at true
// size, and the person's approval pinned to the design's revision
// (`metadata.proof`).
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { exportArtifact, type ExportArtifactOptions } from '../export/exportArtifact';
import { readArtifact, writeArtifactManifest } from '../vendored/artifactCreate';
import { ruleFor } from '../content/qualityRules';
import { photoBookMetadata } from '../photobook/book';
import { getFormat, type CanvasFormat } from './formats';
import type { Finding } from './preflight';
import { proofreadText, visibleText } from './proofread';
import { buildProofPdf, type ProofSheet } from './proofPdf';

export interface ProofFinding extends Finding {
  /** Stable for the same problem on the same element: what Ignore remembers. */
  id: string;
  /** "Card 2, back", or "Page" for a one-card design. */
  page: string;
  /** What the agent would change to fix it. */
  fix: string;
}

export interface ProofRecord {
  /** The entry's content hash when the proof was accepted. */
  revision?: string;
  acceptedAt?: string;
  /** Findings the person chose to ignore, by id. */
  ignored: string[];
}

export interface ProofResult {
  ok: true;
  format: { id: string; label: string };
  revision: string;
  findings: ProofFinding[];
  ignored: ProofFinding[];
  accepted?: { revision: string; acceptedAt: string; current: boolean };
  pdf?: { path: string; pages: number; scaled: boolean };
  text: string;
}

export type ProofOutcome = ProofResult | { ok: false; code: string; error: string };

const FIXES: Record<string, (f: Finding) => string> = {
  'safe-area': (f) => `Move ${f.selector ?? 'the element'} inside the safe area, clear of the trim.`,
  'bleed-size': () => 'Size the card to the bleed box so the background runs past the trim on every side.',
  'min-type': (f) => `Raise ${f.selector ?? 'the text'} to the format's minimum type size.`,
  'image-ppi': (f) => `Swap ${f.selector ?? 'the image'} for a larger file, or print it smaller.`,
  qr: () => 'Make the QR code larger, with a white quiet zone and nothing over it.',
  'corner-clearance': (f) => `Add padding so ${f.selector ?? 'the content'} clears the rounded corner.`,
  overflow: (f) => `Let ${f.selector ?? 'the text'} fit its box: shorten it or give it room.`,
};

/** The content hash a proof is pinned to. */
export function proofRevision(entryContent: string): string {
  return createHash('sha256').update(entryContent).digest('hex').slice(0, 12);
}

export function readProofRecord(metadata: unknown): ProofRecord {
  const p = metadata && typeof metadata === 'object' ? (metadata as { proof?: unknown }).proof : undefined;
  if (!p || typeof p !== 'object') return { ignored: [] };
  const r = p as Partial<ProofRecord>;
  return {
    ...(typeof r.revision === 'string' ? { revision: r.revision } : {}),
    ...(typeof r.acceptedAt === 'string' ? { acceptedAt: r.acceptedAt } : {}),
    ignored: Array.isArray(r.ignored) ? r.ignored.filter((x): x is string => typeof x === 'string').slice(0, 500) : [],
  };
}

/** One line for a print export: approved for this version, or changed since. */
export function proofStatusLine(metadata: unknown, entryContent: string): string | undefined {
  const r = readProofRecord(metadata);
  if (!r.revision) return undefined;
  return r.revision === proofRevision(entryContent)
    ? `Proof approved for this version${r.acceptedAt ? ` (${r.acceptedAt.slice(0, 10)})` : ''}.`
    : 'The design changed since its proof was approved: run proof_feima_design_print again before sending it to print.';
}

function fingerprint(f: Finding): string {
  const key = [f.check, f.selector ?? '', f.card ?? '', f.face ?? '', f.message].join('|');
  return createHash('sha256').update(key).digest('hex').slice(0, 10);
}

function pageLabel(f: Finding): string {
  return [f.card ? `Card ${f.card}` : 'Page', f.face === 'back' ? 'back' : f.face === 'front' ? 'front' : ''].filter(Boolean).join(', ');
}

export function toProofFinding(f: Finding): ProofFinding {
  const fix = FIXES[f.check]?.(f) ?? ruleFor(f.check)?.fix ?? 'Fix it as the message says.';
  return { ...f, id: fingerprint(f), page: pageLabel(f), fix };
}

const SEVERITY: Record<string, number> = { error: 0, warning: 1, info: 2 };

/** Runs the proof for a registered print design. */
export async function proofPrint(input: {
  workspaceRoot: string;
  entryPath: string;
  browserPath?: string;
  /** Finding ids to ignore from now on. */
  ignore?: string[];
  /** Finding ids to show again. */
  unignore?: string[];
  /** Record the person's approval of this version. */
  accept?: boolean;
  /** Write a proof PDF to print at home. */
  pdf?: boolean;
  /** The proof PDF's sheet; default A4, Letter for US formats. */
  sheet?: 'a4' | 'letter';
  now?: Date;
  exportImpl?: typeof exportArtifact;
}): Promise<ProofOutcome> {
  const artifact = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: input.entryPath });
  if (!artifact) return { ok: false, code: 'not-found', error: `No design at ${input.entryPath}.` };
  if (!artifact.manifest) return { ok: false, code: 'not-registered', error: `${input.entryPath} isn't registered. Call register_feima_design_artifact first.` };
  const manifest = artifact.manifest as Record<string, unknown>;
  const metadata = (manifest.metadata && typeof manifest.metadata === 'object' ? manifest.metadata : {}) as Record<string, unknown>;
  if (photoBookMetadata(manifest as never)) return { ok: false, code: 'wrong-kind', error: 'This is a photo book: its print check is export_feima_design_artifact with format "pdf" on the book, which reports every spread.' };
  const format = getFormat(typeof metadata.format === 'string' ? metadata.format : undefined);
  if (!format || format.medium !== 'print') return { ok: false, code: 'not-print', error: 'The proof is for print designs: this design has no print format (metadata.format). Give it one (a poster, flyer, card or menu size) first.' };
  const run = input.exportImpl ?? exportArtifact;
  const checked = await run({ workspaceRoot: input.workspaceRoot, entryPath: input.entryPath, format: 'pdf', checkOnly: true, browserPath: input.browserPath } as ExportArtifactOptions);
  if (!checked.ok) return { ok: false, code: checked.code, error: checked.error };
  const preflight = (('findings' in checked ? checked.findings : undefined) ?? []) as Finding[];
  const proofread = proofreadText(visibleText(artifact.entryContent), input.now);
  const all = [...preflight, ...proofread].map(toProofFinding).sort((a, b) => (SEVERITY[a.severity] ?? 3) - (SEVERITY[b.severity] ?? 3) || a.page.localeCompare(b.page));

  const record = readProofRecord(metadata);
  const ignoredIds = new Set(record.ignored);
  for (const id of input.ignore ?? []) ignoredIds.add(id);
  for (const id of input.unignore ?? []) ignoredIds.delete(id);
  const shown = all.filter((f) => !ignoredIds.has(f.id));
  const ignored = all.filter((f) => ignoredIds.has(f.id));
  const revision = proofRevision(artifact.entryContent);
  const next: ProofRecord = { ...record, ignored: [...ignoredIds].filter((id) => all.some((f) => f.id === id) || record.ignored.includes(id)).slice(-500) };
  if (input.accept) {
    next.revision = revision;
    next.acceptedAt = (input.now ?? new Date()).toISOString();
  }
  const changed = input.accept || (input.ignore?.length ?? 0) > 0 || (input.unignore?.length ?? 0) > 0;
  if (changed) {
    await writeArtifactManifest({ workspaceRoot: input.workspaceRoot, entryPath: input.entryPath, artifactManifest: { ...manifest, metadata: { ...metadata, proof: next } } });
  }

  let pdf: ProofResult['pdf'];
  if (input.pdf) {
    const made = await run({ workspaceRoot: input.workspaceRoot, entryPath: input.entryPath, format: 'pdf', browserPath: input.browserPath } as ExportArtifactOptions);
    if (!made.ok) return { ok: false, code: made.code, error: `The proof PDF couldn't be made: ${made.error}` };
    const printPdfs = made.files.filter((f) => f.path.endsWith('.pdf'));
    const sources = await Promise.all(printPdfs.map(async (f) => ({ label: path.basename(f.path), bytes: await fs.readFile(path.join(input.workspaceRoot, f.path)) })));
    const sheet = input.sheet ?? (usFormat(format) ? 'letter' : 'a4');
    const built: ProofSheet = await buildProofPdf({ sources, bleedMm: format.bleed ?? 0, sheet, title: typeof manifest.title === 'string' ? manifest.title : path.basename(input.entryPath), findings: shown, revision });
    const rel = path.posix.join(path.posix.dirname(printPdfs[0]?.path ?? input.entryPath), `${path.posix.basename(input.entryPath).replace(/\.[^.]+$/, '')}-proof.pdf`);
    await fs.writeFile(path.join(input.workspaceRoot, rel), built.bytes);
    pdf = { path: rel, pages: built.pages, scaled: built.scaled };
  }

  const accepted = next.revision ? { revision: next.revision, acceptedAt: next.acceptedAt ?? '', current: next.revision === revision } : undefined;
  return { ok: true, format: { id: format.id, label: format.label }, revision, findings: shown, ignored, ...(accepted ? { accepted } : {}), ...(pdf ? { pdf } : {}), text: proofText(format, shown, ignored, accepted, pdf) };
}

function usFormat(format: CanvasFormat): boolean {
  return /letter|tabloid|-us\b|4x6|4x9|-in\b/i.test(format.id) || format.bleed === 3.175;
}

function proofText(format: CanvasFormat, shown: ProofFinding[], ignored: ProofFinding[], accepted: ProofResult['accepted'], pdf: ProofResult['pdf']): string {
  const counts = (['error', 'warning', 'info'] as const).map((s) => [s, shown.filter((f) => f.severity === s).length] as const).filter(([, n]) => n > 0);
  const lines = [`Proof of the ${format.label} design: ${counts.length ? counts.map(([s, n]) => `${n} ${s}${n === 1 ? '' : 's'}`).join(', ') : 'no problems found'}${ignored.length ? ` (${ignored.length} ignored)` : ''}.`];
  for (const f of shown) lines.push(`- [${f.id}] ${f.page} · ${f.severity} · ${f.check}: ${f.message} Fix: ${f.fix}`);
  if (shown.some((f) => f.check === 'proofread')) lines.push('Proofreading flags are for the person to confirm; never change a name, date, number or link without asking.');
  if (shown.length) lines.push('Show the person the findings by page. Apply the fixes they agree to, then run the proof again; pass ignore with the ids they want to leave as they are.');
  if (accepted) lines.push(accepted.current ? `Approved for this version on ${accepted.acceptedAt.slice(0, 10)}.` : 'The design changed since the proof was approved; ask the person to approve it again (accept: true) once they are happy.');
  if (pdf) lines.push(`Proof PDF: ${pdf.path} (${pdf.pages} page${pdf.pages === 1 ? '' : 's'}). ${pdf.scaled ? 'Some pages are scaled down to fit the sheet, so type size can\'t be judged from those; the label on each says the scale.' : 'Print it at 100% ("actual size") to check type size and image sharpness.'}`);
  return lines.join('\n');
}
