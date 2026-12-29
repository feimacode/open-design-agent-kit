// How a community design was made (openspec add-creator-story): only what the kit
// recorded while it was made (the directions explored and the one picked, checked
// edits, review comments addressed, a before/after page, saved versions and the
// design critic's verdict), plus the creator's own note. Never written from memory.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { libraryForPath } from '../library/marker';
import { designHistory } from '../library/versions';
import { processRecords } from '../portfolio/portfolioBrief';
import { readCritique } from '../workspace/critiqueTypes';
import { explorationPaths } from '../workspace/explorationStore';

export const MAKING_OF_FILE = 'making-of.json';
/** Where a making-of's picture goes in the design's folder. */
export const MAKING_OF_DIR = 'making-of';
export const MAKING_OF_KINDS = ['exploration', 'comparison', 'steering', 'revision', 'before-after', 'versions', 'critic'] as const;
export type MakingOfKind = (typeof MAKING_OF_KINDS)[number];
export const MAKING_OF_LIMITS = { steps: 12, text: 300, note: 600, alt: 200 } as const;

export interface MakingOfStep {
  kind: MakingOfKind;
  text: string;
}

export interface MakingOf {
  steps: MakingOfStep[];
  /** The creator's own words about how they worked. */
  note?: string;
  /** The exploration's contact sheet, in `making-of/`. */
  picture?: { file: string; alt: string };
}

type Read<T> = { ok: true; value: T } | { ok: false; problems: string[] };

const str = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

/** making-of.json as written, or what's wrong with it. */
export function readMakingOf(raw: unknown): Read<MakingOf> {
  const p: string[] = [];
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const steps: MakingOfStep[] = [];
  if (!Array.isArray(r.steps) || !r.steps.length) p.push('steps: at least one recorded step');
  else if (r.steps.length > MAKING_OF_LIMITS.steps) p.push(`steps: at most ${MAKING_OF_LIMITS.steps}`);
  else
    r.steps.forEach((s: unknown, i: number) => {
      const step = (s ?? {}) as Record<string, unknown>;
      if (!MAKING_OF_KINDS.includes(step.kind as MakingOfKind)) p.push(`steps[${i}].kind: one of ${MAKING_OF_KINDS.join(', ')}`);
      else if (!str(step.text) || step.text.length > MAKING_OF_LIMITS.text) p.push(`steps[${i}].text: 1 to ${MAKING_OF_LIMITS.text} characters`);
      else steps.push({ kind: step.kind as MakingOfKind, text: step.text.trim() });
    });
  if (r.note !== undefined && (!str(r.note) || r.note.length > MAKING_OF_LIMITS.note)) p.push(`note: 1 to ${MAKING_OF_LIMITS.note} characters`);
  let picture: MakingOf['picture'];
  if (r.picture !== undefined) {
    const pic = (r.picture ?? {}) as Record<string, unknown>;
    if (!str(pic.file) || !new RegExp(`^${MAKING_OF_DIR}/[a-z0-9][a-z0-9.-]*\\.(png|jpe?g|webp)$`).test(pic.file)) p.push(`picture.file: a PNG, JPEG or WebP in ${MAKING_OF_DIR}/`);
    else if (!str(pic.alt) || pic.alt.length > MAKING_OF_LIMITS.alt) p.push(`picture.alt: 1 to ${MAKING_OF_LIMITS.alt} characters saying what it shows`);
    else picture = { file: pic.file, alt: pic.alt.trim() };
  }
  for (const k of Object.keys(r)) if (!['steps', 'note', 'picture'].includes(k)) p.push(`${k}: not a making-of field`);
  if (p.length) return { ok: false, problems: p };
  return { ok: true, value: { steps, ...(str(r.note) ? { note: r.note.trim() } : {}), ...(picture ? { picture } : {}) } };
}

export interface CollectedMakingOf {
  steps: MakingOfStep[];
  /** The exploration's contact sheet, workspace-relative, when it was exported. */
  contactSheet?: string;
}

/** The records the kit kept for one design, in the order they happened. Empty when there are none. */
export async function collectMakingOf(workspaceRoot: string, outputDir: string, entryPath: string, manifest: unknown): Promise<CollectedMakingOf> {
  const m = (manifest ?? {}) as Record<string, unknown>;
  const title = typeof m.title === 'string' ? m.title : entryPath;
  const steps: MakingOfStep[] = (await processRecords(workspaceRoot, outputDir, [entryPath]).catch(() => [])).map((r) => ({
    kind: r.kind,
    text: (r.text.startsWith(`${title}: `) ? r.text.slice(title.length + 2) : r.text).replace(/^\w/, (c) => c.toUpperCase()).slice(0, MAKING_OF_LIMITS.text),
  }));
  const designId = typeof m.id === 'string' ? m.id : undefined;
  const library = designId ? await libraryForPath(path.resolve(workspaceRoot, entryPath)).catch(() => undefined) : undefined;
  if (library && designId) {
    const versions = await designHistory(library.root, designId).catch(() => []);
    if (versions.length > 1) {
      const named = versions.filter((v) => v.note).map((v) => v.note!.trim()).slice(0, 3);
      const day = (iso: string): string => iso.slice(0, 10);
      steps.push({ kind: 'versions', text: `${versions.length} versions saved, from ${day(versions[versions.length - 1].createdAt)} to ${day(versions[0].createdAt)}${named.length ? `, named ${named.map((n) => `"${n}"`).join(', ')}` : ''}`.slice(0, MAKING_OF_LIMITS.text) });
    }
  }
  const critique = readCritique(manifest);
  if (critique) steps.push({ kind: 'critic', text: `The design critic's last verdict: ${critique.verdict}${critique.findings.length ? `, with ${critique.findings.length} fix${critique.findings.length === 1 ? '' : 'es'} suggested` : ''}` });
  const explorationId = typeof m.explorationId === 'string' ? m.explorationId : undefined;
  const sheet = explorationId ? explorationPaths(outputDir, explorationId).contactSheet : undefined;
  const contactSheet = sheet && (await fs.stat(path.join(workspaceRoot, sheet)).then((s) => s.isFile(), () => false)) ? sheet : undefined;
  return { steps: steps.slice(0, MAKING_OF_LIMITS.steps), ...(contactSheet ? { contactSheet } : {}) };
}
