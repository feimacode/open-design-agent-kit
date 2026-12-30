#!/usr/bin/env -S npx tsx
// Writes DESIGN.md spec front matter (Google's DESIGN.md format, version alpha)
// at the top of every shipped design system's DESIGN.md, generated from its
// resolved tokens (tokens.css plus the overlay's tokens.override.css), so each
// file is a valid spec file on its own (openspec add-catalogue-design-md-tokens).
//
//   npx tsx scripts/build-design-md-front-matter.ts           write (run by `npm run sync-content`, before the VS Code mirror)
//   npx tsx scripts/build-design-md-front-matter.ts --check   fail if any file is stale (run by `npm run lint`)
//
// Generated, never hand-edited: the block carries GENERATED_FRONT_MATTER_MARK,
// and is replaced on every run. The prose below it is upstream's (or the kit
// package's) text, unchanged. A DESIGN.md whose own author wrote front matter
// (upstream's totality-festival) is left as it is.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { ContentIndex } from '../packages/core/src/content/contentIndex';
import { GENERATED_FRONT_MATTER_MARK, designMdBody, hasDesignMdFrontMatter } from '../packages/core/src/generation/designMdSpec';
import { designMdFrontMatter } from '../packages/core/src/workspace/projectContext';

const ROOT = path.resolve(__dirname, '..');
const ASSETS = path.join(ROOT, 'packages/content/assets/open-design');
const MIRROR = path.join(ROOT, 'packages/vscode/assets/open-design');

/** A catalogue summary for `description`: the manifest's, unless it's upstream's generic bundling note; then the DESIGN.md blockquote. */
function describe(summary: string, body: string): string {
  if (summary && !/^bundled opendesign package/i.test(summary) && !/^\s*category\s*:/i.test(summary)) return summary;
  const quote = designMdBody(body)
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.startsWith('>') && !/^>\s*category\s*:/i.test(l));
  return quote ? quote.replace(/^>\s?/, '').trim() : summary;
}

/** The file's text with the kit's generated front matter, or undefined to leave the file alone. */
export function withGeneratedFrontMatter(current: string, frontMatter: string): string | undefined {
  const own = hasDesignMdFrontMatter(current) && !current.slice(0, current.indexOf('\n---', 3) + 4).includes(GENERATED_FRONT_MATTER_MARK);
  if (own) return undefined;
  const prose = designMdBody(current);
  const block = frontMatter.replace(/^---\n/, `---\n${GENERATED_FRONT_MATTER_MARK}\n`);
  return `${block}\n\n${prose.replace(/^\s+/, '')}`;
}

async function main() {
  const check = process.argv.includes('--check');
  const index = new ContentIndex(ASSETS);
  const stale: string[] = [];
  let written = 0;
  let kept = 0;
  for (const summary of await index.listDesignSystems()) {
    if (summary.source !== 'built-in') continue;
    const ds = await index.getDesignSystem(summary.id);
    if (!ds?.tokensCss) continue;
    const file = path.join(ASSETS, 'design-systems', ds.id, 'DESIGN.md');
    const current = await fs.readFile(file, 'utf8');
    const fm = designMdFrontMatter({ name: ds.name, summary: describe(ds.summary, current), body: ds.body, tokensCss: ds.tokensCss, tokensOverrideCss: ds.tokensOverrideCss, components: ds.refresh?.components });
    const next = withGeneratedFrontMatter(current, fm);
    if (next === undefined) {
      kept++;
      continue;
    }
    if (next === current) continue;
    if (check) {
      stale.push(ds.id);
      continue;
    }
    await fs.writeFile(file, next);
    // The VS Code extension's mirror of the assets, when it was already copied.
    const mirror = path.join(MIRROR, 'design-systems', ds.id, 'DESIGN.md');
    try {
      await fs.access(mirror);
      await fs.writeFile(mirror, next);
    } catch {
      /* no mirror yet */
    }
    written++;
  }
  if (check) {
    if (stale.length) {
      console.error(`DESIGN.md front matter is stale for ${stale.length} design system(s): ${stale.slice(0, 12).join(', ')}${stale.length > 12 ? ', …' : ''}.\nRun \`npx tsx scripts/build-design-md-front-matter.ts\` (part of \`npm run sync-content\`).`);
      process.exit(1);
    }
    console.log(`DESIGN.md front matter is current (${kept} with their own front matter left as they are).`);
    return;
  }
  console.log(`DESIGN.md front matter: ${written} file(s) written, ${kept} with their own front matter left as they are.`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
