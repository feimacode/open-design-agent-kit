#!/usr/bin/env node
// Stated other colour schemes (openspec add-stated-dark-values).
//
//   npm run draft-design-system-schemes             report: which bundled systems state their other scheme
//   npm run draft-design-system-schemes -- --draft  add a draft entry to local/design-system-schemes.json
//                                                   for each upstream system found without one
//   npm run draft-design-system-schemes -- --write  generate the scheme part of each reviewed system's
//                                                   tokens.override.css (then run `npm run apply-overlay`)
//
// A draft is applied only after a person or agent compares each value with
// the DESIGN.md line in its source, then replaces "status": "draft" with
// "reviewed": "YYYY-MM-DD". Kit-authored -ios systems carry their block in
// their own tokens.css instead: `npm run extract-ios -- --schemes --write`.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OVERLAY_MARKER } from './apply-local-overlay.mjs';
import { extractOtherScheme } from './iosExtraction.mjs';
import { findStatedSchemes, readSchemes, writeSchemeOverrides, writeSchemes } from './designSystemSchemes.mjs';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assetsRoot = path.join(packageRoot, 'assets', 'open-design');
const localRoot = path.join(packageRoot, 'local');

async function main(argv) {
  if (argv.includes('--write')) {
    const changed = await writeSchemeOverrides(localRoot);
    console.log(changed.length ? changed.join('\n') : 'Scheme parts are up to date.');
    return;
  }
  const found = await findStatedSchemes(assetsRoot, localRoot, extractOtherScheme, OVERLAY_MARKER);
  const schemes = await readSchemes(localRoot);
  for (const { id, scheme, entry } of found) {
    const state = entry ? (entry.reviewed ? `reviewed ${entry.reviewed}` : 'draft') : 'no entry';
    console.log(`${id}: ${scheme.mode}, ${Object.keys(scheme.values).length} roles (${state})`);
    for (const [name, value] of Object.entries(scheme.values)) console.log(`  ${name} ${value}  ${scheme.sources[name]}`);
  }
  console.log(`\n${found.length} upstream systems state their other scheme with at least 3 colour roles.`);
  if (argv.includes('--draft')) {
    let added = 0;
    for (const { id, scheme } of found) {
      if (schemes[id]) continue;
      schemes[id] = { mode: scheme.mode, values: scheme.values, sources: Object.fromEntries(Object.entries(scheme.sources).map(([k, v]) => [k, `DESIGN.md ${v}`])), status: 'draft' };
      added++;
    }
    await writeSchemes(schemes, localRoot);
    console.log(`Added ${added} draft entries. Review each against its DESIGN.md line, then replace "status": "draft" with "reviewed": "<date>".`);
  }
}

main(process.argv.slice(2)).catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
