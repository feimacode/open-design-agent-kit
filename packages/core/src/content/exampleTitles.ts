// Display names for examples that ship without one:
// `<assetsRoot>/example-titles.json`, copied from packages/content/local/ so
// upstream examples stay unedited. packages/content/scripts/exampleTitles.mjs
// mirrors this for the build scripts, which have no TS step.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

export const EXAMPLE_TITLES_FILE = 'example-titles.json';

/** Example folder → display name; `$` keys and values that aren't text are left out. */
export function parseExampleTitles(raw: unknown): Map<string, string> {
  const out = new Map<string, string>();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!id.startsWith('$') && typeof value === 'string' && value.trim()) out.set(id, value.trim());
  }
  return out;
}

/** The names in `<assetsRoot>/example-titles.json`; empty when the file is absent or malformed. */
export async function loadExampleTitles(assetsRoot: string): Promise<Map<string, string>> {
  try {
    return parseExampleTitles(JSON.parse(await fs.readFile(path.join(assetsRoot, EXAMPLE_TITLES_FILE), 'utf8')));
  } catch {
    return new Map();
  }
}
