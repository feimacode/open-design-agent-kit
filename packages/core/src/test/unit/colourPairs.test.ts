import * as assert from 'node:assert';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import * as path from 'node:path';
import { contrastRatio } from '../../generation/colorMix';
import { completeOtherSchemeTokens, deriveColourPairs, deriveOtherSchemeTokens, literalColour, ON_PAIRS, readableAgainst, schemeOf, TEXT_COLOURS, textGrounds, toLch } from '../../generation/colourPairs';
import { parseSchemeTokens, resolveDesignSystemTokens } from '../../generation/designSystemTokens';

const DESIGN_SYSTEMS_DIR = path.resolve(__dirname, '../../../../content/assets/open-design/design-systems');

describe('readable colour pairs', () => {
  it('keeps a colour that passes and moves one that fails, keeping its hue', () => {
    assert.strictEqual(readableAgainst('#1d4ed8', ['#ffffff']), '#1d4ed8');
    const moved = readableAgainst('#60a5fa', ['#ffffff']);
    assert.ok((contrastRatio(moved, '#ffffff') ?? 0) >= 4.5, moved);
    assert.ok(Math.abs(toLch(moved)[2] - toLch('#60a5fa')[2]) < 8, `hue kept: ${moved}`);
  });

  it('replaces a failing declared --accent-on and keeps the original', () => {
    const tokens = new Map([['--bg', '#ffffff'], ['--accent', '#facc15'], ['--accent-on', '#ffffff']]);
    const pairs = deriveColourPairs(tokens);
    assert.deepStrictEqual(pairs.adjusted, ['--accent-on']);
    assert.strictEqual(pairs.values.get('--accent-on-declared'), '#ffffff');
    assert.ok((contrastRatio(pairs.values.get('--accent-on')!, '#facc15') ?? 0) >= 4.5);
  });

  it('keeps a passing declared pair, and derives the status pairs and text colours', () => {
    const tokens = new Map([['--bg', '#ffffff'], ['--accent', '#1d4ed8'], ['--accent-on', '#ffffff'], ['--warn', '#eab308']]);
    const pairs = deriveColourPairs(tokens);
    assert.ok(!pairs.values.has('--accent-on'));
    assert.ok(pairs.derived.includes('--warn-on'));
    const warnText = pairs.values.get('--warn-text')!;
    assert.ok((contrastRatio(warnText, '#ffffff') ?? 0) >= 4.5, warnText);
  });

  it('reads dark and light blocks without touching the base values', () => {
    const css = ':root{--bg:#fff;--fg:#111} @media (prefers-color-scheme: dark){:root{--bg:#000}} [data-theme="dark"]{--fg:#eee} .light{--bg:#fafafa}';
    assert.deepStrictEqual([...parseSchemeTokens(css, 'dark')], [['--bg', '#000'], ['--fg', '#eee']]);
    assert.deepStrictEqual([...parseSchemeTokens(css, 'light')], [['--bg', '#fafafa']]);
    const r = resolveDesignSystemTokens({ designMd: '# X', tokensCss: css });
    assert.strictEqual(r.tokens.get('--bg'), '#fff');
    assert.strictEqual(r.otherScheme.derived, false);
    assert.strictEqual(r.otherScheme.tokens.get('--bg'), '#000');
  });

  it('derives a dark scheme for a light system and a light one for a dark system', () => {
    const light = deriveOtherSchemeTokens(new Map([['--bg', '#ffffff'], ['--surface', '#f5f5f5'], ['--fg', '#111111'], ['--accent', '#1d4ed8']]), 'dark');
    assert.strictEqual(schemeOf(light), 'dark');
    assert.ok((contrastRatio(literalColour(light, '--accent')!, literalColour(light, '--bg')!) ?? 0) >= 3);
    const r = resolveDesignSystemTokens({ designMd: '# X', tokensCss: ':root{--bg:#0b0b0c;--surface:#151517;--fg:#f4f4f5;--muted:#a1a1aa;--border:#27272a;--accent:#a3e635}' });
    assert.strictEqual(r.scheme, 'dark');
    assert.strictEqual(r.otherScheme.mode, 'light');
    assert.ok(r.otherScheme.derived);
    assert.strictEqual(schemeOf(r.otherScheme.tokens), 'light');
  });

  it('completes a block that states only some roles (openspec add-stated-dark-values)', () => {
    const base = new Map([['--bg', '#ffffff'], ['--surface', '#f4f4f5'], ['--fg', '#111111'], ['--muted', '#52525b'], ['--border', '#d4d4d8'], ['--accent', '#1d4ed8']]);
    const out = completeOtherSchemeTokens(base, 'dark', new Map([['--bg', '#0d1117'], ['--fg', '#e6edf3']]));
    assert.strictEqual(out.get('--bg'), '#0d1117');
    assert.strictEqual(out.get('--fg'), '#e6edf3');
    // Roles it leaves out are derived for dark, not the light values.
    assert.strictEqual(schemeOf(new Map([['--bg', literalColour(out, '--surface')!]])), 'dark', `surface ${out.get('--surface')}`);
    assert.ok((contrastRatio(literalColour(out, '--muted')!, '#0d1117') ?? 0) >= 4.5, `muted ${out.get('--muted')}`);
    assert.ok((contrastRatio(literalColour(out, '--accent')!, '#0d1117') ?? 0) >= 3, `accent ${out.get('--accent')}`);
    const r = resolveDesignSystemTokens({ designMd: '# X', tokensCss: ':root{--bg:#ffffff;--surface:#f4f4f5;--fg:#111111;--accent:#1d4ed8} [data-theme="dark"]{--bg:#0d1117;--fg:#e6edf3}' });
    assert.strictEqual(r.otherScheme.derived, false);
    assert.strictEqual(r.otherScheme.tokens.get('--bg'), '#0d1117');
    assert.notStrictEqual(r.otherScheme.tokens.get('--surface'), '#f4f4f5');
  });

  it('resolves the stated values of every bundled system that states its other scheme', () => {
    const ids = readdirSync(DESIGN_SYSTEMS_DIR).filter((id) => existsSync(path.join(DESIGN_SYSTEMS_DIR, id, 'DESIGN.md')));
    let stated = 0;
    const wrong: string[] = [];
    for (const id of ids) {
      const read = (f: string) => (existsSync(path.join(DESIGN_SYSTEMS_DIR, id, f)) ? readFileSync(path.join(DESIGN_SYSTEMS_DIR, id, f), 'utf8') : undefined);
      const css = [read('tokens.css'), read('tokens.override.css')].filter(Boolean).join('\n');
      const r = resolveDesignSystemTokens({ designMd: read('DESIGN.md') ?? '', tokensCss: read('tokens.css'), overrideCss: read('tokens.override.css') });
      const block = parseSchemeTokens(css, r.otherScheme.mode);
      if (block.size === 0) continue;
      stated++;
      if (r.otherScheme.derived) wrong.push(`${id}: derived despite a block`);
      for (const name of ['--bg', '--surface', '--fg', '--border']) {
        const want = block.get(name);
        if (want && r.otherScheme.tokens.get(name) !== want) wrong.push(`${id}: ${name} ${r.otherScheme.tokens.get(name)} not ${want}`);
      }
    }
    assert.deepStrictEqual(wrong, []);
    // 5 December 2026: cloudflare-kumo, 24 kit-authored iOS systems and 3 upstream systems through the overlay.
    assert.ok(stated >= 28, `stated ${stated}`);
  });

  it('gives every bundled system readable pairs in both schemes', () => {
    const ids = readdirSync(DESIGN_SYSTEMS_DIR).filter((id) => existsSync(path.join(DESIGN_SYSTEMS_DIR, id, 'DESIGN.md')));
    assert.ok(ids.length > 150, String(ids.length));
    const failures: string[] = [];
    let adjusted = 0;
    let dark = 0;
    for (const id of ids) {
      const read = (f: string) => (existsSync(path.join(DESIGN_SYSTEMS_DIR, id, f)) ? readFileSync(path.join(DESIGN_SYSTEMS_DIR, id, f), 'utf8') : undefined);
      const r = resolveDesignSystemTokens({ designMd: read('DESIGN.md') ?? '', tokensCss: read('tokens.css'), overrideCss: read('tokens.override.css') });
      if (r.adjusted.includes('--accent-on')) adjusted++;
      if (r.scheme === 'dark') dark++;
      for (const [label, tokens] of [['', r.tokens], [` (${r.otherScheme.mode})`, r.otherScheme.tokens]] as const) {
        for (const [on, fill] of ON_PAIRS) {
          const a = literalColour(tokens, on);
          const b = literalColour(tokens, fill);
          if (a && b && (contrastRatio(a, b) ?? 0) < 4.49) failures.push(`${id}${label}: ${on} ${a} on ${fill} ${b}`);
        }
        for (const [text] of TEXT_COLOURS) {
          const t = literalColour(tokens, text);
          for (const ground of textGrounds(tokens)) if (t && (contrastRatio(t, ground) ?? 0) < 4.49) failures.push(`${id}${label}: ${text} ${t} on ${ground}`);
        }
      }
    }
    assert.deepStrictEqual(failures, []);
    // Measured on 5 December 2026: about 60 systems had a failing --accent-on, and about 59 are dark-first.
    assert.ok(adjusted > 20, `adjusted ${adjusted}`);
    assert.ok(dark > 20, `dark-first ${dark}`);
  });
});
