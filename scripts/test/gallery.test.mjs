import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');
const tsx = path.join(root, 'node_modules', '.bin', 'tsx');
const pilot = JSON.parse(await fs.readFile(path.join(root, 'gallery', 'pilot.json'), 'utf8'));
const site = JSON.parse(await fs.readFile(path.join(root, 'packages', 'content', 'local', 'gallery-site.json'), 'utf8'));

test('the pilot builds a hub and a spoke per item, with hand-off prompts and downloads', async () => {
  const out = await fs.mkdtemp(path.join(os.tmpdir(), 'gallery-'));
  execFileSync(tsx, [path.join(root, 'scripts', 'build-gallery.ts'), '--out', out, '--no-thumbs'], { cwd: root, stdio: 'pipe' });

  const dsHub = await fs.readFile(path.join(out, 'design-systems', 'index.html'), 'utf8');
  // While the gallery is live the build includes everything, not just the pilot.
  if (!site.live) assert.equal(dsHub.match(/<li class="card/g)?.length, pilot.designSystems.length);
  assert.match(dsHub, /<meta name="robots" content="noindex">/);
  for (const id of pilot.designSystems) assert.ok(dsHub.includes(`href="${id}/"`), `hub links ${id}`);

  const kami = await fs.readFile(path.join(out, 'design-systems', 'kami', 'index.html'), 'utf8');
  assert.match(kami, /Use the Feima Design design system &quot;kami&quot; for my designs\./);
  assert.match(kami, /https:\/\/claude\.ai\/new\?q=/);
  // Open in ChatGPT on the kit prompt; the Claude Design prompt stays Claude-only.
  assert.match(kami, /href="https:\/\/chatgpt\.com\/\?q=Use%20the%20Feima%20Design%20design%20system%20%22kami%22/);
  assert.equal(kami.match(/Open in ChatGPT/g)?.length, 1);
  assert.equal(kami.match(/Open in Claude/g)?.length, 2);
  assert.match(kami, /href="claude\/tokens\.json" download/);
  assert.match(kami, /href="kit\/DESIGN\.md" download/);
  assert.doesNotMatch(kami, /Bundled OpenDesign package/);
  await fs.access(path.join(out, 'design-systems', 'kami', 'preview.html'));
  await fs.access(path.join(out, 'design-systems', 'kami', 'claude', 'design-system.json'));
  assert.match(kami, /data-src="claude\/view\.html"/);
  const view = await fs.readFile(path.join(out, 'design-systems', 'kami', 'claude', 'view.html'), 'utf8');
  assert.match(view, /<h2>Color<\/h2>/);
  assert.match(view, /<code>#f5f4ed<\/code>/);
  assert.match(view, /<h2>README<\/h2>/);
  assert.match(view, /src="cover\.html"/);
  assert.match(await fs.readFile(path.join(out, 'design-systems', 'kami', 'claude', 'cover.html'), 'utf8'), /--bg:/);

  // Compare (openspec add-gallery-compare): a showcase page per system, Compare with… on the spoke, pick mode on the hub, one compare page.
  await fs.access(path.join(out, 'design-systems', 'kami', 'showcase.html'));
  assert.match(kami, /data-src="showcase\.html"/);
  assert.match(kami, /href="\.\.\/#pick=kami"/);
  assert.match(dsHub, /id="compare-mode"/);
  assert.match(dsHub, /data-pick="kami"/);
  assert.match(dsHub, /id="open-compare"/);
  const compare = await fs.readFile(path.join(out, 'design-systems', 'compare', 'index.html'), 'utf8');
  assert.match(compare, /<h1 class="hero">Compare design systems<\/h1>/);
  assert.match(compare, /"kami":\{"t":/);
  assert.match(compare, /showcase\.html/);
  assert.match(compare, /view=visualize/);
  const index = JSON.parse(await fs.readFile(path.join(out, 'gallery.json'), 'utf8'));
  assert.equal(index.hubs.designSystems.compare.max, 4);
  assert.match(index.hubs.designSystems.compare.pattern, /design-systems\/compare\/#ids=/);

  const exHub = await fs.readFile(path.join(out, 'examples', 'index.html'), 'utf8');
  if (!site.live) assert.equal(exHub.match(/<li class="card/g)?.length, pilot.examples.length);
  const poster = await fs.readFile(path.join(out, 'examples', 'gallery-poster-exhibition', 'index.html'), 'utf8');
  assert.match(poster, /<h1>Tidelines: photography exhibition poster<\/h1>/);
  assert.match(poster, /Remix the Feima Design example od:prototype:gallery-poster-exhibition\./);
  assert.match(poster, /href="https:\/\/chatgpt\.com\/\?q=Remix%20the%20Feima%20Design%20example/);
  await fs.access(path.join(out, 'examples', 'gallery-poster-exhibition', 'preview.html'));
  await fs.access(path.join(out, '.nojekyll'));
  // Put it in Claude (openspec add-gallery-example-artifacts): the poster's photos are inlined, so no claude.ai route.
  const artifact = await fs.readFile(path.join(out, 'examples', 'gallery-poster-exhibition', 'artifact.html'), 'utf8');
  assert.match(artifact, /data:image\/webp;base64,/);
  assert.doesNotMatch(artifact, /src="assets\//);
  assert.match(poster, /<h2>Put it in Claude<\/h2>/);
  assert.match(poster, /href="artifact\.html" download/);
  assert.match(poster, new RegExp(`Download ${site.url.replace(/[.]/g, '\\.')}examples/gallery-poster-exhibition/artifact\\.html and publish that file unchanged`));
  assert.doesNotMatch(poster, /id="p-artifact-chat"/);

  const hub = await fs.readFile(path.join(out, 'design-systems', 'index.html'), 'utf8');
  assert.match(hub, /URLSearchParams\(location\.hash/, 'hub reads its filter from the hash');
  const json = JSON.parse(await fs.readFile(path.join(out, 'gallery.json'), 'utf8'));
  assert.equal(json.version, 1);
  assert.equal(json.site, site.url, 'links default to gallery-site.json\'s address');
  if (!site.live) assert.equal(json.designSystems.length, pilot.designSystems.length);
  if (!site.live) assert.equal(json.examples.length, pilot.examples.length);
  const kamiEntry = json.designSystems.find((d) => d.id === 'kami');
  assert.equal(kamiEntry.url, `${site.url}design-systems/kami/`);
  assert.equal(kamiEntry.claudeDesignUrl, `${site.url}design-systems/kami/#claude`);
  assert.ok(kamiEntry.files.claudeDesign.includes(`${site.url}design-systems/kami/claude/tokens.json`));
  assert.equal(kamiEntry.prompts.kit, 'Use the Feima Design design system "kami" for my designs.');
  const posterEntry = json.examples.find((e) => e.slug === 'gallery-poster-exhibition');
  assert.equal(posterEntry.id, 'od:prototype:gallery-poster-exhibition');
  assert.equal(posterEntry.prompts.remix, 'Remix the Feima Design example od:prototype:gallery-poster-exhibition.');
  assert.equal(posterEntry.artifact.url, `${site.url}examples/gallery-poster-exhibition/artifact.html`);
  assert.deepEqual(posterEntry.artifact.routes, ['claude-code', 'download']);
  assert.equal(posterEntry.artifact.bytes, Buffer.byteLength(artifact, 'utf8'));
  assert.ok(json.hubs.examples.tags.length > 0);
});

test('--base-url makes gallery.json links absolute', async () => {
  const out = await fs.mkdtemp(path.join(os.tmpdir(), 'gallery-'));
  execFileSync(tsx, [path.join(root, 'scripts', 'build-gallery.ts'), '--out', out, '--no-thumbs', '--base-url', 'https://example.github.io/kit'], { cwd: root, stdio: 'pipe' });
  const json = JSON.parse(await fs.readFile(path.join(out, 'gallery.json'), 'utf8'));
  assert.equal(json.site, 'https://example.github.io/kit/');
  assert.equal(json.designSystems.find((d) => d.id === 'kami').url, 'https://example.github.io/kit/design-systems/kami/');
  assert.equal(json.hubs.examples.url, 'https://example.github.io/kit/examples/');
});

test('--index drops the noindex tag', async () => {
  const out = await fs.mkdtemp(path.join(os.tmpdir(), 'gallery-'));
  execFileSync(tsx, [path.join(root, 'scripts', 'build-gallery.ts'), '--out', out, '--no-thumbs', '--index'], { cwd: root, stdio: 'pipe' });
  assert.doesNotMatch(await fs.readFile(path.join(out, 'index.html'), 'utf8'), /noindex/);
});

test('the examples hub labels featured examples and lists hidden ones with their reasons', () => {
  const out = execFileSync(
    tsx,
    ['-e', `import { renderHub } from './scripts/build-gallery.ts'; process.stdout.write(renderHub({ kind: 'examples', title: 'Examples', lede: 'x', index: false, items: [{ slug: 'a', title: 'A', summary: '', tags: [], swatches: [], featured: true }], hidden: [{ id: 'od:prototype:old', title: 'Old', reason: 'Replaced by a.' }] }));`],
    { cwd: root, encoding: 'utf8' },
  );
  assert.match(out, /class="card featured"/);
  assert.match(out, /<span class="badge">Featured<\/span>/);
  assert.match(out, /1 example is hidden from this list\. Show it/);
  assert.match(out, /<code>od:prototype:old<\/code>: Replaced by a\./);
});

test('a motion example card plays its film on hover and focus, shows its poster under reduced motion, and films share a Motion tag', () => {
  const out = execFileSync(
    tsx,
    ['-e', `import { renderHub, exampleTags } from './scripts/build-gallery.ts'; process.stdout.write(JSON.stringify({ tags: exampleTags({ mode: 'video', category: 'logo-sting' }), html: renderHub({ kind: 'examples', title: 'Examples', lede: 'x', index: false, items: [{ slug: 'm', title: 'M', summary: '', tags: ['motion'], swatches: [], motion: { video: 'm.mp4', poster: 'm-poster.webp' } }] }) }));`],
    { cwd: root, encoding: 'utf8' },
  );
  const { tags, html } = JSON.parse(out);
  assert.deepEqual(tags, ['motion', 'logo sting']);
  assert.match(html, /<video class="thumb motion" src="thumbs\/m\.mp4" poster="thumbs\/m-poster\.webp" muted loop playsinline preload="none"/);
  assert.match(html, /data-tag="motion"/);
  assert.match(html, /prefers-reduced-motion: reduce/);
  assert.match(html, /addEventListener\('focus',on\)/);
});

test('artifact routes follow the page: chat only for a small page with nothing inlined; none for a blocked host or an oversized page', () => {
  const out = execFileSync(
    tsx,
    [
      '-e',
      `import { planExampleArtifact, renderExampleSpoke } from './scripts/build-gallery.ts';
const small = '<!doctype html><title>x</title><p>' + 'a'.repeat(40_000) + '</p>';
const photo = '<!doctype html><img src="data:image/webp;base64,' + 'A'.repeat(900_000) + '">';
const blocked = '<!doctype html><script src="https://evil.example/x.js"></script>';
const huge = '<!doctype html><p>' + 'a'.repeat(16_500_000) + '</p>';
const allowed = '<!doctype html><script src="https://cdn.tailwindcss.com"></script><p>hi</p>';
const plans = [small, photo, blocked, huge, allowed].map((h) => planExampleArtifact(h));
const item = { slug: 's', title: 'S', summary: '', tags: [], swatches: [] };
const base = { item, id: 'od:x:s', sourcePath: 'a/example.html', hasPreview: true, index: false };
const pages = [plans[0], plans[1]].map((p) => renderExampleSpoke({ ...base, artifact: { ...p.artifact, url: 'https://g.example/examples/s/artifact.html' } }));
process.stdout.write(JSON.stringify({ plans, pages, none: renderExampleSpoke(base) }));`,
    ],
    { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  const { plans, pages, none } = JSON.parse(out);
  assert.deepEqual(plans[0].artifact.routes, ['claude-chat', 'claude-code', 'download']);
  assert.deepEqual(plans[1].artifact.routes, ['claude-code', 'download']);
  assert.equal(plans[2].ok, false);
  assert.match(plans[2].reason, /evil\.example/);
  assert.equal(plans[3].ok, false);
  assert.match(plans[3].reason, /16\.0 MB/);
  assert.deepEqual(plans[4].artifact.routes, ['claude-chat', 'claude-code', 'download']);
  assert.match(pages[0], /id="p-artifact-chat"/);
  assert.match(pages[0], /href="https:\/\/claude\.ai\/new\?q=Fetch%20https%3A%2F%2Fg\.example/);
  assert.doesNotMatch(pages[1], /id="p-artifact-chat"/);
  assert.match(pages[1], /At 900 KB this page is too long/);
  assert.match(pages[1], /id="p-artifact-code"/);
  assert.doesNotMatch(none, /Put it in Claude/);
});
