// Display names for examples that ship without one: local/example-titles.json,
// copied to the assets root. Mirrors packages/core/src/content/exampleTitles.ts
// for the build scripts, which have no TS step, and checks the file at content sync.
import { promises as fs } from 'node:fs';
import path from 'node:path';

export const EXAMPLE_TITLES_FILE = 'example-titles.json';

/** Example folder → display name; `$` keys and values that aren't text are left out. */
export function parseExampleTitles(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return new Map();
  return new Map(Object.entries(raw).flatMap(([id, v]) => (!id.startsWith('$') && typeof v === 'string' && v.trim() ? [[id, v.trim()]] : [])));
}

/** The names in `<assetsRoot>/example-titles.json`; empty when absent. */
export async function loadExampleTitles(assetsRoot) {
  const text = await fs.readFile(path.join(assetsRoot, EXAMPLE_TITLES_FILE), 'utf8').catch(() => undefined);
  return text === undefined ? new Map() : parseExampleTitles(JSON.parse(text));
}

/**
 * Problems with the file. `examples` maps each example's folder to its own
 * name and whether it is hidden: a named folder must be an example, two
 * examples can't share a name, and a shown one can't go by its folder's name.
 */
export function checkExampleTitles(titles, examples) {
  const problems = [];
  const seen = new Map();
  for (const [id, title] of titles) {
    if (!examples.has(id)) problems.push(`"${id}" is not an example.`);
    if (seen.has(title.toLowerCase())) problems.push(`"${id}" and "${seen.get(title.toLowerCase())}" are both named "${title}".`);
    seen.set(title.toLowerCase(), id);
  }
  for (const [id, e] of examples) if (e.name === id && !e.hidden && !titles.has(id)) problems.push(`"${id}" has no display name, so it would be listed by its folder's name. Add one.`);
  return problems;
}
