// A film's MOTION.md (openspec add-film-motion-doc): one Markdown file per film that records how it is
// built — hook, shot order, holds, transitions, sound cues — and what must stay when the content changes.
// The sections follow OpenMotion's Motion.md (nexu-io/openmotion docs/motion-md.md @ ce1962a, Apache-2.0),
// so a kit film's MOTION.md reads in OpenMotion and the other way round. Brand facts and visual tokens stay
// in the design system: the Brand Kit and Design sections point at it.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import type { Finding } from '../poster/preflight';

export const MOTION_DOC_FILE = 'MOTION.md';
export const MOTION_DRAFT_FILE = 'MOTION.draft.md';

/** OpenMotion's Motion.md sections, in order. */
export const MOTION_DOC_SECTIONS = [
  'Identity and provenance',
  'Brand Kit',
  'Design',
  'Narrative grammar',
  'Visual hierarchy',
  'Timing and motion',
  'Materials and sound',
  'Invariants',
  'Replaceable inputs',
  'Review',
] as const;

export interface MotionShot {
  /** 1-based row number in the shot table. */
  index: number;
  label?: string;
  startS: number;
  /** Length in seconds, when the table gives one (or an end time). */
  lengthS?: number;
  transition?: string;
  easing?: string;
  /** "observed", "inferred" or "changed" when the row says so. */
  status?: string;
  /** 1-based line in the file. */
  line: number;
}

export interface MotionDoc {
  title?: string;
  /** Section text by normalised heading ("timing and motion"). */
  sections: Map<string, string>;
  /** The shot table, when there is one. */
  shots?: MotionShot[];
  /** Why the shot table couldn't be read, with its line. */
  unreadable?: { line: number; reason: string };
  invariants: string[];
  replaceable: string[];
}

/** "Timing & motion" and "Timing and motion" are the same section. */
export function normaliseHeading(h: string): string {
  return h
    .replace(/[`*_]/g, '')
    .replace(/&/g, 'and')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const TIMING_SECTIONS = ['timing and motion', 'story and timing', 'timing', 'shots', 'shot list', 'beat map'];
const INVARIANT_SECTIONS = ['invariants', 'keep', 'preserve'];
const REPLACEABLE_SECTIONS = ['replaceable inputs', 'replace', 'editable choices'];

/** Seconds from "4", "4.0 s", "4s", "0:04", "00:00:04.5"; undefined when it isn't a time. */
export function parseSeconds(cell: string): number | undefined {
  const s = cell.replace(/[`*]/g, '').trim();
  const clock = /^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(s);
  if (clock) return Number(clock[1] ?? 0) * 3600 + Number(clock[2]) * 60 + Number(clock[3]);
  const m = /^(\d+(?:\.\d+)?)\s*(ms|s|sec|secs|seconds?)?$/i.exec(s);
  if (!m) return undefined;
  return m[2]?.toLowerCase() === 'ms' ? Number(m[1]) / 1000 : Number(m[1]);
}

/** "0–3 s", "3-8s", "0.45–2.5 s" → [start, end]. */
export function parseTimeRange(cell: string): [number, number] | undefined {
  const s = cell.replace(/[`*]/g, '').trim();
  const m = /^(\d+(?:\.\d+)?)\s*(?:s|sec)?\s*[–—-]\s*(\d+(?:\.\d+)?)\s*(s|sec|secs|seconds?)?$/i.exec(s);
  return m ? [Number(m[1]), Number(m[2])] : undefined;
}

function splitRow(line: string): string[] {
  let t = line.trim();
  if (t.startsWith('|')) t = t.slice(1);
  if (t.endsWith('|')) t = t.slice(0, -1);
  return t.split(/(?<!\\)\|/).map((c) => c.trim());
}

function bullets(text: string): string[] {
  const out: string[] = [];
  for (const line of text.split('\n')) {
    const m = /^\s*(?:[-*+]|\d+\.)\s+(.+)$/.exec(line);
    if (m) out.push(m[1].trim());
  }
  // A table of "Replace or adjust | Preserve" (OpenMotion's Editable choices) or plain prose: keep its lines.
  if (out.length === 0) for (const line of text.split('\n')) if (line.trim() && !line.trim().startsWith('|') && !line.trim().startsWith('#')) out.push(line.trim());
  return out;
}

/** The two columns of an "Replace or adjust | Preserve" table: [replace cells, preserve cells]. */
function editableTable(text: string): { replace: string[]; preserve: string[] } | undefined {
  const rows = text.split('\n').filter((l) => l.trim().startsWith('|'));
  if (rows.length < 3) return undefined;
  const head = splitRow(rows[0]).map((c) => c.toLowerCase());
  const ri = head.findIndex((c) => /replace|adjust|change/.test(c));
  const pi = head.findIndex((c) => /preserve|keep/.test(c));
  if (ri < 0 && pi < 0) return undefined;
  const body = rows.slice(2).map(splitRow);
  return { replace: ri < 0 ? [] : body.map((r) => r[ri]).filter(Boolean), preserve: pi < 0 ? [] : body.map((r) => r[pi]).filter(Boolean) };
}

/**
 * Reads a MOTION.md: its sections, its shot table (from the Timing and motion section, or the first table with a
 * start or time column), its invariants and replaceable inputs. Extra columns and sections are kept and ignored.
 */
export function parseMotionDoc(md: string): MotionDoc {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const sections = new Map<string, string>();
  const sectionStart = new Map<string, number>();
  let title: string | undefined;
  let current: string | undefined;
  let buf: string[] = [];
  const flush = () => {
    if (current !== undefined) sections.set(current, (sections.get(current) ? `${sections.get(current)}\n` : '') + buf.join('\n').trim());
    buf = [];
  };
  lines.forEach((line, i) => {
    const h1 = /^#\s+(.+)$/.exec(line);
    const h = /^#{2,4}\s+(.+)$/.exec(line);
    if (h1 && title === undefined) {
      title = h1[1].trim();
      return;
    }
    if (h) {
      flush();
      current = normaliseHeading(h[1]);
      if (!sectionStart.has(current)) sectionStart.set(current, i + 2);
      return;
    }
    buf.push(line);
  });
  flush();

  const doc: MotionDoc = { title, sections, invariants: [], replaceable: [] };
  const timingKey = [...sections.keys()].find((k) => TIMING_SECTIONS.some((t) => k === t || k.startsWith(`${t} `) || k.includes(t)));
  const table = findShotTable(lines, timingKey ? sectionStart.get(timingKey) : undefined);
  if (table && 'shots' in table) doc.shots = table.shots;
  else if (table) doc.unreadable = table.unreadable;
  else if (timingKey) doc.unreadable = { line: sectionStart.get(timingKey) ?? 1, reason: 'the Timing and motion section has no shot table (a Markdown table with Shot, Start (s) and Length (s) columns)' };

  for (const [k, text] of sections) {
    if (INVARIANT_SECTIONS.some((t) => k === t || k.startsWith(t))) doc.invariants.push(...bullets(text));
    if (REPLACEABLE_SECTIONS.some((t) => k === t || k.startsWith(t))) {
      const t = editableTable(text);
      if (t) {
        doc.replaceable.push(...t.replace);
        doc.invariants.push(...t.preserve);
      } else doc.replaceable.push(...bullets(text));
    }
  }
  return doc;
}

type TableResult = { shots: MotionShot[] } | { unreadable: { line: number; reason: string } };

function findShotTable(lines: string[], fromLine?: number): TableResult | undefined {
  // Tables: runs of lines starting with "|", the second a separator.
  const tables: Array<{ start: number; rows: string[] }> = [];
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].trim().startsWith('|') || !lines[i + 1] || !/^\s*\|?\s*:?-{3,}/.test(lines[i + 1])) continue;
    const start = i;
    const rows: string[] = [];
    while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(lines[i++]);
    tables.push({ start, rows });
  }
  const timed = (t: { rows: string[] }) => splitRow(t.rows[0]).some((c) => /\b(start|time|from|at)\b/i.test(c));
  const inSection = fromLine !== undefined ? tables.filter((t) => t.start + 1 >= fromLine) : tables;
  const table = inSection.find(timed) ?? tables.find(timed) ?? (fromLine !== undefined ? inSection[0] : undefined);
  if (!table) return undefined;
  const head = splitRow(table.rows[0]).map((c) => c.toLowerCase());
  const col = (re: RegExp) => head.findIndex((c) => re.test(c));
  const iStart = col(/\bstart\b|\bfrom\b|^at\b/);
  const iTime = col(/\btime\b/);
  const iLen = col(/\blength\b|\bduration\b|\bhold\b/);
  const iEnd = col(/\bend\b|\bto\b/);
  const iShot = col(/\bshot\b|\bbeat\b|\bscene\b|\bpurpose\b/);
  const iTransition = col(/transition/);
  const iEasing = col(/eas(e|ing)/);
  const iStatus = col(/\bstatus\b|\bsource\b|\bobserved\b/);
  if (iStart < 0 && iTime < 0) return { unreadable: { line: table.start + 1, reason: 'the shot table has no Start (s) or Time column' } };
  const shots: MotionShot[] = [];
  for (let r = 2; r < table.rows.length; r++) {
    const cells = splitRow(table.rows[r]);
    const line = table.start + r + 1;
    let startS: number | undefined;
    let lengthS: number | undefined;
    if (iStart >= 0) startS = parseSeconds(cells[iStart] ?? '');
    if (startS === undefined && iTime >= 0) {
      const range = parseTimeRange(cells[iTime] ?? '');
      if (range) [startS, lengthS] = [range[0], Math.round((range[1] - range[0]) * 1000) / 1000];
      else startS = parseSeconds(cells[iTime] ?? '');
    }
    if (startS === undefined) return { unreadable: { line, reason: `row ${r - 1} has no start time a reader can parse ("${(cells[iStart >= 0 ? iStart : iTime] ?? '').slice(0, 30)}")` } };
    if (lengthS === undefined && iLen >= 0) lengthS = parseSeconds(cells[iLen] ?? '');
    if (lengthS === undefined && iEnd >= 0) {
      const end = parseSeconds(cells[iEnd] ?? '');
      if (end !== undefined) lengthS = Math.round((end - startS) * 1000) / 1000;
    }
    const status = /\b(observed|inferred|changed|deviation)\b/i.exec(iStatus >= 0 ? cells[iStatus] ?? '' : cells.join(' '))?.[1]?.toLowerCase();
    shots.push({
      index: shots.length + 1,
      label: iShot >= 0 ? cells[iShot] || undefined : undefined,
      startS,
      lengthS,
      transition: iTransition >= 0 ? cells[iTransition] || undefined : undefined,
      easing: iEasing >= 0 ? cells[iEasing] || undefined : undefined,
      status: status === 'deviation' ? 'changed' : status,
      line,
    });
  }
  return { shots };
}

/** A storyboard frame read from the page source: start and length in seconds. */
export interface PageBeat {
  startS: number;
  lengthS: number;
}

/**
 * The page's beats from its source: each element with `data-duration` (ms) that isn't audio, video or a caption,
 * in page order, starting where the previous one ended unless it has its own `data-start` (ms, as data-duration).
 */
export function pageBeats(html: string): PageBeat[] {
  const out: PageBeat[] = [];
  let at = 0;
  for (const m of html.matchAll(/<(?!audio\b|video\b|audio-cue\b)([a-z][a-z0-9-]*)\b([^>]*\bdata-duration\s*=\s*["']?([\d.]+)[^>]*)>/gi)) {
    const attrs = m[2];
    if (/\bdata-od-caption\b/i.test(attrs)) continue;
    const ms = Number(m[3]);
    if (!(ms > 0)) continue;
    const own = /\bdata-start\s*=\s*["']?([\d.]+)/i.exec(attrs);
    const start = own ? Number(own[1]) : at;
    out.push({ startS: start / 1000, lengthS: ms / 1000 });
    at = start + ms;
  }
  return out;
}

/** True when the design is animated (a film or a page with timed animation). */
function isAnimated(html: string): boolean {
  return /\bdata-duration\s*=|@keyframes|\banimation\s*:|requestAnimationFrame|\.animate\(|gsap/i.test(html);
}

/**
 * `motion-doc-drift` (warning) for each MOTION.md shot more than 0.25 s off the matching page frame,
 * `motion-doc-missing` (info) for an animated design with three or more beats and no MOTION.md, and
 * `motion-doc-unreadable` (warning) for a shot table that can't be read.
 */
export function motionDocFindings(html: string, md: string | undefined, tolerance = 0.25): Finding[] {
  const beats = pageBeats(html);
  if (md === undefined) {
    return isAnimated(html) && beats.length >= 3
      ? [{ check: 'motion-doc-missing', severity: 'info', message: `This film has ${beats.length} beats and no ${MOTION_DOC_FILE}. Write one beside it (the motion film craft doc has the template), so the next film like it keeps the same structure.` }]
      : [];
  }
  const doc = parseMotionDoc(md);
  if (doc.unreadable) return [{ check: 'motion-doc-unreadable', severity: 'warning', message: `${MOTION_DOC_FILE} line ${doc.unreadable.line}: ${doc.unreadable.reason}.` }];
  if (!doc.shots || beats.length === 0) return [];
  const findings: Finding[] = [];
  const r2 = (n: number) => Math.round(n * 100) / 100;
  doc.shots.forEach((shot, i) => {
    const beat = beats[i];
    if (!beat) {
      findings.push({ check: 'motion-doc-drift', severity: 'warning', message: `${MOTION_DOC_FILE} shot ${shot.index} (line ${shot.line}) has no matching frame: the page has ${beats.length} data-duration frame(s).` });
      return;
    }
    const ds = r2(beat.startS - shot.startS);
    const dl = shot.lengthS === undefined ? 0 : r2(beat.lengthS - shot.lengthS);
    if (Math.abs(ds) > tolerance || Math.abs(dl) > tolerance) {
      const parts = [Math.abs(ds) > tolerance ? `starts at ${r2(beat.startS)} s in the page and ${r2(shot.startS)} s in ${MOTION_DOC_FILE} (${Math.abs(ds)} s apart)` : '', Math.abs(dl) > tolerance ? `lasts ${r2(beat.lengthS)} s in the page and ${shot.lengthS} s in ${MOTION_DOC_FILE} (${Math.abs(dl)} s apart)` : ''].filter(Boolean);
      findings.push({ check: 'motion-doc-drift', severity: 'warning', message: `Shot ${shot.index}${shot.label ? ` (${shot.label})` : ''} ${parts.join(', and ')}. Update the page or the shot table so they agree.` });
    }
  });
  if (beats.length > doc.shots.length) findings.push({ check: 'motion-doc-drift', severity: 'warning', message: `The page has ${beats.length} frames and ${MOTION_DOC_FILE}'s shot table ${doc.shots.length} rows; add the missing shots.` });
  return findings;
}

/** Reads the MOTION.md beside an entry file, or undefined. */
export async function readMotionDoc(workspaceRoot: string, entryPath: string): Promise<{ path: string; text: string } | undefined> {
  const rel = path.posix.join(path.posix.dirname(entryPath.split(path.sep).join('/')), MOTION_DOC_FILE);
  try {
    return { path: rel, text: await fs.readFile(path.join(workspaceRoot, rel), 'utf8') };
  } catch {
    return undefined;
  }
}

const r2s = (n: number): string => (Math.round(n * 100) / 100).toFixed(2).replace(/\.?0+$/, '') || '0';

/** A first MOTION.md from a measured reference: one shot per detected cut, each marked observed. */
export function motionDocDraft(facts: { referenceId: string; source: string; durationSec: number; width: number; height: number; fps: number; hasAudio: boolean; cuts: number[]; inspectedAt?: string }): string {
  const starts = [0, ...facts.cuts];
  const rows = starts.map((s, i) => `| ${i + 1} | ${r2s(s)} | ${r2s((starts[i + 1] ?? facts.durationSec) - s)} | ? | ? | observed |`);
  return [
    `# ${facts.referenceId} — MOTION.md (draft)`,
    '',
    `Drafted by inspect_feima_design_reference_video from ${facts.source}. Rows marked observed are measured from the file; finish every "?" and each section before building, then save this as the film's MOTION.md.`,
    '',
    '## Identity and provenance',
    '',
    `- Reference: ${facts.source} (${r2s(facts.durationSec)} s, ${facts.width}×${facts.height}, ${facts.fps} fps, ${facts.hasAudio ? 'with sound' : 'silent'}).`,
    '- Author and rights: ? (ask the user; reuse the reference\'s logos, people, footage, words or sound only with their rights).',
    `- Measured: ${facts.inspectedAt ?? new Date().toISOString()} (observed).`,
    '',
    '## Brand Kit',
    '',
    "Product facts and approved assets come from the user. Colours, type and logo come from the active design system's DESIGN.md; don't repeat them here.",
    '',
    '## Design',
    '',
    'Design system: ? (name the active design system and link its DESIGN.md).',
    '',
    '## Narrative grammar',
    '',
    '- Audience: ?',
    '- Hook, reveal order, proof and closing beat: ? (one line per shot below; mark each observed or inferred).',
    '',
    '## Visual hierarchy',
    '',
    '- Focal point of each hold: ? (read the frames and contact sheet).',
    '',
    '## Timing and motion',
    '',
    '| Shot | Start (s) | Length (s) | Transition | Easing | Status |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows,
    '',
    'Easing names a motion token from the brief (`--ease-enter`, `--ease-exit`, `--ease-standard`), never a raw curve.',
    '',
    '## Materials and sound',
    '',
    `- ${facts.hasAudio ? 'The reference has sound; use it only if the user owns it or may use it. Otherwise: supplied files, sound made in code, or silent (ask once).' : 'The reference is silent.'}`,
    '',
    '## Invariants',
    '',
    '- ? (what must survive a content change: rhythm, the final hold, the camera path…)',
    '',
    '## Replaceable inputs',
    '',
    '- ? (copy, product, logo, screenshots, aspect; and what happens when copy runs long)',
    '',
    '## Review',
    '',
    '- Compare the film with the reference at each cut (`check_feima_design_artifact` with `referenceId`).',
    '',
  ].join('\n');
}

/** The brief's lines for a film that has a MOTION.md: the document, its invariants as rules, its replaceable inputs. */
export function motionDocBriefSection(doc: { path: string; text: string }, cap = 12_000): string {
  const parsed = parseMotionDoc(doc.text);
  const text = doc.text.length > cap ? `${doc.text.slice(0, cap)}\n\n…(truncated; read ${doc.path} for the rest)` : doc.text;
  return [
    '## Motion document',
    '',
    `This film has \`${doc.path}\` (OpenMotion's Motion.md format). Read it before changing the film, keep its shot table in step with the page's data-duration frames, and update it when you retime a beat.`,
    '',
    parsed.invariants.length ? `**Keep (invariants):**\n${parsed.invariants.map((i) => `- ${i}`).join('\n')}` : '',
    parsed.replaceable.length ? `**Change or ask for (replaceable inputs):**\n${parsed.replaceable.map((i) => `- ${i}`).join('\n')}` : '',
    '',
    '```markdown',
    text.replace(/```/g, "'''"),
    '```',
  ]
    .filter((l, i, all) => l !== '' || all[i - 1] !== '')
    .join('\n');
}

/**
 * The Motion document section for a brief: the first MOTION.md found beside one of `entryPaths` (the design being
 * edited, or the designs given as sources), or undefined.
 */
export async function motionDocSectionFor(workspaceRoot: string | undefined, entryPaths: string[]): Promise<string | undefined> {
  if (!workspaceRoot) return undefined;
  for (const p of entryPaths) {
    const rel = p.replace(/\\/g, '/');
    const doc = /\.md$/i.test(rel) && path.posix.basename(rel).toUpperCase() === MOTION_DOC_FILE ? await fs.readFile(path.join(workspaceRoot, rel), 'utf8').then((text) => ({ path: rel, text })).catch(() => undefined) : await readMotionDoc(workspaceRoot, rel);
    if (doc) return motionDocBriefSection(doc);
  }
  return undefined;
}
