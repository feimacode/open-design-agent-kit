// The licence-notice guard (openspec open-public-gallery, "Licences and Credits"):
// notices/sources.json and the LICENSE files beside it match one to one, and every
// bundled skill, template or example that states its upstream's licence has a row,
// so the text ships with the packages and shows on the gallery's Licences page.
import { promises as fs } from 'node:fs';
import path from 'node:path';

const FIELDS = ['id', 'name', 'licence', 'file', 'used'];

/** "owner/repo" in lower case, from any GitHub address. */
const repoOf = (url) => /github\.com\/([\w.-]+\/[\w.-]+)/i.exec(url ?? '')?.[1].replace(/\.git$/, '').toLowerCase();

/** Problems with `<assetsRoot>/notices/`, as human-readable strings (empty when fine). */
export async function checkNoticeSources(assetsRoot) {
  const dir = path.join(assetsRoot, 'notices');
  let sources;
  try {
    ({ sources } = JSON.parse(await fs.readFile(path.join(dir, 'sources.json'), 'utf8')));
  } catch (err) {
    return [`notices/sources.json can't be read: ${err.message}`];
  }
  if (!Array.isArray(sources)) return ['notices/sources.json has no "sources" list'];
  const problems = [];
  const texts = (await fs.readdir(dir)).filter((f) => f.startsWith('LICENSE'));
  for (const s of sources) {
    for (const f of FIELDS) if (typeof s[f] !== 'string' || !s[f]) problems.push(`${s.id ?? '(no id)'}: "${f}" is missing`);
    if (typeof s.gallery !== 'boolean') problems.push(`${s.id}: "gallery" must be true or false`);
    if (s.file && !texts.includes(s.file)) problems.push(`${s.id}: notices/${s.file} doesn't exist`);
  }
  for (const f of texts) if (!sources.some((s) => s.file === f)) problems.push(`notices/${f} has no row in sources.json`);

  const known = new Map(sources.map((s) => [repoOf(s.url), s]));
  const missing = new Map();
  for (const kind of ['skills', 'design-templates', 'examples']) {
    for (const id of await fs.readdir(path.join(assetsRoot, kind)).catch(() => [])) {
      const text = await fs.readFile(path.join(assetsRoot, kind, id, 'SKILL.md'), 'utf8').catch(() => '');
      const licence = /^\s*upstream_license:\s*"?([^"\n]+?)"?\s*$/m.exec(text)?.[1];
      const repo = repoOf(/^\s*upstream:\s*(.+)$/m.exec(text)?.[1]);
      if (licence && repo && known.get(repo)?.licence !== licence) missing.set(`${repo} (${licence})`, `${kind}/${id}`);
    }
  }
  for (const [what, where] of missing) problems.push(`${what}, used by ${where}, has no row with that licence in sources.json`);
  return problems;
}
