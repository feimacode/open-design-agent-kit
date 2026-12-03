// Resolves the directions of a design exploration before anything is
// generated. The tool assigns directions (never the model) so they diverge:
// see openspec/changes/add-explorations/design.md, decisions 1–4. Pure, no I/O.

import type { SkillMode } from '../content/contentIndex';
import { DESIGN_DIRECTIONS, findDesignDirection, renderDirectionSpec, type DesignDirection } from '../vendored/designDirections';
import { DECK_STRUCTURES, PAGE_STRUCTURES, renderStructuralDirectionSpec, type StructuralDirection } from './structuralDirections';
import { TILE_DEFAULT_DIRECTIONS, TILE_MAX_DIRECTIONS } from './styleTiles';

export type ExplorationAxis = 'visual' | 'structure' | 'custom' | 'pitch';
export const EXPLORATION_AXES: readonly ExplorationAxis[] = ['visual', 'structure', 'custom', 'pitch'];

/**
 * The pitch range for a redesign (openspec add-redesign-concepts): three concepts
 * of one site that differ in how far they move from it, each with its own scope.
 */
export const PITCH_DIRECTIONS: ReadonlyArray<{ id: string; label: string; summary: string; scope: string }> = [
  {
    id: 'keep',
    label: 'Keep the brand',
    summary: "The site's own look, fixed and restructured",
    scope:
      "Keep the brand as it is: the logo, the brand colours and the fonts measured from the site (the brief's design system when one is active). Change the structure: lead with what a visitor comes for, fix every audit problem, and tidy spacing and hierarchy. The owner should recognise their site at a glance and see it working better.",
  },
  {
    id: 'refresh',
    label: 'Refresh it',
    summary: 'Same logo and main colour, a modern type, spacing and layout',
    scope:
      "Keep the logo and the main brand colour. Replace the rest: a current type pairing, a new spacing scale and surface treatment, a different hero and section rhythm. Fix every audit problem. It should read as the same business, a few years on.",
  },
  {
    id: 'bold',
    label: 'Bold new direction',
    summary: 'Only the logo and the content stay; a new look and layout',
    scope:
      "Only the logo and the site's own content stay. Choose a clearly different visual direction (palette, type, imagery treatment) and a different layout pattern: another hero type, another navigation, another order of sections. Fix every audit problem. Changing colours on the Keep concept's layout is not a bold concept: the comparison reports concepts-too-similar.",
  },
];

export const MIN_DIRECTIONS = 2;
export const MAX_DIRECTIONS = 4;
export const DEFAULT_DIRECTION_COUNT = 3;

/**
 * Default visual assignment order. Upstream's own direction notes say
 * editorial should not be the default for commerce, SaaS or dashboards, and
 * brutalist suits art and manifesto briefs, so both come last; the agent
 * passes `directionIds` when the brief's tone points to them.
 */
export const DEFAULT_VISUAL_DIRECTION_ORDER: readonly string[] = [
  'modern-minimal',
  'human-approachable',
  'tech-utility',
  'editorial-monocle',
  'brutalist-experimental',
];

export interface CustomDirectionInput {
  label: string;
  brief: string;
}

export interface PlannedDirection {
  /** Stable id within the exploration; also the entry file's basename. */
  id: string;
  label: string;
  axis: ExplorationAxis;
  /** One line for comparison cards. */
  summary: string;
  /** Full markdown spec embedded in the direction's instructions. */
  spec: string;
}

export interface ResolveExplorationInput {
  count?: number;
  axis?: string;
  directionIds?: string[];
  customDirections?: CustomDirectionInput[];
  hasActiveDesignSystem: boolean;
  skillMode: SkillMode;
  /** Style tiles (openspec add-style-tiles): 2–6 directions, 4 by default. */
  tileMode?: boolean;
  /** A redesign of a live site: the default axis is the pitch range (keep, refresh, bold). */
  redesign?: boolean;
}

export type ResolveExplorationResult =
  | { ok: true; axis: ExplorationAxis; directions: PlannedDirection[]; designSystemSetAside: boolean }
  | { ok: false; error: string };

export function slugifyExplorationPart(input: string, fallback: string): string {
  const slug = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');
  return slug || fallback;
}

function structuresFor(mode: SkillMode): StructuralDirection[] {
  return mode === 'deck' ? DECK_STRUCTURES : PAGE_STRUCTURES;
}

function fromVisual(d: DesignDirection): PlannedDirection {
  return { id: d.id, label: d.label, axis: 'visual', summary: d.mood.split('. ')[0].replace(/\.$/, ''), spec: renderDirectionSpec(d) };
}

function fromStructure(d: StructuralDirection): PlannedDirection {
  return { id: d.id, label: d.label, axis: 'structure', summary: d.summary, spec: renderStructuralDirectionSpec(d) };
}

function fromPitch(d: (typeof PITCH_DIRECTIONS)[number]): PlannedDirection {
  return { id: d.id, label: d.label, axis: 'pitch', summary: d.summary, spec: `### ${d.label}  \`(id: ${d.id})\`\n\n${d.scope}\n` };
}

function countError(n: number, max = MAX_DIRECTIONS): string | undefined {
  if (!Number.isInteger(n) || n < MIN_DIRECTIONS || n > max) {
    return `An exploration needs ${MIN_DIRECTIONS}–${max} directions (got ${n}).`;
  }
  return undefined;
}

export function resolveExplorationDirections(input: ResolveExplorationInput): ResolveExplorationResult {
  const max = input.tileMode ? TILE_MAX_DIRECTIONS : MAX_DIRECTIONS;
  if (input.axis !== undefined && !EXPLORATION_AXES.includes(input.axis as ExplorationAxis)) {
    return { ok: false, error: `Unknown axis "${input.axis}". Allowed: ${EXPLORATION_AXES.join(', ')}.` };
  }
  if (input.directionIds?.length && input.customDirections?.length) {
    return { ok: false, error: 'Pass either directionIds or customDirections, not both.' };
  }

  const axis: ExplorationAxis =
    (input.axis as ExplorationAxis | undefined) ??
    (input.customDirections?.length
      ? 'custom'
      : input.redesign && !input.directionIds?.length
        ? 'pitch'
        : input.directionIds?.length || input.tileMode
          ? 'visual'
          : input.hasActiveDesignSystem
            ? 'structure'
            : 'visual');
  if (axis === 'pitch') {
    if (!input.redesign) return { ok: false, error: 'axis "pitch" (keep, refresh, bold) is for a redesign: pass redesign { site, owned }.' };
    const ids = input.directionIds?.length ? input.directionIds.map((id) => id.trim().toLowerCase()) : input.count === 2 ? ['keep', 'bold'] : ['keep', 'refresh', 'bold'];
    const valid = PITCH_DIRECTIONS.map((d) => d.id);
    const unknown = ids.filter((id) => !valid.includes(id));
    if (unknown.length) return { ok: false, error: `Unknown pitch direction id(s): ${unknown.join(', ')}. Valid ids: ${valid.join(', ')}.` };
    if (new Set(ids).size !== ids.length) return { ok: false, error: 'directionIds must not repeat.' };
    if (input.count !== undefined && (input.count < MIN_DIRECTIONS || input.count > PITCH_DIRECTIONS.length)) {
      return { ok: false, error: `A redesign pitch has ${MIN_DIRECTIONS} or ${PITCH_DIRECTIONS.length} concepts (keep and bold, or keep, refresh and bold); got ${input.count}. For other concepts pass customDirections.` };
    }
    if (input.count !== undefined && input.directionIds?.length && input.count !== ids.length) return { ok: false, error: `count (${input.count}) doesn't match the ${ids.length} directionIds given.` };
    if (ids.length < MIN_DIRECTIONS) return { ok: false, error: `An exploration needs ${MIN_DIRECTIONS}–${PITCH_DIRECTIONS.length} pitch directions (got ${ids.length}).` };
    const order = PITCH_DIRECTIONS.filter((d) => ids.includes(d.id));
    return { ok: true, axis, directions: order.map(fromPitch), designSystemSetAside: false };
  }
  if (input.tileMode && axis === 'structure') {
    return { ok: false, error: 'Style tiles vary color and type, not layout: use axis "visual", or "custom" to evolve the active design system.' };
  }

  if (input.count !== undefined) {
    const err = countError(input.count, max);
    if (err) return { ok: false, error: err };
  }

  if (axis === 'custom') {
    const custom = input.customDirections ?? [];
    if (custom.length === 0) {
      return { ok: false, error: `axis "custom" needs customDirections: ${MIN_DIRECTIONS}–${max} entries of { label, brief }.` };
    }
    const err = countError(custom.length, max);
    if (err) return { ok: false, error: err };
    if (input.count !== undefined && input.count !== custom.length) {
      return { ok: false, error: `count (${input.count}) doesn't match the ${custom.length} customDirections given.` };
    }
    const seenLabels = new Set<string>();
    const seenIds = new Set<string>();
    const directions: PlannedDirection[] = [];
    for (const [i, c] of custom.entries()) {
      const label = c.label?.trim() ?? '';
      const brief = c.brief?.trim() ?? '';
      if (!label || !brief) return { ok: false, error: `customDirections[${i}] needs a non-empty label and brief.` };
      const key = label.toLowerCase();
      if (seenLabels.has(key)) return { ok: false, error: `customDirections labels must be distinct ("${label}" repeats).` };
      seenLabels.add(key);
      let id = slugifyExplorationPart(label, `direction-${i + 1}`);
      while (seenIds.has(id)) id = `${id}-${i + 1}`;
      seenIds.add(id);
      directions.push({
        id,
        label,
        axis: 'custom',
        summary: brief.length > 140 ? `${brief.slice(0, 137)}…` : brief,
        spec: `### ${label}  \`(id: ${id})\`\n\n${brief}\n`,
      });
    }
    return { ok: true, axis, directions, designSystemSetAside: false };
  }

  const library: Array<{ id: string; toPlanned: () => PlannedDirection }> =
    axis === 'visual'
      ? DEFAULT_VISUAL_DIRECTION_ORDER.map((id) => ({ id, toPlanned: () => fromVisual(findDesignDirection(id)!) }))
      : structuresFor(input.skillMode).map((d) => ({ id: d.id, toPlanned: () => fromStructure(d) }));
  const validIds = library.map((l) => l.id);

  let chosen: string[];
  if (input.directionIds?.length) {
    const ids = input.directionIds.map((id) => id.trim().toLowerCase());
    const unknown = ids.filter((id) => !validIds.includes(id));
    if (unknown.length > 0) {
      return { ok: false, error: `Unknown ${axis} direction id(s): ${unknown.join(', ')}. Valid ids: ${validIds.join(', ')}.` };
    }
    if (new Set(ids).size !== ids.length) return { ok: false, error: 'directionIds must not repeat.' };
    const err = countError(ids.length, max);
    if (err) return { ok: false, error: err };
    if (input.count !== undefined && input.count !== ids.length) {
      return { ok: false, error: `count (${input.count}) doesn't match the ${ids.length} directionIds given.` };
    }
    chosen = ids;
  } else {
    const wanted = input.count ?? (input.tileMode ? TILE_DEFAULT_DIRECTIONS : DEFAULT_DIRECTION_COUNT);
    if (wanted > validIds.length) {
      return { ok: false, error: `The ${axis} library has ${validIds.length} directions, so it can't make ${wanted}. Pass customDirections (axis "custom") for more.` };
    }
    chosen = validIds.slice(0, wanted);
  }

  const directions = chosen.map((id) => library.find((l) => l.id === id)!.toPlanned());
  return { ok: true, axis, directions, designSystemSetAside: axis === 'visual' && input.hasActiveDesignSystem };
}

/** The visual library's ids, for tool descriptions and error messages. */
export function visualDirectionIds(): string[] {
  return DESIGN_DIRECTIONS.map((d) => d.id);
}
