import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { readExampleSource } from '../../content/exampleSource';
import { ContentIndex } from '../../content/contentIndex';
import { remixSourceExample } from '../../workspace/sourceRemix';
import { readPhotoSet } from '../../photos/photoSet';
import { readArtifact } from '../../vendored/artifactCreate';

const BUNDLED = path.resolve(__dirname, '../../../../content/assets/open-design');

/** A JPEG's width and height, from its start-of-frame marker. */
async function imageSize(file: string): Promise<[number, number]> {
  const b = await fs.readFile(file);
  for (let i = 2; i < b.length; i += 2 + b.readUInt16BE(i + 2)) {
    if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
  }
  throw new Error(`no size in ${file}`);
}

describe('source-file examples (add-source-file-examples)', () => {
  it('reads od.source and keeps its paths inside the example folder', () => {
    assert.deepStrictEqual(readExampleSource('m', { source: { kind: 'menu', file: 'menu.json' } }).source, { kind: 'menu', file: 'examples/m/menu.json' });
    assert.deepStrictEqual(readExampleSource('b', { source: { kind: 'photo-book', file: 'album.json', photos: 'photos' } }).source, { kind: 'photo-book', file: 'examples/b/album.json', photos: 'examples/b/photos' });
    assert.strictEqual(readExampleSource('m', {}).source, undefined);
    for (const bad of [{ kind: 'menu', file: '../x/menu.json' }, { kind: 'menu', file: '/etc/passwd' }, { kind: 'poster', file: 'a.json' }, { kind: 'photo-book', file: 'album.json' }, { kind: 'photo-book', file: 'album.json', photos: '../p' }]) {
      const r = readExampleSource('m', { source: bad });
      assert.strictEqual(r.source, undefined, JSON.stringify(bad));
      assert.ok(r.warning);
    }
  });

  it('the bundled menu examples carry their source and a baked render', async () => {
    const index = new ContentIndex(BUNDLED);
    for (const id of ['menu-trattoria-trifold', 'menu-cafe-square', 'menu-wine-list']) {
      const skill = await index.getSkill(id);
      assert.ok(skill?.exampleSource, id);
      assert.strictEqual(skill.exampleSource.kind, 'menu');
      assert.ok(skill.exampleArtifactPath);
      // The baked render shows every item and price of its source.
      const menu = JSON.parse(await fs.readFile(path.join(BUNDLED, skill.exampleSource.file), 'utf8'));
      const html = await fs.readFile(path.join(BUNDLED, skill.exampleArtifactPath), 'utf8');
      for (const s of menu.sections.filter((x: { hidden?: boolean }) => !x.hidden))
        for (const it of s.items) assert.ok(html.includes(`data-od-menu-item="${it.id}"`), `${id}: ${it.name}`);
      assert.match(menu.footer.note, /fictional/i, `${id} says it is fictional`);
    }
  });

  it('remixing a menu example copies menu.json and its data file and registers a menu, not plain HTML', async () => {
    const ws = await fs.mkdtemp(path.join(os.tmpdir(), 'od-src-remix-'));
    const index = new ContentIndex(BUNDLED);
    const skill = (await index.getSkill('menu-cafe-square'))!;
    const r = await remixSourceExample({ workspaceRoot: ws, outputDir: '.open-design', assetsRoot: BUNDLED, skillId: skill.id, name: skill.name, source: skill.exampleSource!, noBrowser: true });
    assert.ok(r.ok, r.instructions);
    assert.match(r.instructions, /edit_feima_design_menu/);
    assert.doesNotMatch(r.instructions, /MODIFICATION/);
    const menu = JSON.parse(await fs.readFile(path.join(ws, r.sourcePath), 'utf8'));
    assert.strictEqual(menu.source.data, path.posix.join(path.posix.dirname(r.sourcePath), 'items.csv'));
    await fs.access(path.join(ws, menu.source.data));
    const art = await readArtifact({ workspaceRoot: ws, entryPath: r.entryPath! });
    const meta = art!.manifest!.metadata as Record<string, unknown>;
    assert.ok(meta.menu, 'registered with menu metadata');
    assert.strictEqual(meta.remixedFrom, skill.id);
    // A second remix doesn't overwrite the first.
    const again = await remixSourceExample({ workspaceRoot: ws, outputDir: '.open-design', assetsRoot: BUNDLED, skillId: skill.id, name: skill.name, source: skill.exampleSource!, noBrowser: true });
    assert.notStrictEqual(again.sourcePath, r.sourcePath);
  });

  it('remixing the photo book example imports its photos as a new set and registers a photo book', async function () {
    this.timeout(30_000);
    const ws = await fs.mkdtemp(path.join(os.tmpdir(), 'od-src-remix-'));
    const index = new ContentIndex(BUNDLED);
    const skill = (await index.getSkill('photo-book-travel'))!;
    assert.strictEqual(skill.exampleSource?.kind, 'photo-book');
    const remix = () =>
      remixSourceExample({ workspaceRoot: ws, outputDir: '.open-design', assetsRoot: BUNDLED, skillId: skill.id, name: skill.name, source: skill.exampleSource!, printHouse: (id) => index.getPrintHouse(id), noBrowser: true });
    const r = await remix();
    assert.ok(r.ok, r.instructions);
    assert.strictEqual(r.kind, 'photo-book');
    assert.match(r.instructions, /edit_feima_design_photo_book/);
    assert.doesNotMatch(r.instructions, /MODIFICATION/);

    // album.json names the new set, not the example's.
    const original = JSON.parse(await fs.readFile(path.join(BUNDLED, skill.exampleSource!.file), 'utf8'));
    const album = JSON.parse(await fs.readFile(path.join(ws, r.sourcePath), 'utf8'));
    assert.strictEqual(original.photoSet, 'photo-book-travel');
    assert.notStrictEqual(album.photoSet, original.photoSet);
    assert.deepStrictEqual(album.chapters, original.chapters);

    // Every photo is in the new set, numbered in file name order, so the plan's photo numbers still hold.
    const files = (await fs.readdir(path.join(BUNDLED, skill.exampleSource!.photos!))).sort();
    const set = (await readPhotoSet(ws, '.open-design', album.photoSet))!;
    assert.deepStrictEqual(set.photos.map((p) => p.n), files.map((_, i) => i + 1));
    for (const [i, f] of files.entries()) {
      const from = await imageSize(path.join(BUNDLED, skill.exampleSource!.photos!, f));
      assert.deepStrictEqual([set.photos[i].width, set.photos[i].height], from, f);
    }
    await assert.rejects(fs.access(path.join(ws, path.dirname(r.sourcePath), '.example-photos')), 'the staging copies are gone');

    const meta = (await readArtifact({ workspaceRoot: ws, entryPath: r.entryPath! }))!.manifest!.metadata as Record<string, unknown>;
    assert.strictEqual(meta.remixedFrom, skill.id);
    assert.strictEqual((meta.photoBook as { photoSet: string; pages: number }).photoSet, album.photoSet);
    assert.strictEqual((meta.photoBook as { pages: number }).pages, 24);
    assert.strictEqual(r.outputs.length, 2, 'the book and its cover');

    // A second remix gets its own folder and photo set.
    const again = await remix();
    assert.notStrictEqual(again.sourcePath, r.sourcePath);
    assert.notStrictEqual(JSON.parse(await fs.readFile(path.join(ws, again.sourcePath), 'utf8')).photoSet, album.photoSet);
  });

  it('the baked photo book is one self-contained file', async () => {
    const skill = (await new ContentIndex(BUNDLED).getSkill('photo-book-travel'))!;
    const html = await fs.readFile(path.join(BUNDLED, skill.exampleArtifactPath!), 'utf8');
    const srcs = [...html.matchAll(/<img src="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(srcs.length >= 20);
    for (const s of srcs) assert.match(s, /^data:image\/webp;base64,/);
    assert.doesNotMatch(html, /data-od-print-src=/);
  });
});
