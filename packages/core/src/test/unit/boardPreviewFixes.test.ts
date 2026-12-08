// Board preview fixes (openspec fix-board-comment-picking, polish-board-canvas,
// warn-board-unknown-fields): comment messages and anchors, notes for guessed
// field names, arrows clear of section titles, and link cards.
import * as assert from 'node:assert';
import {
  applyOps,
  boardAnchorLabel,
  boardCommentLine,
  boardCommentsMessage,
  emptyBoard,
  isBoardComment,
  rectOf,
  renderBoardHtml,
  routeArrow,
  SECTION_TITLE_BAND,
  unknownFieldNotes,
  type Board,
} from '../../board';
import { applyCommentsMessage } from '../../preview/mcpApp/protocol';
import { steerCommentMessage } from '../../generation/steeringVerbs';

function ok(result: ReturnType<typeof applyOps>): Board {
  if (!result.ok) assert.fail(result.errors.join(' '));
  return result.board;
}

describe('board comments', () => {
  const onNote = { id: 'c-1', note: 'Make this a question', board: { elementId: 'e3', type: 'note', page: 'p1', text: 'Users skip the tour' } };
  const atPoint = { id: 'c-2', note: 'Add a risks section here', board: { page: 'p1', x: 1200, y: 640 } };
  const whole = { id: 'c-3', note: 'Group these by theme', board: {} };

  it('labels where a comment is', () => {
    assert.strictEqual(boardAnchorLabel(onNote.board), 'Note “Users skip the tour”');
    assert.strictEqual(boardAnchorLabel(atPoint.board), 'A spot on the board');
    assert.strictEqual(boardAnchorLabel(whole.board), 'The whole board');
    assert.ok(isBoardComment(whole), 'an empty anchor still marks a board comment');
    assert.ok(!isBoardComment({}));
  });

  it('gives the agent element ids and points, and board ops instead of HTML edits', () => {
    assert.strictEqual(boardCommentLine(onNote), '- c-1 [note e3 "Users skip the tour"]: Make this a question');
    assert.strictEqual(boardCommentLine(atPoint), '- c-2 [point 1200,640 on page p1]: Add a risks section here');
    const msg = boardCommentsMessage('open-design/boards/ideas/index.html', [onNote, atPoint]);
    assert.match(msg, /update_feima_design_board/);
    assert.match(msg, /never by editing index\.html/);
    assert.match(msg, /resolvedCommentIds/);
    assert.doesNotMatch(msg, /re-register/);
  });

  it('every host sends the board message', () => {
    assert.match(applyCommentsMessage('b/index.html', [onNote]), /update_feima_design_board/);
    // The MCP App knows the page is a board even when a comment has no anchor (an older comment).
    assert.match(applyCommentsMessage('b/index.html', [{ id: 'c-9', note: 'x' }], true), /update_feima_design_board/);
    assert.match(steerCommentMessage('b/index.html', { ...onNote, verb: 'bolder' }), /update_feima_design_board/);
  });
});

describe('board field notes', () => {
  it('names the field an agent probably meant, and keeps what it wrote', () => {
    const r = applyOps(emptyBoard('x'), {
      ops: [
        { op: 'add', key: 's', element: { type: 'section', text: 'Problems' } },
        { op: 'add', element: { type: 'note', text: 'Slow sign-up', fill: 'pink', parent: '$s' } },
      ],
    });
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.ok(r.notes.some((n) => /no fill/.test(n) && /Did you mean color/.test(n)), r.notes.join('\n'));
    assert.ok(r.notes.some((n) => /no parent/.test(n) && /section/.test(n) && /in: sectionId/.test(n)), r.notes.join('\n'));
    assert.strictEqual(r.board.elements[1].fill, 'pink', 'the field is kept as written');
  });

  it('says nothing for the right fields, and checks update sets too', () => {
    const b = ok(applyOps(emptyBoard('x'), { ops: [{ op: 'add', element: { type: 'note', text: 'a', color: 'pink' } }, { op: 'add', element: { type: 'arrow', from: [0, 0], to: [100, 0], label: 'fixes' } }] }));
    const note = b.elements[0];
    const r = applyOps(b, { ops: [{ op: 'update', id: note.id, rev: note.rev, set: { background: 'blue' } }] });
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.deepStrictEqual(
      r.notes.filter((n) => /Did you mean/.test(n)).map((n) => n.replace(/^ops\[\d+\]: /, '')),
      ['a note has no background; it was kept but nothing reads it. Did you mean color?'],
    );
    assert.deepStrictEqual(unknownFieldNotes({ label: 'fixes' }, 'arrow', 'x'), [], 'an arrow takes label');
    assert.deepStrictEqual(unknownFieldNotes({ url: 'https://a.b' }, 'link', 'x').length, 1);
  });
});

describe('board arrows and link cards', () => {
  it('keeps an arrow between two sections out of their title bands', () => {
    const b = ok(
      applyOps(emptyBoard('x'), {
        ops: [
          { op: 'add', key: 's1', element: { type: 'section', text: 'Problems', x: 0, y: 0, w: 640, h: 400 } },
          { op: 'add', key: 's2', element: { type: 'section', text: 'Ideas', x: 700, y: 0, w: 640, h: 400 } },
          { op: 'add', key: 'a', element: { type: 'note', text: 'Sign-up takes too long', x: 24, y: 48 } },
          { op: 'add', key: 'm', element: { type: 'note', text: 'Users skip the tour', x: 232, y: 48 } },
          { op: 'add', key: 'b', element: { type: 'note', text: 'One-tap sign in', x: 724, y: 48 } },
          { op: 'add', element: { type: 'arrow', from: '$a', to: '$b', label: 'fixes' } },
        ],
      }),
    );
    const arrow = b.elements.find((e) => e.type === 'arrow')!;
    const route = routeArrow(b, arrow)!;
    assert.ok(route);
    const bands = b.elements.filter((e) => e.type === 'section').map((s) => ({ ...rectOf(s)!, h: SECTION_TITLE_BAND }));
    for (let i = 0; i < route.points.length - 1; i++) {
      const p = route.points[i];
      const q = route.points[i + 1];
      for (const r of bands) {
        const minX = Math.min(p.x, q.x);
        const maxX = Math.max(p.x, q.x);
        const minY = Math.min(p.y, q.y);
        const maxY = Math.max(p.y, q.y);
        const crosses = maxX > r.x && minX < r.x + r.w && maxY > r.y && minY < r.y + r.h;
        assert.ok(!crosses, `leg ${JSON.stringify(p)} → ${JSON.stringify(q)} runs through a title band ${JSON.stringify(r)}`);
      }
    }
  });

  it('shows a web link with its site and no empty picture box', () => {
    const b = ok(applyOps(emptyBoard('x'), { ops: [{ op: 'add', element: { type: 'link', href: 'https://www.example.com/research', title: 'Research notes' } }, { op: 'add', element: { type: 'link', href: 'https://example.org/a' } }] }));
    const html = renderBoardHtml(b);
    assert.match(html, /<strong>Research notes<\/strong><small>example\.com<\/small>/);
    assert.match(html, /<strong>example\.org<\/strong>/, 'no title: the host name');
    assert.doesNotMatch(html, /od-link-blank/);
  });
});
