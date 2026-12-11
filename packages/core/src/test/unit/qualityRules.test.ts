import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { checkedRulesForCraft, QUALITY_RULES, renderQualityRulesDoc, ruleFor, ruleTag } from '../../content/qualityRules';
import { withRule } from '../../poster/preflight';

const PACKAGES = path.resolve(__dirname, '../../../..');
const SRC = path.join(PACKAGES, 'core', 'src');
const CRAFT_DIRS = [path.join(PACKAGES, 'content', 'local', 'craft'), path.join(PACKAGES, 'content', 'assets', 'open-design', 'craft')];

/** The files whose findings are design-quality findings; every code they emit needs a catalogue entry. */
const QUALITY_SOURCES = [
  'export/checkArtifact.ts',
  'export/structuralChecks.ts',
  'export/schemeChecks.ts',
  'poster/pageScripts.ts',
  'export/siteAudit.ts',
  'export/brandChecks.ts',
  'export/motionAudit.ts',
  'export/screenChecks.ts',
  'generation/appDesignSystem.ts',
  'export/svgChecks.ts',
  'export/svgRenderChecks.ts',
  'export/svgExport.ts',
];

/** Codes these files emit that are about the edit, the run or print set-up, not design quality. */
const NOT_QUALITY = new Set([
  'edit-no-effect', 'edit-out-of-scope', 'edit-regression', 'edit-unchecked', 'edit-unknown',
  'stale-sources', 'app-design-system-stale', 'reference-timing-drift', 'token-missing', 'device-double-frame',
  'a11y', // the site audit's group key; findings carry a11y-<rule>
  'svg-not-a-drawing', 'svg-picture-skipped', 'svg-text-live', // SVG export run notes
]);

async function craftDoc(doc: string): Promise<string | undefined> {
  for (const dir of CRAFT_DIRS) {
    const text = await fs.readFile(path.join(dir, `${doc}.md`), 'utf8').catch(() => undefined);
    if (text !== undefined) return text;
  }
  return undefined;
}

describe('quality rule catalogue', () => {
  it('has unique ids, and every checked rule a severity', () => {
    const ids = QUALITY_RULES.map((r) => r.id);
    assert.deepStrictEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
    for (const r of QUALITY_RULES) if (r.enforcement === 'check') assert.ok(r.severity, `${r.id} has no severity`);
  });

  it('covers every finding code the quality checks emit', async () => {
    const missing: string[] = [];
    for (const file of QUALITY_SOURCES) {
      const text = await fs.readFile(path.join(SRC, file), 'utf8');
      for (const m of text.matchAll(/check: '([a-z0-9-]+)'/g)) {
        if (!NOT_QUALITY.has(m[1]) && !ruleFor(m[1])) missing.push(`${file}: ${m[1]}`);
      }
    }
    assert.deepStrictEqual([...new Set(missing)], []);
  });

  it('points only at craft headings that exist', async () => {
    const broken: string[] = [];
    for (const r of QUALITY_RULES) {
      if (!r.craft) continue;
      const text = await craftDoc(r.craft.doc);
      if (text === undefined) broken.push(`${r.id}: no craft doc ${r.craft.doc}`);
      else if (!text.split('\n').some((line) => /^#{2,4} /.test(line) && line.replace(/^#+ /, '').trim() === r.craft!.heading)) broken.push(`${r.id}: ${r.craft.doc} has no heading "${r.craft.heading}"`);
    }
    assert.deepStrictEqual(broken, []);
  });

  it('matches axe rules by family and tags them with their source', () => {
    assert.strictEqual(ruleFor('a11y-label')?.id, 'a11y-*');
    assert.strictEqual(ruleFor('contrast')?.id, 'contrast');
    assert.strictEqual(ruleFor('no-such-code'), undefined);
    assert.match(ruleTag('contrast') ?? '', /^WCAG 1\.4\.3$/);
  });

  it('adds the rule to a finding and lists checked rules per craft doc', () => {
    const f = withRule({ check: 'tap-target', severity: 'warning', message: 'small' });
    assert.strictEqual(f.rule?.enforcement, 'check');
    assert.ok(checkedRulesForCraft('accessibility-baseline').some((r) => r.id === 'contrast'));
  });

  it('matches the generated reference page', async () => {
    const doc = await fs.readFile(path.join(PACKAGES, '..', 'docs', 'reference', 'quality-rules.md'), 'utf8');
    assert.strictEqual(doc, renderQualityRulesDoc(), 'run `npm run generate:quality-rules`');
  });
});
