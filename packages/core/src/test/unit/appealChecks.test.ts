import * as assert from 'node:assert';
import { PNG } from 'pngjs';
import { appealFromMeasures, hueDistance, isVisualKind, lch, lightness, lightnessSpread } from '../../export/appealChecks';

function png(fill: (x: number, y: number) => [number, number, number]): Buffer {
  const img = new PNG({ width: 100, height: 100 });
  for (let y = 0; y < 100; y++)
    for (let x = 0; x < 100; x++) {
      const [r, g, b] = fill(x, y);
      const i = (y * 100 + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  return PNG.sync.write(img);
}

const page = (over: Partial<Parameters<typeof appealFromMeasures>[0]['page']> = {}) => ({ colours: [], tokens: [], imagery: 0.5, allow: { valueRange: false, imagery: false }, ...over });

describe('appeal checks (openspec add-gallery-grade-bar)', () => {
  it('measures lightness and hue', () => {
    assert.strictEqual(Math.round(lightness(255, 255, 255)), 100);
    assert.strictEqual(Math.round(lightness(0, 0, 0)), 0);
    assert.ok(lch(128, 128, 128).c < 1);
    assert.ok(Math.abs(lch(255, 0, 0).h - 40) < 2);
    assert.strictEqual(hueDistance(350, 10), 20);
  });

  it('value-range: a washed-out screen warns, one with a real dark does not', () => {
    const dim = lightnessSpread(png(() => [235, 232, 225]));
    const contrasty = lightnessSpread(png((x) => (x < 20 ? [20, 20, 30] : [240, 238, 230])));
    const dimFindings = appealFromMeasures({ spread: dim, page: page(), visual: false, where: 'The first screen' });
    assert.deepStrictEqual(dimFindings.map((f) => f.check), ['value-range']);
    assert.match(dimFindings[0].message, /light and washed out/);
    assert.deepStrictEqual(appealFromMeasures({ spread: contrasty, page: page(), visual: false, where: 'The first screen' }), []);
    assert.deepStrictEqual(appealFromMeasures({ spread: dim, page: page({ allow: { valueRange: true, imagery: false } }), visual: false, where: 'x' }), []);
  });

  it('palette-harmony: a large colour far from every design-system hue warns; neutrals and small areas do not', () => {
    const tokens = [{ r: 30, g: 90, b: 200 }]; // blue
    const colours = [
      { hex: '#e03a3a', r: 224, g: 58, b: 58, area: 0.1, selector: 'section.promo' }, // red, off-palette
      { hex: '#3070e0', r: 48, g: 112, b: 224, area: 0.3, selector: 'header' }, // blue, on palette
      { hex: '#f5f5f5', r: 245, g: 245, b: 245, area: 0.5, selector: 'body' }, // neutral
      { hex: '#20c040', r: 32, g: 192, b: 64, area: 0.01, selector: 'span.dot' }, // green, too small
    ];
    const findings = appealFromMeasures({ page: page({ tokens, colours }), visual: false, where: 'x' });
    assert.deepStrictEqual(findings.map((f) => f.check), ['palette-harmony']);
    assert.match(findings[0].message, /#e03a3a \(10% of the area, on section\.promo\)/);
    assert.deepStrictEqual(appealFromMeasures({ page: page({ colours }), visual: false, where: 'x' }), [], 'no design-system colours, no check');
  });

  it('missing-imagery: only for visual kinds', () => {
    assert.deepStrictEqual(appealFromMeasures({ page: page({ imagery: 0.05 }), visual: true, where: 'The card' }).map((f) => f.check), ['missing-imagery']);
    assert.deepStrictEqual(appealFromMeasures({ page: page({ imagery: 0.05 }), visual: false, where: 'The card' }), []);
    assert.deepStrictEqual(appealFromMeasures({ page: page({ imagery: 0.4 }), visual: true, where: 'The card' }), []);
    assert.ok(isVisualKind(undefined, 'od:prototype:poster-hero:example'));
    assert.ok(isVisualKind(undefined, 'od:prototype:saas-landing'));
    assert.ok(isVisualKind('poster', undefined));
    assert.ok(!isVisualKind('deck', 'od:deck:simple-deck'));
    assert.ok(!isVisualKind('html', 'od:prototype:changelog-page'));
  });
});

describe('image treatment in the brief (openspec add-gallery-grade-bar)', () => {
  it('passes the filter and the duotone pair on, and says nothing without them', async () => {
    const { composeImageTreatmentSection } = await import('../../generation/composeInstructions');
    const filter = composeImageTreatmentSection(':root { --bg: #fff; --image-treatment: saturate(0.9) contrast(1.05) sepia(0.08); }');
    assert.match(filter ?? '', /filter: var\(--image-treatment\)/);
    assert.match(filter ?? '', /saturate\(0\.9\) contrast\(1\.05\) sepia\(0\.08\)/);
    const duo = composeImageTreatmentSection(':root { --image-duotone-dark: #1b1f3a; --image-duotone-light: #f2c14e; }');
    assert.match(duo ?? '', /var\(--image-duotone-dark\)` \(#1b1f3a\)/);
    assert.strictEqual(composeImageTreatmentSection(':root { --bg: #fff; }'), undefined);
    assert.strictEqual(composeImageTreatmentSection(':root { --image-duotone-dark: #000; }'), undefined);
  });
});
