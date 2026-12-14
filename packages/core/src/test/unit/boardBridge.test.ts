import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  applyOps,
  boardToExcalidraw,
  boardToMermaid,
  boardToMiroSvg,
  boardToNeutral,
  boardToTldraw,
  emptyBoard,
  excalidrawToBoard,
  exportBoardTo,
  formatExportBoard,
  formatImportBoard,
  importBoard,
  mermaidToBoard,
  nearestFill,
  readBoard,
  svgToBoard,
  tldrawToBoard,
  updateBoard,
  type Board,
} from '../../board';

function sample(): Board {
  const r = applyOps(emptyBoard('Bridge sample'), {
    ops: [
      { op: 'add', key: 's', element: { type: 'section', text: 'Ideas' } },
      { op: 'add', key: 'a', element: { type: 'note', text: 'First idea', fill: 'yellow' }, in: '$s' },
      { op: 'add', key: 'b', element: { type: 'shape', shape: 'rect', text: 'Second idea', fill: 'blue' }, near: { id: '$a', side: 'right' } },
      { op: 'add', element: { type: 'arrow', from: '$a', to: '$b', label: 'leads to' } },
      { op: 'add', element: { type: 'text', text: 'A heading', size: 'l' } },
    ],
  });
  if (!r.ok) assert.fail(r.errors.join(' '));
  return r.board;
}

function texts(b: { elements: Array<{ element: Record<string, unknown> }> }): string[] {
  return b.elements.map((e) => String(e.element.text ?? '')).filter(Boolean).sort();
}

describe('board bridge mappers', () => {
  it('maps fills to the nearest pastel', () => {
    assert.strictEqual(nearestFill('#ffec99'), 'yellow');
    assert.strictEqual(nearestFill('#1971c2'), 'blue');
    assert.strictEqual(nearestFill('transparent'), undefined);
  });

  it('round-trips through Excalidraw', () => {
    const out = boardToExcalidraw(sample());
    const file = JSON.parse(out.content);
    assert.strictEqual(file.type, 'excalidraw');
    assert.ok(file.elements.some((e: { type: string }) => e.type === 'frame'));
    const back = excalidrawToBoard(out.content);
    for (const t of ['First idea', 'Second idea', 'A heading', 'Ideas']) assert.ok(texts(back).includes(t), t);
    const arrow = back.elements.find((e) => e.element.type === 'arrow');
    assert.ok(arrow && typeof arrow.element.from === 'string' && typeof arrow.element.to === 'string');
  });

  it('round-trips through tldraw at the 5.x schema', () => {
    const out = boardToTldraw(sample());
    const file = JSON.parse(out.content);
    assert.ok(file.schema && Array.isArray(file.records));
    const back = tldrawToBoard(out.content);
    for (const t of ['First idea', 'Second idea', 'A heading']) assert.ok(texts(back).includes(t), t);
    assert.ok(back.elements.some((e) => e.element.type === 'arrow'));
  });

  it('reads a Mermaid flowchart and mindmap and writes Mermaid back', () => {
    const flow = mermaidToBoard('flowchart LR\n  A[Sign up] --> B{Paid?}\n  B -->|yes| C(Dashboard)\n  B -.-> D[Trial]');
    assert.strictEqual(flow.elements.filter((e) => e.element.type === 'arrow').length, 3);
    assert.ok(flow.layout);
    const dashed = flow.elements.find((e) => e.element.type === 'arrow' && e.element.dash);
    assert.ok(dashed);
    const mind = mermaidToBoard('mindmap\n  root((Launch))\n    Press\n    Social\n      X\n');
    assert.ok(texts(mind).includes('Launch') && texts(mind).includes('X'));
    const m = boardToMermaid(sample());
    assert.match(m.content, /^flowchart/);
    assert.match(m.content, /First idea/);
  });

  it('writes Miro SVG and a neutral element list, and reads SVG back', () => {
    const svg = boardToMiroSvg(sample());
    assert.match(svg.content, /^<svg/);
    const back = svgToBoard(svg.content, 'miro');
    assert.ok(texts(back).includes('First idea'));
    const neutral = boardToNeutral(sample(), 'claude-whiteboard');
    assert.ok(neutral.elements.length >= 4);
  });
});

describe('board bridge tools', () => {
  let dir: string;
  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'board-bridge-'));
  });
  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('imports a file into a new board, re-imports in place, and exports with changes since import', async () => {
    const file = boardToExcalidraw(sample()).content;
    await fs.writeFile(path.join(dir, 'retro.excalidraw'), file);
    const first = await importBoard({ workspaceRoot: dir, outputDir: 'designs', from: 'excalidraw', path: 'retro.excalidraw' });
    assert.ok(first.ok, first.ok ? '' : first.error);
    if (!first.ok) return;
    assert.ok(first.created && first.added >= 4);
    assert.match(formatImportBoard(first), /Imported into a new board/);

    const again = await importBoard({ workspaceRoot: dir, outputDir: 'designs', from: 'excalidraw', path: 'retro.excalidraw', entryPath: first.entryPath });
    assert.ok(again.ok && !again.created && again.added === 0 && again.updated > 0, JSON.stringify(again));
    const read = await readBoard({ workspaceRoot: dir, entryPath: first.entryPath });
    if ('error' in read) assert.fail(read.error);
    assert.strictEqual(read.board.elements.length, first.added);
    assert.strictEqual(read.board.origin?.service, 'Excalidraw');

    const note = read.board.elements.find((e) => e.type === 'note')!;
    const upd = await updateBoard({ workspaceRoot: dir, outputDir: 'designs', entryPath: first.entryPath, ops: [{ op: 'update', id: note.id, rev: note.rev, set: { text: 'Edited idea' } }] });
    assert.ok(upd.ok, upd.ok ? "" : upd.errors.join(" "));
    const out = await exportBoardTo({ workspaceRoot: dir, entryPath: first.entryPath, to: 'excalidraw' });
    assert.ok(out.ok);
    if (!out.ok) return;
    assert.deepStrictEqual(out.changedSinceImport, [note.id]);
    const written = JSON.parse(await fs.readFile(path.join(dir, out.path), 'utf8'));
    assert.strictEqual(written.type, 'excalidraw');
    assert.match(formatExportBoard(out), /excalidraw\.com/);
  });

  it('imports content from a connector and gives agent steps on export', async () => {
    const r = await importBoard({ workspaceRoot: dir, outputDir: 'designs', from: 'figjam', content: 'flowchart TD\n  A[Start] --> B[End]' });
    assert.ok(r.ok);
    if (!r.ok) return;
    const out = await exportBoardTo({ workspaceRoot: dir, entryPath: r.entryPath, to: 'miro' });
    assert.ok(out.ok);
    const text = formatExportBoard(out);
    assert.match(text, /canvas_create_from_svg/);
    assert.match(text, /```svg/);
  });

  it('refuses paths outside the workspace and unknown services', async () => {
    const r = await importBoard({ workspaceRoot: dir, outputDir: 'designs', from: 'excalidraw', path: '../x.excalidraw' });
    assert.ok(!r.ok);
    const s = await importBoard({ workspaceRoot: dir, outputDir: 'designs', from: 'paint', content: 'x' });
    assert.ok(!s.ok);
  });
});
