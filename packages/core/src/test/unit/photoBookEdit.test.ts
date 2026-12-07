import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { renderPhotoBookArtifact } from '../../photobook/book';
import { applyBookEdits, editPhotoBook, parseBookEdit, type BookEdit } from '../../photobook/edit';
import { newPhotoSet, writePhotoSet, type PhotoRecord } from '../../photos/photoSet';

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

    it('refuses an edit that leaves the plan invalid, writing nothing', async () => {
      const r = await editPhotoBook({ workspaceRoot: root, outputDir: 'Open Design', entryPath, edits: [{ op: 'swap', spread: 1, slot: 'p1', photo: 99 }], noCheck: true });
      assert.ok(!r.ok);
      assert.match(r.errors.join('\n'), /no photo #99/);
      assert.strictEqual((await read()).chapters[0].spreads[0].slots.p1, 1);
      await assert.rejects(fs.readdir(path.join(root, path.posix.dirname(entryPath), '.album-history')));
    });
  });
});
