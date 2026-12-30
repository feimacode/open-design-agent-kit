import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { galleryReadiness, isGalleryReady, readinessMarkdown, READINESS_RULES } from '../../community/galleryReadiness';
import { previewForGallery, type GalleryPreviewInput } from '../../community/galleryPreview';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const details: GalleryPreviewInput = {
  entryPath: '.open-design/market/market.html',
  title: 'Night market poster',
  description: 'A poster for a street food market by the river.',
  kind: 'poster',
  brief: 'A poster for a weekly night market with lanterns.',
  images: [{ path: 'assets/hero.png', source: 'my own photo', licence: 'CC BY 4.0' }],
  github: { id: 42, login: 'Ana-L', name: 'Ana Lopez' },
};

describe('galleryReadiness', () => {
  it('passes only when every rule passed, and a rule not checked keeps it from being ready', () => {
    const all = { found: { details: [], files: [], size: [], pictures: [], safe: [] }, check: { errors: [] }, critic: { verdict: 'ship' as const }, confirmed: true };
    assert.ok(isGalleryReady(galleryReadiness(all)));
    const noCritic = galleryReadiness({ ...all, critic: undefined });
    assert.strictEqual(noCritic.find((l) => l.id === 'critic')!.state, 'not-checked');
    assert.ok(!isGalleryReady(noCritic));
  });

  it('lists what failed with its fix', () => {
    const lines = galleryReadiness({ found: { pictures: ['assets/a.webp: not listed in IMAGES.md'] }, critic: { verdict: 'polish', fixes: ['Tighten the headline'] } });
    const md = readinessMarkdown(lines);
    assert.match(md, /✗ IMAGES\.md says where every picture came from\n {2}- assets\/a\.webp: not listed in IMAGES\.md\n {2}- Fix: Add a/);
    assert.match(md, /Verdict: polish\n {2}- Tighten the headline/);
    assert.strictEqual(lines.length, READINESS_RULES.length);
  });
});

describe('previewForGallery', () => {
  let ws: string;
  const preview = (input: GalleryPreviewInput, check?: () => Promise<{ errors: string[] }>) => previewForGallery({ workspaceRoot: ws, outputDir: '.open-design', today: '2026-12-29', check }, input);

  beforeEach(async () => {
    ws = await fs.mkdtemp(path.join(os.tmpdir(), 'gallery-preview-'));
    await fs.mkdir(path.join(ws, '.open-design/market/assets'), { recursive: true });
    await fs.writeFile(path.join(ws, details.entryPath), '<!doctype html><title>Market</title><img src="assets/hero.png" alt="Lanterns">');
    await fs.writeFile(path.join(ws, '.open-design/market/assets/hero.png'), PNG);
    await fs.writeFile(path.join(ws, `${details.entryPath}.artifact.json`), JSON.stringify({ version: 1, kind: 'html', title: 'Market' }));
  });

  it('writes a registered preview page with the design beside it, and shares nothing', async () => {
    const text = await preview({ ...details, critic: { verdict: 'ship' }, confirmed: true }, async () => ({ errors: [] }));
    assert.match(text, /^# Ready for the gallery: Night market poster/);
    const at = path.join(ws, '.open-design/gallery-preview/night-market-poster');
    const page = await fs.readFile(path.join(at, 'index.html'), 'utf8');
    assert.match(page, /<span class="badge theirs">Community<\/span>/);
    assert.match(page, /<span class="badge kind">Poster<\/span>/);
    assert.match(page, /by Ana Lopez/);
    assert.match(page, /src="design\/index\.html"[^>]*sandbox="allow-scripts"/);
    assert.ok((await fs.stat(path.join(at, 'design/assets/hero.png'))).isFile());
    const manifest = JSON.parse(await fs.readFile(path.join(at, 'index.html.artifact.json'), 'utf8'));
    assert.strictEqual(manifest.metadata.galleryPreview.of, details.entryPath);
    await assert.rejects(fs.stat(path.join(ws, '.open-design/community-share')));
  });

  it('previews a design with missing details and says what is missing instead of stopping', async () => {
    const text = await preview({ entryPath: details.entryPath });
    assert.match(text, /^# Not ready for the gallery yet: Market/);
    assert.match(text, /✗ It has a title, a description, a kind and the brief/);
    assert.match(text, /description: at least 20 characters/);
    assert.match(text, /✗ IMAGES\.md says where every picture came from/);
    assert.match(text, /○ The design check finds no errors/);
  });

  it('shows the design check errors on the list', async () => {
    const text = await preview({ ...details, confirmed: true, critic: { verdict: 'ship' } }, async () => ({ errors: ['contrast: the date is hard to read'] }));
    assert.match(text, /✗ The design check finds no errors[^\n]*\n {2}- contrast: the date is hard to read/);
  });
});
