// The Try it panel on gallery design pages (openspec add-gallery-try-it).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { require as tsRequire } from 'tsx/cjs/api';

const root = path.resolve(import.meta.dirname, '..', '..');
const { trySlots, tryPanel, triedRemixPrompt, withTryFrame, TRY_FRAME_JS } = tsRequire(path.join(root, 'scripts/galleryTryIt.ts'), import.meta.url);
const { designSharing, renderExampleSpoke, remixPrompt } = tsRequire(path.join(root, 'scripts/build-gallery.ts'), import.meta.url);

const POSTER = `<!doctype html><html><head><style>:root{--bg:#0b0806;--fg:#f6ead8;--accent:#f2a541;--muted:#b9a58a}</style></head><body>
<img data-od-field="photo" src="a.webp" alt="">
<h1><b data-od-field="headline">Low Light<br>Sessions</b><span data-od-field="lineup">The   Trio</span></h1>
<a data-od-field="site" href="https://x.example">x</a>
</body></html>`;

test('reads a design\'s text and photo slots and the colours it declares', () => {
  const s = trySlots(POSTER);
  assert.deepEqual(s.fields.map((f) => [f.name, f.type, f.text]), [['headline', 'text', 'Low Light\nSessions'], ['lineup', 'text', 'The Trio'], ['photo', 'image', '']]);
  assert.deepEqual(s.colours.map((c) => [c.name, c.value]), [['--accent', '#f2a541'], ['--bg', '#0b0806'], ['--fg', '#f6ead8']]);
});

test('a design with no text slot gets no panel', () => {
  assert.equal(trySlots('<html><body><img data-od-field="photo" src="a.webp"><h1>Hi</h1></body></html>'), undefined);
  assert.equal(trySlots('<html><body><h1>Hi</h1></body></html>'), undefined);
});

test('the design page shows the panel only for a design with slots, and its frame listens only to the page', () => {
  const item = { slug: 'gig', title: 'Gig', summary: 'A gig poster.', tags: [], swatches: [], type: 'poster' };
  const page = (extra) => renderExampleSpoke({ sharing: designSharing(item, 'examples/gig/', (r) => r, true), item, id: 'od:prototype:gig', sourcePath: 'x', hasPreview: true, index: false, ...extra });
  assert.doesNotMatch(page({}), /id="try"/);
  const withIt = page({ tryIt: trySlots(POSTER) });
  assert.match(withIt, /<details class="try" id="try"/);
  assert.match(withIt, /Try it: change the words, colours and photo/);
  assert.match(withIt, /<textarea data-k="headline" rows="2" maxlength="300">Low Light\nSessions<\/textarea>/);
  assert.match(withIt, /type="color" data-k="--accent" value="#f2a541"/);
  assert.match(withIt, /Nothing leaves your browser/);
  assert.match(tryPanel(trySlots(POSTER), 'Remix "x".', 'T'), /data-base="Remix &quot;x&quot;."/);
  const frame = withTryFrame(POSTER);
  assert.ok(frame.indexOf(TRY_FRAME_JS) < frame.indexOf('</body>'));
  assert.match(TRY_FRAME_JS, /e\.source!==parent/);
});

test('the remix prompt carries only the changed values', () => {
  const base = remixPrompt('od:prototype:gig');
  assert.equal(triedRemixPrompt(base, {}), base);
  assert.equal(triedRemixPrompt(base, { headline: 'Blue\nRoom', '--accent': '#3fa7ff' }), 'Remix the Feima Design example od:prototype:gig with the values I tried in the gallery: {"headline":"Blue\\nRoom","--accent":"#3fa7ff"}');
});
