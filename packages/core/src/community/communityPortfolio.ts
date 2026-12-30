// Portfolio projects on a creator's gallery page (openspec add-creator-story). A
// project from the kit's portfolio, public only, goes to
// community/portfolios/<creator id>/<project>/ as project.json and its pictures.
// It shows the creator's work; it is not a design anyone may remix, and it keeps
// its own licence (all rights reserved unless the creator says otherwise).
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { assetForOutput, assetPrivacy, libraryPaths, readProject, type Project } from '../portfolio/library';
import { isCommunitySlug } from './communityRecords';
import type { CommunityFile } from './communitySafety';

export const PROJECT_RECORD_FILE = 'project.json';
export const PROJECT_PICTURES_DIR = 'pictures';
export const PROJECT_LICENCE = 'all-rights-reserved';
export const PROJECT_LIMITS = { title: 80, role: 80, text: 600, short: 120, decisions: 6, outcomes: 6, links: 4, tags: 8, pictures: 8, picturesBytes: 1024 * 1024, alt: 200, caption: 200 } as const;

export interface CommunityProjectRecord {
  title: string;
  role: string;
  creatorId: number;
  /** Who may reuse it: all rights reserved, unless the creator names a licence. */
  licence: string;
  company?: string;
  client?: string;
  dates?: { start?: string; end?: string };
  platforms?: string[];
  problem?: string;
  decisions?: Array<{ choice: string; why?: string }>;
  outcomes?: Array<{ text: string; value?: string; source: 'measured' | 'estimated' | 'qualitative' }>;
  links?: Array<{ url: string; label?: string }>;
  tags?: string[];
  pictures: Array<{ file: string; alt: string; caption?: string }>;
  submitted: string;
}

type Read<T> = { ok: true; value: T } | { ok: false; problems: string[] };

const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const optional = (r: Record<string, unknown>, k: string, max: number, p: string[]): string | undefined => {
  if (r[k] === undefined) return undefined;
  if (!text(r[k], max)) p.push(`${k}: 1 to ${max} characters`);
  return typeof r[k] === 'string' ? (r[k] as string).trim() : undefined;
};

/** project.json as written, or what's wrong with it. */
export function readProjectRecord(raw: unknown): Read<CommunityProjectRecord> {
  const p: string[] = [];
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (!text(r.title, PROJECT_LIMITS.title)) p.push(`title: 1 to ${PROJECT_LIMITS.title} characters`);
  if (!text(r.role, PROJECT_LIMITS.role)) p.push(`role: what the creator did, 1 to ${PROJECT_LIMITS.role} characters`);
  if (!Number.isInteger(r.creatorId) || (r.creatorId as number) <= 0) p.push('creatorId: the GitHub account number');
  if (!text(r.licence, 40)) p.push(`licence: "${PROJECT_LICENCE}" or the licence the creator gives it`);
  if (typeof r.submitted !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.submitted)) p.push('submitted: YYYY-MM-DD');
  const company = optional(r, 'company', PROJECT_LIMITS.short, p);
  const client = optional(r, 'client', PROJECT_LIMITS.short, p);
  const problem = optional(r, 'problem', PROJECT_LIMITS.text, p);
  const list = <T>(k: string, max: number, each: (v: Record<string, unknown>, i: number) => T | undefined): T[] | undefined => {
    if (r[k] === undefined) return undefined;
    if (!Array.isArray(r[k]) || (r[k] as unknown[]).length > max) {
      p.push(`${k}: a list of at most ${max}`);
      return undefined;
    }
    return (r[k] as unknown[]).flatMap((v, i) => {
      const got = each((v ?? {}) as Record<string, unknown>, i);
      return got === undefined ? [] : [got];
    });
  };
  const decisions = list('decisions', PROJECT_LIMITS.decisions, (d, i) => {
    if (!text(d.choice, PROJECT_LIMITS.text) || (d.why !== undefined && !text(d.why, PROJECT_LIMITS.text))) return void p.push(`decisions[${i}]: a choice and an optional why, each 1 to ${PROJECT_LIMITS.text} characters`);
    return { choice: d.choice.trim(), ...(typeof d.why === 'string' ? { why: d.why.trim() } : {}) };
  });
  const outcomes = list('outcomes', PROJECT_LIMITS.outcomes, (o, i) => {
    if (!text(o.text, PROJECT_LIMITS.text) || !['measured', 'estimated', 'qualitative'].includes(o.source as string) || (o.value !== undefined && !text(o.value, 40))) return void p.push(`outcomes[${i}]: text, source (measured, estimated or qualitative) and an optional value`);
    return { text: o.text.trim(), source: o.source as 'measured' | 'estimated' | 'qualitative', ...(typeof o.value === 'string' ? { value: o.value.trim() } : {}) };
  });
  const links = list('links', PROJECT_LIMITS.links, (l, i) => {
    if (typeof l.url !== 'string' || !/^https:\/\/[^\s"<>]+$/.test(l.url) || l.url.length > 200 || (l.label !== undefined && !text(l.label, 40))) return void p.push(`links[${i}]: an https address and an optional label`);
    return { url: l.url, ...(typeof l.label === 'string' ? { label: l.label.trim() } : {}) };
  });
  const tags = list('tags', PROJECT_LIMITS.tags, (_t, i) => {
    const t = (r.tags as unknown[])[i];
    if (typeof t !== 'string' || !/^[a-z0-9][a-z0-9-]{0,23}$/.test(t)) return void p.push(`tags[${i}]: lower-case letters, digits and dashes, at most 24`);
    return t;
  });
  const platforms = list('platforms', 6, (_v, i) => {
    const t = (r.platforms as unknown[])[i];
    if (!text(t, 30)) return void p.push(`platforms[${i}]: 1 to 30 characters`);
    return t.trim();
  });
  let dates: CommunityProjectRecord['dates'];
  if (r.dates !== undefined) {
    const d = (r.dates ?? {}) as Record<string, unknown>;
    if ((d.start !== undefined && !text(d.start, 20)) || (d.end !== undefined && !text(d.end, 20))) p.push('dates: start and end, at most 20 characters each');
    else dates = { ...(typeof d.start === 'string' ? { start: d.start } : {}), ...(typeof d.end === 'string' ? { end: d.end } : {}) };
  }
  const pictures = list('pictures', PROJECT_LIMITS.pictures, (pic, i) => {
    if (typeof pic.file !== 'string' || !new RegExp(`^${PROJECT_PICTURES_DIR}/[a-z0-9][a-z0-9.-]*\\.(png|jpe?g|webp)$`).test(pic.file)) return void p.push(`pictures[${i}].file: a PNG, JPEG or WebP in ${PROJECT_PICTURES_DIR}/`);
    if (!text(pic.alt, PROJECT_LIMITS.alt)) return void p.push(`pictures[${i}].alt: what it shows, 1 to ${PROJECT_LIMITS.alt} characters`);
    if (pic.caption !== undefined && !text(pic.caption, PROJECT_LIMITS.caption)) return void p.push(`pictures[${i}].caption: 1 to ${PROJECT_LIMITS.caption} characters`);
    return { file: pic.file, alt: pic.alt.trim(), ...(typeof pic.caption === 'string' ? { caption: pic.caption.trim() } : {}) };
  });
  if (r.pictures === undefined) p.push('pictures: at least one picture of the work');
  const known = ['title', 'role', 'creatorId', 'licence', 'company', 'client', 'dates', 'platforms', 'problem', 'decisions', 'outcomes', 'links', 'tags', 'pictures', 'submitted'];
  for (const k of Object.keys(r)) if (!known.includes(k)) p.push(`${k}: not a project field${k === 'privacy' ? '; only public projects come here' : ''}`);
  if (p.length) return { ok: false, problems: p };
  return {
    ok: true,
    value: {
      title: (r.title as string).trim(),
      role: (r.role as string).trim(),
      creatorId: r.creatorId as number,
      licence: (r.licence as string).trim(),
      submitted: r.submitted as string,
      pictures: pictures ?? [],
      ...(company ? { company } : {}),
      ...(client ? { client } : {}),
      ...(dates ? { dates } : {}),
      ...(platforms?.length ? { platforms } : {}),
      ...(problem ? { problem } : {}),
      ...(decisions?.length ? { decisions } : {}),
      ...(outcomes?.length ? { outcomes } : {}),
      ...(links?.length ? { links } : {}),
      ...(tags?.length ? { tags } : {}),
    },
  };
}

/** A project folder holds project.json and its pictures, nothing that runs, within 1 MB. */
export function projectFolderProblems(files: readonly CommunityFile[], record?: CommunityProjectRecord): string[] {
  const p: string[] = [];
  if (!files.some((f) => f.path === PROJECT_RECORD_FILE)) p.push(`${PROJECT_RECORD_FILE}: missing`);
  for (const f of files) {
    if (f.path === PROJECT_RECORD_FILE) continue;
    if (!new RegExp(`^${PROJECT_PICTURES_DIR}/[^/]+\\.(png|jpe?g|webp)$`, 'i').test(f.path)) p.push(`${f.path}: a portfolio project holds only ${PROJECT_RECORD_FILE} and pictures in ${PROJECT_PICTURES_DIR}/`);
    else if (record && !record.pictures.some((pic) => pic.file === f.path)) p.push(`${f.path}: not listed in ${PROJECT_RECORD_FILE}'s pictures`);
  }
  for (const pic of record?.pictures ?? []) if (!files.some((f) => f.path === pic.file)) p.push(`${PROJECT_RECORD_FILE}: picture ${pic.file} isn't there`);
  const bytes = files.reduce((n, f) => n + f.data.length, 0);
  if (bytes > PROJECT_LIMITS.picturesBytes) p.push(`files total ${Math.ceil(bytes / 1024)} KB; at most ${PROJECT_LIMITS.picturesBytes / 1024} KB`);
  return p;
}

export type PackedProject = { ok: true; slug: string; record: CommunityProjectRecord; files: CommunityFile[]; left: string[] } | { ok: false; reply: string };

/**
 * A public portfolio project, packed for community/portfolios/<creator id>/<slug>/: the facts a
 * portfolio page shows and its public pictures (redacted copies where it has boxes). A project
 * at any other privacy level is refused.
 */
export async function packPortfolioProject(input: { workspaceRoot: string; outputDir: string; slug: string; creatorId: number; licence?: string; today?: string }): Promise<PackedProject> {
  const project = await readProject(input.workspaceRoot, input.outputDir, input.slug);
  if (!project) return { ok: false, reply: `No portfolio project "${input.slug}" in ${libraryPaths(input.outputDir).dir}.` };
  if (project.privacy !== 'public') return { ok: false, reply: `"${project.title}" is ${project.privacy}, and only public projects go on a gallery page, where anyone can see them. If the user wants it there, change its privacy to public with save_feima_design_project first, after checking that the client agreed.` };
  if (!isCommunitySlug(project.slug)) return { ok: false, reply: `The project's folder name "${project.slug}" can't be used in the gallery.` };
  const files: CommunityFile[] = [];
  const pictures: CommunityProjectRecord['pictures'] = [];
  const left: string[] = [];
  const dir = path.join(input.workspaceRoot, libraryPaths(input.outputDir).projectDir(project.slug));
  for (const asset of project.assets) {
    if (pictures.length >= PROJECT_LIMITS.pictures) break;
    if (!/^image\/(png|jpeg|webp)$/.test(asset.mime)) continue;
    if (assetPrivacy(project, asset) !== 'public') {
      left.push(`${asset.id}: ${assetPrivacy(project, asset)}`);
      continue;
    }
    if (!asset.alt || asset.altDraft) {
      left.push(`${asset.id}: its alt text isn't confirmed`);
      continue;
    }
    const out = assetForOutput(asset);
    if (!out.ok) {
      left.push(`${asset.id}: ${out.error}`);
      continue;
    }
    const pick = [...out.value.variants].reverse().find((v) => v.width <= 1400)?.file ?? out.value.file;
    const data = await fs.readFile(path.join(dir, pick)).catch(() => undefined);
    if (!data) {
      left.push(`${asset.id}: ${pick} is missing`);
      continue;
    }
    const name = `${asset.id.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+/, '') || 'picture'}${path.extname(pick).toLowerCase()}`;
    files.push({ path: `${PROJECT_PICTURES_DIR}/${name}`, data });
    pictures.push({ file: `${PROJECT_PICTURES_DIR}/${name}`, alt: asset.alt, ...(asset.caption ? { caption: asset.caption.slice(0, PROJECT_LIMITS.caption) } : {}) });
  }
  const record = recordFromProject(project, { creatorId: input.creatorId, licence: input.licence ?? PROJECT_LICENCE, submitted: input.today ?? new Date().toISOString().slice(0, 10), pictures });
  const read = readProjectRecord(record);
  if (!read.ok) return { ok: false, reply: `The project can't go on a gallery page yet:\n\n${read.problems.map((x) => `- ${x}`).join('\n')}` };
  files.unshift({ path: PROJECT_RECORD_FILE, data: Buffer.from(`${JSON.stringify(read.value, null, 2)}\n`) });
  return { ok: true, slug: project.slug, record: read.value, files, left };
}

function recordFromProject(p: Project, extra: Pick<CommunityProjectRecord, 'creatorId' | 'licence' | 'submitted' | 'pictures'>): Record<string, unknown> {
  const cut = (s: string | undefined, max: number): string | undefined => (s && s.trim() ? s.trim().slice(0, max) : undefined);
  return {
    title: p.title.slice(0, PROJECT_LIMITS.title),
    role: p.role.slice(0, PROJECT_LIMITS.role),
    ...extra,
    ...(cut(p.company, PROJECT_LIMITS.short) ? { company: cut(p.company, PROJECT_LIMITS.short) } : {}),
    ...(cut(p.client, PROJECT_LIMITS.short) ? { client: cut(p.client, PROJECT_LIMITS.short) } : {}),
    ...(p.dates && (p.dates.start || p.dates.end) ? { dates: { ...(p.dates.start ? { start: p.dates.start } : {}), ...(p.dates.end ? { end: p.dates.end } : {}) } } : {}),
    ...(p.platforms?.length ? { platforms: p.platforms.slice(0, 6) } : {}),
    ...(cut(p.problem, PROJECT_LIMITS.text) ? { problem: cut(p.problem, PROJECT_LIMITS.text) } : {}),
    ...(p.decisions?.length ? { decisions: p.decisions.slice(0, PROJECT_LIMITS.decisions).map((d) => ({ choice: d.choice.slice(0, PROJECT_LIMITS.text), ...(d.why ? { why: d.why.slice(0, PROJECT_LIMITS.text) } : {}) })) } : {}),
    ...(p.outcomes?.length ? { outcomes: p.outcomes.slice(0, PROJECT_LIMITS.outcomes).map((o) => ({ text: o.text.slice(0, PROJECT_LIMITS.text), source: o.source, ...(o.value ? { value: o.value } : {}) })) } : {}),
    ...(p.links?.length ? { links: p.links.filter((l) => /^https:\/\//.test(l.url)).slice(0, PROJECT_LIMITS.links).map((l) => ({ url: l.url, ...(l.label ? { label: l.label } : {}) })) } : {}),
    ...(p.tags?.length ? { tags: p.tags.map((t) => t.toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 24)).filter((t) => /^[a-z0-9]/.test(t)).slice(0, PROJECT_LIMITS.tags) } : {}),
  };
}

