import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as zlib from 'node:zlib';
import { readExampleSource } from '../../content/exampleSource';
import { ContentIndex } from '../../content/contentIndex';
import { resolveContentRoot } from '../../content/exampleHtml';
import { remixSourceExample } from '../../workspace/sourceRemix';
import { readPhotoSet } from '../../photos/photoSet';
import { readArtifact } from '../../vendored/artifactCreate';

const BUNDLED = path.resolve(__dirname, '../../../../content/assets/open-design');

/** A blank PNG, `width` by 200. */
function png(width: number): Buffer {
  const chunk = (type: string, data: Buffer): Buffer => {
    const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(zlib.crc32(body), body.length + 4);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(200, 4);
  ihdr[8] = 8; // bit depth; colour type 0 (grey)
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.alloc((width + 1) * 200))), chunk('IEND', Buffer.alloc(0))]);
}

/** A community catalog holding one photo book example, as awesome-open-design's photo-book-travel is laid out. */
async function photoBookCatalog(): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-src-catalog-'));
  const dir = path.join(root, 'examples', 'trip-book');
  await fs.mkdir(path.join(dir, 'photos'), { recursive: true });
  const write = (name: string, content: string | Buffer) => fs.writeFile(path.join(dir, name), content);
  await write('SKILL.md', '---\nname: trip-book\ndescription: A trip.\nod:\n  mode: prototype\n---\n\nA photo book.\n');
  await write('example.html', '<!doctype html><title>Our trip</title>');
  await write('open-design.json', JSON.stringify({ od: { source: { kind: 'photo-book', file: 'album.json', photos: 'photos' } } }));
  // Written out of name order: the set is numbered by file name.
  for (const n of [3, 1, 2]) await write(`photos/0${n}.png`, png(300 + n));
  const album = {
    format: 'photobook-square-8.5in',
    photoSet: 'trip-book',
    title: 'Our trip',
    opening: { layout: 'title-photo-page', slots: { photo: 1, title: 'Our trip' } },
    chapters: [{ title: 'Day one', spreads: [{ layout: 'framed-pair', slots: { left: 2, right: 3 } }] }],
    closing: { layout: 'closing-page', slots: { text: 'The end.' } },
  };
  await write('album.json', JSON.stringify(album));
  return root;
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

  it('remixing a photo book example from the community catalog imports its photos as a new set and registers a photo book', async function () {
    this.timeout(30_000);
    const ws = await fs.mkdtemp(path.join(os.tmpdir(), 'od-src-remix-'));
    const catalog = await photoBookCatalog();
    const index = new ContentIndex(BUNDLED, undefined, () => catalog);
    const skill = (await index.getSkill('trip-book'))!;
    assert.strictEqual(skill.source, 'community');
    assert.strictEqual(skill.exampleSource?.kind, 'photo-book');
    const remix = () =>
      remixSourceExample({ workspaceRoot: ws, outputDir: '.open-design', assetsRoot: resolveContentRoot(skill.source, { assetsRoot: BUNDLED, communityContentDir: catalog }), skillId: skill.id, name: skill.name, source: skill.exampleSource!, noBrowser: true });
    const r = await remix();
    assert.ok(r.ok, r.instructions);
    assert.strictEqual(r.kind, 'photo-book');
    assert.match(r.instructions, /edit_feima_design_photo_book/);
    assert.doesNotMatch(r.instructions, /MODIFICATION/);

    // album.json names the new set, not the example's.
    const album = JSON.parse(await fs.readFile(path.join(ws, r.sourcePath), 'utf8'));
    assert.strictEqual(album.photoSet, 'our-trip');

    // Numbered in file name order, so the plan's photo numbers still hold.
    const set = (await readPhotoSet(ws, '.open-design', album.photoSet))!;
    assert.deepStrictEqual(set.photos.map((p) => [p.n, p.width]), [[1, 301], [2, 302], [3, 303]]);
    await assert.rejects(fs.access(path.join(ws, path.dirname(r.sourcePath), '.example-photos')), 'the staging copies are gone');

    const meta = (await readArtifact({ workspaceRoot: ws, entryPath: r.entryPath! }))!.manifest!.metadata as Record<string, unknown>;
    assert.strictEqual(meta.remixedFrom, skill.id);
    const book = meta.photoBook as { photoSet: string; pages: number };
    assert.deepStrictEqual([book.photoSet, book.pages], ['our-trip', 4]);

    // A second remix gets its own folder and photo set.
    const again = await remix();
    assert.notStrictEqual(again.sourcePath, r.sourcePath);
    assert.strictEqual(JSON.parse(await fs.readFile(path.join(ws, again.sourcePath), 'utf8')).photoSet, 'our-trip-2');
  });
});
