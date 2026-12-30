import * as assert from 'node:assert';
import { componentPreviewsFromSheet } from '../../generation/claudeDesignSystem';
import { componentSheetWithTokens } from '../../generation/designSystemPreview';
import { componentSectionForBrief } from '../../generation/motionBrief';
import type { DesignSystemDetail } from '../../content/contentIndex';

const SHEET = '<!doctype html><html><head><style>:root{--accent:#533afd}.x{color:var(--accent)}</style></head><body class="page"><section class="hero" data-od-id="hero">Hi</section><section data-od-id="pricing">Plans</section></body></html>';

describe('component sheets', () => {
  it('appends tokens.css and the override after the sheet’s own styles', () => {
    const html = componentSheetWithTokens(SHEET, { tokensCss: ':root{--accent:#533afd}', tokensOverrideCss: ':root{--accent:#ff0000}' });
    const at = html.indexOf('data-feima-tokens');
    assert.ok(at > html.indexOf('.x{'), 'tokens come after the sheet styles');
    assert.ok(html.indexOf('#ff0000') > at);
    assert.ok(!componentSheetWithTokens(SHEET, { tokensCss: '</style><script>' }).includes('</style><script>'));
  });

  it('cuts one Claude Design preview per section', () => {
    const previews = componentPreviewsFromSheet(SHEET, ':root{--accent:#000}');
    assert.deepStrictEqual(previews.map((p) => p.name), ['Hero', 'Pricing']);
    assert.match(previews[1].html, /^<!-- @dsCard height=\d+ -->/);
    assert.ok(previews[1].html.includes('Plans') && !previews[1].html.includes('>Hi<'));
    assert.ok(previews[0].html.includes('<body class="page">'));
  });

  it('points the brief at the sheet when the brief names a part it shows', () => {
    const ds = { id: 'acme', name: 'Acme', body: '# Acme', componentSheetPath: '/x/components.html' } as DesignSystemDetail;
    assert.match(componentSectionForBrief(ds, 'A pricing page with three tiers') ?? '', /components\.html/);
    assert.strictEqual(componentSectionForBrief(ds, 'A gig poster for Friday'), undefined);
  });
});
