import * as assert from 'node:assert';
import { applyTryValues, declaredColours } from '../../templates/tryValues';

const PAGE = '<!doctype html><html><head><style>:root{--bg:#fff;--accent:#F2A541}.x{--accent:#000000}</style></head><body><h1 data-od-field="headline">Old</h1><img data-od-field="photo" src="a.webp"><a data-od-field="site" href="https://a.example">a</a></body></html>';

describe('values tried in the gallery', () => {
  it('reads the colours a page declares, first value each', () => {
    assert.deepStrictEqual(declaredColours(PAGE), [{ name: '--bg', value: '#ffffff' }, { name: '--accent', value: '#f2a541' }]);
  });

  it('puts words in text slots and colours on the page, and leaves out the rest', () => {
    const r = applyTryValues(PAGE, { headline: 'New <b>\nline', '--accent': '#3FA7FF', '--muted': '#111111', '--bg': 'red', photo: 'data:image/png;base64,AA', site: 'https://evil.example', other: 'x', long: 'y'.repeat(301) });
    assert.match(r.html, /<h1 data-od-field="headline">New &lt;b&gt;<br>line<\/h1>/);
    assert.match(r.html, /<style data-od-try="gallery">:root \{ --accent: #3fa7ff !important; \}<\/style><\/head>/);
    assert.match(r.html, /src="a\.webp"/);
    assert.match(r.html, /href="https:\/\/a\.example"/);
    assert.deepStrictEqual(r.applied, ['headline', '--accent']);
    assert.deepStrictEqual(r.ignored, ['--muted', '--bg', 'photo', 'site', 'other', 'long']);
  });

  it('leaves the page as it was when nothing fits', () => {
    assert.strictEqual(applyTryValues(PAGE, { other: 'x' }).html, PAGE);
  });
});
