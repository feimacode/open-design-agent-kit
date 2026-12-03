// Checks across a redesign exploration's concepts (openspec add-redesign-concepts):
// `concepts-too-similar` when the Keep and Bold concepts share one layout (Bold
// only recoloured Keep), and `concept-audit-open` for each concept whose
// before/after page still shows an audit error as open. Static: the layout is
// compared as the page's element skeleton, the audit fixes come from the
// before/after pages' manifests.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import * as cheerio from 'cheerio';
import { liveSlug } from '../export/livePage';
import type { AuditGroup } from '../export/siteAudit';
import type { Finding } from '../poster/preflight';
import { scanArtifactManifests } from '../workspace/collectionScan';
import type { ExplorationArtifact, ExplorationPlan } from '../workspace/explorationStore';

/** At or above this share of the same element skeleton, two concepts have one layout. */
export const TOO_SIMILAR_RATIO = 0.9;
const MAX_ELEMENTS = 1500;
const SKIPPED = new Set(['script', 'style', 'noscript', 'template', 'svg', 'path', 'meta', 'link']);

/** The page's elements in document order, as tag names with their depth: the layout without colours, text or classes. */
export function layoutSkeleton(html: string): string[] {
  const $ = cheerio.load(html);
  const out: string[] = [];
  const walk = (el: cheerio.Cheerio<never>, depth: number): void => {
    el.children().each((_, child) => {
      if (out.length >= MAX_ELEMENTS) return;
      const tag = (child as unknown as { tagName?: string }).tagName?.toLowerCase();
      if (!tag || SKIPPED.has(tag)) return;
      if ($(child).is('[data-od-concept]')) return;
      out.push(`${depth}:${tag}`);
      walk($(child) as unknown as cheerio.Cheerio<never>, depth + 1);
    });
  };
  walk($('body') as unknown as cheerio.Cheerio<never>, 0);
  return out;
}

/** 2 × the longest common subsequence over the total length: 1 for the same skeleton. */
export function skeletonSimilarity(a: string[], b: string[]): number {
  if (a.length === 0 && b.length === 0) return 1;
  let prev = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const row = new Array<number>(b.length + 1).fill(0);
    for (let j = 1; j <= b.length; j++) row[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], row[j - 1]);
    prev = row;
  }
  return (2 * prev[b.length]) / (a.length + b.length);
}

export async function redesignConceptFindings(workspaceRoot: string, outputDir: string, plan: ExplorationPlan, artifacts: ExplorationArtifact[]): Promise<{ findings: Finding[]; notes: string[] }> {
  const findings: Finding[] = [];
  const notes: string[] = [];
  if (!plan.redesign) return { findings, notes };
  const byDirection = new Map(artifacts.filter((a) => a.directionId).map((a) => [a.directionId!, a.entryPath]));
  const read = (entry: string | undefined) => (entry ? fs.readFile(path.join(workspaceRoot, entry), 'utf8').catch(() => undefined) : Promise.resolve(undefined));
  const keep = await read(byDirection.get('keep'));
  const bold = await read(byDirection.get('bold'));
  if (keep && bold) {
    const ratio = skeletonSimilarity(layoutSkeleton(keep), layoutSkeleton(bold));
    if (ratio >= TOO_SIMILAR_RATIO) {
      findings.push({
        check: 'concepts-too-similar',
        severity: 'warning',
        message: `The Bold concept has the Keep concept's layout (${Math.round(ratio * 100)}% of the same elements in the same order): it changes colours, not the page. Rebuild Bold with another hero type, navigation and order of sections.`,
      });
    }
  }

  let errors = new Map<string, AuditGroup>();
  try {
    const audit = JSON.parse(await fs.readFile(path.join(workspaceRoot, outputDir, '.audits', liveSlug(new URL(plan.redesign.site)), 'audit.json'), 'utf8')) as { groups?: AuditGroup[] };
    errors = new Map((audit.groups ?? []).filter((g) => g.severity === 'error').map((g) => [g.id, g]));
  } catch {
    notes.push(`${plan.redesign.site} has no audit in this workspace, so concept-audit-open can't run. Audit the site to know which problems each concept fixes.`);
  }
  if (errors.size) {
    const beforeAfter = new Map<string, string[]>();
    for (const { manifest } of await scanArtifactManifests(workspaceRoot, outputDir)) {
      const ba = (manifest.metadata as { beforeAfter?: { pages?: unknown; open?: unknown } } | undefined)?.beforeAfter;
      if (!ba || !Array.isArray(ba.pages) || !Array.isArray(ba.open)) continue;
      for (const page of ba.pages) if (typeof page === 'string') beforeAfter.set(page, ba.open.filter((x): x is string => typeof x === 'string'));
    }
    const unchecked: string[] = [];
    for (const d of plan.directions) {
      const entry = byDirection.get(d.id);
      if (!entry) continue;
      const open = beforeAfter.get(entry);
      if (!open) {
        unchecked.push(d.label);
        continue;
      }
      for (const id of open) {
        const g = errors.get(id);
        if (g) findings.push({ check: 'concept-audit-open', severity: 'error', message: `The ${d.label} concept leaves the audit's ${id} open: ${g.title}. ${g.fix}` });
      }
    }
    if (unchecked.length) notes.push(`Not re-checked against the audit yet: ${unchecked.join(', ')}. Run compare_feima_design_before_after on each to know which audit errors it fixes.`);
  }
  return { findings, notes };
}
