import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { readExampleSource } from '../../content/exampleSource';
import { ContentIndex } from '../../content/contentIndex';
import { remixSourceExample } from '../../workspace/sourceRemix';
import { readArtifact } from '../../vendored/artifactCreate';

const BUNDLED = path.resolve(__dirname, '../../../../content/assets/open-design');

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
});
