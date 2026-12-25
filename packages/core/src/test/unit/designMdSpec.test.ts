import * as assert from 'node:assert';
import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { designMdBody, hasDesignMdFrontMatter, readDesignMdSpec } from '../../generation/designMdSpec';
import { resolveDesignSystemTokens, resolveTokenValue, specTokensCss, tokensCssWithPairs } from '../../generation/designSystemTokens';
import { buildDesignSystemTokensCss } from '../../generation/designSystemImport';
import { toClaudeDesignSystem } from '../../generation/claudeDesignSystem';
import { componentSectionForBrief } from '../../generation/motionBrief';
import { designMdFrontMatter } from '../../workspace/projectContext';

const FIXTURES = path.resolve(__dirname, '../../../src/test/fixtures/designMdSpec');
const fixture = (name: string) => readFileSync(path.join(FIXTURES, `${name}.DESIGN.md`), 'utf8');
const DESIGN_SYSTEMS_DIR = path.resolve(__dirname, '../../../../content/assets/open-design/design-systems');
const bundled = (id: string, file: string) => readFileSync(path.join(DESIGN_SYSTEMS_DIR, id, file), 'utf8');

describe('readDesignMdSpec', () => {
  it('reads awesome-design-md Stripe front matter onto the token contract', () => {
    const r = resolveDesignSystemTokens({ designMd: fixture('stripe') });
    const v = (n: string) => resolveTokenValue(r.tokens, n);
    assert.strictEqual(r.spec.isSpec, true);
    assert.strictEqual(v('--accent'), '#533afd');
    assert.strictEqual(v('--bg'), '#ffffff');
    assert.strictEqual(v('--fg'), '#0d253d');
    assert.ok(v('--font-body')?.startsWith('sohne-var'), v('--font-body'));
    assert.strictEqual(v('--radius-pill'), '9999px');
    assert.ok(r.fromSpec.includes('--accent') && !r.fromDesignMd.includes('--bg'));
    assert.deepStrictEqual(r.spec.problems, []);
  });

  it('keeps unknown colour names as --color-<name> and lists them', () => {
    const r = readDesignMdSpec(fixture('stripe'));
    assert.strictEqual(r.tokens.get('--color-canvas-cream'), '#f5e9d4');
    assert.ok(r.unmapped.includes('canvas-cream'));
    assert.ok(!r.unmapped.includes('primary'));
  });

  it('resolves component references, including composite typography', () => {
    const r = readDesignMdSpec(fixture('vercel'));
    assert.ok(r.components.length > 10);
    for (const c of r.components) for (const v of Object.values(c.props)) assert.ok(!/\{[a-z]+\./.test(v), `${c.name}: ${v}`);
  });

  it('reports invalid YAML and falls back to the prose', () => {
    const md = fixture('raycast-invalid');
    const r = resolveDesignSystemTokens({ designMd: md });
    assert.strictEqual(r.spec.problems[0]?.code, 'design-md-yaml-invalid');
    assert.ok(typeof r.spec.problems[0]?.line === 'number');
    assert.ok(r.tokens.has('--accent'));
    assert.ok(r.fromDesignMd.length > 0);
  });

  it('merges interleaved yaml blocks and ignores example blocks', () => {
    const md = [
      '---',
      'version: alpha',
      'name: Daylight Prestige',
      '---',
      '',
      '## Colors',
      '',
      '```yaml',
      'colors:',
      '  primary: "#B8422E"',
      '  neutral: "#1A1C1E"',
      '```',
      '',
      '## Typography',
      '',
      '```yaml',
      'typography:',
      '  body-md:',
      '    fontFamily: Public Sans',
      '    fontSize: 16px',
      '    lineHeight: 1.5',
      '```',
      '',
      '```yaml',
      'build:',
      '  script: npm run docs',
      '```',
    ].join('\n');
    const r = readDesignMdSpec(md);
    assert.strictEqual(r.name, 'Daylight Prestige');
    assert.strictEqual(r.tokens.get('--accent'), '#b8422e');
    assert.strictEqual(r.tokens.get('--font-body'), '"Public Sans", sans-serif');
    assert.strictEqual(r.tokens.get('--leading-body'), '1.5');
    assert.deepStrictEqual(r.problems, []);
  });

  it('reports a token group defined twice and a missing reference', () => {
    const md = ['---', 'colors:', '  primary: "#111111"', 'components:', '  button:', '    backgroundColor: "{colors.nope}"', '---', '', '```yaml', 'colors:', '  primary: "#222222"', '```'].join('\n');
    const r = readDesignMdSpec(md);
    assert.strictEqual(r.tokens.get('--accent'), '#111111');
    assert.deepStrictEqual(r.problems.map((p) => p.code).sort(), ['design-md-duplicate-key', 'design-md-missing-reference']);
  });

  it('maps light and dark colour groups to schemes', () => {
    const md = ['---', 'colors:', '  primary: "#0055ff"', '  light:', '    background: "#ffffff"', '    text: "#111111"', '  dark:', '    background: "#0a0a0a"', '    text: "#f5f5f5"', '---', '# Twin'].join('\n');
    const spec = readDesignMdSpec(md);
    assert.strictEqual(spec.tokens.get('--bg'), '#ffffff');
    assert.strictEqual(spec.schemes.dark?.get('--bg'), '#0a0a0a');
    const r = resolveDesignSystemTokens({ designMd: md });
    assert.strictEqual(r.otherScheme.mode, 'dark');
    assert.strictEqual(r.otherScheme.derived, false);
    assert.strictEqual(resolveTokenValue(r.otherScheme.tokens, '--bg'), '#0a0a0a');
  });

  it('writes unitless zero as 0px and drops unsafe values', () => {
    const md = ['---', 'colors:', '  primary: "red;}</style>"', '  background: "#fff"', 'rounded:', '  sm: 0', '---'].join('\n');
    const r = readDesignMdSpec(md);
    assert.strictEqual(r.tokens.has('--accent'), false);
    assert.strictEqual(r.tokens.get('--radius-sm'), '0px');
    assert.ok(r.problems.some((p) => p.code === 'design-md-bad-value'));
  });

  it('treats a prose-only DESIGN.md as not a spec file', () => {
    const md = designMdBody(bundled('kami', 'DESIGN.md'));
    assert.strictEqual(hasDesignMdFrontMatter(md), false);
    assert.strictEqual(readDesignMdSpec(md).isSpec, false);
    assert.strictEqual(designMdBody(md), md);
  });
});

describe('generated catalogue front matter (add-catalogue-design-md-tokens)', () => {
  it('marks bundled front matter as generated and resolves the same tokens with or without it', () => {
    for (const id of ['kami', 'stripe', 'github', 'apple-music-ios']) {
      const md = bundled(id, 'DESIGN.md');
      const spec = readDesignMdSpec(md);
      assert.strictEqual(spec.isSpec, true, id);
      assert.strictEqual(spec.generated, true, id);
      const tokensCss = bundled(id, 'tokens.css');
      const withFm = resolveDesignSystemTokens({ designMd: md, tokensCss });
      const without = resolveDesignSystemTokens({ designMd: designMdBody(md), tokensCss });
      assert.deepStrictEqual([...withFm.tokens], [...without.tokens], id);
      assert.deepStrictEqual(withFm.fromSpec, [], id);
    }
  });

  it('reads generated front matter when the file travels without its tokens.css', () => {
    const md = bundled('stripe', 'DESIGN.md');
    const r = resolveDesignSystemTokens({ designMd: md });
    assert.strictEqual(resolveTokenValue(r.tokens, '--accent'), resolveTokenValue(resolveDesignSystemTokens({ designMd: md, tokensCss: bundled('stripe', 'tokens.css') }).tokens, '--accent'));
    assert.ok(r.fromSpec.includes('--accent'));
  });
});

describe('resolver order with DESIGN.md spec tokens', () => {
  it('lets tokens.css win over front matter', () => {
    const designMd = ['---', 'colors:', '  primary: "#171717"', '  background: "#fafafa"', '---', '# Acme'].join('\n');
    const r = resolveDesignSystemTokens({ designMd, tokensCss: ':root { --accent: #0070f3; }' });
    assert.strictEqual(r.tokens.get('--accent'), '#0070f3');
    assert.strictEqual(r.tokens.get('--bg'), '#fafafa');
    assert.ok(r.fromSpec.includes('--bg') && !r.fromSpec.includes('--accent'));
  });
});

describe('written front matter reads back', () => {
  for (const id of ['kami', 'stripe', 'linear-app']) {
    it(`round-trips ${id}`, () => {
      const ds = { name: id, summary: 'x', body: bundled(id, 'DESIGN.md'), tokensCss: bundled(id, 'tokens.css') };
      const fm = designMdFrontMatter(ds);
      assert.ok(fm.startsWith('---\nversion: alpha\n'));
      const original = resolveDesignSystemTokens({ designMd: ds.body, tokensCss: ds.tokensCss });
      const back = readDesignMdSpec(`${fm}\n\n# ${id}\n`);
      assert.ok(back.tokens.size > 10, `${id}: ${back.tokens.size} tokens`);
      for (const [name, value] of back.tokens) {
        if (name.startsWith('--color-')) continue;
        const want = resolveTokenValue(original.tokens, name)!;
        if (name.startsWith('--font-')) assert.strictEqual(value.split(',')[0].replace(/"/g, '').trim(), want.split(',')[0].replace(/["']/g, '').trim(), `${id} ${name}`);
        else assert.strictEqual(value.toLowerCase(), want.toLowerCase(), `${id} ${name}`);
      }
    });
  }
});

describe('componentSectionForBrief', () => {
  it('lists the active system spec components', () => {
    const detail = { id: 'user:linear', name: 'Linear', summary: '', category: undefined, craftSuggested: [], craftApplies: [], craftExemptions: [], source: 'user' as const, body: fixture('linear'), hasTokens: false };
    const section = componentSectionForBrief(detail);
    assert.ok(section?.startsWith('## Component recipes'));
    assert.ok(/- `button-primary`: /.test(section!), section);
  });

  it('is empty for a prose-only system', () => {
    const detail = { id: 'kami', name: 'Kami', summary: '', category: undefined, craftSuggested: [], craftApplies: [], craftExemptions: [], source: 'built-in' as const, body: bundled('kami', 'DESIGN.md'), hasTokens: true, tokensCss: bundled('kami', 'tokens.css') };
    assert.strictEqual(componentSectionForBrief(detail), undefined);
  });
});

describe('spec DESIGN.md as a custom design system', () => {
  it('is not marked approximated: its tokens are its own', () => {
    assert.strictEqual(resolveDesignSystemTokens({ designMd: fixture('stripe') }).approximated, false);
    assert.strictEqual(resolveDesignSystemTokens({ designMd: '# Acme\n\n- Primary: #0B1F3A\n' }).approximated, true);
  });

  it('writes its front-matter tokens as tokens.css on import and export', () => {
    const css = specTokensCss(fixture('stripe'))!;
    assert.match(css, /--accent: #533afd;/);
    assert.strictEqual(specTokensCss('# Acme\n\nProse only.\n'), undefined);
    const imported = buildDesignSystemTokensCss(fixture('stripe'), 'stripe.md')!;
    assert.match(imported, /^\/\* Imported from stripe\.md: DESIGN\.md front matter/);
    const exported = toClaudeDesignSystem({ name: 'S', id: 'user:s', designMd: fixture('stripe'), tokensCss: tokensCssWithPairs({ designMd: fixture('stripe'), tokensCss: css }) });
    assert.match(exported.files['project/tokens.json'], /#533afd/i);
  });
});
