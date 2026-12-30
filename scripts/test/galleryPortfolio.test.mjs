// How a design was made, and portfolio projects on creator pages (openspec add-creator-story).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { require as tsRequire } from 'tsx/cjs/api';

const root = path.resolve(import.meta.dirname, '..', '..');
const { makingOfSection, portfolioSection, projectBody, projectLicence } = tsRequire(path.join(root, 'scripts/galleryPortfolio.ts'), import.meta.url);
const { designSharing, renderCreator, renderExampleSpoke } = tsRequire(path.join(root, 'scripts/build-gallery.ts'), import.meta.url);

const record = { title: 'Clinic <booking>', role: 'Lead designer', creatorId: 42, licence: 'all-rights-reserved', submitted: '2027-01-04', company: 'Northside', dates: { start: '2025-03' }, problem: 'Long waits.', outcomes: [{ text: 'fewer calls', value: '-38%', source: 'measured' }], pictures: [{ file: 'pictures/home.png', alt: 'Home "screen"', caption: 'Home' }] };

test('the making-of lists the records and the creator\'s note, escaped', () => {
  const html = makingOfSection({ steps: [{ kind: 'exploration', text: 'Explored 2 directions (<b>)' }, { kind: 'critic', text: "The design critic's last verdict: ship" }], note: 'Mine & yours.', picture: { file: 'making-of/directions.png', alt: 'Directions' } }, 'Ana', 'files/making-of/directions.png');
  assert.match(html, /<h2>How it was made<\/h2>/);
  assert.match(html, /<li>Explored 2 directions \(&lt;b&gt;\)<\/li>/);
  assert.match(html, /<blockquote>Mine &amp; yours\.<\/blockquote>/);
  assert.match(html, /<img src="files\/making-of\/directions\.png" alt="Directions"/);
  const item = { slug: 'p', title: 'P', summary: '', tags: [], swatches: [], community: { creator: 'ana', name: 'Ana', submitted: '2027-01-01' } };
  const page = renderExampleSpoke({ sharing: designSharing(item, 'community/p/', (r) => r, true), item, id: 'community:p', sourcePath: 'x', hasPreview: true, index: false, community: { licence: 'CC-BY-4.0', brief: 'A poster.', level: 'listed' }, makingOf: html });
  assert.match(page, /id="how-it-was-made"/);
});

test('a project shows as work, not as something to remix', () => {
  const p = { slug: 'clinic', record };
  const section = portfolioSection([p], 'Ana');
  assert.match(section, /<h2>Portfolio<\/h2>/);
  assert.match(section, /href="projects\/clinic\/"/);
  assert.match(section, /not shared for remixing/);
  assert.equal(portfolioSection([], 'Ana'), '');
  const body = projectBody(p, { name: 'Ana' });
  assert.match(body, /<h1>Clinic &lt;booking&gt;<\/h1>/);
  assert.match(body, /Lead designer · Northside · 2025-03 to now/);
  assert.match(body, /alt="Home &quot;screen&quot;"/);
  assert.match(body, /<strong>-38%<\/strong> fewer calls/);
  assert.match(body, /All rights reserved/);
  assert.doesNotMatch(body, /Remix/);
  assert.match(projectLicence({ ...record, licence: 'CC-BY-4.0' }, 'Ana'), /under CC-BY-4.0/);
  const profile = { githubId: 42, slug: 'ana', login: 'ana-l', name: 'Ana' };
  const creator = { profile, photo: false, designs: [], collections: [], badges: [], projects: [{ ...p, files: [] }] };
  const page = renderCreator({ creator, sharing: { title: 'Ana', about: '', credit: '', url: 'x', pictures: [] }, siteUrl: (r) => r, index: false });
  assert.match(page, /<h2>Portfolio<\/h2>/);
});
