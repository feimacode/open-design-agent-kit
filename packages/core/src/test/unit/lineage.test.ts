import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { ContentIndex } from '../../content/contentIndex';
import { exportArtifact, exportCredit, formatExportResult } from '../../export/exportArtifact';
import { exportCollectionPrototype } from '../../export/collectionPrototype';
import { BADGE_HTML, injectBadge, injectCreditTags } from '../../export/shareDecorations';
import { adaptArtifact } from '../../generation/adaptInstructions';
import { importClaudeArtifact } from '../../import/claudeArtifact';
import { readArtifact, writeArtifactManifest } from '../../vendored/artifactCreate';
import {
  creditLine,
  lineageForRemixOf,
  lineageFromHtml,
  readLineage,
  remixCreditNote,
  remixMetadata,
  resolveLineage,
  type LineageEntry,
  type RemixSource,
} from '../../workspace/lineage';

const GIG: LineageEntry = { id: 'od:image:gallery-poster-gig-night', title: 'Gig night', licence: 'MIT' };
const MARKET: RemixSource = { id: 'community:night-market', title: 'Night Market', creator: { githubId: 42, login: 'ana' }, licence: 'CC-BY-4.0', lineage: [GIG] };
const PAGE_URL = 'https://gallery.example/examples/night-market/';
const lookup = async (id: string) => [MARKET, GIG as RemixSource].find((s) => s.id === id);
const liveLookup = async (id: string) => {
  const s = await lookup(id);
  return s?.id === MARKET.id ? { ...s, url: PAGE_URL } : s;
};

const ENTRY = '.open-design/market/market.html';
const PAGE = '<!doctype html><html><head><title>Market</title></head><body><h1>Market</h1></body></html>';

async function workspace(metadata: Record<string, unknown> | undefined, entries: string[] = [ENTRY], extra: Record<string, unknown> = {}): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-lineage-'));
  for (const [i, entryPath] of entries.entries()) {
    await fs.mkdir(path.dirname(path.join(root, entryPath)), { recursive: true });
    await fs.writeFile(path.join(root, entryPath), PAGE);
    await writeArtifactManifest({
      workspaceRoot: root,
      entryPath,
      artifactManifest: { kind: 'html', renderer: 'html', exports: ['html', 'png', 'pdf'], title: 'Market', ...extra, ...(i === 0 && metadata ? { metadata } : {}) },
    });
  }
  return root;
}

const metadataOf = async (root: string, entryPath = ENTRY) => (await readArtifact({ workspaceRoot: root, entryPath }))!.manifest!.metadata as Record<string, unknown> | undefined;
/** What a reader sees: tags dropped, entities read. */
const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

describe('credit chain', () => {
  it('a remix of a remix lists the first design, then the one it was made from', () => {
    const { lineage, remixedFrom } = remixMetadata(MARKET.id, MARKET) as { lineage: LineageEntry[]; remixedFrom: string };
    assert.strictEqual(remixedFrom, 'community:night-market');
    assert.deepStrictEqual(lineage.map((e) => e.id), [GIG.id, MARKET.id]);
    assert.deepStrictEqual(lineage[1].creator, { githubId: 42, login: 'ana' });
    assert.ok(!('lineage' in lineage[1]));
  });

  it('keeps the first design and the most recent 19', () => {
    const lineage = Array.from({ length: 24 }, (_, i) => ({ id: `community:d${i}`, title: `D${i}` }));
    const chain = lineageForRemixOf({ id: 'community:last', title: 'Last', lineage });
    assert.strictEqual(chain.length, 20);
    assert.strictEqual(chain[0].id, 'community:d0');
    assert.strictEqual(chain[1].id, 'community:d6');
    assert.strictEqual(chain[19].id, 'community:last');
  });

  it('leaves out malformed entries, and creators that are not GitHub usernames', () => {
    const chain = readLineage({
      lineage: ['x', { id: '../../etc', title: 'No' }, { id: 'community:a' }, { id: 'community:b', title: 'B\n\u202e  line', creator: { login: 'not a login', githubId: 1 }, url: 'javascript:alert(1)' }],
    });
    assert.deepStrictEqual(chain, [{ id: 'community:b', title: 'B line' }]);
    assert.deepStrictEqual(readLineage(undefined), []);
  });

  it('reads a manifest with only remixedFrom as a chain of one from the catalogue', async () => {
    assert.deepStrictEqual(await resolveLineage({ remixedFrom: GIG.id }, lookup), [GIG]);
    assert.deepStrictEqual(await resolveLineage({ remixedFrom: 'od:image:gone' }, lookup), []);
    assert.deepStrictEqual(await resolveLineage({ remixedFrom: GIG.id }), []);
  });

  it('takes page addresses from the catalogue, never from the record', async () => {
    const stored = { lineage: [{ ...MARKET, url: 'https://evil.example/' }] };
    assert.strictEqual((await resolveLineage(stored, lookup))[0].url, undefined);
    assert.strictEqual((await resolveLineage(stored, liveLookup))[0].url, PAGE_URL);
  });

  it('survives a rewrite that names no chain, and goes only when asked', async () => {
    const root = await workspace(remixMetadata(MARKET.id, MARKET));
    const again = { kind: 'html', renderer: 'html', exports: ['html'], title: 'Edited' };
    await writeArtifactManifest({ workspaceRoot: root, entryPath: ENTRY, artifactManifest: again });
    assert.deepStrictEqual(readLineage(await metadataOf(root)).map((e) => e.id), [GIG.id, MARKET.id]);
    // A remix of another design over the same file has that design's chain, not the old one.
    await writeArtifactManifest({ workspaceRoot: root, entryPath: ENTRY, artifactManifest: { ...again, metadata: remixMetadata(GIG.id, GIG) } });
    assert.deepStrictEqual(readLineage(await metadataOf(root)), [GIG]);
    await writeArtifactManifest({ workspaceRoot: root, entryPath: ENTRY, artifactManifest: { ...again, metadata: await metadataOf(root) }, dropCredit: true });
    assert.deepStrictEqual(await metadataOf(root), {});
    await writeArtifactManifest({ workspaceRoot: root, entryPath: ENTRY, artifactManifest: again });
    assert.deepStrictEqual(readLineage(await metadataOf(root)), []);
  });

  it('an adaptation of a remix names its master, so it can carry the credit', async () => {
    const args = async (metadata: Record<string, unknown> | undefined) => {
      const result = await adaptArtifact({ workspaceRoot: await workspace(metadata), outputDir: '.open-design', entryPath: ENTRY, formats: ['a2'] });
      assert.ok(result.ok && result.mode === 'new-file');
      return result.adaptations[0].registerArgs!;
    };
    assert.strictEqual((await args(remixMetadata(MARKET.id, MARKET))).basedOn, ENTRY);
    assert.ok(!('basedOn' in (await args(undefined))));
  });

  it('every bundled remixable example has a readable title and a licence, and a page only while the gallery is live', async () => {
    const bundled = path.resolve(__dirname, '../../../../content/assets/open-design');
    const index = new ContentIndex(bundled);
    const poster = await index.getRemixSource('gallery-poster-gig-night');
    assert.ok(poster);
    assert.match(poster.id, /^od:[^:]+:gallery-poster-gig-night$/);
    assert.doesNotMatch(poster.title, /-/);
    assert.strictEqual(poster.creator, undefined);
    for (const s of await index.listSkills(undefined, undefined, undefined, true)) {
      const source = await index.getRemixSource(s.id);
      assert.strictEqual(source?.id, s.id);
      assert.strictEqual(lineageForRemixOf(source!).length, 1, s.id);
    }
    assert.strictEqual(await index.getRemixSource('od:prototype:landing-page-nope'), undefined);

    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-live-'));
    const dir = path.join(root, 'examples', 'magazine-poster');
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, 'SKILL.md'), '---\nname: magazine-poster\ndescription: A poster\nod:\n  mode: image\n---\nBody');
    await fs.writeFile(path.join(dir, 'example.html'), PAGE);
    await fs.writeFile(path.join(dir, 'open-design.json'), JSON.stringify({ license: 'MIT' }));
    for (const live of [true, false]) {
      await fs.writeFile(path.join(root, 'gallery-site.json'), JSON.stringify({ url: 'https://gallery.example/', live }));
      assert.deepStrictEqual(await new ContentIndex(root).getRemixSource('magazine-poster'), {
        id: 'od:image:magazine-poster',
        title: 'Magazine poster',
        licence: 'MIT',
        ...(live ? { url: 'https://gallery.example/examples/magazine-poster/' } : {}),
      });
    }
  });
});

describe('credit in a shared page', () => {
  it('names every ancestor in the head with the badge off', async () => {
    const root = await workspace(remixMetadata(MARKET.id, MARKET));
    const result = await exportArtifact({ workspaceRoot: root, entryPath: ENTRY, format: 'standalone' });
    assert.ok(result.ok && 'output' in result);
    const html = await fs.readFile(path.join(root, result.output), 'utf8');
    const head = html.slice(0, html.indexOf('</head>'));
    assert.strictEqual(head.match(/<meta name="feima:remixed-from"/g)?.length, 2);
    assert.match(head, /Remixed from:\n {2}Gig night \(MIT\)\n {2}Night Market by @ana \(CC BY 4\.0\)\n-->/);
    assert.doesNotMatch(html, /data-od-badge/);
    assert.match(formatExportResult(result), /Credit: Based on Night Market by @ana \(CC BY 4\.0\)\. It is in the page's head\. The licence asks for credit a reader can find/);
  });

  it('keeps markup in a title as text, in the head and the badge', () => {
    const chain: LineageEntry[] = [{ id: 'community:x', title: '--><script>alert("1")</script>', creator: { login: 'ana' } }];
    const html = injectBadge(injectCreditTags(PAGE, chain), chain);
    assert.doesNotMatch(html, /<script/);
    assert.strictEqual(html.match(/-->/g)?.length, 1);
    assert.deepStrictEqual(lineageFromHtml(html), chain);
  });

  it('a new export replaces credit from an earlier one', () => {
    const chain = lineageForRemixOf(MARKET);
    assert.strictEqual(injectCreditTags(injectCreditTags(PAGE, chain), chain), injectCreditTags(PAGE, chain));
    assert.strictEqual(injectCreditTags(PAGE, []), PAGE);
  });

  it('the badge names the nearest source and opens its page with ref=share', async () => {
    const root = await workspace(remixMetadata(MARKET.id, MARKET));
    const result = await exportArtifact({ workspaceRoot: root, entryPath: ENTRY, format: 'site', badge: true, remixSource: liveLookup });
    assert.ok(result.ok && 'output' in result);
    const html = await fs.readFile(path.join(root, result.output, 'index.html'), 'utf8');
    const badge = html.slice(html.indexOf('<aside data-od-badge'));
    assert.match(text(badge), /^Remix of Night Market by @ana · Made with Feima Design×/);
    assert.ok(badge.includes(`href="${PAGE_URL}?ref=share"`));
    assert.match(formatExportResult(result), /"Remix of Night Market … Made with Feima Design"/);
  });

  it('links to the project while there is no gallery page, names no creator for a kit example, and cuts a long title', () => {
    const badge = injectBadge('', [{ ...GIG, title: 'A'.repeat(80) }]);
    assert.strictEqual(text(badge), `Remix of ${'A'.repeat(59)}… · Made with Feima Design×`);
    assert.ok(!badge.includes('?ref=share'));
    assert.strictEqual(badge.match(/href="https:\/\/github\.com\/feimacode\/open-design-agent-kit\?ref=badge"/g)?.length, 2);
  });

  it('a design made from scratch keeps the old badge and an unchanged head', async () => {
    const root = await workspace(undefined);
    const result = await exportArtifact({ workspaceRoot: root, entryPath: ENTRY, format: 'site', badge: true, remixSource: liveLookup });
    assert.ok(result.ok && 'output' in result);
    const html = await fs.readFile(path.join(root, result.output, 'index.html'), 'utf8');
    assert.ok(html.includes(BADGE_HTML));
    assert.doesNotMatch(html, /feima:remixed-from/);
    assert.doesNotMatch(formatExportResult(result), /Credit/);
  });

  it('every page of a flow with one remixed screen carries the credit', async () => {
    const root = await workspace(remixMetadata(MARKET.id, MARKET), [ENTRY, '.open-design/market/stalls.html'], { collectionId: 'market', collectionName: 'Market' });
    const result = await exportArtifact({ workspaceRoot: root, entryPath: ENTRY, format: 'site', badge: true });
    assert.ok(result.ok && 'output' in result, JSON.stringify(result));
    for (const page of ['market.html', 'stalls.html', 'index.html']) {
      assert.match(await fs.readFile(path.join(root, result.output, page), 'utf8'), /data-creator="ana"/, page);
    }
    const proto = await exportCollectionPrototype(root, '.open-design', 'market');
    assert.ok(proto.ok);
    assert.strictEqual(lineageFromHtml(await fs.readFile(path.join(root, proto.output), 'utf8')).length, 2);
  });

  it('importing an exported page brings the chain back into the manifest', async () => {
    const root = await workspace(remixMetadata(MARKET.id, MARKET));
    const result = await exportArtifact({ workspaceRoot: root, entryPath: ENTRY, format: 'standalone' });
    assert.ok(result.ok && 'output' in result);
    const imported = await importClaudeArtifact({ workspaceRoot: root, kind: 'html', path: result.output });
    assert.ok(imported.ok, JSON.stringify(imported));
    assert.deepStrictEqual(readLineage(await metadataOf(root, imported.entryPath)), lineageForRemixOf(MARKET));
    assert.doesNotMatch(await fs.readFile(path.join(root, imported.entryPath), 'utf8'), /feima:remixed-from|Feima Design credit/);
  });
});

describe('credit for files and for the user', () => {
  it('gives a caption line for a community design only', async () => {
    assert.strictEqual(creditLine(lineageForRemixOf(MARKET)), 'Based on Night Market by @ana (CC BY 4.0)');
    assert.strictEqual(creditLine([GIG]), undefined);
    const root = await workspace(remixMetadata(MARKET.id, MARKET));
    assert.strictEqual(await exportCredit({ workspaceRoot: root, entryPath: ENTRY, remixSource: liveLookup }), `Based on Night Market by @ana (CC BY 4.0) ${PAGE_URL}`);
  });

  it('credits every community design in the chain, nearest first', () => {
    const chain = lineageForRemixOf({ id: 'community:day', title: 'Day Market', creator: { login: 'ben' }, licence: 'CC-BY-4.0', lineage: lineageForRemixOf(MARKET) });
    assert.strictEqual(creditLine(chain), 'Based on Day Market by @ben (CC BY 4.0), and on Night Market by @ana (CC BY 4.0)');
  });

  it('prints the line after an export, and says it is not on the design', () => {
    const result = {
      ok: true as const,
      mode: 'image' as const,
      files: [{ path: 'exports/market.png', width: 10, height: 10, bytes: 1024, format: 'png' as const }],
      viewport: { width: 10, height: 10 },
      scale: 1,
      sizeSource: 'default' as const,
      sizeDetail: 'the default',
      warnings: [],
      browserPath: '',
    };
    assert.doesNotMatch(formatExportResult(result), /Credit/);
    assert.match(formatExportResult({ ...result, credit: 'Based on X' }), /\nCredit line: Based on X\nOffer it to the user for the caption/);
  });

  it('says who made a community design when it is remixed, and nothing for a kit example', () => {
    assert.match(remixCreditNote(MARKET)!, /"Night Market" was made by @ana and is shared under CC BY 4\.0\./);
    assert.strictEqual(remixCreditNote(GIG), undefined);
    assert.strictEqual(remixCreditNote(undefined), undefined);
  });
});
