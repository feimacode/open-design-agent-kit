// Board context for the agent (openspec add-board-format): an outline first
// (sections with ids and first words, arrows as pairs, votes, open
// questions, comments, claims, changes since a version), full elements on
// request, and the person's selection and viewport when a canvas reported it.
import { rectOf, sectionOf } from './geometry';
import { voteCounts } from './render';
import { elementWords, type Board, type BoardElementBase, type ChangeLogEntry } from './schema';

export interface BoardView {
  selected?: string[];
  viewport?: { x: number; y: number; w: number; h: number; zoom?: number };
  page?: string;
  editing?: string;
  by?: string;
  at: string;
}

export interface BoardCommentSummary {
  id: string;
  on?: string;
  author?: string;
  text: string;
  status?: string;
}

export interface ContextInput {
  board: Board;
  entryPath: string;
  detail?: 'outline' | 'full';
  ids?: string[];
  sinceVersion?: number;
  page?: string;
  view?: BoardView;
  comments?: BoardCommentSummary[];
  now?: Date;
}

function firstWords(s: string, n = 60): string {
  const one = s.replace(/\s+/g, ' ').trim();
  return one.length > n ? `${one.slice(0, n - 1)}…` : one;
}

function brief(el: BoardElementBase): string {
  const words = firstWords(elementWords(el));
  const extra: string[] = [];
  if (el.type === 'shape' && el.kind) extra.push(String(el.kind));
  if (el.color) extra.push(String(el.color));
  if (el.locked) extra.push('locked');
  if (el.type === 'link' && el.design) extra.push(`design ${String(el.design)}`);
  return `${el.id} ${el.type}${extra.length ? ` (${extra.join(', ')})` : ''} r${el.rev}${words ? `: ${words}` : ''}`;
}

/** Open questions: a text whose placeholder is the agent's guess, under an "Open questions" heading group. */
export function openQuestions(board: Board): Array<{ question: string; answer?: string; guess?: string; id: string }> {
  const out: Array<{ question: string; answer?: string; guess?: string; id: string }> = [];
  const texts = board.elements.filter((e) => e.type === 'text');
  for (const t of texts) {
    if (typeof t.placeholder !== 'string') continue;
    // The question is the text just above it at the same x.
    const above = texts
      .filter((q) => q.id !== t.id && q.page === t.page && Math.abs((q.x as number) - (t.x as number)) < 4 && (q.y as number) < (t.y as number) && typeof q.placeholder !== 'string')
      .sort((a, b) => (b.y as number) - (a.y as number))[0];
    const answered = typeof t.text === 'string' && t.text.trim().length > 0;
    out.push({ id: t.id, question: above ? elementWords(above) : '(question)', ...(answered ? { answer: String(t.text) } : {}), guess: t.placeholder as string });
  }
  return out;
}

/** Changes since a version, merged from the change log, with who made them. */
export function changesSince(board: Board, since: number): { from: number; to: number; entries: ChangeLogEntry[]; complete: boolean } {
  const log = board.changeLog ?? [];
  const entries = log.filter((e) => e.version > since);
  const complete = since >= board.version || (log.length > 0 && log[0].version <= since + 1);
  return { from: since, to: board.version, entries, complete };
}

/** The board as text for the agent: an outline by default. */
export function boardContext(input: ContextInput): string {
  const { board } = input;
  const now = input.now ?? new Date();
  const lines: string[] = [];
  lines.push(`Board "${board.title}" — ${input.entryPath}, version ${board.version}, ${board.elements.length} element${board.elements.length === 1 ? '' : 's'}.`);
  if (board.summary) lines.push(`Summary: ${board.summary}`);
  if (board.room) lines.push(`Shared as a live room: ${board.room.url}${board.room.viewUrl ? ` (view link ${board.room.viewUrl})` : ''}. Reads and writes go to the room.`);
  if (board.origin) lines.push(`Imported from ${board.origin.service}${board.origin.url ? ` (${board.origin.url})` : ''} on ${board.origin.importedAt.slice(0, 10)}.`);

  const claims = (board.claims ?? []).filter((c) => Date.parse(c.until) > now.getTime());
  if (claims.length) lines.push(`Working now: ${claims.map((c) => `${c.by}${c.label ? ` (${c.label})` : ''} on ${c.ids?.length ? c.ids.join(', ') : c.region ? `x${c.region.x} y${c.region.y} ${c.region.w}×${c.region.h}` : '?'}`).join('; ')}.`);

  if (input.view) {
    const age = now.getTime() - Date.parse(input.view.at);
    if (age < 10 * 60 * 1000) {
      const v = input.view;
      const parts: string[] = [];
      if (v.selected?.length) parts.push(`selected ${v.selected.join(', ')}`);
      if (v.editing) parts.push(`editing ${v.editing}`);
      if (v.page) parts.push(`on page ${v.page}`);
      if (v.viewport) parts.push(`looking at x${Math.round(v.viewport.x)} y${Math.round(v.viewport.y)} ${Math.round(v.viewport.w)}×${Math.round(v.viewport.h)}`);
      if (parts.length) lines.push(`The person${v.by && v.by !== 'agent' ? ` (${v.by})` : ''} has ${parts.join(', ')} (${Math.round(age / 1000)} s ago). Take "this" or "these" to mean the selection.`);
    }
  }

  if (typeof input.sinceVersion === 'number') {
    const ch = changesSince(board, input.sinceVersion);
    if (!ch.entries.length) lines.push(`No changes since version ${input.sinceVersion}.`);
    else {
      lines.push(`Changes since version ${input.sinceVersion}${ch.complete ? '' : ' (older changes are no longer logged; read the whole board)'}:`);
      for (const e of ch.entries) {
        const bits = [e.added.length ? `added ${e.added.join(', ')}` : '', e.changed.length ? `changed ${e.changed.join(', ')}` : '', e.removed.length ? `removed ${e.removed.join(', ')}` : '', e.votes?.length ? `${e.votes.length} vote${e.votes.length === 1 ? '' : 's'}` : ''].filter(Boolean);
        lines.push(`- v${e.version} ${e.by}, ${e.at.slice(11, 16)} UTC: ${bits.join('; ')}`);
      }
    }
  }

  const pages = [...board.pages].sort((a, b) => a.at - b.at).filter((p) => !input.page || p.id === input.page);
  const votes = voteCounts(board);
  const full = input.detail === 'full' || (input.ids && input.ids.length > 0);
  if (full) {
    const wanted = input.ids?.length ? new Set(input.ids) : undefined;
    const els = board.elements.filter((e) => (!wanted || wanted.has(e.id)) && (!input.page || e.page === input.page));
    const missing = wanted ? [...wanted].filter((id) => !board.elements.some((e) => e.id === id)) : [];
    lines.push('Elements (back to front), as JSON:');
    lines.push('```json');
    lines.push(JSON.stringify(els, null, 1).slice(0, 400_000));
    lines.push('```');
    if (missing.length) lines.push(`Not on the board: ${missing.join(', ')}.`);
  } else {
    // The outline stays small enough to read every turn: caps shrink until it fits.
    const outline = (caps: { members: number; loose: number; arrows: number }): string[] => {
      const out: string[] = [];
    for (const p of pages) {
      const onPage = board.elements.filter((e) => e.page === p.id);
      if (pages.length > 1 || board.pages.length > 1) out.push(`Page ${p.id} "${p.name}" (${onPage.length} elements):`);
      const sections = onPage.filter((e) => e.type === 'section');
      const loose = onPage.filter((e) => e.type !== 'section' && e.type !== 'arrow' && e.type !== 'vote' && !sectionOf(board, e));
      const describeMembers = (owner: BoardElementBase | undefined, depth: number) => {
        const members = onPage.filter((e) => e.type !== 'arrow' && e.type !== 'vote' && e.type !== 'section' && sectionOf(board, e)?.id === owner?.id);
        const shown = members.slice(0, caps.members);
        for (const m of shown) out.push(`${'  '.repeat(depth)}- ${brief(m)}${votes.get(m.id) ? ` [${votes.get(m.id)} vote${votes.get(m.id) === 1 ? '' : 's'}]` : ''}`);
        if (members.length > shown.length) out.push(`${'  '.repeat(depth)}- …and ${members.length - shown.length} more (ask with ids or detail "full")`);
      };
      for (const s of sections.filter((s) => !sectionOf(board, s))) {
        const r = rectOf(s);
        out.push(`Section ${s.id} r${s.rev} "${firstWords(String(s.text ?? ''), 80)}"${r ? ` at x${r.x} y${r.y} ${r.w}×${r.h}` : ''}${s.layout ? ` (layout ${(s.layout as { kind: string }).kind})` : ''}:`);
        describeMembers(s, 1);
        for (const inner of sections.filter((x) => sectionOf(board, x)?.id === s.id)) {
          out.push(`  Section ${inner.id} r${inner.rev} "${firstWords(String(inner.text ?? ''), 80)}":`);
          describeMembers(inner, 2);
        }
      }
      if (loose.length) {
        out.push(sections.length ? 'Outside sections:' : 'Elements:');
        for (const m of loose.slice(0, caps.loose)) {
          const r = rectOf(m);
          out.push(`- ${brief(m)}${r ? ` @${r.x},${r.y}` : ''}${votes.get(m.id) ? ` [${votes.get(m.id)} votes]` : ''}`);
        }
        if (loose.length > caps.loose) out.push(`- …and ${loose.length - caps.loose} more`);
      }
      const arrows = onPage.filter((e) => e.type === 'arrow');
      if (arrows.length) {
        const shown = arrows.slice(0, caps.arrows).map((a) => `${a.id}: ${Array.isArray(a.from) ? 'point' : a.from} → ${Array.isArray(a.to) ? 'point' : a.to}${a.label ? ` "${firstWords(String(a.label), 30)}"` : ''}`);
        out.push(`Arrows: ${shown.join('; ')}${arrows.length > caps.arrows ? `; …and ${arrows.length - caps.arrows} more` : ''}.`);
      }
    }
        return out;
    };
    const budget = 7000 - lines.join('\n').length;
    let chosen: string[] = [];
    for (const caps of [{ members: 40, loose: 80, arrows: 60 }, { members: 12, loose: 30, arrows: 20 }, { members: 5, loose: 12, arrows: 8 }, { members: 2, loose: 6, arrows: 4 }]) {
      chosen = outline(caps);
      if (chosen.join('\n').length <= budget) break;
    }
    lines.push(...chosen);
  }

  const qs = openQuestions(board);
  if (qs.length) {
    lines.push('Open questions:');
    for (const q of qs) lines.push(`- ${q.question} → ${q.answer ? `answered: ${firstWords(q.answer, 80)}` : `not answered (your guess stands: ${firstWords(q.guess ?? '', 60)})`} [${q.id}]`);
  }
  const voted = [...votes.entries()].sort((a, b) => b[1] - a[1]);
  if (voted.length) lines.push(`Votes: ${voted.slice(0, 12).map(([id, n]) => `${id} ${n}`).join(', ')}.`);
  if (input.comments?.length) {
    const open = input.comments.filter((c) => c.status !== 'resolved');
    if (open.length) {
      lines.push('Open comments:');
      for (const c of open.slice(0, 20)) lines.push(`- ${c.id}${c.on ? ` on ${c.on}` : ''}${c.author ? ` by ${c.author}` : ''}: ${firstWords(c.text, 120)}`);
    }
  }
  if (!full) lines.push('Change elements with update_feima_design_board, passing the rev shown (r<n>) for each element you change.');
  return lines.join('\n');
}
