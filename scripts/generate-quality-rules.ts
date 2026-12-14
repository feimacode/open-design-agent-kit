// Writes docs/reference/quality-rules.md from the quality rule catalogue
// (packages/core/src/content/qualityRules.ts).
//   npx tsx scripts/generate-quality-rules.ts           write the file
//   npx tsx scripts/generate-quality-rules.ts --check   fail if the file is stale (run by `npm run lint`)
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { renderQualityRulesDoc } from '../packages/core/src/content/qualityRules';

const target = path.join(__dirname, '..', 'docs', 'reference', 'quality-rules.md');

async function main(): Promise<void> {
  const next = renderQualityRulesDoc();
  if (process.argv.includes('--check')) {
    const current = await fs.readFile(target, 'utf8').catch(() => '');
    if (current !== next) {
      console.error('docs/reference/quality-rules.md is stale: run `npm run generate:quality-rules`.');
      process.exit(1);
    }
    return;
  }
  await fs.writeFile(target, next);
  console.log(`Wrote ${path.relative(process.cwd(), target)}`);
}

void main();
