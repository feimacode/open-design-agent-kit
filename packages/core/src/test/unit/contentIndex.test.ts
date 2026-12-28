import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { ContentIndex, parseSkillId, toPublicSkillId } from '../../content/contentIndex';

async function makeFixture(): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-ext-content-'));

  await fs.mkdir(path.join(root, 'skills', 'landing-page'), { recursive: true });
  await fs.writeFile(
    path.join(root, 'skills', 'landing-page', 'SKILL.md'),
    [
      '---',
      'name: landing-page',
      'description: |',
      '  Build a single-page marketing landing page.',
      'triggers:',
      '  - "landing page"',
      '  - "marketing page"',
      'od:',
      '  category: web',
      '  mode: prototype',
      '  craft:',
      '    requires:',
      '      - color',
      '      - anti-ai-slop',
      '---',
      '',
      '# landing-page',
      '',
      'Body content describing the workflow.',
    ].join('\n'),
  );

  await fs.mkdir(path.join(root, 'design-templates', 'growth-deck'), { recursive: true });
  await fs.writeFile(
    path.join(root, 'design-templates', 'growth-deck', 'SKILL.md'),
    [
      '---',
      'name: growth-deck',
      'en_name: "Write a Brand-to-Revenue Story like a Growth Strategy Lead"',
      'description: |',
      '  Internal slug-y description.',
      'en_description: |',
      '  A marketing/GTM deck template.',
      'tags:',
      '  - "growth"',
      '  - "gtm"',
      'od:',
      '  mode: deck',
      '  default_for: deck',
      '  example_prompt: "Create a growth deck."',
      '---',
      '',
      '# growth-deck',
      '',
      'Template workflow body.',
    ].join('\n'),
  );

  // Example (remixable): SKILL.md + example.html + open-design.json, like
  // plugins/_official/examples/<id>/.
  await fs.mkdir(path.join(root, 'examples', 'holo-hero'), { recursive: true });
  await fs.writeFile(
    path.join(root, 'examples', 'holo-hero', 'SKILL.md'),
    ['---', 'name: holo-hero', 'description: A holographic hero section.', 'od:', '  mode: prototype', '---', '', 'Body.'].join('\n'),
  );
  await fs.writeFile(path.join(root, 'examples', 'holo-hero', 'example.html'), '<!doctype html><h1>Holo</h1>');
  await fs.writeFile(
    path.join(root, 'examples', 'holo-hero', 'open-design.json'),
    JSON.stringify({ od: { useCase: { query: { en: 'Build a holographic hero section.' } } } }),
  );

  // Skill-only entry under examples/ with no example.html — must NOT be loaded.
  await fs.mkdir(path.join(root, 'examples', 'no-artifact'), { recursive: true });
  await fs.writeFile(
    path.join(root, 'examples', 'no-artifact', 'SKILL.md'),
    ['---', 'name: no-artifact', 'description: Has no rendered example.', '---', '', 'Body.'].join('\n'),
  );

  // No od.mode at all — exercises the 'other' fallback bucket.
  await fs.mkdir(path.join(root, 'skills', 'no-mode-skill'), { recursive: true });
  await fs.writeFile(
    path.join(root, 'skills', 'no-mode-skill', 'SKILL.md'),
    ['---', 'name: no-mode-skill', 'description: A skill with no od.mode set.', '---', '', 'Body.'].join('\n'),
  );

  // Legacy design system: DESIGN.md only, no manifest.json (upstream's
  // documented fallback shape) — exercises the heading/blockquote parser.
  await fs.mkdir(path.join(root, 'design-systems', 'starbucks'), { recursive: true });
  await fs.writeFile(
    path.join(root, 'design-systems', 'starbucks', 'DESIGN.md'),
    [
      '# Design System Inspired by Starbucks',
      '',
      '> Category: E-Commerce & Retail',
      '> Warm green retail system.',
      '',
      '## 1. Visual Theme',
      '',
      'Details here.',
    ].join('\n'),
  );

  // Modern design system: DESIGN.md + manifest.json (the canonical shape).
  await fs.mkdir(path.join(root, 'design-systems', 'acme'), { recursive: true });
  await fs.writeFile(path.join(root, 'design-systems', 'acme', 'DESIGN.md'), '# Acme\n\nFull design prose here.');
  await fs.writeFile(
    path.join(root, 'design-systems', 'acme', 'manifest.json'),
    JSON.stringify({
      schemaVersion: 'od-design-system-project/v1',
      id: 'acme',
      name: 'Acme',
      category: 'Productivity & SaaS',
      description: 'A concise SaaS design system summary.',
      craft: { suggested: ['typography', 'color'], applies: ['accessibility-baseline'], exemptions: ['anti-ai-slop'] },
    }),
  );

  await fs.mkdir(path.join(root, 'craft'), { recursive: true });
  await fs.writeFile(path.join(root, 'craft', 'typography.md'), '# Typography\n\nUse a clear scale.');

  return root;
}

describe('ContentIndex', () => {
  it('lists and filters skills, merging skills and design-templates into one catalog', async () => {
    const index = new ContentIndex(await makeFixture());
    const all = await index.listSkills();
    assert.strictEqual(all.length, 4, 'landing-page, growth-deck, no-mode-skill, holo-hero (no-artifact excluded, no example.html)');

    const landingPage = all.find((s) => s.id === 'od:prototype:landing-page');
    assert.ok(landingPage, 'expected the public id to be namespaced as od:<mode>:<dirId>');
    assert.strictEqual(landingPage!.category, 'web');
    assert.strictEqual(landingPage!.mode, 'prototype');
    assert.strictEqual(landingPage!.source, 'skill');
    assert.strictEqual(landingPage!.featured, false);

    const filtered = await index.listSkills('landing page');
    assert.strictEqual(filtered.length, 1);
    assert.strictEqual(filtered[0].id, 'od:prototype:landing-page');

    const none = await index.listSkills('nonexistent-xyz');
    assert.strictEqual(none.length, 0);
  });

  it('loads remixable examples with their exampleArtifactPath and open-design.json prompt, excluding skill-only entries with no example.html', async () => {
    const index = new ContentIndex(await makeFixture());
    const holo = await index.getSkill('holo-hero');
    assert.ok(holo);
    assert.strictEqual(holo!.source, 'example');
    assert.strictEqual(holo!.examplePrompt, 'Build a holographic hero section.');
    assert.strictEqual(holo!.exampleArtifactPath, 'examples/holo-hero/example.html');

    const noArtifact = await index.getSkill('no-artifact');
    assert.strictEqual(noArtifact, undefined, 'entries under examples/ without example.html must not be loaded');

    const list = await index.listSkills();
    const holoSummary = list.find((s) => s.source === 'example');
    assert.ok(holoSummary);
    assert.strictEqual(holoSummary!.exampleArtifactPath, 'examples/holo-hero/example.html');
  });

  it('gets a skill by its bare dirId or by its full namespaced public id', async () => {
    const index = new ContentIndex(await makeFixture());
    const byBareId = await index.getSkill('landing-page');
    assert.ok(byBareId);
    assert.match(byBareId!.body, /Body content/);

    const byPublicId = await index.getSkill('od:prototype:landing-page');
    assert.ok(byPublicId);
    assert.strictEqual(byPublicId!.body, byBareId!.body);
  });

  it('treats design-templates as skills, preferring en_name and reading od.mode/default_for/example_prompt', async () => {
    const index = new ContentIndex(await makeFixture());
    const template = await index.getSkill('growth-deck');
    assert.ok(template);
    assert.strictEqual(template!.source, 'design-template');
    assert.strictEqual(template!.mode, 'deck');
    assert.strictEqual(template!.name, 'Write a Brand-to-Revenue Story like a Growth Strategy Lead');
    assert.strictEqual(template!.featured, true);
    assert.strictEqual(template!.examplePrompt, 'Create a growth deck.');
    assert.ok(template!.triggers.includes('growth'));

    const list = await index.listSkills('growth strategy lead');
    assert.strictEqual(list.length, 1);
    assert.strictEqual(list[0].id, 'od:deck:growth-deck');
  });

  it('falls back to mode "other" when od.mode is absent or unrecognized', async () => {
    const index = new ContentIndex(await makeFixture());
    const noMode = await index.getSkill('no-mode-skill');
    assert.ok(noMode);
    assert.strictEqual(noMode!.mode, 'other');
  });

  it('filters listSkills by exact mode', async () => {
    const index = new ContentIndex(await makeFixture());
    const decks = await index.listSkills(undefined, 'deck');
    assert.strictEqual(decks.length, 1);
    assert.strictEqual(decks[0].id, 'od:deck:growth-deck');
  });

  it('filters listSkills by exact source', async () => {
    const index = new ContentIndex(await makeFixture());
    const examples = await index.listSkills(undefined, undefined, 'example');
    assert.strictEqual(examples.length, 1);
    assert.strictEqual(examples[0].source, 'example');

    const templates = await index.listSkills(undefined, undefined, 'design-template');
    assert.strictEqual(templates.length, 1);
    assert.strictEqual(templates[0].source, 'design-template');
  });

  it('filters listSkills by remixableOnly, regardless of source', async () => {
    const index = new ContentIndex(await makeFixture());
    const remixable = await index.listSkills(undefined, undefined, undefined, true);
    assert.strictEqual(remixable.length, 1);
    assert.ok(remixable[0].exampleArtifactPath);
  });

  it('composes source/remixableOnly with query and mode', async () => {
    const index = new ContentIndex(await makeFixture());
    const none = await index.listSkills(undefined, 'deck', 'example');
    assert.strictEqual(none.length, 0, 'the fixture example is mode prototype, not deck');
  });

  it('listSkillModes returns the distinct modes present, sorted', async () => {
    const index = new ContentIndex(await makeFixture());
    const modes = await index.listSkillModes();
    assert.deepStrictEqual(modes, ['deck', 'other', 'prototype']);
  });

  it('toPublicSkillId/parseSkillId round-trip, and parseSkillId passes through a bare id unchanged', () => {
    const publicId = toPublicSkillId('deck', 'guizang-ppt');
    assert.strictEqual(publicId, 'od:deck:guizang-ppt');
    assert.strictEqual(parseSkillId(publicId), 'guizang-ppt');
    assert.strictEqual(parseSkillId('guizang-ppt'), 'guizang-ppt');
  });

  it('falls back to parsing DESIGN.md heading/blockquote when manifest.json is absent', async () => {
    const index = new ContentIndex(await makeFixture());
    const starbucks = await index.getDesignSystem('starbucks');
    assert.ok(starbucks);
    assert.match(starbucks!.name, /Starbucks/);
    assert.match(starbucks!.summary, /Warm green retail system/);
    assert.strictEqual(starbucks!.category, undefined);
    assert.deepStrictEqual(starbucks!.craftSuggested, []);
  });

  it('reads name/category/summary/craftSuggested from manifest.json when present', async () => {
    const index = new ContentIndex(await makeFixture());
    const acme = await index.getDesignSystem('acme');
    assert.ok(acme);
    assert.strictEqual(acme!.name, 'Acme');
    assert.strictEqual(acme!.category, 'Productivity & SaaS');
    assert.strictEqual(acme!.summary, 'A concise SaaS design system summary.');
    assert.deepStrictEqual(acme!.craftSuggested, ['typography', 'color']);
  });

  it('lists design systems sorted by category, filterable by exact category or free-text query', async () => {
    const index = new ContentIndex(await makeFixture());
    const all = await index.listDesignSystems();
    assert.strictEqual(all.length, 2);
    // Sorted by category ascending: 'E-Commerce & Retail' < 'Productivity & SaaS'
    assert.strictEqual(all[0].id, 'starbucks');
    assert.strictEqual(all[1].id, 'acme');

    const byCategory = await index.listDesignSystems(undefined, 'Productivity & SaaS');
    assert.strictEqual(byCategory.length, 1);
    assert.strictEqual(byCategory[0].id, 'acme');

    const byQueryOnCategory = await index.listDesignSystems('E-Commerce');
    assert.strictEqual(byQueryOnCategory.length, 1);
    assert.strictEqual(byQueryOnCategory[0].id, 'starbucks');
  });

  it('lists distinct sorted design system categories', async () => {
    const index = new ContentIndex(await makeFixture());
    const categories = await index.listDesignSystemCategories();
    assert.deepStrictEqual(categories, ['Productivity & SaaS']);
  });

  it('loads craft sections', async () => {
    const index = new ContentIndex(await makeFixture());
    const craft = await index.craftSections();
    assert.strictEqual(craft.length, 1);
    assert.strictEqual(craft[0].id, 'typography');
  });

  it('tags built-in design systems with source: "built-in" and gracefully has no user ones when no provider is given', async () => {
    const index = new ContentIndex(await makeFixture());
    const all = await index.listDesignSystems();
    assert.ok(all.length > 0);
    assert.ok(all.every((d) => d.source === 'built-in'));
  });

  it('merges in user-created design systems from a workspace-local directory, id-prefixed and tagged source: "user"', async () => {
    const assetsRoot = await makeFixture();
    const userDir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-ext-user-ds-'));
    await fs.mkdir(path.join(userDir, 'acme-custom'), { recursive: true });
    await fs.writeFile(
      path.join(userDir, 'acme-custom', 'DESIGN.md'),
      ['# My Custom Brand', '', '> Category: Custom', '> A hand-written brand.', ''].join('\n'),
    );

    const index = new ContentIndex(assetsRoot, () => userDir);
    const all = await index.listDesignSystems();
    assert.strictEqual(all.length, 3, 'starbucks + acme (built-in) + acme-custom (user)');

    const custom = await index.getDesignSystem('user:acme-custom');
    assert.ok(custom);
    assert.strictEqual(custom!.source, 'user');
    assert.match(custom!.name, /My Custom Brand/);

    const starbucks = await index.getDesignSystem('starbucks');
    assert.strictEqual(starbucks!.source, 'built-in');
  });

  it('applies a built-in DESIGN.sections.md overlay, replacing only the sections it names', async () => {
    const assetsRoot = await makeFixture();
    const dir = path.join(assetsRoot, 'design-systems', 'acme');
    const vendored = [
      '# Acme',
      '',
      '## 1. Visual Theme & Atmosphere',
      '',
      'Calm and orange.',
      '',
      '## 2. Color',
      '',
      '- **Primary:** `#FF5701` — Token from style foundations.',
      '',
      '## 3. Typography',
      '',
      '- **Families:** primary=Inter',
    ].join('\n');
    await fs.writeFile(path.join(dir, 'DESIGN.md'), vendored);
    await fs.writeFile(path.join(dir, 'DESIGN.sections.md'), '<!-- generated; do not edit -->\n\n## Color\n\n- **Primary:** `#60a5fa` — Token from style foundations.\n');
    const acme = await new ContentIndex(assetsRoot).getDesignSystem('acme');
    assert.match(acme!.body, /## 2\. Color\n\n- \*\*Primary:\*\* `#60a5fa`/);
    assert.doesNotMatch(acme!.body, /#FF5701/);
    assert.ok(acme!.body.includes('## 1. Visual Theme & Atmosphere\n\nCalm and orange.\n\n## 2. Color'));
    assert.ok(acme!.body.endsWith('## 3. Typography\n\n- **Families:** primary=Inter'));
    assert.strictEqual(await fs.readFile(path.join(dir, 'DESIGN.md'), 'utf8'), vendored);
  });

  it('reads a built-in tokens.css and its local override, and flags hasTokens', async () => {
    const assetsRoot = await makeFixture();
    await fs.writeFile(path.join(assetsRoot, 'design-systems', 'acme', 'tokens.css'), ':root { --accent: #2563eb; }\n');
    await fs.writeFile(path.join(assetsRoot, 'design-systems', 'acme', 'tokens.override.css'), ':root { --accent: #9333ea; }\n');
    const index = new ContentIndex(assetsRoot);

    const acme = await index.getDesignSystem('acme');
    assert.strictEqual(acme!.tokensCss, ':root { --accent: #2563eb; }\n');
    assert.strictEqual(acme!.tokensOverrideCss, ':root { --accent: #9333ea; }\n');
    const starbucks = await index.getDesignSystem('starbucks');
    assert.strictEqual(starbucks!.tokensCss, undefined);

    const all = await index.listDesignSystems();
    assert.deepStrictEqual(
      all.map((d) => [d.id, d.hasTokens]),
      [
        ['starbucks', false],
        ['acme', true],
      ],
    );
  });

  it("reads a custom design system's tokens.css live, and never an override for it", async () => {
    const assetsRoot = await makeFixture();
    const userDir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-ext-user-ds-tokens-'));
    await fs.mkdir(path.join(userDir, 'brand'), { recursive: true });
    await fs.writeFile(path.join(userDir, 'brand', 'DESIGN.md'), '# Brand\n');
    const index = new ContentIndex(assetsRoot, () => userDir);

    assert.strictEqual((await index.getDesignSystem('user:brand'))!.hasTokens, false);

    await fs.writeFile(path.join(userDir, 'brand', 'tokens.css'), ':root { --bg: #fff; }\n');
    await fs.writeFile(path.join(userDir, 'brand', 'tokens.override.css'), ':root { --bg: #000; }\n');
    const brand = await index.getDesignSystem('user:brand');
    assert.strictEqual(brand!.hasTokens, true);
    assert.strictEqual(brand!.tokensCss, ':root { --bg: #fff; }\n');
    assert.strictEqual(brand!.tokensOverrideCss, undefined);
  });

  it('re-scans the user design-systems directory on every call rather than caching it', async () => {
    const assetsRoot = await makeFixture();
    const userDir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-ext-user-ds-live-'));
    const index = new ContentIndex(assetsRoot, () => userDir);

    const before = await index.listDesignSystems();
    assert.strictEqual(before.filter((d) => d.source === 'user').length, 0);

    await fs.mkdir(path.join(userDir, 'new-brand'), { recursive: true });
    await fs.writeFile(path.join(userDir, 'new-brand', 'DESIGN.md'), '# New Brand\n\n> Category: X\n> Y.\n');

    const after = await index.listDesignSystems();
    assert.strictEqual(after.filter((d) => d.source === 'user').length, 1, 'a file written after construction should still appear, unlike the cached built-in pool');
  });
});

// Reproduces a real, previously-unhandled case found in the actual vendored
// content: an 'example' sharing both its bare directory name AND its
// computed mode with a same-named skill (or design-template) — an example
// is typically the rendered counterpart of a specific skill, so this is the
// common case, not a rare edge case (129 of ~444 real vendored entries hit
// it). Before mergeSkillPools existed, a plain `new Map([...skills, ...examples])`
// silently dropped the skill entirely, since the example (spread last)
// overwrote its Map key.
async function makeCollisionFixture(): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-ext-collision-'));

  await fs.mkdir(path.join(root, 'skills', 'article-magazine'), { recursive: true });
  await fs.writeFile(
    path.join(root, 'skills', 'article-magazine', 'SKILL.md'),
    ['---', 'name: article-magazine', 'description: The real skill workflow.', 'od:', '  mode: prototype', '---', '', 'Skill body.'].join('\n'),
  );

  await fs.mkdir(path.join(root, 'examples', 'article-magazine'), { recursive: true });
  await fs.writeFile(
    path.join(root, 'examples', 'article-magazine', 'SKILL.md'),
    ['---', 'name: article-magazine', 'description: The rendered example.', 'od:', '  mode: prototype', '---', '', 'Example body.'].join('\n'),
  );
  await fs.writeFile(path.join(root, 'examples', 'article-magazine', 'example.html'), '<!doctype html><h1>Article</h1>');

  return root;
}

describe('ContentIndex bare-id collisions', () => {
  it('listSkills returns BOTH entries, not just whichever loaded last', async () => {
    const index = new ContentIndex(await makeCollisionFixture());
    const all = await index.listSkills();
    assert.strictEqual(all.length, 2, 'both the skill and its same-named example must survive as distinct entries');
    assert.deepStrictEqual(
      all.map((s) => s.source).sort(),
      ['example', 'skill'],
    );
  });

  it('the colliding skill keeps the plain od:<mode>:<dirId> id; the example gets a :example suffix', async () => {
    const index = new ContentIndex(await makeCollisionFixture());
    const all = await index.listSkills();
    const skill = all.find((s) => s.source === 'skill');
    const example = all.find((s) => s.source === 'example');
    assert.strictEqual(skill!.id, 'od:prototype:article-magazine');
    assert.strictEqual(example!.id, 'od:prototype:article-magazine:example');
  });

  it('getSkill resolves each disambiguated id to the correct entry', async () => {
    const index = new ContentIndex(await makeCollisionFixture());
    const skill = await index.getSkill('od:prototype:article-magazine');
    const example = await index.getSkill('od:prototype:article-magazine:example');
    assert.match(skill!.body, /Skill body/);
    assert.match(example!.body, /Example body/);
    assert.strictEqual(example!.exampleArtifactPath, 'examples/article-magazine/example.html');
  });

  it('getSkill on the bare, ambiguous dirId prefers the real skill over its own example', async () => {
    const index = new ContentIndex(await makeCollisionFixture());
    const resolved = await index.getSkill('article-magazine');
    assert.strictEqual(resolved!.source, 'skill');
    assert.match(resolved!.body, /Skill body/);
  });
});

async function writeCommunityExample(communityDir: string, slug: string, description: string): Promise<void> {
  await fs.mkdir(path.join(communityDir, 'examples', slug), { recursive: true });
  await fs.writeFile(
    path.join(communityDir, 'examples', slug, 'SKILL.md'),
    ['---', `name: ${slug}`, `description: ${description}`, 'od:', '  mode: prototype', '---', '', 'Community body.'].join('\n'),
  );
  await fs.writeFile(path.join(communityDir, 'examples', slug, 'example.html'), '<!doctype html><h1>Community</h1>');
}

describe('ContentIndex community content', () => {
  it('merges in runtime-fetched community examples, tagged source: "community"', async () => {
    const assetsRoot = await makeFixture();
    const communityDir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-ext-community-'));
    await writeCommunityExample(communityDir, 'now-page', 'A minimalist now page.');

    const index = new ContentIndex(assetsRoot, undefined, () => communityDir);
    const all = await index.listSkills();
    const community = all.find((s) => s.source === 'community');
    assert.ok(community, 'expected a community-sourced entry to appear alongside the built-in pool');
    assert.strictEqual(community!.exampleArtifactPath, 'examples/now-page/example.html');

    const byId = await index.getSkill('now-page');
    assert.strictEqual(byId!.source, 'community');

    const filtered = await index.listSkills(undefined, undefined, 'community');
    assert.strictEqual(filtered.length, 1);
  });

  it('has no community entries when the callback is absent or returns undefined', async () => {
    const withoutCallback = new ContentIndex(await makeFixture());
    assert.strictEqual((await withoutCallback.listSkills()).some((s) => s.source === 'community'), false);

    const withUndefined = new ContentIndex(await makeFixture(), undefined, () => undefined);
    assert.strictEqual((await withUndefined.listSkills()).some((s) => s.source === 'community'), false);
  });

  it('re-scans the community content directory on every call rather than caching it', async () => {
    const assetsRoot = await makeFixture();
    const communityDir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-ext-community-live-'));
    const index = new ContentIndex(assetsRoot, undefined, () => communityDir);

    const before = await index.listSkills();
    assert.strictEqual(before.some((s) => s.source === 'community'), false);

    await writeCommunityExample(communityDir, 'new-community-design', 'Written after construction.');

    const after = await index.listSkills();
    assert.strictEqual(after.some((s) => s.source === 'community'), true, 'a design synced after construction should still appear, unlike the cached built-in pool');
  });

  it('never lets a community entry shadow a same-dirId skill/design-template/example — it always gets the :community suffix', async () => {
    const assetsRoot = await makeCollisionFixture();
    const communityDir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-ext-community-collision-'));
    // Same dirId as makeCollisionFixture()'s existing skill + example.
    await writeCommunityExample(communityDir, 'article-magazine', 'A community remix of the same slug.');

    const index = new ContentIndex(assetsRoot, undefined, () => communityDir);
    const all = await index.listSkills();
    assert.strictEqual(all.length, 3, 'skill + example + community, all three survive');

    const skill = all.find((s) => s.source === 'skill');
    const example = all.find((s) => s.source === 'example');
    const community = all.find((s) => s.source === 'community');
    assert.strictEqual(skill!.id, 'od:prototype:article-magazine', 'the official skill keeps the plain id');
    assert.strictEqual(example!.id, 'od:prototype:article-magazine:example');
    assert.strictEqual(community!.id, 'od:prototype:article-magazine:community');

    const bareIdResolved = await index.getSkill('article-magazine');
    assert.strictEqual(bareIdResolved!.source, 'skill', 'bare-id lookup must still prefer the official skill over the community entry');
  });
});

describe('ContentIndex against the real vendored assets', () => {
  const assetsRoot = path.resolve(__dirname, '..', '..', '..', '..', 'content', 'assets', 'open-design');

  it('gives prototype and mobile templates the state and microcopy craft docs (openspec add-states-and-microcopy-craft)', async () => {
    const index = new ContentIndex(assetsRoot);
    const ids = new Set((await index.craftSections()).map((c) => c.id));
    for (const id of ['ux-writing', 'action-states', 'state-coverage']) assert.ok(ids.has(id), `craft doc ${id}`);
    for (const dir of ['web-prototype', 'saas-landing', 'dashboard', 'mobile-app']) {
      const skill = await index.getSkill(dir);
      for (const id of ['state-coverage', 'ux-writing', 'action-states']) assert.ok(skill?.craftRequires.includes(id), `${dir} requires ${id}`);
    }
  });

  it('finds the local-overlay YouTube thumbnail skill by query, with its aspect hint', async () => {
    const index = new ContentIndex(assetsRoot);
    const results = await index.listSkills('youtube thumbnail');
    const hit = results.find((s) => s.id === 'od:prototype:social-youtube-thumbnail');
    assert.ok(hit, 'expected od:prototype:social-youtube-thumbnail in results');
    assert.ok(hit.examplePrompt);
    const detail = await index.getSkill('od:prototype:social-youtube-thumbnail');
    assert.strictEqual(detail?.aspectHint, '1280×720 (16:9)');
  });

  it("reads a skill's od.craft.requires and a design system's craft applies and exemptions", async () => {
    const index = new ContentIndex(await makeFixture());
    const skill = await index.getSkill('landing-page');
    assert.deepStrictEqual(skill?.craftRequires, ['color', 'anti-ai-slop']);
    const ds = await index.getDesignSystem('acme');
    assert.deepStrictEqual(ds?.craftApplies, ['accessibility-baseline']);
    assert.deepStrictEqual(ds?.craftExemptions, ['anti-ai-slop']);
    assert.deepStrictEqual(ds?.craftSuggested, ['typography', 'color']);
  });

  it("merges craft-requires.json after a skill's own requires, without duplicates", async () => {
    const root = await makeFixture();
    await fs.writeFile(
      path.join(root, 'craft-requires.json'),
      JSON.stringify({ $comment: 'ignored', 'landing-page': ['color', 'ux-writing'], 'growth-deck': ['state-coverage'] }),
    );
    const index = new ContentIndex(root);
    assert.deepStrictEqual((await index.getSkill('landing-page'))?.craftRequires, ['color', 'anti-ai-slop', 'ux-writing']);
    assert.deepStrictEqual((await index.getSkill('growth-deck'))?.craftRequires, ['state-coverage']);
    assert.deepStrictEqual((await index.getSkill('no-mode-skill'))?.craftRequires, []);
  });
});

describe('ContentIndex example gallery tiers', () => {
  async function addExample(root: string, id: string, name: string): Promise<void> {
    await fs.mkdir(path.join(root, 'examples', id), { recursive: true });
    await fs.writeFile(path.join(root, 'examples', id, 'SKILL.md'), `---\nname: ${name}\nod:\n  mode: prototype\n---\n\n# ${name}\n`);
    await fs.writeFile(path.join(root, 'examples', id, 'example.html'), `<!doctype html><h1>${name}</h1>`);
  }

  async function tieredFixture(tiers: unknown): Promise<string> {
    const root = await makeFixture();
    await addExample(root, 'alpha-page', 'Alpha page');
    await addExample(root, 'beta-page', 'Beta page');
    await addExample(root, 'zeta-page', 'Zeta page');
    await addExample(root, 'old-page', 'Old page');
    await fs.writeFile(path.join(root, 'example-tiers.json'), JSON.stringify(tiers));
    return root;
  }

  it('leaves hidden examples out of listings and puts featured first in file order', async () => {
    const root = await tieredFixture({
      $comment: 'ignored',
      'zeta-page': { tier: 'featured' },
      'beta-page': { tier: 'featured' },
      'holo-hero': { tier: 'hidden', reason: 'Broken layout.' },
    });
    const index = new ContentIndex(root);
    const remixable = await index.listSkills(undefined, undefined, undefined, true);
    const ids = remixable.map((s) => s.id);
    assert.deepStrictEqual(ids.slice(0, 2), ['od:prototype:zeta-page', 'od:prototype:beta-page']);
    assert.ok(!ids.some((id) => id.includes('holo-hero')));
    assert.strictEqual(remixable[0].galleryTier, 'featured');
    assert.strictEqual(remixable[0].featured, true);
    assert.ok(!(await index.listSkills()).some((s) => s.id.includes('holo-hero')));
    const hidden = await index.listHiddenExamples();
    assert.deepStrictEqual(hidden.map((s) => [s.id.split(':').pop(), s.galleryTierReason]), [['holo-hero', 'Broken layout.']]);
    // Hidden is out of lists, not out of reach.
    assert.ok((await index.getSkill(hidden[0].id))?.exampleArtifactPath);
  });

  it('names an example from example-titles.json, in lists and by id', async () => {
    const root = await tieredFixture({});
    await fs.writeFile(path.join(root, 'example-titles.json'), JSON.stringify({ $comment: 'ignored', 'holo-hero': 'Soap film: hero', 'beta-page': '  ' }));
    const index = new ContentIndex(root);
    const holo = (await index.listSkills('soap film')).find((s) => s.id.includes('holo-hero'));
    assert.strictEqual(holo?.name, 'Soap film: hero');
    assert.strictEqual((await index.getSkill(holo.id))?.name, 'Soap film: hero');
    assert.strictEqual((await index.getSkill('od:prototype:beta-page'))?.name, 'Beta page');
  });

  it('hides a replaced example until its replacement is hidden; an explicit tier wins', async () => {
    const replaced = new ContentIndex(await tieredFixture({ 'alpha-page': { replaces: ['old-page'] } }));
    const hidden = await replaced.listHiddenExamples();
    assert.deepStrictEqual(hidden.map((s) => [s.id, s.galleryTierReason]), [['od:prototype:old-page', 'Replaced by alpha-page.']]);

    const back = new ContentIndex(await tieredFixture({ 'alpha-page': { tier: 'hidden', replaces: ['old-page'] } }));
    assert.ok((await back.listSkills(undefined, undefined, undefined, true)).some((s) => s.id === 'od:prototype:old-page'));

    const explicit = new ContentIndex(await tieredFixture({ 'alpha-page': { tier: 'featured', replaces: ['old-page'] }, 'old-page': { tier: 'listed' } }));
    assert.ok((await explicit.listSkills(undefined, undefined, undefined, true)).some((s) => s.id === 'od:prototype:old-page'));
  });
});
