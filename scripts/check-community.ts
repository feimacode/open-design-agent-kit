#!/usr/bin/env tsx
// Checks the community folder (openspec add-community-designs): the records, the
// pictures' sources, sizes and the safety of every page. Reads only; no network.
//
//   npm run check:community                     every record and page
//   npm run check:community -- --only my-design one design, with the kit's design check
//   options: --root <dir>   the folder that holds community/ (this repository by default)
//            --base <ref>   compare with this commit: the design check runs on what changed
//            --event <file> GitHub's pull request event: also checks who may change what (needs --base)
//            --no-design    leave out the design check, which needs a browser
//
// Exits 1 on a problem. A design check error isn't one: the design still merges,
// but nobody finds it in a listing until it is fixed (featured designs must pass).
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { imageListProblems, layoutProblems, ownershipProblems, readCommunityFolder, sizeProblems, type SubmissionEvent } from '../packages/core/src/community/communityFolder';
import { galleryReadiness, readinessMarkdown } from '../packages/core/src/community/galleryReadiness';
import { communitySafetyProblems } from '../packages/core/src/community/communitySafety';
import { communityLevel, type CommunityLevel } from '../packages/core/src/community/communityRecords';
import { ContentIndex } from '../packages/core/src/content/contentIndex';
import { checkCommunityDesign, type DesignCheck } from './communityDesigns';
import { communityFolderChecks } from './galleryDesignSystems';
import { briefProblem } from './galleryWanted';

const REPO = 'feimacode/open-design-agent-kit';

const ASSETS = path.resolve(__dirname, '../packages/content/assets/open-design');
const TRY_PAGE = 'https://gallery.feimacode.com/try/';

interface Options {
  root: string;
  only?: string[];
  base?: string;
  event?: string;
  design: boolean;
}

function parseArgs(argv: string[]): Options {
  const opts: Options = { root: path.resolve(__dirname, '..'), design: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--root') opts.root = path.resolve(argv[++i]);
    else if (a === '--only') opts.only = argv[++i].split(',').filter(Boolean);
    else if (a === '--base') opts.base = argv[++i];
    else if (a === '--event') opts.event = argv[++i];
    else if (a === '--no-design') opts.design = false;
    else throw new Error(`Unknown option ${a}`);
  }
  if (opts.event && !opts.base) throw new Error('--event needs --base');
  return opts;
}

/** A pull request event, cut to what the ownership check needs. */
export function submissionOf(event: unknown, changed: string[]): SubmissionEvent {
  const pr = (event as { pull_request?: { user?: { id?: unknown; login?: unknown }; author_association?: unknown; labels?: Array<{ name?: unknown }>; head?: { repo?: { id?: unknown } | null }; base?: { repo?: { id?: unknown } } } }).pull_request;
  if (typeof pr?.user?.id !== 'number' || typeof pr.user.login !== 'string') throw new Error('The event names no pull request author.');
  return { author: { id: pr.user.id, login: pr.user.login }, association: String(pr.author_association ?? ''), ownBranch: typeof pr.base?.repo?.id === 'number' && pr.head?.repo?.id === pr.base.repo.id, labels: (pr.labels ?? []).map((l) => String(l.name)), changed };
}

/** What a design's level will be, and what would raise it, for the pull request's summary. */
export function levelLines(slug: string, level: CommunityLevel | undefined, check: DesignCheck | undefined): string[] {
  if (!level) return [`- **${slug}**: removed. It leaves the site with the next build.`];
  if (!check) return [`- **${slug}**: its records and page pass. The design check didn't run.`];
  const warnings = check.warnings ? ` ${check.warnings} warning${check.warnings === 1 ? '' : 's'} to look at, none of which block it.` : '';
  if (check.failure) return [`- **${slug}**: link-only for now, because the design check couldn't run: ${check.failure}`];
  if (check.errors.length) return [`- **${slug}**: link-only for now. It gets a page, but no listing shows it. To get it listed, fix:`, ...check.errors.slice(0, 20).map((e) => `  - ${e}`), ...(check.errors.length > 20 ? [`  - and ${check.errors.length - 20} more`] : [])];
  if (level === 'link-only') return [`- **${slug}**: link-only, set by a maintainer.`];
  return [`- **${slug}**: ${level}. The design check found no errors.${warnings}${level === 'listed' ? ' A maintainer can feature it once the design critic says "ship".' : ''}`];
}

const annotation = (s: string): string => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  // Taken out of the environment, so the browser that opens the designs never has it.
  const githubToken = process.env.GITHUB_TOKEN;
  delete process.env.GITHUB_TOKEN;
  const git = (...args: string[]): string => execFileSync('git', ['-C', opts.root, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
  const index = new ContentIndex(ASSETS);
  const folder = await readCommunityFolder(path.join(opts.root, 'community'), async (id) => !!(await index.getSkill(id)), await communityFolderChecks(index, ASSETS));
  const problems = [...folder.problems];
  const notes: string[] = [];

  const changed = opts.base ? git('diff', '--name-only', '--no-renames', '-z', opts.base, 'HEAD').split('\0').filter(Boolean) : undefined;
  if (opts.event) {
    const idIn = (text: string): number | undefined => {
      try {
        const id = (JSON.parse(text) as { creatorId?: unknown }).creatorId;
        return typeof id === 'number' ? id : undefined;
      } catch {
        return undefined;
      }
    };
    const creatorOf = async (slug: string, folder: 'designs' | 'design-systems' = 'designs'): Promise<{ before?: number; after?: number }> => {
      const record = `community/${folder}/${slug}/${folder === 'designs' ? 'design.json' : 'design-system.json'}`;
      let before = '';
      try {
        before = git('show', `${opts.base}:${record}`);
      } catch {
        // A new design.
      }
      return { before: idIn(before), after: idIn(await fs.readFile(path.join(opts.root, record), 'utf8').catch(() => '')) };
    };
    const owner = await ownershipProblems(submissionOf(JSON.parse(await fs.readFile(opts.event, 'utf8')), changed!), creatorOf);
    problems.push(...owner.problems);
    notes.push(...owner.notes);
  }

  // Featuring a design is a change to levels.json alone, so every featured design is checked when it changes.
  const featured = changed?.includes('community/levels.json') ? folder.levels.featured.map((f) => f.slug) : [];
  const wanted = opts.only ?? (changed ? [...new Set([...changed.flatMap((f) => /^community\/designs\/([^/]+)\//.exec(f)?.[1] ?? []), ...featured])] : []);
  // A brief is an issue with the label; GitHub is asked only for the designs this change touches.
  // Its problems join the rest after the design check, which they don't stop.
  const briefProblems: string[] = [];
  for (const design of folder.designs.filter((d) => wanted.includes(d.slug) && d.record.answers !== undefined)) {
    const problem = await briefProblem(design.record.answers!, { repo: REPO, token: githubToken });
    if (problem === 'unread') notes.push(`community/designs/${design.slug}: GitHub couldn't say whether #${design.record.answers} is a gallery brief; a maintainer checks it.`);
    else if (problem) briefProblems.push(`community/designs/${design.slug}/design.json: ${problem}`);
  }
  const levels: string[] = [];
  const readiness: string[] = [];
  for (const design of folder.designs.filter((d) => wanted.includes(d.slug))) {
    // A page the safety check refused isn't opened in a browser.
    const refused = problems.some((p) => p.startsWith(`community/designs/${design.slug}/`));
    if (refused) continue;
    const check = opts.design && !folder.levels.removed.includes(design.slug) ? await checkCommunityDesign(design) : undefined;
    const errors = check ? check.errors.length + (check.failure ? 1 : 0) : 0;
    if (errors && folder.levels.featured.some((f) => f.slug === design.slug)) problems.push(`community/levels.json: "${design.slug}" is featured but the design check found ${check!.failure ?? check!.errors.join('; ')}`);
    levels.push(...levelLines(design.slug, communityLevel(design.slug, folder.levels, errors), check));
    // The same list the gallery preview skill and the try page show (openspec add-gallery-preview-skill).
    const lines = galleryReadiness({
      found: {
        details: folder.problems.filter((p) => p.startsWith(`community/designs/${design.slug}/design.json`)),
        files: layoutProblems(design.files),
        size: sizeProblems(design.files),
        pictures: imageListProblems(design.files),
        safe: communitySafetyProblems(design.files).map((s) => `${s.file}:${s.line}: ${s.message}`),
      },
      ...(check ? { check } : {}),
    });
    readiness.push(`#### ${design.slug}`, '', readinessMarkdown(lines, 'for the author and the reviewer'), '');
  }
  problems.push(...briefProblems);

  const summary = [
    '## Community designs',
    '',
    problems.length ? `${problems.length} ${problems.length === 1 ? 'thing needs' : 'things need'} fixing before this can merge:` : `The records and pages of ${folder.designs.length} design${folder.designs.length === 1 ? '' : 's'} pass.`,
    ...(problems.length ? ['', ...problems.map((p) => `- ${p}`)] : []),
    ...(levels.length ? ['', '### In the gallery', '', ...levels] : []),
    ...(readiness.length ? ['', '### Ready for the gallery?', '', ...readiness, `Try a design before pushing: ${TRY_PAGE}, or ask your assistant "How will this look in the gallery?"`] : []),
    ...(notes.length ? ['', '### For the maintainer', '', ...notes.map((n) => `- ${n}`)] : []),
    ...(problems.length || levels.length ? ['', 'What each rule means: docs/guides/create-for-the-gallery.md'] : []),
  ].join('\n');
  console.log(summary);
  if (process.env.GITHUB_ACTIONS) for (const p of problems) console.log(`::error title=Community designs::${annotation(p)}`);
  // Escaped, because file names and findings quote the submission.
  if (process.env.GITHUB_STEP_SUMMARY) await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, `${summary.replace(/</g, '&lt;')}\n`);
  // The comment workflow (community-comment.yml) posts this on the pull request; it runs apart, with the right to comment and none to run the submission.
  if (process.env.COMMUNITY_SUMMARY_FILE) await fs.writeFile(process.env.COMMUNITY_SUMMARY_FILE, `${summary.replace(/</g, '&lt;')}\n`);
  if (problems.length) process.exitCode = 1;
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
