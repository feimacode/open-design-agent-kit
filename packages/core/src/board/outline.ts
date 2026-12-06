// Board exports that aren't pictures (openspec add-board-format): a Markdown
// outline other skills take as a brief, and an SVG drawn from the elements.
import { LINE_HEIGHT, PAD, pageBounds, rectOf, routeArrow, sectionOf, wrapLines } from './geometry';
import { esc, voteCounts } from './render';
import { openQuestions } from './context';
import { elementFontPx, elementWords, fillColour, inkColour, type Board, type BoardElementBase } from './schema';
import { stripMarks } from './geometry';

/** Reading order: rows top to bottom (elements whose tops are within half a row are one row), then left to right. */
export function readingOrder(els: BoardElementBase[]): BoardElementBase[] {
  const placed = els.filter((e) => rectOf(e));
  const sorted = [...placed].sort((a, b) => (a.y as number) - (b.y as number));
  const rows: BoardElementBase[][] = [];
  for (const e of sorted) {
    const row = rows[rows.length - 1];
    const top = e.y as number;
    if (row && top < (row[0].y as number) + Math.max(20, ((row[0].h as number) ?? 40) / 2)) row.push(e);
    else rows.push([e]);
  }
  return rows.flatMap((r) => r.sort((a, b) => (a.x as number) - (b.x as number)));
}

function oneLine(s: string): string {
  return stripMarks(s).replace(/\s*\n\s*/g, ' / ').trim();
}

export function boardMarkdown(board: Board, options: { pages?: string[] } = {}): string {
  const out: string[] = [`# ${board.title}`, ''];
  if (board.summary) out.push(board.summary, '');
  const votes = voteCounts(board);
  const name = new Map(board.elements.map((e) => [e.id, oneLine(elementWords(e)) || e.id]));
  const pages = [...board.pages].sort((a, b) => a.at - b.at).filter((p) => !options.pages || options.pages.includes(p.id));
  for (const p of pages) {
    const els = board.elements.filter((e) => e.page === p.id && e.type !== 'arrow' && e.type !== 'vote');
    if (board.pages.length > 1) out.push(`## ${p.name}`, '');
    const level = board.pages.length > 1 ? '###' : '##';
    const sections = readingOrder(els.filter((e) => e.type === 'section' && !sectionOf(board, e)));
    const item = (e: BoardElementBase) => {
      const words = oneLine(elementWords(e));
      if (!words && e.type !== 'link' && e.type !== 'sketch') return undefined;
      const v = votes.get(e.id);
      const tag = e.type === 'sketch' ? ' (rough screen)' : e.type === 'link' ? ` (design${e.entry ? `: ${String(e.entry)}` : ''})` : e.type === 'image' ? ' (picture)' : '';
      return `- ${words || e.type}${tag}${v ? ` — ${v} vote${v === 1 ? '' : 's'}` : ''}`;
    };
    const writeMembers = (owner: BoardElementBase | undefined) => {
      const members = readingOrder(els.filter((e) => e.type !== 'section' && sectionOf(board, e)?.id === owner?.id && typeof e.placeholder !== 'string'));
      for (const m of members) {
        const line = item(m);
        if (line) out.push(line);
      }
    };
    const loose = els.filter((e) => e.type !== 'section' && !sectionOf(board, e) && typeof e.placeholder !== 'string');
    const headings = readingOrder(loose.filter((e) => e.type === 'text' && elementFontPx(e) >= 28));
    const others = loose.filter((e) => !headings.includes(e));
    if (others.length) {
      for (const m of readingOrder(others)) {
        const line = item(m);
        if (line) out.push(line);
      }
      out.push('');
    }
    for (const s of sections) {
      out.push(`${level} ${oneLine(String(s.text ?? '')) || 'Section'}`, '');
      writeMembers(s);
      for (const inner of readingOrder(els.filter((e) => e.type === 'section' && sectionOf(board, e)?.id === s.id))) {
        out.push('', `${level}# ${oneLine(String(inner.text ?? '')) || 'Section'}`, '');
        writeMembers(inner);
      }
      out.push('');
    }
    const arrows = board.elements.filter((e) => e.page === p.id && e.type === 'arrow' && typeof e.from === 'string' && typeof e.to === 'string');
    if (arrows.length) {
      out.push(`${level} Flow`, '');
      for (const a of arrows) out.push(`- ${name.get(a.from as string)} → ${name.get(a.to as string)}${a.label ? ` (${oneLine(String(a.label))})` : ''}`);
      out.push('');
    }
  }
  const qs = openQuestions(board);
  if (qs.length) {
    out.push('## Open questions', '');
    for (const q of qs) out.push(`- ${oneLine(q.question)} — ${q.answer ? oneLine(q.answer) : `not answered (guess: ${oneLine(q.guess ?? '')})`}`);
    out.push('');
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

/** An SVG of one page (or the first), drawn from the elements: boxes, words, arrows. Sketches, embeds and drawings show as framed boxes. */
export function boardSvg(board: Board, page?: string): string {
  const pid = page ?? [...board.pages].sort((a, b) => a.at - b.at)[0].id;
  const b = pageBounds(board, pid);
  const m = 40;
  const vb = { x: b.x - m, y: b.y - m, w: b.w + m * 2, h: b.h + m * 2 };
  const parts: string[] = [`<rect x="${vb.x}" y="${vb.y}" width="${vb.w}" height="${vb.h}" fill="#ffffff"/>`];
  const text = (el: BoardElementBase, x: number, y: number, w: number, anchor: 'start' | 'middle') => {
    const font = elementFontPx(el);
    const lines = wrapLines(stripMarks(elementWords(el)), font, Math.max(20, w));
    const lh = font * LINE_HEIGHT;
    return `<text font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="${font}" fill="${inkColour(el.type === 'text' ? el.color : 'ink')}" text-anchor="${anchor}">${lines.map((l, i) => `<tspan x="${x}" y="${(y + font + i * lh).toFixed(1)}">${esc(l)}</tspan>`).join('')}</text>`;
  };
  for (const el of board.elements.filter((e) => e.page === pid)) {
    const r = rectOf(el);
    if (!r) continue;
    switch (el.type) {
      case 'section':
        parts.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="14" fill="${el.color ? fillColour(el.color, '#f6f6f4') : '#f6f6f4'}" stroke="#d9d9d4"/>`);
        parts.push(`<text x="${r.x + 16}" y="${r.y + 28}" font-family="system-ui,sans-serif" font-size="16" font-weight="650" fill="#1f1f1f">${esc(oneLine(String(el.text ?? '')))}</text>`);
        break;
      case 'note':
      case 'shape':
        parts.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="${el.kind === 'pill' ? r.h / 2 : el.kind === 'ellipse' ? Math.min(r.w, r.h) / 2 : 10}" fill="${fillColour(el.color, el.type === 'note' ? '#fff3a8' : '#cdeccf')}" stroke="${el.type === 'note' ? '#e6dc8f' : '#8a8a8a'}"/>`);
        parts.push(text(el, el.type === 'note' ? r.x + PAD : r.x + r.w / 2, r.y + PAD, r.w - PAD * 2, el.type === 'note' ? 'start' : 'middle'));
        break;
      case 'text':
        parts.push(text(el, r.x, r.y, r.w || 600, 'start'));
        break;
      default:
        parts.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="8" fill="#fafafa" stroke="#bbbbbb"/>`);
        parts.push(`<text x="${r.x + 10}" y="${r.y + 22}" font-family="system-ui,sans-serif" font-size="13" fill="#555">${esc(oneLine(elementWords(el)) || el.type)}</text>`);
    }
  }
  for (const a of board.elements.filter((e) => e.page === pid && e.type === 'arrow')) {
    const route = routeArrow(board, a);
    if (!route) continue;
    const pts = route.points.map((p) => `${p.x},${p.y}`).join(' ');
    parts.push(`<polyline points="${pts}" fill="none" stroke="${inkColour(a.color)}" stroke-width="1.75"${a.dash ? ' stroke-dasharray="6 5"' : ''} marker-end="url(#od-head)"/>`);
    if (typeof a.label === 'string' && route.label) parts.push(`<text x="${route.label.x}" y="${route.label.y - 4}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="13" fill="#333">${esc(a.label)}</text>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" width="${vb.w}" height="${vb.h}"><defs><marker id="od-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#1f1f1f"/></marker></defs>${parts.join('')}</svg>\n`;
}
