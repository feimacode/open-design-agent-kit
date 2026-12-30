#!/usr/bin/env tsx
// Credit for community creators on GitHub (openspec add-creator-reach).
//
//   tsx scripts/community-credit.ts --readme
//       rewrites the "Made by the community" strip in README.md, adds creators to
//       .all-contributorsrc with a "design" contribution, and redraws its table in
//       CONTRIBUTING.md. gallery.yml runs it and proposes the change as a pull request.
//   tsx scripts/community-credit.ts --release-notes <version>
//       prints who had designs listed since the release before <version>, for the notes.
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { readCommunityFolder } from '../packages/core/src/community/communityFolder';
import { creditStrip, releaseCredit, replaceBetween, type CreditedCreator } from './galleryReach';

const ROOT = path.resolve(__dirname, '..');
export const GALLERY = 'https://gallery.feimacode.com/';
const REPO = 'feimacode/open-design-agent-kit';

/** Each creator with a listed design, and the days their listed designs were shared. */
export async function creditedCreators(root: string): Promise<Array<CreditedCreator & { listed: string[] }>> {
  const folder = await readCommunityFolder(path.join(root, 'community'));
  const out = new Map<number, CreditedCreator & { listed: string[] }>();
  for (const d of folder.designs) {
    if (folder.levels.linkOnly.includes(d.slug) || folder.levels.removed.includes(d.slug)) continue;
    const id = d.record.creatorId;
    const c = out.get(id) ?? { githubId: id, login: d.creator.login, name: d.creator.name, page: `${GALLERY}creators/${d.creator.slug}/`, first: d.record.submitted, designs: 0, listed: [] };
    c.designs += 1;
    c.listed.push(d.record.submitted);
    if (d.record.submitted < c.first) c.first = d.record.submitted;
    out.set(id, c);
  }
  return [...out.values()];
}

interface AllContributors {
  contributors?: Array<{ login: string; name?: string; avatar_url?: string; profile?: string; contributions: string[] }>;
  [k: string]: unknown;
}

/** .all-contributorsrc with every creator in it and a "design" contribution; other people and contributions are kept. */
export function withCreators(rc: AllContributors, creators: readonly CreditedCreator[]): AllContributors {
  const list = [...(rc.contributors ?? [])];
  for (const c of [...creators].sort((a, b) => a.first.localeCompare(b.first) || a.login.localeCompare(b.login))) {
    const at = list.findIndex((x) => x.login.toLowerCase() === c.login.toLowerCase());
    if (at < 0) list.push({ login: c.login, name: c.name, avatar_url: `https://avatars.githubusercontent.com/u/${c.githubId}?v=4`, profile: c.page, contributions: ['design'] });
    else if (!list[at].contributions.includes('design')) list[at] = { ...list[at], contributions: [...list[at].contributions, 'design'] };
  }
  return { projectName: 'open-design-agent-kit', projectOwner: 'feimacode', files: ['CONTRIBUTING.md'], imageSize: 64, contributorsPerLine: 7, ...rc, contributors: list };
}

const CONTRIBUTE = { design: '🎨 Design', code: '💻 Code', doc: '📖 Docs', bug: '🐛 Bugs', ideas: '🤔 Ideas', test: '⚠️ Tests' } as Record<string, string>;

/** The table all-contributors draws, so its own tool can take over later. */
export function contributorsTable(rc: AllContributors): string {
  const people = rc.contributors ?? [];
  if (!people.length) return '';
  const per = Number(rc.contributorsPerLine) || 7;
  // Names are people's own words: escaped, since the table is HTML in a Markdown file.
  const h = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cell = (p: NonNullable<AllContributors['contributors']>[number]): string => {
    const avatar = p.avatar_url ?? `https://github.com/${p.login}.png`;
    return `<td align="center" valign="top" width="${Math.floor(100 / per)}%"><a href="${h(p.profile ?? `https://github.com/${p.login}`)}"><img src="${h(`${avatar}${avatar.includes('?') ? '&' : '?'}s=100`)}" width="64px;" alt="${h(p.name ?? p.login)}"/><br /><sub><b>${h(p.name ?? p.login)}</b></sub></a><br />${p.contributions.map((c) => h(CONTRIBUTE[c] ?? c)).join(' ')}</td>`;
  };
  const rows: string[] = [];
  for (let i = 0; i < people.length; i += per) rows.push(`    <tr>\n      ${people.slice(i, i + per).map(cell).join('\n      ')}\n    </tr>`);
  return `<table>\n  <tbody>\n${rows.join('\n')}\n  </tbody>\n</table>`;
}

const TABLE_START = '<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->';
const TABLE_END = '<!-- ALL-CONTRIBUTORS-LIST:END -->';

async function readme(root: string): Promise<void> {
  const creators = await creditedCreators(root);
  const readmePath = path.join(root, 'README.md');
  const text = await fs.readFile(readmePath, 'utf8');
  await fs.writeFile(readmePath, replaceBetween(text, creditStrip(creators, GALLERY)));
  const rcPath = path.join(root, '.all-contributorsrc');
  const rc = withCreators(JSON.parse(await fs.readFile(rcPath, 'utf8').catch(() => '{}')) as AllContributors, creators);
  await fs.writeFile(rcPath, `${JSON.stringify(rc, null, 2)}\n`);
  const contributing = path.join(root, 'CONTRIBUTING.md');
  const ctext = await fs.readFile(contributing, 'utf8');
  await fs.writeFile(contributing, replaceBetween(ctext, `<!-- prettier-ignore-start -->\n<!-- markdownlint-disable -->\n${contributorsTable(rc)}\n<!-- markdownlint-restore -->\n<!-- prettier-ignore-end -->`, TABLE_START, TABLE_END));
  console.log(`${creators.length} creator${creators.length === 1 ? '' : 's'} credited.`);
}

/** The day of the newest release tag in HEAD's history other than `v<version>`, or undefined with no earlier release. */
export function previousReleaseDay(root: string, version: string): string | undefined {
  const git = (...args: string[]): string => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const tags = git('tag', '--merged', 'HEAD', '--sort=-creatordate', '--list', 'v*').split('\n').filter((t) => t && t !== `v${version}`);
  return tags[0] ? git('log', '-1', '--format=%cs', tags[0]) : undefined;
}

async function releaseNotes(root: string, version: string): Promise<void> {
  const since = previousReleaseDay(root, version) ?? '0000-00-00';
  process.stdout.write(releaseCredit(await creditedCreators(root), since));
}

if (require.main === module) {
  const [mode, arg] = process.argv.slice(2);
  const run = mode === '--readme' ? readme(ROOT) : mode === '--release-notes' && arg ? releaseNotes(ROOT, arg) : Promise.reject(new Error(`Use --readme or --release-notes <version> (${REPO})`));
  run.catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
