// Every shipped DESIGN.md whose front matter Feima Design generates must pass
// Google's DESIGN.md linter with no errors (openspec add-catalogue-design-md-tokens).
// A file whose own author wrote front matter is upstream's to fix: listed, not failed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lint } from '@google/design.md/linter';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = path.join(ROOT, 'packages/content/assets/open-design/design-systems');
const MARK = 'x-generated-by: "Feima Design, from tokens.css';

test('generated DESIGN.md front matter passes the DESIGN.md linter', async () => {
  const failures = [];
  const ownFrontMatter = [];
  let checked = 0;
  for (const id of (await fs.readdir(DIR)).sort()) {
    let md;
    try {
      md = await fs.readFile(path.join(DIR, id, 'DESIGN.md'), 'utf8');
    } catch {
      continue;
    }
    if (!md.startsWith('---')) {
      failures.push(`${id}: no front matter`);
      continue;
    }
    const errors = lint(md).findings.filter((f) => f.severity === 'error');
    if (!md.slice(0, 200).includes(MARK)) {
      if (errors.length) ownFrontMatter.push(`${id} (${errors.length})`);
      continue;
    }
    checked++;
    for (const e of errors) failures.push(`${id}: ${e.path ?? ''} ${e.message}`);
  }
  if (ownFrontMatter.length) console.log(`Author-written front matter with linter errors (not ours to fix): ${ownFrontMatter.join(', ')}`);
  assert.ok(checked > 150, `only ${checked} generated files found`);
  assert.deepEqual(failures, []);
});
