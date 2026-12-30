// share_feima_design_artifact_to_community (openspec add-community-designs):
// packs a finished design as a gallery submission in a folder of the user's
// workspace, runs the gallery's own checks on it, and says what would become
// public. Nothing leaves the computer here: the agent opens the pull request
// with the user's own GitHub sign-in, after the user agrees.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { planSiteBundle } from '../export/siteBundle';
import { readArtifact } from '../vendored/artifactCreate';
import { readCritique } from '../workspace/critiqueTypes';
import { resolveLineage, type LineageEntry, type RemixSourceLookup } from '../workspace/lineage';
import { COMMUNITY_DS_PREFIX, designSystemProblems } from './communityDesignSystems';
import { imageListProblems, layoutProblems, sizeProblems } from './communityFolder';
import { COMMUNITY_KINDS, COMMUNITY_LICENCE, COMMUNITY_LIMITS, CREATOR_DETAILS, isCommunitySlug, readCreatorRecord, readCritic, readDesignRecord, WANTED_PAGE, type CommunityCreatorRecord, type CommunityDesignRecord, type CreatorDetail } from './communityRecords';
import { communitySafetyProblems, isPicture, type CommunityFile } from './communitySafety';
import { collectMakingOf, MAKING_OF_DIR, MAKING_OF_FILE, MAKING_OF_LIMITS, readMakingOf, type MakingOfStep } from './makingOf';
import { packPortfolioProject, PROJECT_LICENCE } from './communityPortfolio';

const REPO = 'feimacode/open-design-agent-kit';

export interface CommunityShareImage {
  path: string;
  source?: string;
  licence?: string;
  model?: string;
  prompt?: string;
  date?: string;
}

export interface CommunityShareInput {
  entryPath: string;
  slug?: string;
  title?: string;
  description?: string;
  kind?: string;
  tags?: string[];
  brief?: string;
  /** The gallery brief it was made for: the number of a "Design wanted" issue. */
  answers?: number;
  /** The creator asks for critique; the critic's last verdict on the design goes with it. */
  critique?: boolean;
  /** Add how it was made, from the kit's records (openspec add-creator-story), with the creator's own note. */
  makingOf?: boolean;
  makingOfNote?: string;
  images?: CommunityShareImage[];
  /** From `gh api user`: the account the pull request will come from. `hide` keeps details of its profile off their page. */
  github?: { id: number; login: string; name?: string; hide?: string[] };
}

export interface CommunityShareContext {
  workspaceRoot: string;
  outputDir: string;
  /** The catalogue, for a remix from before credit chains. */
  remixSource?: RemixSourceLookup;
  /** YYYY-MM-DD, for tests. */
  today?: string;
}

function kebab(text: string, max: number): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max).replace(/-+$/, '');
}

/** What the tool needs, for a call that has only the design. */
function askForDetails(input: CommunityShareInput, title: string | undefined, missing: string[]): string {
  return [
    `# Share ${input.entryPath} in the Feima Design gallery`,
    `Nothing has been written or published. Call share_feima_design_artifact_to_community again with ${missing.join(', ')}:`,
    [
      `- title: at most ${COMMUNITY_LIMITS.title} characters${title ? ` (it is registered as "${title}")` : ''}.`,
      `- description: one or two sentences on what it is, at most ${COMMUNITY_LIMITS.description} characters.`,
      `- kind: ${COMMUNITY_KINDS.join(', ')}.`,
      `- brief: what the user asked for when it was made, in their words, at most ${COMMUNITY_LIMITS.brief} characters. Leave out names and anything private.`,
      `- tags: up to ${COMMUNITY_LIMITS.tags} short lower-case words (optional).`,
      '- critique: true when the user wants other creators\' critique of it; the design critic\'s last verdict on it goes along. Optional; never assume it.',
      `- answers: the number of the gallery brief it was made for, when the user started from one (a "Design wanted" issue, listed at ${WANTED_PAGE}). Optional.`,
      '- images: every picture file the design uses, each with source and licence, or with model, prompt and date when AI made it. Ask the user where a picture came from if you do not know; never guess.',
      '- github: { id, login, name } from `gh api user --jq \'{id, login, name}\'`. If gh is missing or signed out, ask the user to install it or run `gh auth login`; never make an account up. Ask which name to show if they may not want their GitHub name public.',
    ].join('\n'),
    'Work out what you can from the design and this conversation, and ask only for the rest. Do not share client work or a copy of someone else\'s design: if either is possible, ask first.',
  ].join('\n\n');
}

/** The critic's last verdict on the design, as the record keeps it: the verdict and its fixes. */
function criticOf(manifest: unknown): { critic?: CommunityDesignRecord['critic'] } {
  const c = readCritique(manifest);
  const critic = c && readCritic({ verdict: c.verdict, fixes: c.findings.map((f) => f.fix.slice(0, 300)).filter(Boolean).slice(0, 5) });
  return critic ? { critic } : {};
}

function imagesMd(images: readonly CommunityShareImage[]): string {
  const one = (v: string): string => v.replace(/\s+/g, ' ').trim();
  const fields: Array<[keyof CommunityShareImage, string]> = [['source', 'Source'], ['licence', 'Licence'], ['model', 'Model'], ['prompt', 'Prompt'], ['date', 'Date']];
  return `# Pictures\n${images.map((i) => `\n## ${one(i.path)}\n\n${fields.flatMap(([k, label]) => (typeof i[k] === 'string' && one(i[k]!) ? [`- ${label}: ${one(i[k]!)}`] : [])).join('\n')}\n`).join('')}`;
}

async function writeFiles(root: string, files: readonly CommunityFile[]): Promise<void> {
  for (const f of files) {
    const to = path.join(root, f.path);
    await fs.mkdir(path.dirname(to), { recursive: true });
    await fs.writeFile(to, f.data);
  }
}

const json = (value: unknown): Buffer => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);

/** A design packed as a submission, or the reply that says why it can't be yet. */
export type PackedSubmission =
  | { ok: false; reply: string }
  | {
      ok: true;
      slug: string;
      title: string;
      entryPath: string;
      files: CommunityFile[];
      record?: CommunityDesignRecord;
      creator?: CommunityCreatorRecord;
      lineage: LineageEntry[];
      /** The kit's records of how it was made; in the submission when `included`. */
      makingOf: { steps: MakingOfStep[]; included: boolean };
      /** Everything that keeps it out of the gallery: records, files, pictures, safety. */
      problems: string[];
      /** The same, by what they are about, for the readiness list. */
      parts: { details: string[]; layout: string[]; size: string[]; pictures: string[]; safety: string[] };
    };

/** Packs a design as the gallery would get it, without writing anything. Shared by sharing and the gallery preview. */
export async function packCommunitySubmission(ctx: CommunityShareContext, input: CommunityShareInput, require: ReadonlyArray<'title' | 'description' | 'kind' | 'brief' | 'github'> = ['title', 'description', 'kind', 'brief', 'github']): Promise<PackedSubmission> {
  const artifact = await readArtifact({ workspaceRoot: ctx.workspaceRoot, entryPath: input.entryPath }).catch(() => null);
  if (!artifact) return { ok: false, reply: `No artifact found at ${input.entryPath}. It may not have been written yet.` };
  if (!/\.html?$/i.test(input.entryPath)) return { ok: false, reply: `${input.entryPath} isn't a web page. The gallery takes designs that are one HTML page with its pictures and fonts beside it.` };
  const registered = typeof artifact.manifest?.title === 'string' ? artifact.manifest.title : undefined;
  const missing = require.filter((k) => !input[k]);
  if (missing.length) return { ok: false, reply: askForDetails(input, registered, missing) };

  const title = input.title ?? registered ?? path.posix.basename(path.posix.dirname(input.entryPath));
  const slug = input.slug?.trim() || kebab(title, 60);
  if (!isCommunitySlug(slug)) return { ok: false, reply: `slug: ${slug ? `"${slug}" can't be used` : 'the title has no plain letters to name the folder with'}. Pass slug: short, lower-case letters, digits and single dashes, such as night-market-poster.` };

  const entryPath = path.posix.normalize(input.entryPath.replace(/\\/g, '/'));
  // Only what the page loads: other files in its folder may be private.
  const planned = await planSiteBundle({ workspaceRoot: ctx.workspaceRoot, entryPath, html: artifact.entryContent });
  const files: CommunityFile[] = [];
  const parts = { details: [] as string[], layout: [] as string[], size: [] as string[], pictures: [] as string[], safety: [] as string[] };
  if (planned.ok) {
    files.push({ path: 'index.html', data: Buffer.from(planned.plan.indexHtml) });
    for (const f of planned.plan.files) if (f.sourcePath) files.push({ path: f.bundlePath, data: await fs.readFile(path.join(ctx.workspaceRoot, f.sourcePath)) });
  } else {
    parts.layout.push(...planned.missing.map((m) => `${m}: the page loads it, but it isn't there`), ...planned.invalid.map((m) => `${m}: outside the workspace`));
  }
  const folder = path.join(ctx.workspaceRoot, path.posix.dirname(entryPath));
  const beside = async (name: string): Promise<CommunityFile[]> => fs.readFile(path.join(folder, name)).then((data) => [{ path: name, data }], () => []);
  if (input.images?.length) files.push({ path: 'IMAGES.md', data: Buffer.from(imagesMd(input.images)) });
  else if (files.some((f) => isPicture(f.path))) files.push(...(await beside('IMAGES.md')));
  files.push(...(await beside('NOTICES.md')), ...(input.kind === 'motion' ? await beside('MOTION.md') : []));
  const collected = await collectMakingOf(ctx.workspaceRoot, ctx.outputDir, entryPath, artifact.manifest);
  const includeMaking = !!input.makingOf && collected.steps.length > 0;
  if (input.makingOf && !collected.steps.length) parts.details.push("makingOf: the kit kept no records of how this design was made (no exploration, checked edits, addressed comments, saved versions or critic verdict), so there's nothing to show; leave makingOf out");
  if (includeMaking) {
    const note = input.makingOfNote?.trim();
    if (note && note.length > MAKING_OF_LIMITS.note) parts.details.push(`makingOfNote: at most ${MAKING_OF_LIMITS.note} characters`);
    const sheet = collected.contactSheet ? await fs.readFile(path.join(ctx.workspaceRoot, collected.contactSheet)).catch(() => undefined) : undefined;
    const picture = sheet ? { file: `${MAKING_OF_DIR}/directions.png`, alt: 'The directions explored for this design, side by side' } : undefined;
    const made = readMakingOf({ steps: collected.steps, ...(note && note.length <= MAKING_OF_LIMITS.note ? { note } : {}), ...(picture ? { picture } : {}) });
    if (made.ok) {
      files.push({ path: MAKING_OF_FILE, data: json(made.value) });
      if (sheet && picture) files.push({ path: picture.file, data: sheet });
    }
  }

  const github = input.github;
  const lineage: LineageEntry[] = (await resolveLineage(artifact.manifest?.metadata, ctx.remixSource)).map((e) => {
    const entry = { ...e };
    delete entry.url;
    return entry;
  });
  const record = readDesignRecord({
    title,
    description: input.description,
    kind: input.kind,
    tags: input.tags ?? [],
    creatorId: github ? Number(github.id) : 0,
    licence: COMMUNITY_LICENCE,
    brief: input.brief,
    submitted: ctx.today ?? new Date().toISOString().slice(0, 10),
    ...(lineage.length ? { lineage } : {}),
    ...(input.answers !== undefined ? { answers: input.answers } : {}),
    ...(input.critique ? { critique: true, ...criticOf(artifact.manifest) } : {}),
  });
  const creator = github ? readCreatorRecord({ slug: kebab(String(github.login ?? ''), 39), login: github.login, name: github.name?.trim() || github.login, ...(github.hide?.length ? { hide: github.hide } : {}) }) : undefined;
  if (!record.ok) parts.details.push(...record.problems.filter((p) => github || !/creatorId/.test(p)));
  if (creator && !creator.ok) parts.details.push(...creator.problems.map((p) => `github ${p}`));
  if (planned.ok) {
    if (record.ok) files.push({ path: 'design.json', data: json(record.value) });
    parts.layout.push(...layoutProblems(files));
    parts.size.push(...sizeProblems(files));
    parts.pictures.push(...imageListProblems(files));
    parts.safety.push(...communitySafetyProblems(files).map((s) => `${s.file}:${s.line}: ${s.message}`));
  }
  const problems = [...parts.details, ...parts.layout, ...parts.size, ...parts.pictures, ...parts.safety];
  return { ok: true, slug, title, entryPath, files, ...(record.ok ? { record: record.value } : {}), ...(creator?.ok ? { creator: creator.value } : {}), lineage, makingOf: { steps: collected.steps, included: includeMaking }, problems, parts };
}

/** Packs and checks a submission; the reply is what the agent does next. */
export async function shareToCommunity(ctx: CommunityShareContext, input: CommunityShareInput): Promise<string> {
  if (path.posix.basename(input.entryPath.replace(/\\/g, '/')) === 'DESIGN.md') return shareDesignSystem(ctx, input);
  const project = /(?:^|\/)portfolio\/projects\/([^/]+)\/project\.json$/.exec(input.entryPath.replace(/\\/g, '/'))?.[1];
  if (project) return shareProject(ctx, input, project);
  const packed = await packCommunitySubmission(ctx, input);
  if (!packed.ok) return packed.reply;
  const { slug, files, record, creator, problems, lineage, entryPath, makingOf } = packed;
  if (problems.length || !record || !creator) {
    return `# Not ready to share\n\nNothing has been written or published. Fix these in ${input.entryPath} or in what you pass, then call this tool again:\n\n${problems.map((p) => `- ${p}`).join('\n')}\n\nKeep a copy of the design first if a fix changes how it looks, and tell the user what you changed.`;
  }

  const share = path.posix.join(ctx.outputDir, 'community-share', slug);
  const root = path.join(ctx.workspaceRoot, share);
  await fs.rm(root, { recursive: true, force: true });
  await writeFiles(path.join(root, 'community', 'designs', slug), files);
  const creatorFile = `community/creators/${record.creatorId}.json`;
  await writeFiles(root, [{ path: creatorFile, data: json(creator) }]);
  const steps = publishSteps({ share, slug, creatorFile, title: record.title, brief: record.brief, answers: record.answers, critique: record.critique, name: creator.name, login: creator.login, hide: creator.hide ?? [], files, lineage, entryPath, ...(makingOf.included ? { more: `How it was made, shown on its page: ${makingOf.steps.map((s) => s.text).join('; ')}${files.some((f) => f.path.startsWith(`${MAKING_OF_DIR}/`)) ? ', with a picture of the directions explored' : ''}.` } : {}) });
  if (makingOf.included || !makingOf.steps.length) return steps;
  return `${steps}\n\n## How it was made\n\nThe kit kept records of how this design was made:\n\n${makingOf.steps.map((s) => `- ${s.text}`).join('\n')}\n\nAsk the user whether to show them on the design's page as "How it was made", with a few words of their own if they like. If yes, call this tool again with makingOf: true (and makingOfNote: their words). Only these records go in; never add steps from memory.`;
}

/**
 * Packs a public portfolio project for the creator's gallery page (openspec add-creator-story):
 * community/portfolios/<creator id>/<project>/. Not a design: nobody may remix it.
 */
async function shareProject(ctx: CommunityShareContext, input: CommunityShareInput, slug: string): Promise<string> {
  const github = input.github;
  if (!github) return `# Share the portfolio project "${slug}" on a gallery page\n\nNothing has been written or published. Call share_feima_design_artifact_to_community again with github: { id, login, name } from \`gh api user --jq '{id, login, name}'\`.`;
  const packed = await packPortfolioProject({ workspaceRoot: ctx.workspaceRoot, outputDir: ctx.outputDir, slug, creatorId: Number(github.id), today: ctx.today });
  if (!packed.ok) return `# Not ready to share\n\nNothing has been written or published. ${packed.reply}`;
  const creator = readCreatorRecord({ slug: kebab(String(github.login ?? ''), 39), login: github.login, name: github.name?.trim() || github.login, ...(github.hide?.length ? { hide: github.hide } : {}) });
  if (!creator.ok) return `# Not ready to share\n\nNothing has been written or published:\n\n${creator.problems.map((p) => `- github: ${p}`).join('\n')}`;
  const folder = `portfolios/${packed.record.creatorId}`;
  const share = path.posix.join(ctx.outputDir, 'community-share', `project-${packed.slug}`);
  const root = path.join(ctx.workspaceRoot, share);
  await fs.rm(root, { recursive: true, force: true });
  await writeFiles(path.join(root, 'community', folder, packed.slug), packed.files);
  const creatorFile = `community/creators/${packed.record.creatorId}.json`;
  await writeFiles(root, [{ path: creatorFile, data: json(creator.value) }]);
  const left = packed.left.length ? `\n- Pictures left out: ${packed.left.join('; ')}.` : '';
  return publishSteps({ folder, share, slug: packed.slug, creatorFile, title: packed.record.title, brief: '', name: creator.value.name, login: creator.value.login, hide: creator.value.hide ?? [], files: packed.files, lineage: [], entryPath: input.entryPath, more: `It shows as a project on their gallery page, marked as not remixable: ${packed.record.licence === PROJECT_LICENCE ? 'all rights stay with them' : `under ${packed.record.licence}`}. Only the project's public facts and public pictures go in.${left}` })
    .replace(`- The design "${packed.record.title}"`, `- The portfolio project "${packed.record.title}"`)
    .replace(/\n- The brief: ""/, '')
    .replace(/\n- The licence, CC BY 4\.0:[^\n]*/, '')
    .replace('that they made it, or may license it, and that no client or real person in it would object', 'that the client or employer agreed to show this work in public, and that no real person in it would object')
    .replace(`\n\nIf it hasn't been previewed since its last edit, call preview_feima_design_for_gallery on ${input.entryPath} first: a design with check errors gets a page but isn't listed.`, '')
    .replace('they made it or may license it, they share it under CC BY 4.0, and they understand it may be used commercially with credit', 'it is their own work and the client or employer agreed to show it, and that it is shown, not licensed for reuse');
}

/**
 * Packs a design system (its DESIGN.md and the tokens.css beside it) for community/design-systems/
 * (openspec add-community-design-systems), runs its checks, and says how to open the pull request.
 */
async function shareDesignSystem(ctx: CommunityShareContext, input: CommunityShareInput): Promise<string> {
  const entryPath = path.posix.normalize(input.entryPath.replace(/\\/g, '/'));
  const dir = path.join(ctx.workspaceRoot, path.posix.dirname(entryPath));
  const read = (f: string): Promise<Buffer | undefined> => fs.readFile(path.join(dir, f)).catch(() => undefined);
  const designMd = await read('DESIGN.md');
  if (!designMd) return `No DESIGN.md at ${input.entryPath}.`;
  const missing = (['title', 'description', 'github'] as const).filter((k) => !input[k]);
  if (missing.length) {
    return [
      `# Share the design system ${input.entryPath} in the Feima Design gallery`,
      `Nothing has been written or published. Call share_feima_design_artifact_to_community again with ${missing.join(', ')}:`,
      `- title: its name, at most ${COMMUNITY_LIMITS.title} characters. Not the name of a real company: a system taken from a company's brand can't be shared under CC BY.\n- description: one or two sentences on its look and what it suits.\n- tags: up to ${COMMUNITY_LIMITS.tags} short lower-case words (optional).\n- github: { id, login, name } from \`gh api user --jq '{id, login, name}'\`.`,
    ].join('\n\n');
  }
  const title = input.title!;
  const slug = input.slug?.trim() || kebab(title, 60);
  if (!isCommunitySlug(slug)) return `slug: "${slug}" can't be used. Pass slug: short, lower-case letters, digits and single dashes.`;
  const github = input.github!;
  const record = { title, description: input.description, tags: input.tags ?? [], creatorId: Number(github.id), licence: COMMUNITY_LICENCE, submitted: ctx.today ?? new Date().toISOString().slice(0, 10) };
  const files: CommunityFile[] = [{ path: 'DESIGN.md', data: designMd }, { path: 'design-system.json', data: json(record) }];
  const tokens = await read('tokens.css');
  if (tokens) files.push({ path: 'tokens.css', data: tokens });
  const notices = await read('NOTICES.md');
  if (notices) files.push({ path: 'NOTICES.md', data: notices });
  const creator = readCreatorRecord({ slug: kebab(String(github.login ?? ''), 39), login: github.login, name: github.name?.trim() || github.login, ...(github.hide?.length ? { hide: github.hide } : {}) });
  const checked = designSystemProblems(slug, files, []);
  const problems = [...checked.problems, ...(creator.ok ? [] : creator.problems.map((p) => `github: ${p}`))];
  if (problems.length || !creator.ok || !checked.record) return `# Not ready to share\n\nNothing has been written or published. Fix these in ${path.posix.dirname(entryPath)}/ or in what you pass, then call this tool again:\n\n${problems.map((p) => `- ${p}`).join('\n')}`;
  const share = path.posix.join(ctx.outputDir, 'community-share', `ds-${slug}`);
  const root = path.join(ctx.workspaceRoot, share);
  await fs.rm(root, { recursive: true, force: true });
  await writeFiles(path.join(root, 'community', 'design-systems', slug), files);
  const creatorFile = `community/creators/${record.creatorId}.json`;
  await writeFiles(root, [{ path: creatorFile, data: json(creator.value) }]);
  return publishSteps({ folder: 'design-systems', share, slug, creatorFile, title, brief: input.description!, name: creator.value.name, login: creator.value.login, hide: creator.value.hide ?? [], files, lineage: [], entryPath }).replace(`- The design "${title}"`, `- The design system "${title}"`)
    .replace(`- The brief: "${input.description}"`, `- Its id in every app: ${COMMUNITY_DS_PREFIX}${slug}. The gallery's check also refuses a system named after a real company.`)
    .replace(`\n\nIf it hasn't been previewed since its last edit, call preview_feima_design_for_gallery on ${entryPath} first: a design with check errors gets a page but isn't listed.`, '');
}

function publishSteps(s: { folder?: string; more?: string; share: string; slug: string; creatorFile: string; title: string; brief: string; answers?: number; critique?: boolean; name: string; login: string; hide: readonly CreatorDetail[]; files: readonly CommunityFile[]; lineage: readonly LineageEntry[]; entryPath: string }): string {
  const shown = CREATOR_DETAILS.filter((d) => !s.hide.includes(d));
  const folder = s.folder ?? 'designs';
  const what = folder === 'designs' ? 'design' : folder === 'design-systems' ? 'design system' : 'project';
  const kb = Math.ceil(s.files.reduce((n, f) => n + f.data.length, 0) / 1024);
  return [
    `# Ready to share: ${s.title}`,
    `The submission is in \`${s.share}/\` and passes the gallery's checks for files, pictures and safety. Nothing has been published.`,
    `## 1. Ask the user\n\nTell them exactly what becomes public, then ask whether to go ahead:\n\n- The design "${s.title}" and its files (${kb} KB): ${s.files.map((f) => f.path).join(', ')}.\n- Their name as "${s.name}" and their GitHub account @${s.login}.\n- A public page of their own in the gallery with their designs${shown.length ? ` and, from their GitHub profile, their ${shown.join(', ')}` : ''}, kept up to date with GitHub.${s.hide.length ? ` Hidden: ${s.hide.join(', ')}.` : ''} Any of ${CREATOR_DETAILS.join(', ')} can be left out: call this tool again with github.hide. If they already have a page, its own settings stay.\n- The brief: "${s.brief}"${s.more ? `\n- ${s.more}` : ''}${s.critique ? '\n- That they ask for critique: the page says so, and other people can post critique under it, starting with the design critic\'s verdict.' : ''}${s.answers ? `\n- That it answers the gallery brief #${s.answers}, so it shows on the Wanted page.` : ''}${s.lineage.length ? `\n- That it was remixed from ${s.lineage.map((e) => `"${e.title}"${e.creator ? ` by @${e.creator.login}` : ''}`).join(', ')}.` : ''}\n- The licence, CC BY 4.0: anyone may copy, change and use it, for paid work too, with credit. They keep their copyright. They can have it removed from the gallery later, but copies people already made keep the licence and GitHub keeps the history.\n\nAlso ask them to confirm that they made it, or may license it, and that no client or real person in it would object. Without a clear yes in this conversation, stop here.\n\nIf it hasn't been previewed since its last edit, call preview_feima_design_for_gallery on ${s.entryPath} first: a design with check errors gets a page but isn't listed.`,
    [
      '## 2. After a yes, open the pull request',
      '',
      "Use your own terminal, one step at a time. The user's GitHub sign-in does the work.",
      '',
      `1. \`gh auth status\`, and \`gh api user --jq .login\` must be ${s.login}. If not, stop and tell the user.`,
      `2. \`gh repo fork ${REPO} --clone=false\` (fine if it exists already).`,
      `3. In a new temporary folder outside this workspace: \`git clone --depth 1 --filter=blob:none --sparse --branch dev https://github.com/${REPO}.git kit\`, then in it \`git sparse-checkout set community\` and \`git switch -c community/${s.slug}\`.`,
      `4. If \`community/${folder}/${s.slug}/\` exists there, stop: call this tool again with another slug, unless the user is updating their own ${what}.`,
      `5. Copy \`${s.share}/community/${folder}/${s.slug}/\` to \`community/${folder}/${s.slug}/\`. Copy \`${s.share}/${s.creatorFile}\` only if \`${s.creatorFile}\` isn't there already. Nothing else goes in.`,
      `6. Commit as "Add ${s.slug} to the community gallery", then \`git push https://github.com/${s.login}/open-design-agent-kit.git community/${s.slug}\`.`,
      `7. \`gh pr create --repo ${REPO} --base dev --head ${s.login}:community/${s.slug}\` with a title, a sentence on the ${what}, and the statements the user confirmed: they made it or may license it, they share it under CC BY 4.0, and they understand it may be used commercially with credit.${s.answers ? ` Add "Made for #${s.answers}" so the brief links to it.` : ''}`,
      '8. Give the user the link. A check runs on the pull request, and a maintainer reviews it before it shows in the gallery.',
      '',
      'If a step fails, report the error and stop. Never force-push, merge the pull request, or change the submission without asking.',
    ].join('\n'),
  ].join('\n\n');
}
