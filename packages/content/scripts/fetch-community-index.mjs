// Runs before this package is packed (openspec add-community-designs): puts the
// live gallery's list of community designs in the package, so a kit that can't
// reach the gallery still knows what's there. The list isn't kept in git. While
// the gallery isn't live, or can't be reached, the package simply has none.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const COMMUNITY_INDEX_FILE = 'community-index.json';

/** Returns what happened, for the log. */
export async function fetchCommunityIndex(assetsRoot, get = fetch) {
  const out = path.join(assetsRoot, COMMUNITY_INDEX_FILE);
  await fs.rm(out, { force: true });
  const site = JSON.parse(await fs.readFile(path.join(assetsRoot, 'gallery-site.json'), 'utf8'));
  if (!site.live) return "The gallery isn't live, so the package has no list of community designs.";
  try {
    const res = await get(`${site.url}community/index.json`, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const index = await res.json();
    if (index?.version !== 1 || !Array.isArray(index.designs)) throw new Error('not a list this version reads');
    await fs.writeFile(out, JSON.stringify(index));
    return `Community designs in the package's list: ${index.designs.length}`;
  } catch (err) {
    return `WARNING: the gallery's community list couldn't be read (${err.message}); the package has none.`;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // On stderr: "npm pack --json" owns stdout.
  console.error(await fetchCommunityIndex(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'open-design')));
}
