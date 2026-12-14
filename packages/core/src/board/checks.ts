// Board checks (openspec add-board-format): geometry findings computed from
// board.json with the renderer's metrics, each naming element ids and an op
// that fixes it. They run in check_feima_design_artifact's board branch.
import type { Finding } from '../poster/preflight';
import { intersects, overflowPx, pageBounds, rectOf, routeArrow, sectionOf, contains } from './geometry';
import { elementFontPx, type Board, type BoardElementBase } from './schema';

export interface BoardFinding extends Finding {
  ids: string[];
  /** An op that fixes it, as JSON the agent can send. */
  fix?: unknown;
}

const BOXED = new Set(['note', 'shape', 'text', 'table', 'image', 'sketch', 'drawing', 'embed', 'link']);

export function boardFindings(board: Board, options: { screen?: { w: number; h: number } } = {}): BoardFinding[] {
  const out: BoardFinding[] = [];
  const screen = options.screen ?? { w: 1440, h: 900 };
  const byId = new Map(board.elements.map((e) => [e.id, e]));

  for (const page of board.pages) {
    const els = board.elements.filter((e) => e.page === page.id);
    const boxed = els.filter((e) => BOXED.has(e.type) && rectOf(e));

    // Overlap: boxed elements on one page, not one inside a section of the other.
    for (let i = 0; i < boxed.length; i++) {
      for (let j = i + 1; j < boxed.length; j++) {
        const a = boxed[i];
        const b = boxed[j];
        if (a.type === 'text' && b.type === 'text') continue;
        if (intersects(rectOf(a)!, rectOf(b)!, 4)) {
          out.push({
            check: 'board-overlap',
            severity: 'warning',
            message: `${a.id} and ${b.id} overlap on page ${page.name}.`,
            selector: `[data-od-id="${b.id}"]`,
            ids: [a.id, b.id],
            fix: { op: 'move', id: b.id, rev: b.rev, near: { id: a.id, side: 'right' } },
          });
        }
      }
    }

    // Words cut off in their box.
    for (const e of els) {
      const over = overflowPx(e);
      if (over > 2) {
        out.push({
          check: 'board-cut-off',
          severity: 'warning',
          message: `${e.id}'s words need about ${over}px more height than its box.`,
          selector: `[data-od-id="${e.id}"]`,
          ids: [e.id],
          fix: { op: 'update', id: e.id, rev: e.rev, fit: true },
        });
      }
    }

    // Arrows that cross elements or end on nothing.
    for (const a of els.filter((x) => x.type === 'arrow')) {
      const ends = [a.from, a.to];
      const missing = ends.filter((end) => typeof end === 'string' && !byId.has(end));
      if (missing.length) {
        out.push({ check: 'board-arrow-end', severity: 'error', message: `Arrow ${a.id} ends on ${missing.join(' and ')}, which ${missing.length === 1 ? 'is' : 'are'} not on the board.`, ids: [a.id], fix: { op: 'remove', id: a.id, rev: a.rev } });
        continue;
      }
      const route = routeArrow(board, a);
      if (route && route.crosses > 0) {
        out.push({
          check: 'board-arrow-crosses',
          severity: 'warning',
          message: `Arrow ${a.id} (${String(a.from)} → ${String(a.to)}) runs across ${route.crosses} other element${route.crosses === 1 ? '' : 's'}; move them apart or lay the group out as a flow.`,
          selector: `[data-od-id="${a.id}"]`,
          ids: [a.id],
          fix: { op: 'layout', ids: [a.from, a.to].filter((x) => typeof x === 'string'), layout: { kind: 'flow' } },
        });
      }
    }

    // Outside every section on a sectioned board.
    const sections = els.filter((e) => e.type === 'section');
    if (sections.length >= 2) {
      const loose = els.filter((e) => BOXED.has(e.type) && !sectionOf(board, e) && !(e.type === 'text' && elementFontPx(e) >= 28) && !(e.type === 'text' && typeof e.placeholder === 'string'));
      // Open-question groups and headings stand outside on purpose.
      const stray = loose.filter((e) => !(e.type === 'text' && /question|key|legend/i.test(String(e.text ?? ''))));
      if (stray.length && stray.length <= 30) {
        out.push({
          check: 'board-outside-sections',
          severity: 'info',
          message: `${stray.length} element${stray.length === 1 ? ' sits' : 's sit'} outside every section on page ${page.name}: ${stray.map((e) => e.id).join(', ')}.`,
          ids: stray.map((e) => e.id),
        });
      }
    }

    // Colour meanings: distinct fills on notes and shapes.
    const fills = new Set(els.filter((e) => (e.type === 'note' || e.type === 'shape') && typeof e.color === 'string' && e.color !== 'white' && e.color !== 'grey').map((e) => String(e.color)));
    const hasKey = els.some((e) => e.role === 'key' || (e.type === 'text' && /^(key|legend)\b/i.test(String(e.text ?? ''))));
    if (fills.size > 4 && !hasKey) {
      out.push({ check: 'board-colour-meanings', severity: 'warning', message: `Page ${page.name} uses ${fills.size} fill colours (${[...fills].join(', ')}) with no key; keep to four, or add a text starting "Key" that says what each means.`, ids: [] });
    }

    // Readable when fitted to the screen.
    const b = pageBounds(board, page.id);
    const scale = Math.min(1, (screen.w - 56) / Math.max(1, b.w + 96), (screen.h - 120) / Math.max(1, b.h + 96));
    const small = els.filter((e) => ['note', 'shape', 'text', 'section', 'table'].includes(e.type) && elementFontPx(e) * scale < 9);
    if (small.length) {
      out.push({
        check: 'board-small-at-fit',
        severity: 'info',
        message: `Fitted to a ${screen.w}×${screen.h} screen, page ${page.name} shows at ${Math.round(scale * 100)}%, so the words of ${small.length} element${small.length === 1 ? '' : 's'} read under 9px. Split the page, use pages, or tighten the layout.`,
        ids: small.slice(0, 20).map((e) => e.id),
      });
    }
  }
  return out;
}

export function formatBoardFindings(findings: BoardFinding[]): string {
  if (!findings.length) return 'Board checks: no overlaps, cut-off words, crossing arrows or unreadable text.';
  const lines = [`Board checks: ${findings.length} finding${findings.length === 1 ? '' : 's'}.`];
  for (const f of findings) lines.push(`- [${f.severity}] ${f.check}: ${f.message}${f.fix ? ` Fix: ${JSON.stringify(f.fix)}` : ''}`);
  return lines.join('\n');
}

export function isBoxed(el: BoardElementBase): boolean {
  return BOXED.has(el.type);
}

export { contains };
