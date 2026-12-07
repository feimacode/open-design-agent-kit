// Mermaid in (flowcharts and mind maps) and out (flowcharts, which Figma's
// FigJam diagram tool takes) for boards (openspec add-board-bridge). Mermaid
// has no positions, so imports ask the server to lay the shapes out.
import { pageElements, plain, type ExportResult, type ImportResult, type ImportedElement, type NotCarried } from './common';
import type { Board } from '../schema';

const NODE = /^([A-Za-z0-9_][\w-]*)\s*(\(\(\((.+?)\)\)\)|\(\((.+?)\)\)|\(\[(.+?)\]\)|\[\[(.+?)\]\]|\[\((.+?)\)\]|\[\/(.+?)\/\]|\[\\(.+?)\\\]|\{\{(.+?)\}\}|\{(.+?)\}|\((.+?)\)|\[(.+?)\]|>(.+?)\])?/;

function unquote(s: string): string {
  const t = s.trim();
  return (t.startsWith('"') && t.endsWith('"') ? t.slice(1, -1) : t).replace(/<br\s*\/?>/gi, '\n').replace(/#quot;/g, '"');
}

function nodeKind(m: RegExpExecArray): { kind: string; text?: string } {
  const [, , , dbl3, dbl, stadium, sub, cyl, para, para2, hex, rhombus, round, square, flag] = m;
  if (dbl3 ?? dbl) return { kind: 'ellipse', text: dbl3 ?? dbl };
  if (stadium) return { kind: 'pill', text: stadium };
  if (sub) return { kind: 'rect', text: sub };
  if (cyl) return { kind: 'database', text: cyl };
  if (para ?? para2) return { kind: 'parallelogram', text: para ?? para2 };
  if (hex) return { kind: 'hexagon', text: hex };
  if (rhombus) return { kind: 'diamond', text: rhombus };
  if (round) return { kind: 'rounded', text: round };
  if (square) return { kind: 'rect', text: square };
  if (flag) return { kind: 'rect', text: flag };
  return { kind: 'rounded' };
}

const EDGE = /\s*(<?-{2,3}>|<?={2,3}>|<?-\.+->|-{3}|={3}|-\.+-|--\s*[^->]+?\s*-->|-\.\s*[^.]+?\s*\.->|==\s*[^=>]+?\s*==>|~~~)\s*(\|([^|]*)\|)?\s*/;

export function mermaidToBoard(source: string): ImportResult {
  const lines = source.replace(/\r/g, '').split('\n').map((l) => l.replace(/%%.*$/, ''));
  const first = lines.find((l) => l.trim())?.trim() ?? '';
  if (/^mindmap\b/.test(first)) return mindmap(lines.slice(lines.indexOf(lines.find((l) => l.trim())!) + 1));
  const head = /^(flowchart|graph)\s+(TD|TB|BT|LR|RL)?/i.exec(first);
  if (!head) throw new Error('Only Mermaid flowcharts (flowchart / graph) and mind maps (mindmap) come in as boards.');
  const direction = /LR|RL/i.test(head[2] ?? '') ? 'right' : 'down';
  const notCarried: NotCarried[] = [];
  const nodes = new Map<string, ImportedElement>();
  const out: ImportedElement[] = [];
  const stack: string[] = [];
  let edgeN = 0;
  const node = (token: string): string | undefined => {
    const m = NODE.exec(token.trim());
    if (!m) return undefined;
    const id = m[1];
    const { kind, text } = nodeKind(m);
    const prior = nodes.get(id);
    if (prior) {
      if (text !== undefined) Object.assign(prior.element, { kind, text: unquote(text) });
      return id;
    }
    const item: ImportedElement = { ref: id, in: stack[stack.length - 1], element: { type: 'shape', kind, text: unquote(text ?? id) } };
    nodes.set(id, item);
    out.push(item);
    return id;
  };
  for (const raw of lines.slice(1)) {
    const line = raw.trim().replace(/;$/, '');
    if (!line) continue;
    const sub = /^subgraph\s+([\w-]+)?\s*(\[(.+)\])?\s*(.*)$/.exec(line);
    if (sub) {
      const id = sub[1] ?? `sub${out.length}`;
      out.push({ ref: id, in: stack[stack.length - 1], element: { type: 'section', text: unquote(sub[3] ?? sub[4] ?? id) } });
      stack.push(id);
      continue;
    }
    if (line === 'end') {
      stack.pop();
      continue;
    }
    if (/^(classDef|class|style|linkStyle|click|direction)\b/.test(line)) {
      notCarried.push({ reason: `${line.split(/\s/)[0]} lines (styling and clicks) aren't carried over` });
      continue;
    }
    // A chain: A --> B -->|label| C, with & for several at once.
    const parts: string[] = [];
    const edges: Array<{ text: string; label?: string }> = [];
    let rest = line;
    for (;;) {
      const m = EDGE.exec(rest);
      if (!m) {
        parts.push(rest);
        break;
      }
      parts.push(rest.slice(0, m.index));
      const op = m[1];
      const inline = /^(?:--|-\.|==)\s*(.+?)\s*(?:-->|\.->|==>)$/.exec(op);
      edges.push({ text: op, label: m[3] ?? inline?.[1] });
      rest = rest.slice(m.index + m[0].length);
    }
    const groups = parts.map((p) => p.split('&').map((t) => node(t)).filter((x): x is string => !!x));
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      const dashed = e.text.includes('.');
      const hidden = e.text === '~~~';
      const noHead = !e.text.includes('>');
      const both = e.text.startsWith('<');
      for (const from of groups[i] ?? [])
        for (const to of groups[i + 1] ?? []) {
          if (hidden) continue;
          out.push({ ref: `edge${++edgeN}`, element: { type: 'arrow', from, to, ...(e.label ? { label: unquote(e.label) } : {}), ...(dashed ? { dash: true } : {}), ...(both ? { head: 'both' } : noHead ? { head: 'none' } : {}) } });
        }
    }
  }
  if (out.some((e) => e.element.type === 'section')) notCarried.push({ reason: 'subgraphs became sections; the server laid out the whole chart once' });
  return { elements: out, notCarried, layout: { kind: 'flow', direction } };
}

function mindmap(lines: string[]): ImportResult {
  const out: ImportedElement[] = [];
  const stack: Array<{ indent: number; ref: string }> = [];
  let n = 0;
  for (const raw of lines) {
    if (!raw.trim()) continue;
    if (/^\s*::icon\(/.test(raw)) continue;
    const indent = raw.length - raw.trimStart().length;
    const m = NODE.exec(raw.trim());
    const text = m && m[2] ? nodeKind(m).text ?? raw.trim() : raw.trim();
    const kind = m && m[2] ? nodeKind(m).kind : 'rounded';
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    const ref = `mm${++n}`;
    out.push({ ref, element: { type: 'shape', kind: stack.length ? kind : 'ellipse', text: unquote(text) } });
    const parent = stack[stack.length - 1];
    if (parent) out.push({ ref: `${ref}-a`, element: { type: 'arrow', from: parent.ref, to: ref, head: 'none' } });
    stack.push({ indent, ref });
  }
  return { elements: out, notCarried: [], layout: { kind: 'tree', direction: 'right' } };
}

/** A Mermaid flowchart of one page: shapes and notes as nodes, sections as subgraphs, arrows as edges. */
export function boardToMermaid(board: Board, page?: string): ExportResult {
  const { els } = pageElements(board, page);
  const notCarried: NotCarried[] = [];
  const id = (x: string) => `n_${x.replace(/[^A-Za-z0-9_]/g, '_')}`;
  const q = (s: string) => `"${s.replace(/"/g, '#quot;').replace(/\n/g, '<br/>')}"`;
  const shape = (kind: string, text: string) => {
    switch (kind) {
      case 'diamond':
        return `{${q(text)}}`;
      case 'ellipse':
        return `((${q(text)}))`;
      case 'pill':
        return `([${q(text)}])`;
      case 'database':
        return `[(${q(text)})]`;
      case 'hexagon':
        return `{{${q(text)}}}`;
      case 'rounded':
        return `(${q(text)})`;
      default:
        return `[${q(text)}]`;
    }
  };
  const nodes = els.filter((e) => ['note', 'shape', 'text', 'link', 'sketch', 'image', 'table'].includes(e.type));
  const arrows = els.filter((e) => e.type === 'arrow' && typeof e.from === 'string' && typeof e.to === 'string');
  const linked = new Set(arrows.flatMap((a) => [a.from as string, a.to as string]));
  const lines = ['flowchart LR'];
  const write = (e: (typeof els)[number], indent: string) => {
    const words = plain(e.text ?? e.title ?? e.alt) || e.type;
    lines.push(`${indent}${id(e.id)}${shape(e.type === 'shape' ? String(e.kind ?? 'rounded') : 'rect', words)}`);
    if (!['note', 'shape', 'text'].includes(e.type)) notCarried.push({ id: e.id, reason: `${e.type} became a box with its title` });
  };
  const sections = els.filter((e) => e.type === 'section');
  for (const s of sections) {
    lines.push(`  subgraph ${id(s.id)}[${q(plain(s.text) || 'Section')}]`);
    for (const m of nodes.filter((n) => n.section === s.id)) write(m, '    ');
    lines.push('  end');
  }
  for (const n of nodes.filter((x) => !x.section || !sections.some((s) => s.id === x.section))) write(n, '  ');
  for (const a of arrows) {
    const op = a.dash ? (a.head === 'none' ? '-.-' : '-.->') : a.head === 'none' ? '---' : a.head === 'both' ? '<-->' : '-->';
    lines.push(`  ${id(a.from as string)} ${op}${typeof a.label === 'string' && a.label ? `|${q(plain(a.label))}|` : ''} ${id(a.to as string)}`);
  }
  const loose = nodes.filter((n) => !linked.has(n.id)).length;
  if (loose > 0 && arrows.length) notCarried.push({ reason: `${loose} element${loose === 1 ? '' : 's'} with no arrows are placed by the diagram tool, not where they were` });
  notCarried.push({ reason: 'positions, colours and sizes are chosen by the diagram tool' });
  return { content: `${lines.join('\n')}\n`, mime: 'text/plain', extension: 'mmd', notCarried };
}
