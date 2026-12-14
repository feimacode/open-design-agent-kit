// Redesign concepts (openspec add-redesign-concepts): the pitch range, the
// redesign section in every direction, base screens, and the comparison's
// concepts-too-similar and concept-audit-open findings.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { ContentIndex } from '../../content/contentIndex';
import { resolveExplorationDirections } from '../../generation/explorationPlan';
import { compareExploration, prepareExploration, type ExplorationToolContext } from '../../generation/explorationTools';
import { layoutSkeleton, skeletonSimilarity } from '../../generation/redesignConcepts';
import { writeArtifactManifest } from '../../vendored/artifactCreate';
import type { ActiveDesignSystemStore } from '../../workspace/activeDesignSystemStore';

const OUT = '.open-design';
const SITE = 'https://trattoria.example/';

function ctxFor(workspaceRoot: string): ExplorationToolContext {
  const skill = { id: 'od:prototype:landing', name: 'landing', description: 'Landing page', mode: 'prototype', body: 'LANDING SKILL BODY' };
  const contentIndex = {
    getSkill: async (id: string) => (id === skill.id ? skill : undefined),
    listSkills: async () => [skill],
    getDesignSystem: async () => undefined,
    listDesignSystems: async () => [],
    craftSections: async () => [],
  } as unknown as ContentIndex;
  const store = { get: async () => undefined, set: async () => undefined, clear: async () => undefined } as unknown as ActiveDesignSystemStore;
  return { contentIndex, store, workspaceRoot, outputDir: OUT };
}

async function withInventory(ws: string, audit = true): Promise<void> {
  const bundle = path.join(ws, OUT, '.extract', 'trattoria-example');
  await fs.mkdir(bundle, { recursive: true });
  await fs.writeFile(path.join(bundle, 'desktop.png'), Buffer.from('89504e470d0a1a0a', 'hex'));
  await fs.writeFile(
    path.join(bundle, 'content.json'),
    JSON.stringify({
      site: SITE,
      capturedAt: '2026-12-01T00:00:00Z',
      pages: [
        {
          url: SITE,
          title: 'Trattoria Rosa | Home',
          headings: [{ level: 1, text: 'Trattoria Rosa', selector: 'h1' }],
          blocks: [{ kind: 'paragraph', text: 'Fresh pasta since 1987.', selector: 'p' }],
          ctas: [],
          nav: [],
          contact: { phones: ['(02) 5550 1234'], emails: [], addresses: ['12 Vine St'] },
          hours: ['Tue–Sun 5–10pm'],
          prices: [{ text: 'Tagliatelle $24', selector: 'li' }],
          images: [],
        },
      ],
    }),
  );
  if (audit) {
    const dir = path.join(ws, OUT, '.audits', 'trattoria-example');
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(
      path.join(dir, 'audit.json'),
      JSON.stringify({ groups: [{ id: 'F1', check: 'contrast', page: SITE, region: 'hero', viewport: 'phone', severity: 'error', count: 1, score: 9, title: 'The booking button is hard to read', cost: 'Visitors miss it', fix: 'Raise its contrast to 4.5:1.' }] }),
    );
  }
}

const KEEP = `<!doctype html><html><body data-od-redesign="${SITE}"><header><nav><a>Menu</a><a>Book</a></nav></header><main><section><h1>Trattoria Rosa</h1><p>Fresh pasta</p><a>Book</a></section><section><ul><li>Tagliatelle</li><li>Gnocchi</li></ul></section></main><footer><p>12 Vine St</p></footer></body></html>`;
const BOLD_RECOLOURED = KEEP.replace('<body ', '<body style="background:#000;color:#fff" ');
const BOLD_NEW = `<!doctype html><html><body data-od-redesign="${SITE}"><main><div><div><img><div><h1>Trattoria Rosa</h1><button>Book a table</button></div></div></div><article><h2>Menu</h2><table><tr><td>Tagliatelle</td><td>$24</td></tr></table></article><aside><dl><dt>Hours</dt><dd>Tue–Sun</dd></dl></aside></main><nav><a>Call</a></nav></body></html>`;

async function register(ws: string, entryPath: string, html: string, explorationId: string, directionId: string): Promise<void> {
  await fs.writeFile(path.join(ws, entryPath), html);
  await writeArtifactManifest({ workspaceRoot: ws, entryPath, artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: directionId, explorationId, directionId } });
}

describe('redesign concepts', () => {
  let ws: string;
  beforeEach(async () => {
    ws = await fs.mkdtemp(path.join(os.tmpdir(), 'od-concepts-'));
  });
  afterEach(async () => {
    await fs.rm(ws, { recursive: true, force: true });
  });

  it('plans keep, refresh and bold by default, and keep and bold for two', () => {
    const three = resolveExplorationDirections({ hasActiveDesignSystem: false, skillMode: 'prototype', redesign: true });
    assert.ok(three.ok);
    assert.strictEqual(three.axis, 'pitch');
    assert.deepStrictEqual(three.directions.map((d) => d.id), ['keep', 'refresh', 'bold']);
    const two = resolveExplorationDirections({ hasActiveDesignSystem: true, skillMode: 'prototype', redesign: true, count: 2 });
    assert.ok(two.ok);
    assert.deepStrictEqual(two.directions.map((d) => d.id), ['keep', 'bold']);
    const four = resolveExplorationDirections({ hasActiveDesignSystem: false, skillMode: 'prototype', redesign: true, count: 4 });
    assert.ok(!four.ok);
    const custom = resolveExplorationDirections({ hasActiveDesignSystem: false, skillMode: 'prototype', redesign: true, customDirections: [{ label: 'A', brief: 'a' }, { label: 'B', brief: 'b' }] });
    assert.ok(custom.ok);
    assert.strictEqual(custom.axis, 'custom');
    assert.ok(!resolveExplorationDirections({ hasActiveDesignSystem: false, skillMode: 'prototype', axis: 'pitch' }).ok);
  });

  it('refuses a redesign with no content inventory', async () => {
    const text = await prepareExploration(ctxFor(ws), { skillId: 'od:prototype:landing', brief: 'Redesign the trattoria site', redesign: { site: SITE } });
    assert.match(text, /^Not prepared: No content inventory .*content: true first/);
  });

  it("puts the site's content, facts, fixes and concept band in every direction, and stores each concept's base screen", async () => {
    await withInventory(ws);
    const prepared = JSON.parse(await prepareExploration(ctxFor(ws), { skillId: 'od:prototype:landing', brief: 'Three concepts for the trattoria', redesign: { site: SITE } }));
    assert.strictEqual(prepared.axis, 'pitch');
    assert.strictEqual(prepared.directions.length, 3);
    for (const d of prepared.directions) {
      assert.match(d.instructions, /## Redesign of https:\/\/trattoria\.example\//);
      assert.match(d.instructions, /Phone: \(02\) 5550 1234/);
      assert.match(d.instructions, /Hours: Tue–Sun 5–10pm/);
      assert.match(d.instructions, /Prices: Tagliatelle \$24/);
      assert.match(d.instructions, /F1 The booking button is hard to read/);
      assert.match(d.instructions, /data-od-concept/);
      const stem = d.suggestedEntryPath;
      const bases = await fs.readdir(path.join(ws, OUT, '.bases'), { recursive: true });
      assert.ok(bases.some((b) => String(b).includes(path.posix.basename(stem, '.html'))), `base screen for ${stem}`);
    }
    assert.match(prepared.howToUse, /showcase_feima_design \(preset client-pitch/);
  });

  it('reports a bold concept that only recolours keep, and an audit error a concept leaves open', async () => {
    await withInventory(ws);
    const ctx = ctxFor(ws);
    const prepared = JSON.parse(await prepareExploration(ctx, { skillId: 'od:prototype:landing', brief: 'Two concepts for the trattoria', redesign: { site: SITE }, count: 2 }));
    const [keep, bold] = prepared.directions;
    await register(ws, keep.suggestedEntryPath, KEEP, prepared.explorationId, 'keep');
    await register(ws, bold.suggestedEntryPath, BOLD_RECOLOURED, prepared.explorationId, 'bold');
    // A before/after page for keep that shows F1 still open.
    const baPath = path.posix.join(path.posix.dirname(keep.suggestedEntryPath), 'keep.before-after.html');
    await fs.writeFile(path.join(ws, baPath), '<!doctype html><p>ba</p>');
    await writeArtifactManifest({ workspaceRoot: ws, entryPath: baPath, artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'BA', metadata: { beforeAfter: { pages: [keep.suggestedEntryPath], fixed: [], open: ['F1'], summary: 0 } } } });

    const compared = JSON.parse(await compareExploration(ctx, { explorationId: prepared.explorationId }));
    const checks = compared.findings.map((f: { check: string }) => f.check);
    assert.ok(checks.includes('concepts-too-similar'), JSON.stringify(compared.findings));
    assert.ok(compared.findings.some((f: { check: string; message: string }) => f.check === 'concept-audit-open' && /Keep the brand.*F1/.test(f.message)));
    assert.match(compared.conceptNotes.join(' '), /Not re-checked against the audit yet: Bold new direction/);
    assert.match(compared.next, /^Fix the concept findings first/);

    await register(ws, bold.suggestedEntryPath, BOLD_NEW, prepared.explorationId, 'bold');
    const again = JSON.parse(await compareExploration(ctx, { explorationId: prepared.explorationId }));
    assert.ok(!again.findings.some((f: { check: string }) => f.check === 'concepts-too-similar'), JSON.stringify(again.findings));
  });

  it('measures layout, not colour or text', () => {
    assert.strictEqual(skeletonSimilarity(layoutSkeleton(KEEP), layoutSkeleton(BOLD_RECOLOURED)), 1);
    assert.ok(skeletonSimilarity(layoutSkeleton(KEEP), layoutSkeleton(BOLD_NEW)) < 0.9);
  });
});
