// The design critic's last opinion on an artifact: `metadata.critique` in its
// manifest, the latest only (openspec add-design-critic). Written when the
// agent passes `critique` to register_feima_design_artifact; read by the
// browser preview's Checks panel and by get_feima_design_artifact's critique
// input, which gathers what the critic looks at.
import { flowRecordOf } from '../generation/flowPlan';
import { analyzeFlow } from '../export/flowCheck';
import { loadCollectionFlow } from '../export/collectionFlow';
import * as path from 'node:path';
import type { JsonRecord } from '../vendored/artifactManifest';
import { checkRunsDir, listCheckRuns } from '../export/checkHistory';
import { promises as fs } from 'node:fs';
import { readCritique, validateCritique, type CritiqueRecord } from './critiqueTypes';
import { loadAuditFixes } from '../generation/contentInventory';
import { editLogOf } from '../generation/steeringEdits';
import { redesignSiteOf } from '../export/redesignChecks';
import { BRAND_REFERENCE_FILE, readBrandRecord, type BrandComponents, type BrandMotion, type BrandVoice } from '../generation/brandKit';

export * from './critiqueTypes';

/**
 * The record to store for a `critique` registration input, validated, with
 * `checkRunId` defaulting to the entry's latest saved check run.
 */
export async function prepareCritiqueRecord(workspaceRoot: string, outputDir: string, entryPath: string, input: unknown): Promise<{ ok: true; record: CritiqueRecord } | { ok: false; error: string }> {
  const [latest] = await listCheckRuns(workspaceRoot, outputDir, entryPath);
  return validateCritique(input, { checkRunId: latest?.id });
}

export interface CritiqueInput {
  entryPath: string;
  kind?: string;
  title?: string;
  /** `metadata.brief` when the manifest records one, else undefined (judge from the title and skill id). */
  brief?: unknown;
  sourceSkillId?: string;
  format?: string;
  designSystem?: { id: string; name?: string; designMd?: string };
  /** The latest saved check run, or undefined when there is none yet. */
  checkRun?: {
    id: string;
    dir: string;
    createdAt: string;
    errors: number;
    warnings: number;
    findings: Array<{ severity: string; check: string; message: string }>;
    images: Array<{ label: string; path: string }>;
  };
  lastCritique?: CritiqueRecord;
  /** The tasks the screen or flow is for, with the path the check found through the flow (openspec add-task-walkthrough). */
  tasks?: CritiqueTask[];
  /** For a redesign of a live site: the old site's top audit problems, each of which the new design must fix (openspec add-redesign-from-url). */
  auditFixes?: Array<{ id: string; title: string; where: string; fix: string }>;
  /** For a design on the person's own brand: what `fit` is judged against (openspec connect-brand-design-systems). */
  brand?: CritiqueBrand;
  /** The last steering edits (openspec add-steering-edits), newest last: how the design got here, so fixes don't undo what the user asked for. */
  edits?: Array<{ verb: string; scope: string; at: string; status: string }>;
  /** A gallery candidate (openspec add-gallery-grade-bar): the critic also returns `appeal`, 1 to 5, judged against the reference board. */
  gallery?: boolean;
  /** The reference board for the design's kind (poster, social, landing), when there is one. */
  referenceBoard?: { kind: string; text: string };
}

/** Which reference board a design is judged against, from its kind and skill id; undefined when none fits. */
export function referenceBoardKind(kind: string | undefined, sourceSkillId: string | undefined): string | undefined {
  const id = `${kind ?? ''} ${(sourceSkillId ?? '').replace(/^od:[a-z-]+:/, '')}`;
  if (/\b(poster|flyer)\b/i.test(id)) return 'poster';
  if (/\b(social|carousel|story|thumbnail|instagram|xiaohongshu|youtube|card-twitter|card-xiaohongshu|card-set)\b/i.test(id)) return 'social';
  if (/\b(landing|homepage|waitlist|saas|web-prototype|website|pricing-page)\b/i.test(id)) return 'landing';
  return undefined;
}

export interface CritiqueBrand {
  name?: string;
  /** Workspace-relative path to the brand's site screenshot, when one was kept. */
  reference?: string;
  components?: BrandComponents;
  /** Voice facts (heading case, sentence length, person, exclamations) and a few real lines. */
  voice?: Omit<BrandVoice, 'samples'> & { samples?: string[] };
  /** What moves on the brand's site: hover, focus, entrance, load (add-runtime-motion). */
  motion?: BrandMotion;
}

/** The own brand's reference screenshot, component specs and voice, or undefined for any other design system. */
export async function critiqueBrand(workspaceRoot: string, outputDir: string, designSystemId: string | undefined): Promise<CritiqueBrand | undefined> {
  if (!designSystemId?.startsWith('user:')) return undefined;
  const rel = path.posix.join(outputDir.split(path.sep).join('/'), 'design-systems', designSystemId.slice('user:'.length));
  const brand = await readBrandRecord(path.join(workspaceRoot, rel));
  if (brand?.kind !== 'own') return undefined;
  const refFile = brand.reference ?? BRAND_REFERENCE_FILE;
  const reference = await fs
    .access(path.join(workspaceRoot, rel, refFile))
    .then(() => path.posix.join(rel, refFile))
    .catch(() => undefined);
  const voice = brand.voice ? { ...brand.voice, samples: brand.voice.samples?.filter((s) => s.kind !== 'nav').slice(0, 6).map((s) => s.text) } : undefined;
  return { name: brand.name, reference, components: brand.components, voice, motion: brand.motion };
}

export interface CritiqueTask {
  name: string;
  start?: string;
  end?: string;
  maxSteps?: number;
  /** Screen ids from start to end over the real links; absent for a single screen or when there is no path. */
  path?: string[];
  /** The label followed at each step. */
  triggers?: string[];
  /** True when the flow has no path for the task. */
  unreachable?: boolean;
}

/** The flow's tasks with their paths, or a single screen's task from the brief's answers. */
async function critiqueTasks(workspaceRoot: string, entryPath: string, manifest: JsonRecord | null, metadata: JsonRecord): Promise<CritiqueTask[] | undefined> {
  const record = flowRecordOf(metadata);
  const collectionId = typeof manifest?.collectionId === 'string' ? manifest.collectionId : undefined;
  if (record?.plan.tasks && record.plan.tasks.length > 0) {
    const flow = collectionId ? await loadCollectionFlow(workspaceRoot, path.posix.dirname(entryPath), collectionId).catch(() => undefined) : undefined;
    const paths = flow ? analyzeFlow({ screens: flow.screens, plan: flow.plan ?? record.plan, sharedNav: flow.sharedNav, collectionDir: flow.collectionDir }).taskPaths : [];
    return record.plan.tasks.map((t) => {
      const found = paths.find((p) => p.task.name === t.name);
      return { ...t, ...(found?.path ? { path: found.path, triggers: found.triggers } : flow ? { unreachable: true } : {}) };
    });
  }
  const brief = metadata.brief && typeof metadata.brief === 'object' ? (metadata.brief as JsonRecord) : undefined;
  const answers = brief?.answers && typeof brief.answers === 'object' ? (brief.answers as Record<string, unknown>) : undefined;
  const task = typeof answers?.task === 'string' ? answers.task.trim() : '';
  return task ? [{ name: task }] : undefined;
}

/** The audit findings of the site a redesign is of, from `data-od-redesign` in the entry HTML. */
async function redesignAuditFixes(workspaceRoot: string, outputDir: string, entryPath: string): Promise<CritiqueInput['auditFixes']> {
  const html = await fs.readFile(path.join(workspaceRoot, entryPath), 'utf8').catch(() => '');
  const site = redesignSiteOf(html);
  if (!site) return undefined;
  let url: URL;
  try {
    url = new URL(site);
  } catch {
    return undefined;
  }
  const audit = await loadAuditFixes(workspaceRoot, outputDir, url);
  return audit && audit.findings.length > 0 ? audit.findings : undefined;
}

/**
 * What the critic looks at, gathered from the manifest and the latest check
 * run: never the builder's conversation. Image paths are workspace-relative.
 */
export async function buildCritiqueInput(options: {
  workspaceRoot: string;
  outputDir: string;
  entryPath: string;
  manifest: JsonRecord | null;
  designSystem?: { id: string; name?: string; designMd?: string };
  /** A gallery candidate, with the reference board to judge against (openspec add-gallery-grade-bar). */
  gallery?: { referenceBoard?: { kind: string; text: string } };
}): Promise<CritiqueInput> {
  const { manifest } = options;
  const metadata = manifest?.metadata && typeof manifest.metadata === 'object' && !Array.isArray(manifest.metadata) ? (manifest.metadata as JsonRecord) : {};
  const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
  const [run] = await listCheckRuns(options.workspaceRoot, options.outputDir, options.entryPath);
  const dir = checkRunsDir(options.outputDir, options.entryPath);
  return {
    entryPath: options.entryPath,
    kind: str(manifest?.kind),
    title: str(manifest?.title),
    brief: metadata.brief,
    sourceSkillId: str(manifest?.sourceSkillId),
    format: str(metadata.format),
    designSystem: options.designSystem,
    checkRun: run
      ? {
          id: run.id,
          dir: path.posix.join(dir, run.id),
          createdAt: run.createdAt,
          errors: run.errors,
          warnings: run.warnings,
          findings: run.findings,
          images: run.images.map((img) => ({ label: img.label, path: path.posix.join(dir, run.id, img.file) })),
        }
      : undefined,
    lastCritique: readCritique(manifest),
    tasks: await critiqueTasks(options.workspaceRoot, options.entryPath, manifest, metadata),
    auditFixes: await redesignAuditFixes(options.workspaceRoot, options.outputDir, options.entryPath),
    brand: await critiqueBrand(options.workspaceRoot, options.outputDir, options.designSystem?.id ?? str(manifest?.designSystemId)),
    edits: steeringEditsOf(manifest),
    ...(options.gallery ? { gallery: true, ...(options.gallery.referenceBoard ? { referenceBoard: options.gallery.referenceBoard } : {}) } : {}),
  };
}

function steeringEditsOf(manifest: JsonRecord | null): CritiqueInput['edits'] {
  const log = editLogOf(manifest)
    .filter((e) => e.status !== 'undone' && e.status !== 'dropped')
    .slice(-5)
    .map((e) => ({ verb: e.verb, scope: e.scope, at: e.at, status: e.status }));
  return log.length > 0 ? log : undefined;
}
