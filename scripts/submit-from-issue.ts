#!/usr/bin/env tsx
// Turns a "Submit a design" issue into the files of a pull request (openspec
// add-issue-form-submission). Runs in community-submit.yml's first job, which
// has no secrets and a read-only token; the second job only copies what this
// writes under community/ and opens the pull request.
//
//   tsx scripts/submit-from-issue.ts --event <file> --out <dir> [--root <repo>] [--design]
//
// Writes <out>/result.json ({ ok, issue, slug?, author }), <out>/comment.md for the
// issue, and on success <out>/files/community/... and <out>/pr.md.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { readCommunityFolder } from '../packages/core/src/community/communityFolder';
import { issueProblemsComment, issueSubmission, readIssueForm, readSubmissionZip, SUBMISSION_ATTACHMENT } from '../packages/core/src/community/issueSubmission';
import { checkCommunityDesign } from './communityDesigns';
import { briefProblem } from './galleryWanted';

const REPO = 'feimacode/open-design-agent-kit';

interface Options {
  event: string;
  out: string;
  root: string;
  design: boolean;
}

function parseArgs(argv: string[]): Options {
  const opts: Partial<Options> = { root: path.resolve(__dirname, '..'), design: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--event') opts.event = argv[++i];
    else if (a === '--out') opts.out = path.resolve(argv[++i]);
    else if (a === '--root') opts.root = path.resolve(argv[++i]);
    else if (a === '--design') opts.design = true;
    else throw new Error(`Unknown option ${a}`);
  }
  if (!opts.event || !opts.out) throw new Error('--event and --out are needed');
  return opts as Options;
}

/** Downloads GitHub's attachment, following its redirect, and nothing else. */
async function download(url: string): Promise<Buffer> {
  if (!SUBMISSION_ATTACHMENT.test(url)) throw new Error('not a GitHub attachment');
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`downloading the zip failed (${res.status})`);
  const size = Number(res.headers.get('content-length') ?? 0);
  if (size > 4 * 1024 * 1024) throw new Error('the zip is too large');
  return Buffer.from(await res.arrayBuffer());
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  // Taken out of the environment, so the browser that opens the design never has it.
  const githubToken = process.env.GITHUB_TOKEN;
  delete process.env.GITHUB_TOKEN;
  const event = JSON.parse(await fs.readFile(opts.event, 'utf8')) as { issue?: { number?: number; body?: string; user?: { id?: number; login?: string } } };
  const issue = event.issue;
  if (!issue?.number || typeof issue.user?.id !== 'number' || typeof issue.user.login !== 'string') throw new Error('The event names no issue and author.');
  const author = { id: issue.user.id, login: issue.user.login };
  await fs.mkdir(opts.out, { recursive: true });
  const finish = async (result: Record<string, unknown>, comment: string): Promise<void> => {
    await fs.writeFile(path.join(opts.out, 'result.json'), JSON.stringify({ issue: issue.number, author, ...result }, null, 2));
    await fs.writeFile(path.join(opts.out, 'comment.md'), comment);
    console.log(comment);
  };

  const form = readIssueForm(issue.body ?? '');
  if (!form.zip) return finish({ ok: false }, issueProblemsComment(['Your design as a zip: drag a .zip of the design\'s folder into that box, so GitHub attaches it']));
  let data: Buffer;
  try {
    data = await download(form.zip);
  } catch (err) {
    return finish({ ok: false }, issueProblemsComment([`Your design as a zip: ${err instanceof Error ? err.message : String(err)}`]));
  }
  const zip = await readSubmissionZip(data);
  if (!zip.ok) return finish({ ok: false }, issueProblemsComment(zip.problems.map((p) => `Your design as a zip: ${p}`)));

  const folder = await readCommunityFolder(path.join(opts.root, 'community'));
  const owners = new Map(folder.designs.map((d) => [d.slug, d.record.creatorId]));
  const sub = issueSubmission({ form, files: zip.files, author, today: new Date().toISOString().slice(0, 10), existing: (slug) => owners.get(slug) });
  if (!sub.ok) return finish({ ok: false }, issueProblemsComment(sub.problems));
  if (sub.record.answers !== undefined) {
    const problem = await briefProblem(sub.record.answers, { repo: REPO, token: githubToken });
    if (problem && problem !== 'unread') return finish({ ok: false }, issueProblemsComment([`Made for a brief?: ${problem.replace(/^answers: /, '')}`]));
  }

  const designDir = path.join(opts.out, 'files', 'community', 'designs', sub.slug);
  for (const f of sub.files) {
    const to = path.join(designDir, f.path);
    await fs.mkdir(path.dirname(to), { recursive: true });
    await fs.writeFile(to, f.data);
  }
  if (!folder.creators.has(author.id)) {
    await fs.mkdir(path.join(opts.out, 'files', 'community', 'creators'), { recursive: true });
    await fs.writeFile(path.join(opts.out, 'files', 'community', 'creators', `${author.id}.json`), `${JSON.stringify(sub.creator, null, 2)}\n`);
  }
  const check = opts.design ? await checkCommunityDesign({ slug: sub.slug, record: sub.record, files: sub.files }) : undefined;
  const checkLine = !check ? 'The design check runs when a maintainer starts the checks.' : check.failure ? `The design check couldn't run: ${check.failure}` : check.errors.length ? `The design check found ${check.errors.length} error${check.errors.length === 1 ? '' : 's'}; until they are fixed it gets a page but no listing:\n\n${check.errors.slice(0, 20).map((e) => `- ${e}`).join('\n')}` : 'The design check found no errors.';
  const pr = [
    `Adds **${sub.record.title}** to the community gallery, submitted by @${author.login} (GitHub account ${author.id}) in #${issue.number}.`,
    '',
    `- Kind: ${sub.record.kind}`,
    `- ${sub.record.description}`,
    `- Brief: ${sub.record.brief}`,
    ...(sub.record.answers !== undefined ? [`- Made for #${sub.record.answers}`] : []),
    '',
    checkLine,
    '',
    'The person who opened the issue confirmed in the form that they made it or may license it, share it under CC BY 4.0, and know they get a public page.',
    '',
    `For the maintainer: this pull request was opened by the submission workflow, so other workflows don't start on their own. Close and reopen it to run the checks. Closes #${issue.number} once merged into the default branch.`,
  ].join('\n');
  await fs.writeFile(path.join(opts.out, 'pr.md'), pr);
  await finish({ ok: true, slug: sub.slug, title: sub.record.title }, `Thanks! Your design passed the gallery's checks for files, pictures and safety. A pull request is on its way; a maintainer reviews it before it shows in the gallery.\n\n${checkLine}`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
