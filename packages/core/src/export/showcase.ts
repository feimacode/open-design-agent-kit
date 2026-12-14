// The design showcase (openspec add-design-showcase): one page that presents
// 1 to 6 designs to a viewer, each live in a frame at desktop and phone size,
// with its interaction moments as numbered hotspots that play the same steps
// the check replays. Three presets: team-review (check results, versions,
// what changed since the last showcase), demo (full screen, guided play, no
// details) and client-pitch (audit findings, the ones each concept fixes, a
// white-label header and one closing question). The designs are copied into
// the showcase folder, so the folder is all a host or the gateway viewer needs.
// Also: the landscape PDF, the email cover note, the clips of every design and
// the inlined one-page variant for a Claude artifact.
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { openArtifactPage } from './artifactPage';
import { findBrowser } from './browserDiscovery';
import { listCheckRuns } from './checkHistory';
import { hasIncludes, resolveIncludes } from './flowIncludes';
import { extractHtmlReferences, extractInlineCssReferences, resolveReferencedPath, rewriteEntryHtmlReferences } from './htmlReferences';
import { liveSlug } from './livePage';
import { exportMomentClips, momentClipsOf, resolveMoments } from './momentReplay';
import type { MotionExportResult } from './motion/motionExport';
import { packageArtifact } from './packageArtifact';
import { hasConceptRibbon, redesignSiteOf } from './redesignChecks';
import { AUDITS_DIR, type AuditGroup } from './siteAudit';
import { urlForPath } from './staticServer';
import type { MotionFormat } from './motion/ffmpeg';
import { MOMENT_VIEWPORT_SIZES, momentsOf, type MomentStep } from '../generation/moments';
import { readArtifact, writeArtifactManifest } from '../vendored/artifactCreate';
import type { JsonRecord } from '../vendored/artifactManifest';
import { findCollectionArtifacts, scanArtifactManifests } from '../workspace/collectionScan';
import { findExplorationArtifacts, readExplorationPlan } from '../workspace/explorationStore';
import { liveShareRecords, readShareRecords } from '../workspace/shareRecords';
import { BADGE_PROJECT_URL } from './shareDecorations';

export const SHOWCASE_DIR = 'showcase';
export const MAX_SHOWCASE_DESIGNS = 6;
export const SHOWCASE_PRESETS = ['team-review', 'demo', 'client-pitch'] as const;
export type ShowcasePreset = (typeof SHOWCASE_PRESETS)[number];
/** The viewer's rule: files over this aren't copied. */
const MAX_COPIED_FILE_BYTES = 50 * 1024 * 1024;
/** Past this the reply warns that the folder is large to host. */
const LARGE_FOLDER_BYTES = 100 * 1024 * 1024;
const DEFAULT_QUESTION = 'Which of these should we take further?';
const SKIPPED_NAMES = new Set(['exports', SHOWCASE_DIR, 'node_modules']);

export interface ShowcaseAgency {
  name?: string;
  /** Workspace path of a logo image. */
  logo?: string;
  contact?: string;
}

export interface ShowcaseInput {
  workspaceRoot: string;
  outputDir?: string;
  entryPaths?: string[];
  explorationId?: string;
  collectionId?: string;
  preset?: string;
  /** Folder name under <outputDir>/showcase/; from the title when omitted. */
  name?: string;
  title?: string;
  /** A note per design, keyed by its entry path. */
  notes?: Record<string, string>;
  agency?: ShowcaseAgency;
  question?: string;
  badge?: boolean;
  /** Host setting for the badge (team-review and demo only). */
  badgeSetting?: boolean;
  now?: Date;
}

export interface ShowcaseMomentData {
  n: number;
  id: string;
  title: string;
  viewport: 'desktop' | 'phone';
  /** Showcase-relative page the moment starts on. */
  start: string;
  steps: MomentStep[];
  clip?: string;
  keyFrame?: string;
}

export interface ShowcaseDesign {
  entryPath: string;
  title: string;
  /** Showcase-relative page loaded in the frame. */
  frame: string;
  revision: string;
  note?: string;
  moments: ShowcaseMomentData[];
  change?: 'new' | 'changed' | 'unchanged';
  check?: { at: string; errors: number; warnings: number; top: string[] };
  concept: boolean;
  fixes: string[];
}

export type ShowcaseResult =
  | {
      ok: true;
      page: string;
      preset: ShowcasePreset;
      designs: ShowcaseDesign[];
      bytes: number;
      notes: string[];
      warnings: string[];
      audit?: { site: string; top: string[] };
    }
  | { ok: false; error: string };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Where a file from outside a design folder goes: no hidden segments, which the viewer skips. */
const sharedPath = (ws: string): string => path.posix.join('_shared', ...ws.split('/').map((seg) => seg.replace(/^\.+/, '') || '_'));

export function slugifyShowcaseName(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48)
      .replace(/-+$/, '') || 'showcase'
  );
}

export function isShowcasePreset(v: unknown): v is ShowcasePreset {
  return typeof v === 'string' && (SHOWCASE_PRESETS as readonly string[]).includes(v);
}

/** The showcase metadata of a manifest, or undefined for any other design. */
export function showcaseOf(manifest: JsonRecord | null | undefined): { preset: ShowcasePreset; name: string; builtAt: string; concept: boolean; designs: Array<{ entry: string; title: string; frame: string; revision: string; moments: Array<{ id: string; title: string; clip?: string; keyFrame?: string }> }> } | undefined {
  const meta = manifest?.metadata;
  if (!isRecord(meta) || !isRecord(meta.showcase)) return undefined;
  const s = meta.showcase;
  if (!isShowcasePreset(s.preset) || !Array.isArray(s.designs)) return undefined;
  return s as unknown as ReturnType<typeof showcaseOf>;
}

async function exists(p: string): Promise<boolean> {
  return fs.stat(p).then(
    () => true,
    () => false,
  );
}

async function resolveDesigns(input: ShowcaseInput, outputDir: string): Promise<{ ok: true; entries: Array<{ entryPath: string; title: string }>; title: string } | { ok: false; error: string }> {
  const sources = [input.entryPaths?.length ? 1 : 0, input.explorationId ? 1 : 0, input.collectionId ? 1 : 0].reduce((a, b) => a + b, 0);
  if (sources !== 1) return { ok: false, error: 'Give one of entryPaths (1 to 6 designs), explorationId or collectionId.' };
  if (input.entryPaths?.length) {
    const unique = [...new Set(input.entryPaths.map((e) => e.trim()).filter(Boolean))];
    if (unique.length > MAX_SHOWCASE_DESIGNS) return { ok: false, error: `${unique.length} designs given; a showcase holds at most ${MAX_SHOWCASE_DESIGNS}. Pick the ${MAX_SHOWCASE_DESIGNS} that matter most.` };
    const entries: Array<{ entryPath: string; title: string }> = [];
    for (const e of unique) {
      const a = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: e }).catch(() => null);
      if (!a) return { ok: false, error: `No design at ${e}.` };
      if (!a.manifest) return { ok: false, error: `${e} isn't registered. Call register_feima_design_artifact on it first.` };
      if (showcaseOf(a.manifest)) return { ok: false, error: `${e} is itself a showcase. Pass the designs it shows instead.` };
      entries.push({ entryPath: e, title: typeof a.manifest.title === 'string' ? a.manifest.title : path.posix.basename(e) });
    }
    return { ok: true, entries, title: entries.length === 1 ? entries[0].title : `${entries[0].title} and ${entries.length - 1} more` };
  }
  if (input.explorationId) {
    const plan = await readExplorationPlan(input.workspaceRoot, outputDir, input.explorationId);
    if (!plan) return { ok: false, error: `No exploration "${input.explorationId}".` };
    const found = (await findExplorationArtifacts(input.workspaceRoot, outputDir, input.explorationId, plan)).filter((a) => a.directionId);
    if (found.length === 0) return { ok: false, error: `Exploration "${input.explorationId}" has no registered directions yet.` };
    if (found.length > MAX_SHOWCASE_DESIGNS) return { ok: false, error: `The exploration has ${found.length} directions; a showcase holds at most ${MAX_SHOWCASE_DESIGNS}. Pass the ones to show as entryPaths.` };
    return { ok: true, entries: found.map((a) => ({ entryPath: a.entryPath, title: a.title })), title: plan.title };
  }
  const screens = await findCollectionArtifacts(input.workspaceRoot, outputDir, input.collectionId!);
  if (screens.length === 0) return { ok: false, error: `No designs in collection "${input.collectionId}".` };
  if (screens.length > MAX_SHOWCASE_DESIGNS) return { ok: false, error: `The collection has ${screens.length} screens; a showcase holds at most ${MAX_SHOWCASE_DESIGNS}. Pass the ones to show as entryPaths (each frame can still follow links to the others).` };
  return { ok: true, entries: screens.map((s) => ({ entryPath: s.entryPath, title: s.title })), title: input.collectionId! };
}

/** Copies a design folder the way the viewer does: no exports/, hidden files, sidecars or files over 50 MB. */
async function copyFolder(srcAbs: string, destAbs: string, skipped: string[]): Promise<number> {
  let bytes = 0;
  await fs.mkdir(destAbs, { recursive: true });
  for (const entry of await fs.readdir(srcAbs, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || SKIPPED_NAMES.has(entry.name) || entry.name.endsWith('.artifact.json')) continue;
    const from = path.join(srcAbs, entry.name);
    const to = path.join(destAbs, entry.name);
    if (entry.isDirectory()) bytes += await copyFolder(from, to, skipped);
    else if (entry.isFile()) {
      const size = (await fs.stat(from)).size;
      if (size > MAX_COPIED_FILE_BYTES) {
        skipped.push(entry.name);
        continue;
      }
      await fs.copyFile(from, to);
      bytes += size;
    }
  }
  return bytes;
}

/** Local references of a page (tags, inline styles), resolved to workspace paths. */
function referencesOf(html: string, baseDir: string): string[] {
  return [...extractHtmlReferences(html), ...extractInlineCssReferences(html)].flatMap((r) => resolveReferencedPath(r, baseDir) ?? []);
}

/**
 * Copies one design folder into designs/<slug>/, fills in its shared fragments, and copies
 * what its pages reference outside the folder into designs/<slug>/_shared/ (rewriting the references).
 */
async function copyDesign(workspaceRoot: string, outputDir: string, designDir: string, entryPaths: string[], destRel: string, skipped: string[]): Promise<number> {
  const rootAbs = path.resolve(workspaceRoot);
  const destAbs = path.join(rootAbs, destRel);
  // A design at the top of the output folder: copy only the pages and what they reference.
  const shallow = designDir === '.' || designDir === path.posix.normalize(outputDir);
  let bytes = 0;
  if (!shallow) bytes += await copyFolder(path.join(rootAbs, designDir), destAbs, skipped);
  else await fs.mkdir(destAbs, { recursive: true });
  const pages = shallow ? entryPaths : (await fs.readdir(path.join(rootAbs, designDir))).filter((f) => /\.html?$/i.test(f)).map((f) => path.posix.join(designDir, f));
  for (const page of pages) {
    const fileAbs = path.join(rootAbs, page);
    let html = await fs.readFile(fileAbs, 'utf8').catch(() => undefined);
    if (html === undefined) continue;
    if (hasIncludes(html)) html = (await resolveIncludes(html, fileAbs, rootAbs)).html;
    const outside = new Set<string>();
    for (const ref of referencesOf(html, designDir)) {
      if (ref.startsWith('../')) continue;
      if (shallow || !ref.startsWith(`${designDir}/`)) outside.add(ref);
    }
    for (const ref of outside) {
      const from = path.join(rootAbs, ref);
      const stat = await fs.stat(from).catch(() => undefined);
      if (!stat?.isFile() || stat.size > MAX_COPIED_FILE_BYTES) continue;
      const to = path.join(destAbs, sharedPath(ref));
      await fs.mkdir(path.dirname(to), { recursive: true });
      await fs.copyFile(from, to);
      bytes += stat.size;
    }
    if (outside.size) {
      html = rewriteEntryHtmlReferences(html, designDir, (ws) => (outside.has(ws) ? sharedPath(ws) : undefined));
    }
    const out = path.join(destAbs, path.posix.basename(page));
    await fs.writeFile(out, html);
    bytes += Buffer.byteLength(html);
  }
  return bytes;
}

async function readJson<T>(file: string): Promise<T | undefined> {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8')) as T;
  } catch {
    return undefined;
  }
}

/** The audit's top groups for a site, and the fixed finding ids of each design from its before/after pages. */
async function pitchFindings(workspaceRoot: string, outputDir: string, site: string | undefined, entries: string[]): Promise<{ groups: AuditGroup[]; fixedByEntry: Map<string, string[]> }> {
  const fixedByEntry = new Map<string, string[]>();
  let groups: AuditGroup[] = [];
  if (site) {
    try {
      const audit = await readJson<{ groups?: AuditGroup[] }>(path.join(workspaceRoot, outputDir, AUDITS_DIR, liveSlug(new URL(site)), 'audit.json'));
      groups = [...(audit?.groups ?? [])].sort((a, b) => b.score - a.score);
    } catch {
      // not a URL
    }
  }
  if (groups.length) {
    for (const { manifest } of await scanArtifactManifests(workspaceRoot, outputDir)) {
      const ba = isRecord(manifest.metadata) && isRecord(manifest.metadata.beforeAfter) ? manifest.metadata.beforeAfter : undefined;
      if (!ba || !Array.isArray(ba.pages) || !Array.isArray(ba.fixed)) continue;
      for (const page of ba.pages) if (typeof page === 'string' && entries.includes(page)) fixedByEntry.set(page, ba.fixed.filter((x): x is string => typeof x === 'string'));
    }
  }
  return { groups, fixedByEntry };
}

/** Builds the showcase: copies the designs, writes the page and registers it as its own artifact. */
export async function buildShowcase(input: ShowcaseInput): Promise<ShowcaseResult> {
  const outputDir = input.outputDir ?? '.open-design';
  const preset: ShowcasePreset = input.preset === undefined ? 'team-review' : isShowcasePreset(input.preset) ? input.preset : ('' as ShowcasePreset);
  if (!preset) return { ok: false, error: `preset must be one of ${SHOWCASE_PRESETS.join(', ')}.` };
  const resolved = await resolveDesigns(input, outputDir);
  if (!resolved.ok) return resolved;
  const now = input.now ?? new Date();
  const title = (input.title?.trim() || resolved.title).slice(0, 120);
  const name = slugifyShowcaseName(input.name?.trim() || title);
  const dirRel = path.posix.join(outputDir, SHOWCASE_DIR, name);
  const dirAbs = path.join(input.workspaceRoot, dirRel);
  const pageRel = path.posix.join(dirRel, 'index.html');
  const previous = showcaseOf((await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: pageRel }).catch(() => null))?.manifest);

  // A fresh copy each build: what the page shows is what was there at build time.
  await fs.rm(path.join(dirAbs, 'designs'), { recursive: true, force: true });
  await fs.rm(path.join(dirAbs, 'media'), { recursive: true, force: true });
  await fs.mkdir(path.join(dirAbs, 'media'), { recursive: true });

  const notes: string[] = [];
  const warnings: string[] = [];
  const skipped: string[] = [];
  let bytes = 0;
  const dirSlugs = new Map<string, string>();
  const usedSlugs = new Set<string>();
  const mapToShowcase = (ws: string): string | undefined => {
    const slug = dirSlugs.get(path.posix.dirname(ws));
    return slug ? path.posix.join('designs', slug, path.posix.basename(ws)) : undefined;
  };
  // Designs sharing a folder (an exploration's directions, a flow's screens) share one copy.
  const groups = new Map<string, string[]>();
  for (const e of resolved.entries) {
    const dir = path.posix.dirname(e.entryPath);
    groups.set(dir, [...(groups.get(dir) ?? []), e.entryPath]);
  }
  for (const [dir, entries] of groups) {
    let slug = slugifyShowcaseName(dir === '.' ? 'design' : path.posix.basename(dir));
    for (let i = 2; usedSlugs.has(slug); i++) slug = `${slugifyShowcaseName(path.posix.basename(dir))}-${i}`;
    usedSlugs.add(slug);
    dirSlugs.set(dir, slug);
    bytes += await copyDesign(input.workspaceRoot, outputDir, dir, entries, path.posix.join(dirRel, 'designs', slug), skipped);
  }
  if (skipped.length) warnings.push(`Not copied (over 50 MB): ${[...new Set(skipped)].join(', ')}.`);

  const firstHtml = await fs.readFile(path.join(input.workspaceRoot, resolved.entries[0].entryPath), 'utf8').catch(() => '');
  const site = redesignSiteOf(firstHtml);
  const pitch = preset === 'client-pitch' ? await pitchFindings(input.workspaceRoot, outputDir, site, resolved.entries.map((e) => e.entryPath)) : undefined;
  if (preset === 'client-pitch' && !pitch?.groups.length) {
    notes.push(site ? `There is no audit of ${site} in this workspace, so the page shows the concepts without "before" findings. Run audit_feima_design_site and compare_feima_design_before_after first to show which problems each concept fixes (the hosted server can't audit live sites).` : 'The designs aren\'t marked as a redesign of a site, so the page shows no "before" findings.');
  }

  const designs: ShowcaseDesign[] = [];
  let n = 0;
  const unresolved: string[] = [];
  for (const e of resolved.entries) {
    const artifact = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: e.entryPath });
    const manifest = artifact?.manifest ?? {};
    const html = artifact?.entryContent ?? '';
    const revision = createHash('sha256').update(html).digest('hex').slice(0, 10);
    const frame = mapToShowcase(e.entryPath)!;
    const { resolved: moments, findings } = await resolveMoments(input.workspaceRoot, outputDir, e.entryPath, manifest);
    unresolved.push(...findings.map((f) => f.message));
    const clips = momentClipsOf(manifest);
    const momentData: ShowcaseMomentData[] = [];
    for (const r of moments) {
      const data: ShowcaseMomentData = { n: ++n, id: r.moment.id, title: r.moment.title, viewport: r.moment.viewport, start: mapToShowcase(r.startEntry) ?? frame, steps: r.steps };
      const clip = clips[r.moment.id];
      if (clip) {
        for (const [key, src] of [['clip', clip.clip], ['keyFrame', clip.keyFrame]] as const) {
          const from = path.join(input.workspaceRoot, src);
          if (!(await exists(from))) continue;
          const media = path.posix.join('media', `${dirSlugs.get(path.posix.dirname(e.entryPath))}-${path.posix.basename(src)}`);
          await fs.copyFile(from, path.join(dirAbs, media));
          bytes += (await fs.stat(from)).size;
          data[key] = media;
        }
      }
      momentData.push(data);
    }
    const prev = previous?.designs.find((d) => d.entry === e.entryPath);
    const design: ShowcaseDesign = {
      entryPath: e.entryPath,
      title: e.title,
      frame,
      revision,
      moments: momentData,
      concept: hasConceptRibbon(html),
      fixes: [],
    };
    const note = input.notes?.[e.entryPath]?.trim();
    if (note) design.note = note.slice(0, 600);
    if (previous) design.change = !prev ? 'new' : prev.revision === revision ? 'unchanged' : 'changed';
    if (preset === 'team-review') {
      const [run] = await listCheckRuns(input.workspaceRoot, outputDir, e.entryPath).catch(() => []);
      if (run) design.check = { at: run.createdAt, errors: run.errors, warnings: run.warnings, top: run.findings.filter((f) => f.severity !== 'info').slice(0, 3).map((f) => f.message) };
    }
    if (pitch) {
      const fixed = new Set(pitch.fixedByEntry.get(e.entryPath) ?? []);
      design.fixes = pitch.groups.filter((g) => fixed.has(g.id)).map((g) => g.title);
    }
    designs.push(design);
  }
  if (unresolved.length) notes.push(...unresolved);
  const without = designs.filter((d) => d.moments.length === 0);
  if (without.length) {
    notes.push(`${without.length === designs.length ? 'No design here has' : `${without.map((d) => d.title).join(', ')} ${without.length === 1 ? 'has' : 'have'}`} interaction moments, so ${without.length === 1 ? 'it shows' : 'they show'} live with nothing to play. Offer to add 2 or 3 (register_feima_design_artifact with moments) and build the showcase again.`);
  }

  let logo: string | undefined;
  if (input.agency?.logo) {
    const from = path.join(input.workspaceRoot, input.agency.logo);
    if (await exists(from)) {
      logo = path.posix.join('media', `logo${path.posix.extname(input.agency.logo) || '.png'}`);
      await fs.copyFile(from, path.join(dirAbs, logo));
    } else warnings.push(`The logo ${input.agency.logo} wasn't found, so the header has none.`);
  }
  const concept = designs.some((d) => d.concept);
  const badge = preset === 'client-pitch' ? input.badge === true : (input.badge ?? input.badgeSetting ?? false);
  const html = renderShowcaseHtml({
    title,
    preset,
    designs,
    builtAt: now.toISOString(),
    agency: input.agency ? { ...input.agency, logo } : undefined,
    question: preset === 'client-pitch' ? input.question?.trim() || DEFAULT_QUESTION : input.question?.trim(),
    audit: pitch?.groups.length ? { site: site!, top: pitch.groups.slice(0, 5).map((g) => `${g.title}${g.cost ? `: ${g.cost}` : ''}`) } : undefined,
    badge,
    concept,
  });
  await fs.writeFile(path.join(input.workspaceRoot, pageRel), html);
  bytes += Buffer.byteLength(html);
  if (bytes > LARGE_FOLDER_BYTES) warnings.push(`The showcase folder is ${(bytes / 1024 / 1024).toFixed(0)} MB; hosting it may be slow. Show fewer designs, or use the PDF.`);

  await writeArtifactManifest({
    workspaceRoot: input.workspaceRoot,
    entryPath: pageRel,
    artifactManifest: {
      kind: 'html',
      renderer: 'html',
      exports: ['html', 'pdf', 'txt', 'site'],
      title: `Showcase: ${title}`,
      supportingFiles: ['designs', 'media'],
      metadata: {
        showcase: {
          preset,
          name,
          title,
          builtAt: now.toISOString(),
          concept,
          designs: designs.map((d) => ({ entry: d.entryPath, title: d.title, frame: d.frame, revision: d.revision, ...(d.note ? { note: d.note } : {}), moments: d.moments.map((m) => ({ id: m.id, title: m.title, ...(m.clip ? { clip: m.clip } : {}), ...(m.keyFrame ? { keyFrame: m.keyFrame } : {}) })) })),
          ...(input.question?.trim() ? { question: input.question.trim() } : {}),
        },
      },
    },
  });
  return { ok: true, page: pageRel, preset, designs, bytes, notes, warnings, ...(pitch?.groups.length ? { audit: { site: site!, top: pitch.groups.slice(0, 5).map((g) => g.title) } } : {}) };
}

// ── Page ─────────────────────────────────────────────────────────────────

const when = (iso: string): string => `${iso.replace('T', ' ').slice(0, 16)} UTC`;

/** The page's player: frames, viewport switch, hotspots and moment play, in plain browser JavaScript. */
const RUNTIME = `(function () {
  var data = JSON.parse(document.getElementById('od-showcase-data').textContent);
  var SIZES = { desktop: { w: 1440, h: 900 }, phone: { w: 390, h: 844 } };
  var live = document.getElementById('od-live');
  var busy = false;
  function say(t) { live.textContent = t; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function norm(s) { return String(s || '').replace(/\\s+/g, ' ').trim().toLowerCase(); }
  function sizeOf(v) {
    if (SIZES[v]) return SIZES[v];
    var m = /^(\\d+)x(\\d+)$/.exec(String(v));
    return m ? { w: +m[1], h: +m[2] } : SIZES.desktop;
  }
  function locate(doc, target) {
    var el = null;
    if (target.indexOf('text=') === 0) {
      var want = norm(target.slice(5));
      var list = Array.prototype.filter.call(doc.querySelectorAll('a, button, [role="button"], [role="tab"], [role="menuitem"], [role="link"], input[type="submit"], input[type="button"], summary, label, [data-od-goto], [onclick]'), function (e) {
        var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0;
      });
      var text = function (e) { return norm(e.innerText || e.value || ''); };
      el = list.filter(function (e) { return text(e) === want || norm(e.getAttribute('aria-label')) === want; })[0] || list.filter(function (e) { return text(e).indexOf(want) >= 0; })[0] || null;
    } else {
      if (/^[A-Za-z0-9_-]+$/.test(target)) el = doc.querySelector('[data-od-id="' + target + '"]');
      if (!el) { try { el = doc.querySelector(target); } catch (e) { el = null; } }
    }
    return el;
  }
  function Design(sec, d) {
    var self = this;
    this.sec = sec; this.d = d; this.vp = 'desktop'; this.size = SIZES.desktop;
    this.stage = sec.querySelector('.stage');
    this.frame = sec.querySelector('iframe');
    this.pointer = sec.querySelector('.pointer');
    this.dots = sec.querySelector('.dots');
    this.status = sec.querySelector('.status');
    this.frame.addEventListener('load', function () {
      self.drawDots();
      try { self.frame.contentWindow.addEventListener('scroll', function () { self.drawDots(); }); } catch (e) {}
    });
    Array.prototype.forEach.call(sec.querySelectorAll('[data-vp]'), function (b) {
      b.addEventListener('click', function () { self.setViewport(b.getAttribute('data-vp')); });
    });
    Array.prototype.forEach.call(sec.querySelectorAll('[data-play]'), function (b) {
      b.addEventListener('click', function () { self.play(+b.getAttribute('data-play')); });
    });
    var fs = sec.querySelector('[data-fullscreen]');
    if (fs) fs.addEventListener('click', function () { if (self.stage.requestFullscreen) self.stage.requestFullscreen(); });
    this.fit();
  }
  Design.prototype.doc = function () { try { return this.frame.contentWindow.document; } catch (e) { return null; } };
  Design.prototype.fit = function () {
    var w = this.stage.clientWidth || 1, full = document.fullscreenElement === this.stage;
    var avail = full ? window.innerHeight : Infinity;
    this.scale = Math.min(1, w / this.size.w, avail / this.size.h);
    this.offset = (w - this.size.w * this.scale) / 2;
    var f = this.frame.style;
    f.width = this.size.w + 'px'; f.height = this.size.h + 'px';
    f.transform = 'scale(' + this.scale + ')'; f.left = this.offset + 'px';
    if (!full) this.stage.style.height = Math.round(this.size.h * this.scale) + 'px';
    this.stage.classList.toggle('phone', this.vp === 'phone');
    this.drawDots();
  };
  Design.prototype.setViewport = function (v) {
    this.vp = v === 'phone' ? 'phone' : v === 'desktop' ? 'desktop' : v;
    this.size = sizeOf(v);
    Array.prototype.forEach.call(this.sec.querySelectorAll('[data-vp]'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-vp') === v)); });
    this.fit();
  };
  Design.prototype.at = function (el) {
    var r = el.getBoundingClientRect();
    return { x: this.offset + (r.left + r.width / 2) * this.scale, y: (r.top + r.height / 2) * this.scale };
  };
  Design.prototype.drawDots = function () {
    var self = this, doc = this.doc();
    this.dots.textContent = '';
    if (!doc || busy) return;
    var here;
    try { here = self.frame.contentWindow.location.pathname; } catch (e) { return; }
    this.d.moments.forEach(function (m) {
      var first = m.steps[0];
      if (!first || !first.target || first.action === 'scroll') return;
      if (m.viewport !== self.vp) return;
      if (!self.frame.hasAttribute('srcdoc') && new URL(m.start, location.href).pathname !== here) return;
      var el = locate(doc, first.target);
      if (!el) return;
      var p = self.at(el);
      var dot = document.createElement('button');
      dot.type = 'button'; dot.className = 'dot'; dot.textContent = m.n; dot.tabIndex = -1;
      dot.setAttribute('aria-hidden', 'true');
      dot.style.left = p.x + 'px'; dot.style.top = p.y + 'px';
      dot.addEventListener('click', function () { self.play(m.n); });
      self.dots.appendChild(dot);
    });
  };
  Design.prototype.waitLoad = function (ms) {
    var frame = this.frame;
    return new Promise(function (resolve) {
      var done = false;
      function finish() { if (!done) { done = true; frame.removeEventListener('load', finish); setTimeout(resolve, 250); } }
      frame.addEventListener('load', finish);
      setTimeout(finish, ms);
    });
  };
  Design.prototype.point = function (el, down) {
    var p = this.at(el), s = this.pointer.style;
    s.left = p.x + 'px'; s.top = p.y + 'px'; s.opacity = '1';
    this.pointer.classList.toggle('down', !!down);
  };
  Design.prototype.fail = function (m, why) {
    var clip = m.clip ? ' <a href="' + m.clip + '">Watch the clip</a>.' : '';
    this.status.innerHTML = '';
    var t = document.createElement('span'); t.textContent = why; this.status.appendChild(t);
    if (clip) this.status.insertAdjacentHTML('beforeend', clip);
    say(why);
  };
  Design.prototype.play = async function (n) {
    var m = this.d.moments.filter(function (x) { return x.n === n; })[0];
    if (!m || busy) return;
    busy = true; this.dots.textContent = '';
    this.sec.classList.add('playing');
    try {
      this.setViewport(m.viewport);
      if (this.frame.hasAttribute('srcdoc')) this.frame.srcdoc = this.frame.srcdoc;
      else this.frame.src = m.start;
      await this.waitLoad(8000);
      if (!this.doc()) { this.fail(m, 'Moments play when this page is opened from a link or a local server, not as a file.'); return; }
      this.status.textContent = 'Playing: ' + m.title; say('Playing ' + m.title);
      for (var i = 0; i < m.steps.length; i++) {
        var st = m.steps[i], doc = this.doc(), win = this.frame.contentWindow, el = null;
        if (!doc) break;
        if (st.target && st.action !== 'scroll') {
          el = locate(doc, st.target);
          if (!el) { this.fail(m, 'Step ' + (i + 1) + ' of "' + m.title + '": "' + st.target + '" is not on the page.'); return; }
          el.scrollIntoView({ block: 'center', inline: 'nearest' });
          await sleep(250);
          this.point(el, false);
          await sleep(450);
        }
        if (st.action === 'click') {
          var link = el.closest && el.closest('a[href]');
          var href = link ? link.getAttribute('href') || '' : '';
          var nav = link && href && href.charAt(0) !== '#' && href.indexOf('javascript:') !== 0 && link.getAttribute('target') !== '_blank';
          this.point(el, true);
          var loaded = nav ? this.waitLoad(5000) : null;
          el.click();
          if (loaded) await loaded;
          await sleep(350);
        } else if (st.action === 'hover') {
          ['pointerover', 'pointerenter', 'mouseover', 'mouseenter'].forEach(function (t) { el.dispatchEvent(new MouseEvent(t, { bubbles: t.indexOf('enter') < 0 })); });
          await sleep(500);
        } else if (st.action === 'type') {
          el.focus();
          if ('value' in el) el.value = '';
          var text = String(st.value || '');
          for (var c = 0; c < text.length; c++) {
            el.value += text.charAt(c);
            el.dispatchEvent(new Event('input', { bubbles: true }));
            await sleep(70);
          }
          el.dispatchEvent(new Event('change', { bubbles: true }));
        } else if (st.action === 'scroll') {
          var to = st.target ? locate(doc, st.target) : null;
          if (to) to.scrollIntoView({ behavior: 'smooth', block: 'center' });
          else win.scrollBy({ top: Number(st.value) || 0, behavior: 'smooth' });
          await sleep(700);
        } else if (st.action === 'wait') {
          await sleep(Number(st.value) || 0);
        } else if (st.action === 'resize') {
          this.setViewport(String(st.value));
          await sleep(400);
        } else if (st.action === 'navigate') {
          var w = this.waitLoad(8000);
          win.location.href = new URL(String(st.value), win.location.href).href;
          await w;
        }
        this.pointer.classList.remove('down');
        await sleep(350);
      }
      this.status.textContent = 'Played: ' + m.title; say('Finished ' + m.title);
    } finally {
      this.pointer.style.opacity = '0';
      this.sec.classList.remove('playing');
      busy = false;
      this.drawDots();
    }
  };
  var designs = [];
  Array.prototype.forEach.call(document.querySelectorAll('[data-design]'), function (sec) {
    designs.push(new Design(sec, data.designs[+sec.getAttribute('data-design')]));
  });
  window.addEventListener('resize', function () { designs.forEach(function (d) { d.fit(); }); });
  document.addEventListener('fullscreenchange', function () { designs.forEach(function (d) { d.fit(); }); });
  var all = document.getElementById('od-play-all');
  if (all) all.addEventListener('click', async function () {
    for (var i = 0; i < designs.length; i++) {
      for (var j = 0; j < designs[i].d.moments.length; j++) {
        designs[i].sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        await sleep(600);
        await designs[i].play(designs[i].d.moments[j].n);
        await sleep(800);
      }
    }
  });
})();`;

export function renderShowcaseHtml(input: {
  title: string;
  preset: ShowcasePreset;
  designs: ShowcaseDesign[];
  builtAt: string;
  agency?: ShowcaseAgency;
  question?: string;
  audit?: { site: string; top: string[] };
  badge: boolean;
  concept: boolean;
}): string {
  const { preset } = input;
  const data = { designs: input.designs.map((d) => ({ frame: d.frame, moments: d.moments })) };
  const header =
    preset === 'client-pitch' && input.agency && (input.agency.name || input.agency.logo || input.agency.contact)
      ? `<div class="agency">${input.agency.logo ? `<img src="${esc(input.agency.logo)}" alt="${esc(input.agency.name ?? 'Logo')}">` : ''}${input.agency.name ? `<b>${esc(input.agency.name)}</b>` : ''}${input.agency.contact ? `<span>${esc(input.agency.contact)}</span>` : ''}</div>`
      : '';
  const kicker = preset === 'team-review' ? 'Team review' : preset === 'demo' ? 'Demo' : input.concept ? 'Concepts' : 'Proposal';
  const intro =
    preset === 'client-pitch' && input.audit
      ? `<section class="audit"><h2>What we found on ${esc(input.audit.site.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</h2><ol>${input.audit.top.map((t) => `<li>${esc(t)}</li>`).join('')}</ol></section>`
      : '';
  const playAll = preset === 'demo' && input.designs.some((d) => d.moments.length) ? '<button type="button" id="od-play-all" class="primary">Play all moments</button>' : '';
  const sections = input.designs
    .map((d, i) => {
      const label = preset === 'client-pitch' ? `Concept ${i + 1}: ${d.title}` : d.title;
      const change = preset === 'team-review' && d.change ? `<span class="chip ${d.change}">${d.change === 'new' ? 'New since last showcase' : d.change === 'changed' ? 'Changed since last showcase' : 'Unchanged'}</span>` : '';
      const check =
        preset === 'team-review'
          ? d.check
            ? `<div class="check"><b>Check, ${esc(when(d.check.at))}:</b> ${d.check.errors} error${d.check.errors === 1 ? '' : 's'}, ${d.check.warnings} warning${d.check.warnings === 1 ? '' : 's'}${d.check.top.length ? `<ul>${d.check.top.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</div>`
            : '<div class="check">Not checked yet.</div>'
          : '';
      const fixes = preset === 'client-pitch' && d.fixes.length ? `<div class="fixes"><b>Fixes</b><ul>${d.fixes.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></div>` : '';
      const moments = d.moments.length
        ? `<ol class="moments">${d.moments
            .map((m) => `<li><button type="button" data-play="${m.n}" aria-label="Play moment ${m.n}: ${esc(m.title)}"><span class="n" aria-hidden="true">${m.n}</span> ${esc(m.title)} <span aria-hidden="true">▶</span></button>${m.clip ? ` <a class="clip" href="${esc(m.clip)}">clip</a>` : ''}</li>`)
            .join('')}</ol>`
        : '';
      return `<section class="design" data-design="${i}" aria-labelledby="d${i}">
<div class="head"><h2 id="d${i}">${esc(label)}</h2>${change}<span class="ver">Version ${esc(d.revision.slice(0, 7))}</span></div>
${d.note ? `<p class="note">${esc(d.note)}</p>` : ''}
<div class="bar" role="group" aria-label="Size"><button type="button" data-vp="desktop" aria-pressed="true">Desktop</button><button type="button" data-vp="phone" aria-pressed="false">Phone</button>${preset === 'demo' ? '<button type="button" data-fullscreen>Full screen</button>' : ''}<a href="${esc(d.frame)}" target="_blank" rel="noopener">Open on its own</a></div>
<div class="stage"><iframe src="${esc(d.frame)}" title="${esc(d.title)}" loading="lazy"></iframe><div class="dots"></div><div class="pointer" aria-hidden="true"></div></div>
${moments}<p class="status" aria-hidden="true"></p>${check}${fixes}
</section>`;
    })
    .join('\n');
  const question = input.question ? `<section class="question"><h2>${esc(input.question)}</h2></section>` : '';
  const badge = input.badge ? `<a class="badge" href="${BADGE_PROJECT_URL}" rel="noopener">Made with Feima Design</a>` : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
<title>${esc(input.title)}</title>
<style>
:root{--bg:#f6f5f2;--fg:#1a1a1a;--muted:#5f5f5f;--line:#dedbd4;--card:#fff;--accent:#c2410c;--ok:#1f7a4d;--bad:#b42318}
@media (prefers-color-scheme:dark){:root{--bg:#151514;--fg:#f1f0ec;--muted:#a8a59e;--line:#34322e;--card:#1e1d1b}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
header,main,footer{max-width:1240px;margin:0 auto;padding:24px 16px}
header h1{font-size:clamp(28px,4vw,44px);line-height:1.1;margin:.2em 0}.kicker{color:var(--muted);text-transform:uppercase;letter-spacing:.08em;font-size:13px}
.agency{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px}.agency img{height:40px;width:auto}.agency span{color:var(--muted)}
.audit,.question,.design{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:20px;margin:0 0 28px}
.audit ol{margin:0;padding-left:1.3em}.question{text-align:center}.question h2{margin:0}
.head{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px 12px}.head h2{margin:0;font-size:22px}.ver{color:var(--muted);font-size:13px;margin-left:auto}
.chip{font-size:12px;border-radius:99px;padding:2px 10px;border:1px solid var(--line)}.chip.changed,.chip.new{border-color:var(--accent);color:var(--accent)}
.note{color:var(--muted);margin:.4em 0 0}
.bar{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}.bar a{margin-left:auto;align-self:center;color:inherit;font-size:14px}
button{font:inherit;cursor:pointer;border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:8px;padding:6px 12px;min-height:40px}
button[aria-pressed="true"],button.primary{background:var(--fg);color:var(--bg);border-color:var(--fg)}
button:focus-visible,a:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
.stage{position:relative;overflow:hidden;border-radius:10px;background:#e9e7e2;min-height:200px}.stage.phone{background:#2a2a2a}
.stage iframe{position:absolute;top:0;left:0;border:0;transform-origin:0 0;background:#fff}
.stage.phone iframe{border-radius:28px}
.stage:fullscreen{background:#111;display:block}
.dots{position:absolute;inset:0;pointer-events:none}.dot{position:absolute;pointer-events:auto;transform:translate(-50%,-50%);width:30px;height:30px;min-height:0;padding:0;border-radius:50%;border:2px solid #fff;background:var(--accent);color:#fff;font-weight:700;font-size:14px;box-shadow:0 2px 8px rgba(0,0,0,.3)}
.pointer{position:absolute;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(17,17,17,.55);border:2px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.35);opacity:0;pointer-events:none;transition:left .35s ease,top .35s ease,transform .15s ease,opacity .2s}.pointer.down{transform:scale(.7)}
.moments{list-style:none;padding:0;margin:14px 0 0;display:flex;flex-wrap:wrap;gap:8px}.moments .n{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--accent);color:#fff;font-size:12px;font-weight:700}
.clip{font-size:14px;color:var(--muted)}.status{min-height:1.5em;color:var(--muted);font-size:14px;margin:8px 0 0}
.check,.fixes{margin-top:12px;font-size:14px}.check ul,.fixes ul{margin:.3em 0 0;padding-left:1.2em}
footer{color:var(--muted);font-size:13px;display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between}.badge{color:inherit}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
@media (max-width:640px){.design{padding:14px}.bar a{margin-left:0}}
@media print{.bar,.moments,.status,.dots,.pointer{display:none}}
</style></head>
<body${input.concept ? ' data-od-showcase-concept' : ''}>
<header>${header}<div class="kicker">${kicker}</div><h1>${esc(input.title)}</h1>${playAll}</header>
<main>
${intro}
${sections}
${question}
</main>
<footer><span>Built ${esc(when(input.builtAt))}. Each design is shown as it was then.</span>${badge}</footer>
<div id="od-live" class="sr" aria-live="polite"></div>
<script type="application/json" id="od-showcase-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
<script>${RUNTIME}</script>
</body></html>
`;
}

export function formatShowcaseResult(result: ShowcaseResult): string {
  if (!result.ok) return `Showcase not built: ${result.error}`;
  const lines = [
    `Showcase written: ${result.page} (${result.preset}, ${result.designs.length} design${result.designs.length === 1 ? '' : 's'}, ${(result.bytes / 1024 / 1024).toFixed(1)} MB with the copied designs). It is registered as its own design, so preview, export and publish work on it.`,
    ...result.designs.map((d) => `- ${d.title}: ${d.moments.length ? `${d.moments.length} moment${d.moments.length === 1 ? '' : 's'} (${d.moments.map((m) => m.title).join(', ')})` : 'no moments'}${d.change ? `, ${d.change} since the last showcase` : ''}${d.fixes.length ? `, fixes ${d.fixes.length} audit finding${d.fixes.length === 1 ? '' : 's'}` : ''}`),
  ];
  if (result.audit) lines.push(`Audit of ${result.audit.site}: top findings shown, ${result.audit.top.join('; ')}.`);
  lines.push(...result.notes, ...result.warnings);
  lines.push(
    'The page plays moments in its frames when it is served (a preview, a hosted link or the viewer), not when opened as a file. To share it: publish_feima_design_artifact on the showcase (it picks the channel for this host). For an attachment: export_feima_design_artifact with format "pdf"; a cover note to paste into an email: format "email"; clips of every moment: format "gif" or "mp4" with moments "all".',
  );
  return lines.join('\n');
}

// ── Exports ──────────────────────────────────────────────────────────────

type ShowcaseMeta = NonNullable<ReturnType<typeof showcaseOf>>;

async function dataUri(file: string): Promise<string | undefined> {
  const buf = await fs.readFile(file).catch(() => undefined);
  if (!buf) return undefined;
  const ext = path.extname(file).toLowerCase();
  const type = ext === '.png' ? 'image/png' : ext === '.gif' ? 'image/gif' : ext === '.svg' ? 'image/svg+xml' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  return `data:${type};base64,${buf.toString('base64')}`;
}

export interface ShowcasePdfResult {
  ok: true;
  path: string;
  bytes: number;
  pages: number;
  warnings: string[];
  browserPath: string;
}

/** The landscape PDF: a cover, then one section per design with desktop and phone stills and each moment's key frame. */
export async function exportShowcasePdf(options: { workspaceRoot: string; entryPath: string; showcase: ShowcaseMeta; browserPath?: string }): Promise<ShowcasePdfResult | { ok: false; code: 'no-browser' | 'capture-failed'; error: string }> {
  const found = await findBrowser({ explicitPath: options.browserPath });
  if (!found.ok) return { ok: false, code: 'no-browser', error: found.message };
  const dirRel = path.posix.dirname(options.entryPath);
  const s = options.showcase;
  const warnings: string[] = [];
  let session: Awaited<ReturnType<typeof openArtifactPage>> | undefined;
  try {
    session = await openArtifactPage({ workspaceRoot: options.workspaceRoot, relEntry: options.entryPath, executablePath: found.executablePath });
    const { page } = session;
    const base = session.url.slice(0, session.url.length - urlForPath('', options.entryPath).length);
    const sections: string[] = [];
    for (const [i, d] of s.designs.entries()) {
      const shots: Record<string, string> = {};
      for (const vp of ['desktop', 'phone'] as const) {
        await page.setViewport({ ...MOMENT_VIEWPORT_SIZES[vp], deviceScaleFactor: 1 });
        await page.goto(urlForPath(base, path.posix.join(dirRel, d.frame)), { waitUntil: 'networkidle0', timeout: 20000 }).catch(() => warnings.push(`${d.title} took long to load at ${vp} size; captured anyway.`));
        await new Promise((r) => setTimeout(r, 400));
        shots[vp] = `data:image/jpeg;base64,${Buffer.from(await page.screenshot({ type: 'jpeg', quality: 82 })).toString('base64')}`;
      }
      const frames: string[] = [];
      for (const m of d.moments) {
        const img = m.keyFrame ? await dataUri(path.join(options.workspaceRoot, dirRel, m.keyFrame)) : undefined;
        frames.push(`<figure class="kf">${img ? `<img src="${img}" alt="">` : '<div class="none">No key frame yet</div>'}<figcaption>${esc(m.title)}${m.clip ? `<br><span>Clip: ${esc(path.posix.basename(m.clip))}</span>` : ''}</figcaption></figure>`);
      }
      sections.push(
        `<section><h2>${s.preset === 'client-pitch' ? `Concept ${i + 1}: ` : ''}${esc(d.title)}</h2>${'note' in d && typeof (d as { note?: unknown }).note === 'string' ? `<p>${esc((d as { note: string }).note)}</p>` : ''}<div class="pair"><img class="desk" src="${shots.desktop}" alt=""><img class="ph" src="${shots.phone}" alt=""></div>${frames.length ? `<h3>Moments</h3><div class="kfs">${frames.join('')}</div>` : ''}</section>`,
      );
    }
    const question = s.preset === 'client-pitch' ? ((s as { question?: string }).question ?? DEFAULT_QUESTION) : (s as { question?: string }).question;
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@page{size:A4 landscape;margin:12mm}body{font:11pt/1.45 system-ui,sans-serif;color:#1a1a1a;margin:0}
.cover{height:170mm;display:flex;flex-direction:column;justify-content:center;page-break-after:always}.cover h1{font-size:30pt;margin:0}.cover p{color:#666}
section{page-break-after:always}h2{margin:0 0 4mm;font-size:16pt}h3{font-size:11pt;margin:5mm 0 2mm}
.pair{display:flex;gap:5mm;align-items:flex-start}.desk{width:200mm;border:1px solid #ddd}.ph{width:50mm;border:1px solid #ddd;border-radius:3mm}
.kfs{display:flex;gap:4mm;flex-wrap:wrap}.kf{margin:0;width:62mm}.kf img{width:100%;border:1px solid #ddd}.kf figcaption{font-size:9pt}.kf span{color:#666}.none{height:30mm;border:1px dashed #bbb;display:grid;place-items:center;color:#999;font-size:9pt}
.q{display:flex;align-items:center;justify-content:center;height:170mm;font-size:22pt;text-align:center}
</style></head><body><div class="cover"><p>${s.preset === 'team-review' ? 'Team review' : s.preset === 'demo' ? 'Demo' : 'Proposal'}</p><h1>${esc((s as { title?: string }).title ?? s.name)}</h1><p>${s.designs.length} design${s.designs.length === 1 ? '' : 's'} · built ${esc(when(s.builtAt))}</p></div>${sections.join('')}${question ? `<div class="q">${esc(question)}</div>` : ''}</body></html>`;
    await page.setContent(html, { waitUntil: 'load' });
    const pdf = Buffer.from(await page.pdf({ format: 'A4', landscape: true, printBackground: true }));
    const out = path.posix.join(dirRel, 'exports', `${s.name}.pdf`);
    await fs.mkdir(path.join(options.workspaceRoot, path.posix.dirname(out)), { recursive: true });
    await fs.writeFile(path.join(options.workspaceRoot, out), pdf);
    return { ok: true, path: out, bytes: pdf.length, pages: s.designs.length + 1 + (question ? 1 : 0), warnings, browserPath: found.executablePath };
  } catch (err) {
    return { ok: false, code: 'capture-failed', error: err instanceof Error ? err.message : String(err) };
  } finally {
    await session?.close();
  }
}

/** The email cover note as text: subject, 2 or 3 lines, the link (or that the PDF is attached) and the closing question. The kit never sends it. */
export async function exportShowcaseCoverNote(options: { workspaceRoot: string; entryPath: string; manifest: JsonRecord; showcase: ShowcaseMeta }): Promise<{ path: string; bytes: number; text: string }> {
  const s = options.showcase;
  const title = (s as { title?: string }).title ?? s.name;
  const [share] = liveShareRecords(readShareRecords(options.manifest));
  const n = s.designs.length;
  const lines =
    s.preset === 'client-pitch'
      ? [`Subject: ${n === 1 ? 'A concept' : `${n} concepts`} for ${title}`, '', 'Hi,', '', `We put together ${n === 1 ? 'a concept' : `${n} concepts`} for ${title}. Each one is live, so you can click through it on a desktop or a phone.`]
      : s.preset === 'demo'
        ? [`Subject: Demo: ${title}`, '', 'Hi,', '', `Here is a short demo of ${title}: ${n} design${n === 1 ? '' : 's'}, each with the main interactions to try.`]
        : [`Subject: For review: ${title}`, '', 'Hi,', '', `${n} design${n === 1 ? '' : 's'} ready for review. Each shows its latest check and what changed since the last round.`];
  lines.push(share ? `Have a look here: ${share.url}` : 'The PDF is attached; a live link can follow.');
  const question = (s as { question?: string }).question ?? (s.preset === 'client-pitch' ? DEFAULT_QUESTION : undefined);
  if (question) lines.push('', question);
  lines.push('', 'Thanks,');
  const text = `${lines.join('\n')}\n`;
  const out = path.posix.join(path.posix.dirname(options.entryPath), 'exports', `${s.name}-cover-note.txt`);
  await fs.mkdir(path.join(options.workspaceRoot, path.posix.dirname(out)), { recursive: true });
  await fs.writeFile(path.join(options.workspaceRoot, out), text);
  return { path: out, bytes: Buffer.byteLength(text), text };
}

/** Clips of every design's moments, recorded from each design itself, then copied into the showcase's media/ folder. */
export async function exportShowcaseClips(options: { workspaceRoot: string; outputDir?: string; entryPath: string; showcase: ShowcaseMeta; format: MotionFormat; moments: string; maxBytes?: number; browserPath?: string; ffmpegPath?: string }): Promise<MotionExportResult> {
  const files: Array<{ path: string; width: number; height: number; bytes: number; format: MotionFormat }> = [];
  const moments: NonNullable<Extract<MotionExportResult, { ok: true }>['moments']> = [];
  const warnings: string[] = [];
  let last: Extract<MotionExportResult, { ok: true }> | undefined;
  for (const d of options.showcase.designs) {
    const ids = momentsOf((await readArtifact({ workspaceRoot: options.workspaceRoot, entryPath: d.entry }))?.manifest).map((m) => m.id);
    if (ids.length === 0 || (options.moments !== 'all' && !ids.includes(options.moments))) continue;
    const r = await exportMomentClips({ workspaceRoot: options.workspaceRoot, outputDir: options.outputDir, entryPath: d.entry, format: options.format, moments: options.moments, maxBytes: options.maxBytes, browserPath: options.browserPath, ffmpegPath: options.ffmpegPath });
    if (!r.ok) {
      warnings.push(`${d.title}: ${r.error}`);
      continue;
    }
    last = r;
    files.push(...(r.files as typeof files));
    moments.push(...(r.moments ?? []).map((m) => ({ ...m, title: `${d.title}: ${m.title}` })));
    warnings.push(...r.warnings);
  }
  if (!last) return { ok: false, code: 'invalid-args', error: options.moments === 'all' ? 'No design in this showcase has moments to record (or every one failed): ' + (warnings.join(' ') || 'add moments with register_feima_design_artifact.') : `No design in this showcase has a moment "${options.moments}".` } as MotionExportResult;
  warnings.push('Build the showcase again (showcase_feima_design) so its page links these clips and its PDF shows their key frames.');
  return { ...last, files, moments, warnings };
}

/**
 * The one-page variant for a Claude artifact: each design inlined as a srcdoc frame (assets
 * inlined as for the standalone export). Links between a design's pages don't open there.
 */
export async function buildInlinedShowcase(options: { workspaceRoot: string; entryPath: string; showcase: ShowcaseMeta }): Promise<{ ok: true; path: string; html: string; bytes: number; warnings: string[] } | { ok: false; error: string }> {
  const page = await fs.readFile(path.join(options.workspaceRoot, options.entryPath), 'utf8').catch(() => undefined);
  if (!page) return { ok: false, error: `No showcase page at ${options.entryPath}.` };
  const warnings: string[] = [];
  let html = page;
  for (const d of options.showcase.designs) {
    const artifact = await readArtifact({ workspaceRoot: options.workspaceRoot, entryPath: d.entry }).catch(() => null);
    if (!artifact?.manifest) {
      warnings.push(`${d.title} is no longer registered, so its frame is empty.`);
      continue;
    }
    const content = hasIncludes(artifact.entryContent) ? (await resolveIncludes(artifact.entryContent, path.resolve(options.workspaceRoot, d.entry), path.resolve(options.workspaceRoot))).html : artifact.entryContent;
    const packed = await packageArtifact({ workspaceRoot: options.workspaceRoot, entryPath: d.entry, entryContent: content, manifest: artifact.manifest, format: 'standalone', badge: false });
    if (!packed.ok) {
      warnings.push(`${d.title} couldn't be inlined: ${packed.error}`);
      continue;
    }
    const inlined = await fs.readFile(path.join(options.workspaceRoot, packed.output), 'utf8');
    if (d.moments.some(() => true) && /<a\b[^>]*href="(?!#|https?:|mailto:|tel:)[^"]+\.html?/i.test(inlined)) {
      warnings.push(`${d.title}: in the artifact each design is one page, so its links to other pages (and moments that follow them) don't open there. A hosted link keeps them.`);
    }
    const frameAttr = `src="${esc(d.frame)}"`;
    html = html.split(frameAttr).join(`srcdoc="${esc(inlined)}"`);
    html = html.split(`href="${esc(d.frame)}" target="_blank" rel="noopener">Open on its own</a>`).join('hidden></a>');
  }
  // Clip links point into media/, which the artifact doesn't carry.
  html = html.replace(/ <a class="clip" href="[^"]*">clip<\/a>/g, '');
  const out = path.posix.join(path.posix.dirname(options.entryPath), 'exports', `${options.showcase.name}.artifact.html`);
  await fs.mkdir(path.join(options.workspaceRoot, path.posix.dirname(out)), { recursive: true });
  await fs.writeFile(path.join(options.workspaceRoot, out), html);
  return { ok: true, path: out, html, bytes: Buffer.byteLength(html), warnings };
}

/** Whether an entry is a showcase page (its manifest has metadata.showcase). */
export async function readShowcase(workspaceRoot: string, entryPath: string): Promise<{ manifest: JsonRecord; showcase: ShowcaseMeta } | undefined> {
  const a = await readArtifact({ workspaceRoot, entryPath }).catch(() => null);
  const s = showcaseOf(a?.manifest);
  return s && a?.manifest ? { manifest: a.manifest, showcase: s } : undefined;
}
