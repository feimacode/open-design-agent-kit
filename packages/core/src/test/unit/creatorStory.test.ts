import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { packPortfolioProject, readProjectRecord } from '../../community/communityPortfolio';
import { ownershipProblems, readCommunityFolder } from '../../community/communityFolder';
import { collectMakingOf, readMakingOf } from '../../community/makingOf';
import { shareToCommunity } from '../../community/shareToCommunity';
import { writeExplorationPlan } from '../../workspace/explorationStore';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const tmp = (name: string): Promise<string> => fs.mkdtemp(path.join(os.tmpdir(), name));
const write = async (root: string, rel: string, data: string | Buffer): Promise<void> => {
  await fs.mkdir(path.dirname(path.join(root, rel)), { recursive: true });
  await fs.writeFile(path.join(root, rel), data);
};
const OUT = '.open-design';
const ENTRY = `${OUT}/ex-1/bold-full.html`;
const GITHUB = { id: 42, login: 'ana-l', name: 'Ana Lopez' };

async function workspaceWithRecords(): Promise<string> {
  const ws = await tmp('story-');
  await writeExplorationPlan(ws, OUT, {
    version: 1,
    explorationId: 'ex-1',
    title: 'Market poster',
    brief: 'A poster',
    skillId: 'od:poster:x',
    skillMode: 'poster' as never,
    axis: 'style' as never,
    createdAt: '2027-01-01T00:00:00Z',
    directions: [
      { id: 'zine', label: 'Workshop zine', axis: 'style' as never, summary: '', spec: '', entryPath: `${OUT}/ex-1/zine.html` },
      { id: 'bold', label: 'Bold stencil', axis: 'style' as never, summary: '', spec: '', entryPath: `${OUT}/ex-1/bold.html` },
    ],
    chosen: { directionId: 'bold', next: 'build-out', chosenAt: '2027-01-02T00:00:00Z' },
  });
  await write(ws, `${OUT}/ex-1/exports/contact-sheet.png`, PNG);
  await write(ws, ENTRY, '<!doctype html><title>Market</title><h1>Night market</h1>');
  await write(ws, `${ENTRY}.artifact.json`, JSON.stringify({ version: 1, kind: 'html', title: 'Market', explorationId: 'ex-1', metadata: { critique: { verdict: 'ship', findings: [], at: '2027-01-03T00:00:00Z' } } }));
  return ws;
}

describe('creator story', () => {
  it('collects only what the kit recorded', async () => {
    const ws = await workspaceWithRecords();
    const got = await collectMakingOf(ws, OUT, ENTRY, JSON.parse(await fs.readFile(path.join(ws, `${ENTRY}.artifact.json`), 'utf8')));
    assert.deepStrictEqual(got.steps.map((s) => s.kind), ['exploration', 'comparison', 'critic']);
    assert.match(got.steps[0].text, /^Explored 2 directions \(Workshop zine, Bold stencil\)$/);
    assert.match(got.steps[1].text, /chose "Bold stencil"/);
    assert.strictEqual(got.steps[2].text, "The design critic's last verdict: ship");
    assert.strictEqual(got.contactSheet, `${OUT}/ex-1/exports/contact-sheet.png`);
    await write(ws, `${OUT}/plain/plain.html`, '<!doctype html><title>Plain</title>');
    assert.deepStrictEqual((await collectMakingOf(ws, OUT, `${OUT}/plain/plain.html`, { title: 'Plain' })).steps, []);
  });

  it('reads a making-of and refuses steps it does not know', () => {
    assert.ok(readMakingOf({ steps: [{ kind: 'critic', text: 'Ship' }], note: 'Mine.' }).ok);
    const bad = readMakingOf({ steps: [{ kind: 'memory', text: 'I sketched on paper' }], picture: { file: 'elsewhere/x.png', alt: 'x' }, extra: 1 });
    assert.ok(!bad.ok && bad.problems.some((p) => /steps\[0\]\.kind/.test(p)) && bad.problems.some((p) => /picture\.file/.test(p)) && bad.problems.some((p) => /extra: not a making-of field/.test(p)));
  });

  it('offers the making-of when sharing, and adds it only when asked', async () => {
    const ws = await workspaceWithRecords();
    const input = { entryPath: ENTRY, title: 'Night market', description: 'A poster for a street food market by the river.', kind: 'poster', brief: 'A poster for a night market.', github: GITHUB };
    const ctx = { workspaceRoot: ws, outputDir: OUT, today: '2027-01-04' };
    const offered = await shareToCommunity(ctx, input);
    assert.match(offered, /## How it was made[\s\S]*Explored 2 directions[\s\S]*makingOf: true/);
    const dir = path.join(ws, OUT, 'community-share/night-market/community/designs/night-market');
    await assert.rejects(fs.access(path.join(dir, 'making-of.json')));
    const added = await shareToCommunity(ctx, { ...input, makingOf: true, makingOfNote: 'I kept the stencil.' });
    assert.match(added, /- How it was made, shown on its page: Explored 2 directions/);
    assert.doesNotMatch(added, /## How it was made/);
    const saved = JSON.parse(await fs.readFile(path.join(dir, 'making-of.json'), 'utf8'));
    assert.strictEqual(saved.note, 'I kept the stencil.');
    assert.strictEqual(saved.picture.file, 'making-of/directions.png');
    await fs.access(path.join(dir, 'making-of/directions.png'));
  });

  it('puts only a public project on a gallery page, with its public pictures', async () => {
    const ws = await tmp('project-');
    const project = (privacy: string, assets: unknown[]) => ({ slug: 'clinic', title: 'Clinic booking', role: 'Lead designer', privacy, company: 'Northside', problem: 'Long waits.', assets, outcomes: [{ text: 'fewer calls', value: '-38%', source: 'measured' }] });
    const asset = (id: string, extra: object) => ({ id, file: `assets/${id}.png`, mime: 'image/png', bytes: PNG.length, kind: 'screen', alt: `The ${id} screen`, origin: { kind: 'file', from: 'x', capturedAt: '2027' }, ...extra });
    await write(ws, `${OUT}/portfolio/projects/clinic/assets/home.png`, PNG);
    await write(ws, `${OUT}/portfolio/projects/clinic/assets/admin.png`, PNG);
    await write(ws, `${OUT}/portfolio/projects/clinic/project.json`, JSON.stringify(project('internal', [])));
    const refused = await packPortfolioProject({ workspaceRoot: ws, outputDir: OUT, slug: 'clinic', creatorId: 42 });
    assert.ok(!refused.ok && /is internal, and only public projects/.test(refused.reply));
    await write(ws, `${OUT}/portfolio/projects/clinic/project.json`, JSON.stringify(project('public', [asset('home', {}), asset('admin', { privacy: 'internal' }), asset('draft', { altDraft: true })])));
    const packed = await packPortfolioProject({ workspaceRoot: ws, outputDir: OUT, slug: 'clinic', creatorId: 42, today: '2027-01-04' });
    assert.ok(packed.ok);
    assert.deepStrictEqual(packed.files.map((f) => f.path), ['project.json', 'pictures/home.png']);
    assert.deepStrictEqual(packed.left, ['admin: internal', "draft: its alt text isn't confirmed"]);
    assert.strictEqual(packed.record.licence, 'all-rights-reserved');
    assert.ok(!readProjectRecord({ ...packed.record, privacy: 'public' }).ok);

    const text = await shareToCommunity({ workspaceRoot: ws, outputDir: OUT, today: '2027-01-04' }, { entryPath: `${OUT}/portfolio/projects/clinic/project.json`, github: GITHUB });
    assert.match(text, /- The portfolio project "Clinic booking"/);
    assert.match(text, /marked as not remixable: all rights stay with them/);
    assert.doesNotMatch(text, /CC BY 4\.0/);
    assert.match(text, /community\/portfolios\/42\/clinic\//);
    await fs.access(path.join(ws, OUT, 'community-share/project-clinic/community/portfolios/42/clinic/pictures/home.png'));
  });

  it('reads making-ofs and portfolios from the community folder, and keeps each to its owner', async () => {
    const root = await tmp('story-folder-');
    await write(root, 'creators/42.json', JSON.stringify({ slug: 'ana', login: 'ana-l', name: 'Ana Lopez' }));
    const design = { title: 'Poster', description: 'A poster for the night market by the river.', kind: 'poster', tags: [], creatorId: 42, licence: 'CC-BY-4.0', brief: 'A poster for a night market by the river.', submitted: '2027-01-03' };
    await write(root, 'designs/poster/index.html', '<!doctype html><title>P</title>');
    await write(root, 'designs/poster/design.json', JSON.stringify(design));
    await write(root, 'designs/poster/making-of.json', JSON.stringify({ steps: [{ kind: 'critic', text: "The design critic's last verdict: ship" }], picture: { file: 'making-of/directions.png', alt: 'Directions' } }));
    await write(root, 'designs/poster/making-of/directions.png', PNG);
    const record = { title: 'Clinic', role: 'Lead', creatorId: 42, licence: 'all-rights-reserved', submitted: '2027-01-04', pictures: [{ file: 'pictures/home.png', alt: 'Home' }] };
    await write(root, 'portfolios/42/clinic/project.json', JSON.stringify(record));
    await write(root, 'portfolios/42/clinic/pictures/home.png', PNG);
    await write(root, 'portfolios/42/stray/project.json', JSON.stringify({ ...record, creatorId: 7, pictures: [] }));
    await write(root, 'portfolios/42/stray/run.html', '<script>x</script>');
    const folder = await readCommunityFolder(root);
    assert.strictEqual(folder.designs[0].makingOf?.steps.length, 1);
    assert.deepStrictEqual(folder.portfolios.map((p) => p.slug), ['clinic']);
    assert.ok(folder.problems.some((p) => /portfolios\/42\/stray\/project\.json: creatorId 7 isn't the folder's 42/.test(p)));
    assert.ok(folder.problems.some((p) => /stray\/run\.html: a portfolio project holds only/.test(p)));
    assert.ok(!folder.problems.some((p) => /designs\/poster/.test(p)), folder.problems.join('\n'));
    const { problems } = await ownershipProblems({ author: { id: 7, login: 'bo' }, association: 'CONTRIBUTOR', ownBranch: false, labels: [], changed: ['community/portfolios/42/clinic/project.json'] }, async () => ({}));
    assert.match(problems.join(), /in another person's portfolio/);
  });
});
