// A design submitted through the "Submit a design" issue form (openspec
// add-issue-form-submission): read the form, unpack the attached zip with no
// path outside the folder, and write the records, credited to the issue's
// author. The workflow turns the result into a pull request.
import JSZip from 'jszip';
import { safeZipPath } from '../import/claudeArtifact';
import { designFolderProblems } from './communityFolder';
import { COMMUNITY_LICENCE, isCommunitySlug, readCreatorRecord, readDesignRecord, type CommunityCreatorRecord, type CommunityDesignRecord } from './communityRecords';
import type { CommunityFile } from './communitySafety';

/** Read before unpacking: a zip larger than this, or holding more files or more bytes unpacked, is refused. */
export const SUBMISSION_ZIP_LIMITS = { bytes: 2 * 1024 * 1024, files: 200, unpacked: 2 * 1024 * 1024 } as const;

/** Only GitHub's own attachments are downloaded. */
const ATTACHMENT = /https:\/\/github\.com\/user-attachments\/files\/\d+\/[A-Za-z0-9._-]+\.zip\b/;

export interface IssueForm {
  zip?: string;
  title?: string;
  description?: string;
  kind?: string;
  brief?: string;
  tags: string[];
  images?: string;
  /** What was typed as the brief it answers: "#401", "401" or the issue's address. */
  answers?: string;
  critique?: boolean;
}

/** The form's answers, from the body GitHub writes ("### Label" then the answer). */
export function readIssueForm(body: string): IssueForm {
  const parts = new Map<string, string>();
  for (const part of body.replace(/\r\n/g, '\n').split(/^### /m).slice(1)) {
    const nl = part.indexOf('\n');
    const label = (nl < 0 ? part : part.slice(0, nl)).trim();
    const value = (nl < 0 ? '' : part.slice(nl + 1)).trim();
    parts.set(label, value === '_No response_' ? '' : value);
  }
  const get = (label: string): string | undefined => parts.get(label)?.trim() || undefined;
  const images = get('Where every picture came from')?.replace(/^```(?:markdown)?\n?|\n?```$/g, '').trim();
  return {
    zip: ATTACHMENT.exec(get('Your design as a zip') ?? '')?.[0],
    title: get('Title'),
    description: get('Description'),
    kind: get('What is it?'),
    brief: get('The brief'),
    tags: (get('Tags') ?? '').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean),
    ...(images ? { images } : {}),
    ...(get('Made for a brief?') ? { answers: get('Made for a brief?') } : {}),
    ...(/- \[x\] I'd like critique/i.test(get('Critique') ?? '') ? { critique: true } : {}),
  };
}

/** The zip's files, or why it is refused; nothing is written. */
export async function readSubmissionZip(data: Buffer): Promise<{ ok: true; files: CommunityFile[] } | { ok: false; problems: string[] }> {
  if (data.length > SUBMISSION_ZIP_LIMITS.bytes) return { ok: false, problems: [`the zip is ${Math.ceil(data.length / 1024)} KB; at most ${SUBMISSION_ZIP_LIMITS.bytes / 1024} KB`] };
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data, { createFolders: false });
  } catch {
    return { ok: false, problems: ["the attachment isn't a zip that can be read"] };
  }
  const entries = Object.values(zip.files).filter((f) => !f.dir);
  if (entries.length > SUBMISSION_ZIP_LIMITS.files) return { ok: false, problems: [`the zip holds ${entries.length} files; at most ${SUBMISSION_ZIP_LIMITS.files}`] };
  const problems: string[] = [];
  const kept: Array<{ rel: string; file: JSZip.JSZipObject }> = [];
  for (const f of entries) {
    const original = (f as unknown as { unsafeOriginalName?: string }).unsafeOriginalName ?? f.name;
    const rel = safeZipPath(original) && safeZipPath(f.name);
    if (!rel) {
      problems.push(`${original}: a path outside the design's folder`);
      continue;
    }
    if (((typeof f.unixPermissions === 'number' ? f.unixPermissions : 0) & 0o170000) === 0o120000) {
      problems.push(`${rel}: links aren't allowed, only files`);
      continue;
    }
    if (rel.split('/').some((p) => p === '__MACOSX' || p === '.DS_Store' || p === 'Thumbs.db')) continue;
    kept.push({ rel, file: f });
  }
  if (problems.length) return { ok: false, problems };
  const tops = new Set(kept.map((k) => k.rel.split('/')[0]));
  if (tops.size === 1 && kept.every((k) => k.rel.includes('/'))) {
    const top = [...tops][0];
    for (const k of kept) k.rel = k.rel.slice(top.length + 1);
  }
  const files: CommunityFile[] = [];
  let total = 0;
  for (const k of kept) {
    const data = await k.file.async('nodebuffer');
    total += data.length;
    if (total > SUBMISSION_ZIP_LIMITS.unpacked) return { ok: false, problems: [`the zip unpacks to more than ${SUBMISSION_ZIP_LIMITS.unpacked / 1024} KB`] };
    files.push({ path: k.rel, data });
  }
  return { ok: true, files };
}

const kebab = (text: string, max: number): string => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max).replace(/-+$/, '');

export interface IssueSubmissionInput {
  form: IssueForm;
  files: CommunityFile[];
  author: { id: number; login: string };
  /** YYYY-MM-DD. */
  today: string;
  /** Who made the design with that folder name already, if anyone. */
  existing?: (slug: string) => number | undefined;
}

export type IssueSubmission =
  | { ok: true; slug: string; record: CommunityDesignRecord; creator: CommunityCreatorRecord; files: CommunityFile[] }
  | { ok: false; problems: string[] };

/** The issue number in "#401", "401" or this repository's issue address. */
export function briefNumber(text: string): number | undefined {
  const m = /^(?:#?(\d{1,7})|https:\/\/github\.com\/feimacode\/open-design-agent-kit\/issues\/(\d{1,7}))\/?$/.exec(text.trim());
  const n = m ? Number(m[1] ?? m[2]) : NaN;
  return n > 0 ? n : undefined;
}

/** The submission as it goes into community/, credited to the issue's author. */
export function issueSubmission(input: IssueSubmissionInput): IssueSubmission {
  const { form, author } = input;
  const problems: string[] = [];
  if (!form.title) return { ok: false, problems: ['Title: missing'] };
  const slug = kebab(form.title, 60);
  if (!isCommunitySlug(slug)) problems.push('Title: it needs plain letters to name the folder with');
  const owner = input.existing?.(slug);
  if (owner !== undefined && owner !== author.id) problems.push(`Title: a design called "${slug}" is already in the gallery; pick another title`);
  const answers = form.answers === undefined ? undefined : briefNumber(form.answers);
  if (form.answers !== undefined && answers === undefined) problems.push(`Made for a brief?: "${form.answers}" isn't the number of a brief, such as 401`);
  const record = readDesignRecord({ title: form.title, description: form.description ?? '', kind: form.kind ?? '', tags: form.tags, creatorId: author.id, licence: COMMUNITY_LICENCE, brief: form.brief ?? '', submitted: input.today, ...(answers ? { answers } : {}), ...(form.critique ? { critique: true } : {}) });
  if (!record.ok) problems.push(...record.problems);
  const creator = readCreatorRecord({ slug: kebab(author.login, 39), login: author.login, name: author.login });
  if (!creator.ok) problems.push(...creator.problems.map((p) => `your GitHub account: ${p}`));
  // The form's details win over a design.json in the zip; its picture list over the zip's.
  const files = input.files.filter((f) => f.path !== 'design.json' && !(form.images && f.path === 'IMAGES.md'));
  if (form.images) files.push({ path: 'IMAGES.md', data: Buffer.from(`# Pictures\n\n${form.images}\n`) });
  if (record.ok) files.push({ path: 'design.json', data: Buffer.from(`${JSON.stringify(record.value, null, 2)}\n`) });
  problems.push(...designFolderProblems(files));
  if (problems.length || !record.ok || !creator.ok) return { ok: false, problems };
  return { ok: true, slug, record: record.value, creator: creator.value, files };
}

/** The reply on the issue when the submission can't go in yet. */
export function issueProblemsComment(problems: readonly string[]): string {
  return [
    'Thanks for the design. It can\'t go into the gallery yet. Fix these, then edit the issue (attach a new zip if the design changed) or comment `/retry`:',
    '',
    ...problems.slice(0, 40).map((p) => `- ${p}`),
    ...(problems.length > 40 ? [`- and ${problems.length - 40} more`] : []),
    '',
    'What each rule means: [Create for the gallery](https://github.com/feimacode/open-design-agent-kit/blob/dev/docs/guides/create-for-the-gallery.md). You can see these in your browser before submitting, at [Try your design](https://gallery.feimacode.com/try/).',
  ].join('\n');
}

export { ATTACHMENT as SUBMISSION_ATTACHMENT };
