// Interaction moments (openspec add-interaction-moments): the 2 or 3 things
// worth trying on a design, as data. A moment is a short list of steps (click,
// hover, type, scroll, wait, resize, navigate) at one viewport, with an
// optional end condition. The check replays them, the export records them as
// clips, and the showcase page plays them. Pure: validation and resolution
// only; the browser side is export/momentReplay.ts.
import * as path from 'node:path';
import type { JsonRecord } from '../vendored/artifactManifest';
import type { FlowTask } from './flowPlan';

export const MOMENT_ACTIONS = ['click', 'hover', 'type', 'scroll', 'wait', 'resize', 'navigate'] as const;
export type MomentAction = (typeof MOMENT_ACTIONS)[number];
export const MOMENT_VIEWPORTS = ['desktop', 'phone'] as const;
export type MomentViewport = (typeof MOMENT_VIEWPORTS)[number];

export const MAX_MOMENTS = 8;
export const MAX_MOMENT_STEPS = 12;
export const MAX_WAIT_MS = 3000;
const MAX_TITLE = 80;
const MOMENT_ID = /^[a-z0-9][a-z0-9-]{0,40}$/;

/** The sizes a moment runs at; the same ones the check uses for pages. */
export const MOMENT_VIEWPORT_SIZES: Record<MomentViewport, { width: number; height: number }> = {
  desktop: { width: 1440, height: 900 },
  phone: { width: 390, height: 844 },
};

export interface MomentStep {
  action: MomentAction;
  /**
   * What the step acts on: a `data-od-id` value, a CSS selector, or
   * `text=<label>` for the control whose visible text or aria-label is that label.
   */
  target?: string;
  /** type: the text; scroll: pixels (when there is no target); wait: milliseconds; resize: "desktop", "phone" or "<w>x<h>"; navigate: a linked page's relative path. */
  value?: string | number;
}

export interface MomentExpect {
  /** A target (same forms as a step's) that must be visible at the end. */
  visible?: string;
  /** Text that must be on the page at the end. */
  text?: string;
  /** Text the page's address must contain at the end, e.g. "confirm.html". */
  url?: string;
}

export interface Moment {
  id: string;
  title: string;
  viewport: MomentViewport;
  steps: MomentStep[];
  expect?: MomentExpect;
  /** A flow plan task: the steps are the clicks along its shortest path, resolved when the moment runs. */
  fromTask?: string;
}

export type MomentsValidation = { ok: true; moments: Moment[] } | { ok: false; error: string };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

export function slugifyMomentId(title: string): string {
  return (
    title
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40)
      .replace(/-+$/, '') || 'moment'
  );
}

function validateStep(raw: unknown, where: string): { ok: true; step: MomentStep } | { ok: false; error: string } {
  if (!isRecord(raw)) return { ok: false, error: `${where} must be an object { action, target?, value? }.` };
  const action = raw.action;
  if (typeof action !== 'string' || !(MOMENT_ACTIONS as readonly string[]).includes(action)) {
    return { ok: false, error: `${where}.action must be one of ${MOMENT_ACTIONS.join(', ')}.` };
  }
  const target = str(raw.target);
  const value = raw.value;
  const step: MomentStep = { action: action as MomentAction };
  if (target) step.target = target;
  switch (action) {
    case 'click':
    case 'hover':
      if (!target) return { ok: false, error: `${where}: ${action} needs a target (a data-od-id, a CSS selector or "text=<label>").` };
      break;
    case 'type':
      if (!target) return { ok: false, error: `${where}: type needs a target (the field).` };
      if (typeof value !== 'string') return { ok: false, error: `${where}: type needs a value (the text to type).` };
      step.value = value.slice(0, 200);
      break;
    case 'scroll':
      if (!target && !(typeof value === 'number' && Number.isFinite(value))) return { ok: false, error: `${where}: scroll needs a target to scroll to, or a value in pixels.` };
      if (typeof value === 'number') step.value = Math.round(value);
      break;
    case 'wait':
      if (!(typeof value === 'number' && value > 0 && value <= MAX_WAIT_MS)) return { ok: false, error: `${where}: wait needs a value in milliseconds, at most ${MAX_WAIT_MS}.` };
      step.value = Math.round(value);
      break;
    case 'resize':
      if (!(typeof value === 'string' && (value === 'desktop' || value === 'phone' || /^\d{3,4}x\d{3,4}$/.test(value)))) {
        return { ok: false, error: `${where}: resize needs a value of "desktop", "phone" or "<width>x<height>".` };
      }
      step.value = value;
      break;
    case 'navigate':
      if (typeof value !== 'string' || !/\.html?(?:[?#].*)?$/i.test(value) || /^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('/') || value.startsWith('//')) {
        return { ok: false, error: `${where}: navigate needs a value naming a linked page by its relative path, e.g. "menu.html".` };
      }
      step.value = value;
      break;
  }
  return { ok: true, step };
}

function validateExpect(raw: unknown, where: string): { ok: true; expect?: MomentExpect } | { ok: false; error: string } {
  if (raw === undefined) return { ok: true };
  if (!isRecord(raw)) return { ok: false, error: `${where}.expect must be an object { visible?, text?, url? }.` };
  const expect: MomentExpect = {};
  if (str(raw.visible)) expect.visible = str(raw.visible);
  if (str(raw.text)) expect.text = str(raw.text)!.slice(0, 200);
  if (str(raw.url)) expect.url = str(raw.url);
  return { ok: true, expect: Object.keys(expect).length ? expect : undefined };
}

/**
 * Validates the `moments` list given to register_feima_design_artifact.
 * `tasks` are the flow plan's task names, when the design is a screen of a planned flow.
 */
export function validateMoments(raw: unknown, options: { tasks?: FlowTask[] } = {}): MomentsValidation {
  if (!Array.isArray(raw)) return { ok: false, error: 'moments must be a list of { id?, title, viewport?, steps, expect?, fromTask? }.' };
  if (raw.length > MAX_MOMENTS) return { ok: false, error: `moments has ${raw.length} moments; at most ${MAX_MOMENTS}. Keep the main ones (2 or 3 is usually right).` };
  const moments: Moment[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < raw.length; i++) {
    const where = `moments[${i}]`;
    const m = raw[i];
    if (!isRecord(m)) return { ok: false, error: `${where} must be an object.` };
    const title = str(m.title);
    if (!title) return { ok: false, error: `${where} needs a title, e.g. "Book a table".` };
    if (title.length > MAX_TITLE) return { ok: false, error: `${where}.title is longer than ${MAX_TITLE} characters.` };
    const id = str(m.id) ?? slugifyMomentId(title);
    if (!MOMENT_ID.test(id)) return { ok: false, error: `${where}.id "${id}" must be lowercase letters, digits and hyphens (at most 41).` };
    if (seen.has(id)) return { ok: false, error: `${where}: two moments have the id "${id}".` };
    seen.add(id);
    const viewport = m.viewport === undefined ? 'desktop' : m.viewport;
    if (typeof viewport !== 'string' || !(MOMENT_VIEWPORTS as readonly string[]).includes(viewport)) return { ok: false, error: `${where}.viewport must be "desktop" or "phone".` };
    const fromTask = str(m.fromTask);
    const rawSteps = m.steps === undefined && fromTask ? [] : m.steps;
    if (!Array.isArray(rawSteps)) return { ok: false, error: `${where}.steps must be a list of steps.` };
    if (!fromTask && rawSteps.length === 0) return { ok: false, error: `${where} needs at least one step (or fromTask naming a flow task).` };
    if (rawSteps.length > MAX_MOMENT_STEPS) return { ok: false, error: `${where} has ${rawSteps.length} steps; at most ${MAX_MOMENT_STEPS}.` };
    if (fromTask) {
      if (rawSteps.length > 0) return { ok: false, error: `${where}: give steps or fromTask, not both (fromTask's steps are the clicks along the task's path).` };
      if (options.tasks && !options.tasks.some((t) => t.name === fromTask)) {
        return { ok: false, error: `${where}.fromTask "${fromTask}" isn't a task of the flow plan. Tasks: ${options.tasks.map((t) => `"${t.name}"`).join(', ') || 'none'}.` };
      }
    }
    const steps: MomentStep[] = [];
    for (let j = 0; j < rawSteps.length; j++) {
      const s = validateStep(rawSteps[j], `${where}.steps[${j}]`);
      if (!s.ok) return s;
      steps.push(s.step);
    }
    const expect = validateExpect(m.expect, where);
    if (!expect.ok) return expect;
    const moment: Moment = { id, title, viewport: viewport as MomentViewport, steps };
    if (expect.expect) moment.expect = expect.expect;
    if (fromTask) moment.fromTask = fromTask;
    moments.push(moment);
  }
  return { ok: true, moments };
}

/** The moments stored on a manifest (`metadata.moments`), skipping malformed entries. */
export function momentsOf(manifest: JsonRecord | null | undefined): Moment[] {
  const raw = (manifest?.metadata as { moments?: unknown } | undefined)?.moments;
  if (!Array.isArray(raw)) return [];
  const checked = validateMoments(raw.filter(isRecord));
  return checked.ok ? checked.moments : [];
}

/**
 * The manifest metadata with the moments set: `moments` given replaces them
 * ([] clears), undefined keeps the ones the manifest already had.
 */
export function withMomentsMetadata(
  metadata: Record<string, unknown> | undefined,
  moments: Moment[] | undefined,
  previous: JsonRecord | null | undefined,
): Record<string, unknown> | undefined {
  const kept = moments ?? momentsOf(previous);
  if (kept.length === 0) {
    if (!metadata || !('moments' in metadata)) return metadata;
    const rest = { ...metadata };
    delete rest.moments;
    return rest;
  }
  return { ...(metadata ?? {}), moments: kept };
}

/** The steps of a fromTask moment: a click on each link label along the task's path, from the start screen. */
export function stepsForTaskPath(triggers: string[]): MomentStep[] {
  return triggers.map((t) => ({ action: 'click' as const, target: `text=${t}` }));
}

/** A short line per moment for replies: "Book a table (phone, 3 steps)". */
export function describeMoment(m: Moment): string {
  const steps = m.fromTask ? `the "${m.fromTask}" task` : `${m.steps.length} step${m.steps.length === 1 ? '' : 's'}`;
  return `${m.title} (${m.viewport}, ${steps})`;
}

/** Where a moment's clip and key frame go: <design dir>/exports/moments/<entry name>-<id>.<ext>. */
export function momentExportPath(entryPath: string, momentId: string, ext: string): string {
  const dir = path.posix.dirname(entryPath.split(path.sep).join('/'));
  const name = path.posix.basename(entryPath, path.posix.extname(entryPath));
  return path.posix.join(dir, 'exports', 'moments', `${name}-${momentId}.${ext}`);
}

/** The register reply's line naming a design's moments, so the agent knows the check plays them; '' when there are none. */
export function momentsRegisterNote(manifest: JsonRecord | null | undefined): string {
  const moments = momentsOf(manifest);
  if (moments.length === 0) return '';
  return `\n\nMoments (${moments.length}): ${moments.map(describeMoment).join('; ')}. check_feima_design_artifact plays each one and reports a missing target, a step that changes nothing, an error or an unmet end; export_feima_design_artifact with format "gif" or "mp4" and moments "all" records them as clips.`;
}
