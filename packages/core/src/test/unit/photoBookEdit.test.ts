import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { renderPhotoBookArtifact } from '../../photobook/book';
import { applyBookEdits, editPhotoBook, parseBookEdit, type BookEdit } from '../../photobook/edit';
import { newPhotoSet, writePhotoSet, type PhotoRecord } from '../../photos/photoSet';
import { bookCommentsMessage, bookVerbEdit, bookVerbNote } from '../../photobook/bookVerbs';
import { bookPickerData } from '../../photobook/picker';
import { steerCommentMessage } from '../../generation/steeringVerbs';
import { applyCommentsMessage } from '../../preview/mcpApp/protocol';
import { readArtifactComments, writeArtifactComments } from '../../workspace/artifactComments';

function plan(): Record<string, unknown> {
  return {
    format: 'photobook-square-20',
    photoSet: 'trip',
    title: 'Trip',
    opening: { layout: 'title-page', slots: { title: 'Trip', subtitle: 'April' } },
    chapters: [
      { title: 'Tokyo', spreads: [
        { layout: 'grid-4', slots: { p1: 1, p2: 2, p3: 3, p4: 4 } },
        { layout: 'full-bleed-pair', slots: { left: 5, right: 6 } },
      ] },
      { title: 'Kyoto', spreads: [{ layout: 'full-bleed-pair', slots: { left: 7, right: 8 } }] },
    ],
    closing: { layout: 'closing-page', slots: { text: 'The end.' } },
  };
}

const edits = (...raw: unknown[]): BookEdit[] => raw.map((r, i) => parseBookEdit(r, i) as BookEdit);

describe('photo book edits (add-photo-book-steering)', () => {
  it('parses edits and names what is missing', () => {
    assert.match(String(parseBookEdit({ op: 'swap', spread: 1 }, 0)), /edit 1 \(swap\): needs spread, slot and photo/);
    assert.match(String(parseBookEdit({ op: 'nope' }, 2)), /edit 3: unknown op "nope"/);
    assert.match(String(parseBookEdit({ op: 'focus', spread: 1, slot: 'a', focus: [2, 0] }, 0)), /between 0 and 1/);
  });

  it('swaps, sets focus, moves (trading places) and changes layout carrying photos over', () => {
    const r = applyBookEdits(plan(), edits(
      { op: 'swap', spread: 1, slot: 'p1', photo: 12 },
      { op: 'focus', spread: 2, slot: 'left', focus: [0.2, 0.3] },
      { op: 'move', spread: 2, slot: 'right', toSpread: 3, toSlot: 'left' },
    ));
    assert.ok(!('errors' in r), JSON.stringify(r));
    if ('errors' in r) return;
    const ch = r.plan.chapters!;
    assert.strictEqual(ch[0].spreads![0].slots!.p1, 12);
    assert.deepStrictEqual(ch[0].spreads![1].slots!.left, { photo: 5, focus: [0.2, 0.3] });
    assert.strictEqual(ch[0].spreads![1].slots!.right, 7);
    assert.strictEqual(ch[1].spreads![0].slots!.left, 6);
    assert.deepStrictEqual(r.touched, [1, 2, 3]);
    assert.strictEqual((plan().chapters as Array<{ spreads: Array<{ slots: Record<string, unknown> }> }>)[0].spreads[0].slots.p1, 1, 'the input is not changed');
  });

  it('refuses a layout whose photo count differs, naming the spread and counts', () => {
    const r = applyBookEdits(plan(), edits({ op: 'layout', spread: 1, layout: 'full-bleed-pair' }));
    assert.ok('errors' in r);
    if ('errors' in r) assert.match(r.errors[0], /spread 1 holds 4 photos and full-bleed-pair takes 2/);
    const ok = applyBookEdits(plan(), edits({ op: 'layout', spread: 2, layout: 'framed-pair' }));
    assert.ok(!('errors' in ok));
    if (!('errors' in ok)) assert.deepStrictEqual(Object.values(ok.plan.chapters![0].spreads![1].slots!).sort(), [5, 6]);
  });

  it('names a missing spread or slot', () => {
    const r = applyBookEdits(plan(), edits({ op: 'swap', spread: 9, slot: 'p1', photo: 1 }, { op: 'swap', spread: 1, slot: 'zz', photo: 1 }));
    assert.ok('errors' in r);
    if ('errors' in r) {
      assert.match(r.errors[0], /no spread 9 \(the book has 3\)/);
      assert.match(r.errors[1], /spread 1 \(grid-4\) has no slot "zz"/);
    }
  });

  it('rewrites a chapter by title', () => {
    const r = applyBookEdits(plan(), edits({ op: 'spreads', chapter: 'kyoto', spreads: [{ layout: 'full-bleed-spread', slots: { photo: 7 } }, { layout: 'full-bleed-pair', slots: { left: 8, right: 9 } }] }));
    assert.ok(!('errors' in r));
    if (!('errors' in r)) {
      assert.strictEqual(r.plan.chapters![1].spreads!.length, 2);
      assert.deepStrictEqual(r.touched, [3, 4]);
    }
  });

  describe('on a rendered book', () => {
    let root: string;
    let entryPath: string;
    beforeEach(async () => {
      root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-book-edit-'));
      const set = newPhotoSet('trip', 'Trip');
      for (let n = 1; n <= 20; n++) set.photos.push({ n, file: `originals/${String(n).padStart(3, '0')}.jpg`, mime: 'image/jpeg', width: 4000, height: 3000, bytes: 1, sha256: String(n), name: `${n}.jpg`, dateSource: 'none', source: { kind: 'file', ref: `${n}.jpg` }, flags: [], addedAt: '' } as PhotoRecord);
      set.nextNumber = 21;
      await writePhotoSet(root, 'Open Design', set);
      const r = await renderPhotoBookArtifact({ workspaceRoot: root, outputDir: 'Open Design', plan: plan(), noBrowser: true });
      assert.ok(r.ok, r.errors?.join('\n'));
      entryPath = r.entryPath!;
    });
    afterEach(async () => {
      await fs.rm(root, { recursive: true, force: true });
    });
    const read = async () => JSON.parse(await fs.readFile(path.join(root, path.posix.dirname(entryPath), 'album.json'), 'utf8'));

    it('edits album.json, renders again and can undo', async () => {
      const r = await editPhotoBook({ workspaceRoot: root, outputDir: 'Open Design', entryPath, edits: [{ op: 'swap', spread: 1, slot: 'p1', photo: 15 }], noCheck: true });
      assert.ok(r.ok, r.errors.join('\n'));
      assert.deepStrictEqual(r.touched, [1]);
      assert.strictEqual(r.historyLeft, 1);
      assert.strictEqual((await read()).chapters[0].spreads[0].slots.p1, 15);
      assert.match(await fs.readFile(path.join(root, entryPath), 'utf8'), /data-od-photo="15"/);
      const again = await editPhotoBook({ workspaceRoot: root, outputDir: 'Open Design', entryPath, edits: [{ op: 'caption', spread: 1, slot: 'zz', text: 'x' }], noCheck: true });
      assert.ok(!again.ok);
      assert.strictEqual((await read()).chapters[0].spreads[0].slots.p1, 15, 'a failed edit changes nothing');
      const undone = await editPhotoBook({ workspaceRoot: root, outputDir: 'Open Design', entryPath, undo: 1, noCheck: true });
      assert.ok(undone.ok, undone.errors.join('\n'));
      assert.strictEqual(undone.undone, 1);
      assert.strictEqual(undone.historyLeft, 0);
      assert.deepStrictEqual(undone.touched, [1]);
      assert.strictEqual((await read()).chapters[0].spreads[0].slots.p1, 1);
      const nothing = await editPhotoBook({ workspaceRoot: root, outputDir: 'Open Design', entryPath, undo: 1, noCheck: true });
      assert.ok(!nothing.ok);
      assert.match(nothing.errors[0], /nothing to undo/);
    });

    it('resolves the comments an edit addresses', async () => {
      const now = new Date().toISOString();
      await writeArtifactComments(root, entryPath, [{ id: 'c-1', selector: 'img', htmlHint: '<img>', note: 'Swap', status: 'sent', createdAt: now, updatedAt: now, book: { spread: 1, slot: 'p1', photo: 1 }, bookVerb: 'swap', pick: { photo: 15 } }]);
      const r = await editPhotoBook({ workspaceRoot: root, outputDir: 'Open Design', entryPath, edits: [{ op: 'swap', spread: 1, slot: 'p1', photo: 15 }], resolvedCommentIds: ['c-1', 'c-9'], noCheck: true });
      assert.ok(r.ok, r.errors.join('\n'));
      assert.deepStrictEqual(r.resolved, ['c-1']);
      assert.deepStrictEqual(r.unknownComments, ['c-9']);
      assert.strictEqual((await readArtifactComments(root, entryPath))[0].status, 'resolved');
    });

    it('gives the pickers the set (unused photos first), spread layouts and chapters', async () => {
      const data = await bookPickerData({ workspaceRoot: root, outputDir: 'Open Design', entryPath });
      assert.ok(data);
      assert.strictEqual(data!.photos.length, 20);
      assert.strictEqual(data!.photos[0].n, 9, 'photos 1-8 are in the book, so 9 comes first');
      assert.ok(data!.photos.slice(0, 12).every((p) => !p.used));
      assert.ok(data!.photos[0].src.endsWith('009.jpg'), data!.photos[0].src);
      assert.deepStrictEqual(data!.chapters.map((c) => [c.title, c.spreads]), [['Tokyo', [1, 2]], ['Kyoto', [3]]]);
      assert.ok(data!.layouts.some((l) => l.id === 'grid-4' && l.photos === 4));
      assert.ok(data!.layouts.every((l) => l.photos >= 0));
    });

    it('refuses an edit that leaves the plan invalid, writing nothing', async () => {
      const r = await editPhotoBook({ workspaceRoot: root, outputDir: 'Open Design', entryPath, edits: [{ op: 'swap', spread: 1, slot: 'p1', photo: 99 }], noCheck: true });
      assert.ok(!r.ok);
      assert.match(r.errors.join('\n'), /no photo #99/);
      assert.strictEqual((await read()).chapters[0].spreads[0].slots.p1, 1);
      await assert.rejects(fs.readdir(path.join(root, path.posix.dirname(entryPath), '.album-history')));
    });
  });

  describe('book comments and verbs', () => {
    const swap = { id: 'c-1', note: 'Swap spread 3, slot p2, photo #7 for photo #22', book: { spread: 3, slot: 'p2', photo: 7 }, bookVerb: 'swap' as const, pick: { photo: 22 } };

    it('turns a picked verb into one exact edit, and leaves the rest to the agent', () => {
      assert.deepStrictEqual(bookVerbEdit('swap', swap.book, swap.pick), { op: 'swap', spread: 3, slot: 'p2', photo: 22 });
      assert.deepStrictEqual(bookVerbEdit('recrop', swap.book, { focus: [0.2, 0.8] }), { op: 'focus', spread: 3, slot: 'p2', focus: [0.2, 0.8] });
      assert.deepStrictEqual(bookVerbEdit('layout', { spread: 3 }, { layout: 'grid-4' }), { op: 'layout', spread: 3, layout: 'grid-4' });
      assert.strictEqual(bookVerbEdit('swap', swap.book, undefined), undefined);
      assert.strictEqual(bookVerbEdit('quieter', { spread: 3, chapter: 'Kyoto' }, undefined), undefined);
      assert.match(bookVerbNote('swap', swap.book, swap.pick), /Swap spread 3, slot p2, photo #7 for photo #22/);
      assert.match(bookVerbNote('move', swap.book, { chapter: 1 }, 'Kyoto'), /Move photo #7 to Kyoto/);
      assert.match(bookVerbNote('quieter', { spread: 3, chapter: 'Kyoto' }, undefined), /chapter "Kyoto" quieter/);
    });

    it('sends book comments to the book tool, never to HTML edits', () => {
      const one = steerCommentMessage('Open Design/trip/index.html', { ...swap, text: undefined, verb: undefined });
      assert.match(one, /edit_feima_design_photo_book/);
      assert.match(one, /"op":"swap","spread":3,"slot":"p2","photo":22/);
      assert.doesNotMatch(one, /prepare_feima_design_edit/);
      const all = bookCommentsMessage('Open Design/trip/index.html', [swap, { id: 'c-2', note: 'Too dark', book: { spread: 1 } }]);
      assert.match(all, /2 comments on the Feima Design photo book/);
      assert.match(all, /- c-2 \[spread 1\]: Too dark/);
      assert.match(all, /resolvedCommentIds/);
      assert.match(applyCommentsMessage('Open Design/trip/index.html', [swap]), /edit_feima_design_photo_book/);
      assert.doesNotMatch(applyCommentsMessage('Open Design/site/index.html', [{ id: 'c-3', note: 'Bigger' }]), /photo_book/);
    });
  });
});
