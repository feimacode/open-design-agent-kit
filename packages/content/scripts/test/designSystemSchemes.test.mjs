import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { extractOtherScheme, otherSchemeBlock } from '../iosExtraction.mjs';
import {
  checkSchemes,
  declaresScheme,
  joinOverride,
  schemeCss,
  schemePartProblems,
  SCHEME_PART_MARKER,
  splitOverride,
  validateSchemeEntry,
  writeSchemeOverrides,
} from '../designSystemSchemes.mjs';
import { applyLocalOverlay, findRedundantOverrides } from '../apply-local-overlay.mjs';

// ---------- extracting the stated other scheme ----------

const LIGHT_FIRST = `# App

## 1. Visual Theme
A light app with a dark mode.

## 2. Color Palette & Roles

### Primary
- **Brand Red** (\`#FA2D48\`): Play button, primary action.

### Canvas & Surfaces (Light Mode)
- **Canvas White** (\`#FFFFFF\`): Primary light canvas.
- **Surface 1** (\`#F2F2F7\`): Card backgrounds.
- **Divider** (\`#C6C6C8\`): Hairline between rows.

### Canvas & Surfaces (Dark Mode)
- **Canvas Black** (\`#000000\`): Primary dark canvas.
- **Surface 1 Dark** (\`#1C1C1E\`): Card backgrounds.
- **Divider Dark** (\`#38383A\`): Hairlines in dark mode.

### Text (Dark Mode)
- **Label Primary Dark** (\`#FFFFFF\`): Track titles.
- **Label Secondary Dark** (\`#EBEBF5\` at 60% opacity): Artist names on dark.

## 3. Typography
`;

const DARK_FIRST = `# App

## 2. Color Palette & Roles

### Surfaces (Dark — default)
- **Background** (\`#0B0B0C\`): App background.
- **Text Primary** (\`#F4F4F5\`): Body text.

### Surfaces (Light)
- **Light Background** (\`#FFFFFF\`): Background in light mode.
- **Light Surface** (\`#F4F4F5\`): Cards in light mode.
- **Light Text** (\`#111111\`): Text in light mode.
`;

test('extractOtherScheme reads the stated dark roles, flattening an opacity onto the canvas', () => {
  const s = extractOtherScheme(LIGHT_FIRST);
  assert.equal(s.mode, 'dark');
  assert.equal(s.values['--bg'], '#000000');
  assert.equal(s.values['--surface'], '#1C1C1E');
  assert.equal(s.values['--border'], '#38383A');
  assert.equal(s.values['--fg'], '#FFFFFF');
  assert.equal(s.values['--muted'], '#8D8D93', 'EBEBF5 at 60% on black');
  assert.match(s.sources['--muted'], /«Label Secondary Dark» under "Text \(Dark Mode\)" at 60% on --bg/);
  assert.equal(s.values['--accent'], undefined, 'no accent stated for dark');
});

test('extractOtherScheme reads a light block for a dark-first app', () => {
  const s = extractOtherScheme(DARK_FIRST);
  assert.equal(s.mode, 'light');
  assert.deepEqual(s.values, { '--bg': '#FFFFFF', '--surface': '#F4F4F5', '--fg': '#111111' });
});

test('extractOtherScheme returns null with fewer than three stated roles or a canvas in the wrong mode', () => {
  assert.equal(extractOtherScheme(LIGHT_FIRST.replace(/### Canvas & Surfaces \(Dark Mode\)[\s\S]*## 3\./, '## 3.')), null);
  assert.equal(extractOtherScheme(LIGHT_FIRST.replace('`#000000`): Primary dark canvas', '`#F0F0F0`): Primary dark canvas')), null);
});

test('otherSchemeBlock writes a data-theme block with each value\'s source', () => {
  const css = otherSchemeBlock(extractOtherScheme(LIGHT_FIRST));
  assert.match(css, /\[data-theme="dark"\] \{\n  --bg: #000000; \/\* «Canvas Black» under "Canvas & Surfaces \(Dark Mode\)" \*\//);
  assert.ok(css.indexOf('--bg') < css.indexOf('--surface') && css.indexOf('--surface') < css.indexOf('--fg'));
});

// ---------- scheme entries for upstream systems ----------

const ENTRY = {
  mode: 'dark',
  values: { '--bg': '#0D1117', '--fg': '#E6EDF3' },
  sources: { '--bg': 'DESIGN.md «Dark Canvas»', '--fg': 'DESIGN.md «Dark Fg»' },
  reviewed: '2026-12-06',
};

test('validateSchemeEntry accepts a reviewed entry and names what is wrong otherwise', () => {
  assert.deepEqual(validateSchemeEntry('github', ENTRY), []);
  const bad = validateSchemeEntry('x', { mode: 'dim', values: { '--radius-sm': '4px', '--bg': '#000' }, sources: {} });
  assert.ok(bad.some((p) => /mode must be/.test(p)));
  assert.ok(bad.some((p) => /--radius-sm is not a contract colour role/.test(p)));
  assert.ok(bad.some((p) => /--bg must be a #rrggbb hex/.test(p)));
  assert.ok(bad.some((p) => /--bg has no source line/.test(p)));
  assert.ok(bad.some((p) => /must be marked "status": "draft"/.test(p)));
});

test('splitOverride and joinOverride keep the audit\'s :root part and the scheme part apart', () => {
  const root = '/* generated */\n:root {\n  --accent: #f00;\n}\n';
  const scheme = schemeCss(ENTRY);
  const both = joinOverride(root, scheme);
  assert.deepEqual(splitOverride(both), { root, scheme });
  const only = joinOverride(undefined, scheme);
  assert.ok(only.startsWith(':root {}'), 'a scheme-only file keeps an empty :root');
  assert.deepEqual(splitOverride(only), { root: undefined, scheme });
  assert.equal(joinOverride(root, undefined), root);
  assert.deepEqual(splitOverride(root), { root, scheme: undefined });
});

test('declaresScheme finds an upstream block for the mode', () => {
  assert.ok(declaresScheme(':root{} [data-theme="dark"]{--bg:#000}', 'dark'));
  assert.ok(declaresScheme(':root{} @media (prefers-color-scheme: dark){:root{--bg:#000}}', 'dark'));
  assert.ok(!declaresScheme(':root{--bg:#fff} /* .dark is coming */', 'dark'));
  assert.ok(!declaresScheme(':root{} [data-theme="dark"]{--bg:#000}', 'light'));
});

test('schemePartProblems allows one block of contract colour roles', () => {
  assert.deepEqual(schemePartProblems('a', joinOverride(undefined, schemeCss(ENTRY))), []);
  const two = `:root {}\n\n${SCHEME_PART_MARKER}\n[data-theme="dark"] { --bg: #000; }\n[data-theme="light"] { --bg: #fff; }\n`;
  assert.ok(schemePartProblems('a', two).some((p) => /exactly one block, has 2/.test(p)));
  const other = `:root {}\n\n${SCHEME_PART_MARKER}\n[data-theme="dark"] { --radius-sm: 2px; }\n`;
  assert.ok(schemePartProblems('a', other).some((p) => /sets --radius-sm/.test(p)));
});

async function fixture() {
  const assets = await fs.mkdtemp(path.join(os.tmpdir(), 'od-schemes-assets-'));
  const local = await fs.mkdtemp(path.join(os.tmpdir(), 'od-schemes-local-'));
  for (const id of ['github', 'ibm']) {
    await fs.mkdir(path.join(assets, 'design-systems', id), { recursive: true });
    await fs.writeFile(path.join(assets, 'design-systems', id, 'DESIGN.md'), `# ${id}\n`);
    await fs.writeFile(path.join(assets, 'design-systems', id, 'tokens.css'), ':root{--bg:#ffffff;--fg:#111111;}');
  }
  await fs.mkdir(path.join(local, 'design-systems', 'ibm'), { recursive: true });
  await fs.writeFile(path.join(local, 'design-systems', 'ibm', 'tokens.override.css'), '/* generated */\n:root {\n  --accent: #0f62fe;\n}\n');
  return { assets, local };
}

test('writeSchemeOverrides generates reviewed entries only, keeping an existing :root part, and checkSchemes agrees', async () => {
  const { assets, local } = await fixture();
  const ibm = { ...ENTRY, values: { '--bg': '#161616' }, sources: { '--bg': 'DESIGN.md «Background»' } };
  const draft = { ...ENTRY, reviewed: undefined, status: 'draft' };
  await fs.writeFile(path.join(local, 'design-system-schemes.json'), JSON.stringify({ github: draft, ibm }));
  let check = await checkSchemes(assets, local);
  assert.ok(check.failures.some((f) => /^ibm: the scheme part/.test(f)), JSON.stringify(check));
  assert.deepEqual(check.drafts, ['github']);

  const changed = await writeSchemeOverrides(local);
  assert.deepEqual(changed, ['wrote ibm/tokens.override.css']);
  const css = await fs.readFile(path.join(local, 'design-systems', 'ibm', 'tokens.override.css'), 'utf8');
  assert.match(css, /^\/\* generated \*\/\n:root \{\n  --accent: #0f62fe;\n\}\n\n\/\* scheme: generated/);
  assert.match(css, /\[data-theme="dark"\] \{\n  --bg: #161616;/);
  assert.equal(await fs.stat(path.join(local, 'design-systems', 'github')).catch(() => undefined), undefined, 'a draft is not generated');
  check = await checkSchemes(assets, local);
  assert.deepEqual(check.failures, []);

  // The overlay copies it, and the redundant-override check reads only the :root part.
  await applyLocalOverlay(assets, local);
  assert.equal(await fs.readFile(path.join(assets, 'design-systems', 'ibm', 'tokens.override.css'), 'utf8'), css);
  await fs.writeFile(path.join(assets, 'design-systems', 'ibm', 'tokens.css'), ':root{--bg:#161616;--fg:#111111;}');
  assert.deepEqual(await findRedundantOverrides(assets, local), []);

  // Upstream ships its own dark block: the entry is reported as removable.
  await fs.writeFile(path.join(assets, 'design-systems', 'ibm', 'tokens.css'), ':root{--bg:#ffffff;} [data-theme="dark"]{--bg:#161616;}');
  check = await checkSchemes(assets, local);
  assert.ok(check.removable.some((r) => /^ibm \(upstream tokens.css now declares its own dark block\)/.test(r)));

  // Dropping the entry removes only the scheme part.
  await fs.writeFile(path.join(local, 'design-system-schemes.json'), JSON.stringify({ github: draft }));
  await writeSchemeOverrides(local);
  assert.equal(await fs.readFile(path.join(local, 'design-systems', 'ibm', 'tokens.override.css'), 'utf8'), '/* generated */\n:root {\n  --accent: #0f62fe;\n}\n');
});
