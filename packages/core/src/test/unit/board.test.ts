import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  applyOps,
  boardContext,
  boardFindings,
  boardMarkdown,
  boardSvg,
  createBoard,
  emptyBoard,
  getBoardContext,
  intersects,
  readBoard,
  rectOf,
  renderBoardHtml,
  routeArrow,
  updateBoard,
  validateBoard,
  type Board,
} from '../../board';

function ok(result: ReturnType<typeof applyOps>): Board {
  if (!result.ok) assert.fail(result.errors.join(' '));
  return result.board;
}

describe('board ops', () => {
  it('adds notes with server-side size and ids, and $key refs resolve in the same batch', () => {
    const b = ok(
      applyOps(emptyBoard('Ideas'), {
        ops: [
          { op: 'add', key: 'a', element: { type: 'note', text: 'First idea' } },
          { op: 'add', key: 'b', element: { type: 'note', text: 'Second idea' }, near: { id: '$a', side: 'right' } },
          { op: 'add', element: { type: 'arrow', from: '$a', to: '$b' } },
        ],
      }),
    );
    assert.strictEqual(b.elements.length, 3);
    const [a, n2] = b.elements;
    assert.ok((a.w ?? 0) > 0 && (a.h ?? 0) > 0);
    assert.ok((n2.x ?? 0) > (a.x ?? 0), 'placed to the right');
    assert.strictEqual(b.elements[2].from, a.id);
    assert.strictEqual(b.version, 2, 'one version per batch');
  });

  it('refuses the whole batch when one rev is stale, and returns the current element', () => {
    const b1 = ok(applyOps(emptyBoard('x'), { ops: [{ op: 'add', element: { type: 'note', text: 'A' } }, { op: 'add', element: { type: 'note', text: 'B' } }] }));
    const [a, bEl] = b1.elements;
    const b2 = ok(applyOps(b1, { ops: [{ op: 'update', id: a.id, rev: a.rev, set: { text: 'A2' } }], by: 'Dana' }));
    const res = applyOps(b2, {
      ops: [
        { op: 'update', id: bEl.id, rev: bEl.rev, set: { text: 'B2' } },
        { op: 'update', id: a.id, rev: a.rev, set: { text: 'A3' } },
      ],
    });
    assert.strictEqual(res.ok, false);
    if (res.ok) return;
    assert.strictEqual(res.stale.length, 1);
    assert.strictEqual(res.stale[0].id, a.id);
    assert.strictEqual(b2.elements.find((e) => e.id === bEl.id)?.text, 'B', 'original untouched');
  });

  it('removing an element removes arrows attached to it', () => {
    const b = ok(
      applyOps(emptyBoard('x'), {
        ops: [
          { op: 'add', key: 'a', element: { type: 'shape', text: 'A' } },
          { op: 'add', key: 'b', element: { type: 'shape', text: 'B' }, near: { id: '$a', side: 'right' } },
          { op: 'add', element: { type: 'arrow', from: '$a', to: '$b' } },
        ],
      }),
    );
    const a = b.elements[0];
    const after = ok(applyOps(b, { ops: [{ op: 'remove', id: a.id, rev: a.rev }] }));
    assert.strictEqual(after.elements.filter((e) => e.type === 'arrow').length, 0);
    assert.strictEqual(after.elements.length, 1);
  });

  it('grid layout in a section leaves no overlaps and the section fits its members', () => {
    const ops: unknown[] = [{ op: 'add', key: 's', element: { type: 'section', title: 'Ideas' } }];
    for (let i = 0; i < 12; i++) ops.push({ op: 'add', element: { type: 'note', text: `Idea number ${i} with a few more words` }, in: '$s' });
    ops.push({ op: 'layout', id: '$s', layout: { kind: 'grid', columns: 4 } });
    const b = ok(applyOps(emptyBoard('x'), { ops }));
    const notes = b.elements.filter((e) => e.type === 'note');
    for (let i = 0; i < notes.length; i++)
      for (let j = i + 1; j < notes.length; j++) assert.ok(!intersects(rectOf(notes[i])!, rectOf(notes[j])!), `${notes[i].id} overlaps ${notes[j].id}`);
    const findings = boardFindings(b);
    assert.deepStrictEqual(findings.filter((f) => f.check === 'board-overlap' || f.check === 'board-outside-sections'), []);
  });

  it('refuses unknown element types and bad ids with a reason', () => {
    const res = applyOps(emptyBoard('x'), { ops: [{ op: 'add', element: { type: 'widget' } }, { op: 'update', id: 'nope', set: {} }] });
    assert.strictEqual(res.ok, false);
    if (!res.ok) assert.ok(res.errors.length >= 1);
  });

  it('a claim is recorded and released', () => {
    const b = ok(applyOps(emptyBoard('x'), { ops: [{ op: 'add', element: { type: 'note', text: 'A' } }], claim: { label: 'sorting', region: { x: 0, y: 0, w: 800, h: 600 } } }));
    assert.strictEqual(b.claims?.length, 1);
    const r = ok(applyOps(b, { ops: [], release: true }));
    assert.strictEqual(r.claims?.length ?? 0, 0);
  });
});

describe('board geometry', () => {
  it('routes an arrow between facing sides', () => {
    const b = ok(
      applyOps(emptyBoard('x'), {
        ops: [
          { op: 'add', key: 'a', element: { type: 'shape', text: 'A', x: 0, y: 0 } },
          { op: 'add', key: 'b', element: { type: 'shape', text: 'B', x: 600, y: 0 } },
        ],
      }),
    );
    const b2 = ok(applyOps(b, { ops: [{ op: 'add', element: { type: 'arrow', from: b.elements[0].id, to: b.elements[1].id } }] }));
    const route = routeArrow(b2, b2.elements[2]);
    assert.ok(route);
    assert.strictEqual(route!.fromSide, 'right');
    assert.strictEqual(route!.toSide, 'left');
  });
});

describe('board render and outline', () => {
  function bigBoard(n: number): Board {
    const ops: unknown[] = [];
    for (let s = 0; s < 8; s++) {
      ops.push({ op: 'add', key: `s${s}`, element: { type: 'section', title: `Theme ${s}` } });
      for (let i = 0; i < n / 8; i++) ops.push({ op: 'add', element: { type: 'note', text: `Sticky ${s}.${i}: a short thought about the onboarding flow` }, in: `$s${s}` });
      ops.push({ op: 'layout', id: `$s${s}`, layout: { kind: 'grid' } });
    }
    return ok(applyOps(emptyBoard('Big'), { ops }));
  }

  it('keeps the outline under 8000 characters for a 400-element board', () => {
    const b = bigBoard(400);
    assert.ok(b.elements.length >= 400);
    const text = boardContext({ board: b, entryPath: 'boards/big/index.html', detail: 'outline' });
    assert.ok(text.length < 8000, `outline is ${text.length} chars`);
  });

  it('renders HTML with element ids and escapes text', () => {
    const b = ok(applyOps(emptyBoard('x'), { ops: [{ op: 'add', element: { type: 'note', text: '<script>alert(1)</script>' } }] }));
    const html = renderBoardHtml(b);
    assert.ok(html.includes('data-od-id="'));
    assert.ok(!html.includes('<script>alert(1)</script>'));
  });

  it('writes Markdown in reading order, sections as headings', () => {
    const b = ok(
      applyOps(emptyBoard('Retro'), {
        ops: [
          { op: 'add', key: 'w', element: { type: 'section', title: 'Went well', x: 0, y: 0 } },
          { op: 'add', key: 'n', element: { type: 'section', title: 'Next time', x: 900, y: 0 } },
          { op: 'add', element: { type: 'note', text: 'Shipped on time' }, in: '$w' },
          { op: 'add', element: { type: 'note', text: 'Write tests first' }, in: '$n' },
        ],
      }),
    );
    const md = boardMarkdown(b);
    assert.ok(md.indexOf('Went well') < md.indexOf('Next time'));
    assert.ok(md.indexOf('Shipped on time') < md.indexOf('Write tests first'));
    assert.ok(boardSvg(b).startsWith('<svg'));
  });

  it('validates a board read from disk', () => {
    assert.strictEqual(validateBoard({}).ok, false);
    assert.strictEqual(validateBoard(emptyBoard('ok')).ok, true);
  });
});

describe('board store', () => {
  let root: string;
  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-board-'));
  });
  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it('creates, updates and reads a board in its own folder', async () => {
    const created = await createBoard({ workspaceRoot: root, outputDir: 'open-design', title: 'Launch ideas', ops: [{ op: 'add', element: { type: 'note', text: 'Hello' } }] });
    assert.ok(created.ok);
    if (!created.ok) return;
    assert.strictEqual(created.entryPath, 'open-design/boards/launch-ideas/index.html');
    const json = JSON.parse(await fs.readFile(path.join(root, 'open-design/boards/launch-ideas/board.json'), 'utf8'));
    assert.strictEqual(json.title, 'Launch ideas');
    const note = created.board.elements[0];
    const updated = await updateBoard({ workspaceRoot: root, outputDir: 'open-design', entryPath: created.entryPath, ops: [{ op: 'update', id: note.id, rev: note.rev, set: { text: 'Hello again' } }] });
    assert.ok(updated.ok);
    const read = await readBoard({ workspaceRoot: root, entryPath: 'open-design/boards/launch-ideas' });
    assert.ok(!('error' in read));
    if ('error' in read) return;
    assert.strictEqual(read.board.elements[0].text, 'Hello again');
    const html = await fs.readFile(path.join(root, created.entryPath), 'utf8');
    assert.ok(html.includes('Hello again'));
    const ctx = await getBoardContext({ workspaceRoot: root, entryPath: created.entryPath });
    assert.ok(ctx.includes('Hello again'));
  });

  it('serialises concurrent updates so neither is lost', async () => {
    const created = await createBoard({ workspaceRoot: root, outputDir: 'open-design', title: 'Race' });
    assert.ok(created.ok);
    if (!created.ok) return;
    await Promise.all(
      Array.from({ length: 5 }, (_, i) => updateBoard({ workspaceRoot: root, outputDir: 'open-design', entryPath: created.entryPath, ops: [{ op: 'add', element: { type: 'note', text: `n${i}` } }] })),
    );
    const read = await readBoard({ workspaceRoot: root, entryPath: created.entryPath });
    if ('error' in read) assert.fail(read.error);
    assert.strictEqual(read.board.elements.length, 5);
    assert.strictEqual(read.board.version, created.board.version + 5);
  });
});
