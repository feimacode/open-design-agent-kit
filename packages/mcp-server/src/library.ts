// Libraries in the MCP server (openspec add-artifact-library,
// add-library-versions, add-library-lifecycle, add-github-library): the hooks
// register, check and export call, the library status in brief and artifact
// replies, and the library tools. The rules live in core's library module.
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  assetsAPublicPushWouldShow,
  privateAssetIgnores,
  writeLibraryGitignore,
  buildLibraryIndex,
  checkLibraryRules,
  closingOffer,
  closingOfferNote,
  commitVersion,
  copyDesignIntoLibrary,
  designHistory,
  detectHost,
  detectPlace,
  ensureLibrary,
  fileAtCommit,
  findWorkspaceLibrary,
  formatChanges,
  formatLibraryFindings,
  gatherOrphans,
  gitAvailable,
  GIT_REQUIRED,
  importOffered,
  isCloudSandbox,
  knownHomes,
  libraryForPath,
  libraryStatus,
  librarySyncStatus,
  libraryWorkspaceRoot,
  linkInPlace,
  listLibraries,
  listOrphans,
  loadLibraryIndex,
  matchLibrary,
  nameVersion,
  newUlid,
  openManagedLibrary,
  pruneVersions,
  pushManagedLibrary,
  readDesignVersions,
  readDesignRecords,
  readArtifactComments,
  readArtifact,
  acceptedDifferencesLine,
  readLibrariesFile,
  readSeenFile,
  readSettingsLayers,
  recordImportOffered,
  recordNotNow,
  recordOfferMade,
  recordSeenDesign,
  rememberLibrary,
  repoIsPublic,
  restoreVersion,
  saveVersion,
  setAutoLink,
  setDefaultLibrary,
  setUpGithubLibrary,
  setVersionCommit,
  unpushedCommits,
  DEFAULT_KEEP_VERSIONS,
  NestedLibraryError,
  type FoundLibrary,
  type LibraryIndex,
  type LibraryStatus,
  type ListedLibrary,
  type VersionCheck,
  type VersionStep,
} from '@feimacode/open-design-agent-kit-core';
import { configDirectory, getDefaultWorkspace } from './env';
import { getManagedRoot } from './managedWorkspace';
import type { ToolContext } from './tools';
import { chatUrlFor } from './chatThread';

/** The managed folder's library name (add-library-lifecycle). */
export const MY_DESIGNS = 'My designs';

/** The per-user store, or undefined on the hosted gateway, where there is no per-user disk. */
export function libraryConfigDir(ctx: Pick<ToolContext, 'hosted'>, env: NodeJS.ProcessEnv = process.env): string | undefined {
  if (ctx.hosted) return undefined;
  return configDirectory(env);
}

export function kitKnownHomes(env: NodeJS.ProcessEnv = process.env): string[] {
  return knownHomes(os.homedir(), getDefaultWorkspace(env));
}

/**
 * Desktop's managed folder is a library from the start: "My designs", the
 * default when there is none. On the hosted gateway the project folder is a
 * library of its own, so versions work there too.
 */
export async function ensureImplicitLibrary(ctx: ToolContext): Promise<FoundLibrary | undefined> {
  if (!ctx.managedWorkspace) return undefined;
  const root = ctx.hosted ? ctx.workspaceRoot : path.resolve(ctx.workspaceRoot);
  if (!ctx.hosted && path.resolve(getManagedRoot()) !== root) return undefined;
  if (ctx.outputDir !== '.' && ctx.outputDir !== '') return undefined;
  const existing = await findWorkspaceLibrary(root, '.');
  if (existing) return existing;
  try {
    const { library } = await ensureLibrary({ root, name: ctx.hosted ? 'Project' : MY_DESIGNS, layout: 'visible' });
    const configDir = libraryConfigDir(ctx);
    if (configDir) {
      const file = await readLibrariesFile(configDir);
      await rememberLibrary(configDir, library, { workspaceRoot: root, makeDefault: !file.default });
    }
    return library;
  } catch {
    return undefined;
  }
}

function entryAbs(ctx: ToolContext, entryPath: string): string {
  return path.isAbsolute(entryPath) ? entryPath : path.resolve(ctx.workspaceRoot, entryPath);
}

/** Refuses a design in a nested library or a reserved folder before anything is written; undefined when fine. */
export async function libraryRegisterRefusal(ctx: ToolContext, entryPath: string): Promise<string | undefined> {
  try {
    const library = await libraryForPath(entryAbs(ctx, entryPath));
    if (!library) return undefined;
    const findings = await checkLibraryRules({ libraryRoot: library.root, entryAbs: entryAbs(ctx, entryPath) });
    const reserved = findings.find((f) => f.id === 'library-reserved-folder');
    return reserved ? `Failed to register artifact: ${reserved.message} ${reserved.fix}` : undefined;
  } catch (err) {
    return err instanceof NestedLibraryError ? `Failed to register artifact: ${err.message}` : undefined;
  }
}

/** The id a manifest keeps, or a new one for its first register. */
export function designIdFor(previous: Record<string, unknown> | null | undefined): string {
  const id = previous?.id;
  return typeof id === 'string' && /^[A-Za-z0-9_-]{6,64}$/.test(id) ? id : newUlid();
}

async function place(ctx: ToolContext, library: FoundLibrary) {
  return detectPlace({ folder: library.root, clientName: ctx.clientName });
}

/** Saves a version and, in a GitHub library, commits it (and pushes when asked). Returns notes for the reply. */
async function versionAndCommit(ctx: ToolContext, library: FoundLibrary, input: { designId: string; entry: string; step: VersionStep; check?: VersionCheck; detail?: string; push?: boolean; title?: string }): Promise<string[]> {
  const notes: string[] = [];
  const versionPlace = await place(ctx, library);
  const saved = await saveVersion({ library, designId: input.designId, entryAbs: input.entry, step: input.step, check: input.check, detail: input.detail, place: versionPlace });
  if (saved.saved) {
    const count = (await readDesignVersions(library.root, input.designId))?.versions.length ?? 1;
    notes.push(`Saved version ${count} of this design in the library ${library.marker.name} (${formatChanges(saved.changes)}).`);
    const settings = await readSettingsLayers({ configDir: libraryConfigDir(ctx), library, workspaceRoot: ctx.workspaceRoot });
    if (count > (settings.keepVersions ?? DEFAULT_KEEP_VERSIONS) + 5) await pruneVersions(library.root, settings.keepVersions ?? DEFAULT_KEEP_VERSIONS).catch(() => undefined);
  }
  if ((library.marker.gitMode === 'managed' && library.marker.backend.kind === 'github') || library.marker.gitMode === 'follow') {
    if (library.marker.gitMode === 'managed') await keepPrivateAssetsOutOfGit(library);
    const rel = path.relative(library.root, path.dirname(input.entry));
    const commit = await commitVersion({
      library,
      paths: [rel || '.', '.feima/versions'],
      message: `${input.step === 'register' ? 'Save' : input.step === 'restore' ? 'Restore' : input.step === 'import' ? 'Import' : 'Update'} ${input.title ?? path.basename(input.entry)}`,
      trailer: { 'Feima-Design': input.designId, 'Feima-Version': saved.version.id, 'Feima-Step': input.step },
    }).catch((err) => ({ committed: false, note: err instanceof Error ? err.message : String(err) }) as { committed: boolean; commit?: string; note?: string });
    if (commit.committed && commit.commit) await setVersionCommit(library.root, input.designId, saved.version.id, commit.commit).catch(() => undefined);
    if (commit.note) notes.push(commit.note);
    const publicWarning = input.push && library.marker.gitMode === 'managed' ? await publicPushWarning(library) : undefined;
    if (publicWarning) notes.push(publicWarning);
    else if (input.push && library.marker.gitMode === 'managed') {
      const pushed = await pushManagedLibrary(library, versionPlace.host);
      if (pushed.note) notes.push(pushed.note);
      else if (pushed.pushed) notes.push(`Pushed to GitHub (${library.marker.backend.kind === 'github' ? library.marker.backend.repo : ''}).`);
    }
  }
  return notes;
}

/** Originals of internal portfolio assets never go into git (openspec portfolio-in-library). */
async function keepPrivateAssetsOutOfGit(library: FoundLibrary): Promise<void> {
  const ignores = await privateAssetIgnores(library.root, '.').catch(() => [] as string[]);
  await writeLibraryGitignore(library.root, ignores).catch(() => undefined);
}

/** A warning instead of a push when the repository is public and the portfolio has unlisted assets. */
async function publicPushWarning(library: FoundLibrary, confirmed = false): Promise<string | undefined> {
  if (confirmed || library.marker.backend.kind !== 'github') return undefined;
  const exposed = await assetsAPublicPushWouldShow(library.root, '.').catch(() => [] as string[]);
  if (!exposed.length) return undefined;
  if ((await repoIsPublic(library.marker.backend.repo).catch(() => undefined)) !== true) return undefined;
  return `Not pushed: ${library.marker.backend.repo} is public and the portfolio has unlisted pictures (${exposed.slice(0, 5).join(', ')}${exposed.length > 5 ? '…' : ''}) that would become public. Internal ones stay out of git. Ask the person; push anyway with sync_feima_design_library and confirmPublic: true, or make the repository private.`;
}

/** In a cloud sandbox, designs reach the person only through the session's branch and pull request. */
async function sandboxNote(ctx: ToolContext): Promise<string> {
  if (ctx.hosted) return '';
  const host = detectHost(ctx.clientName);
  if (!isCloudSandbox(host)) return '';
  const unpushed = await unpushedCommits(ctx.workspaceRoot);
  const tail = unpushed ? ` ${unpushed} commit(s) aren't pushed yet: push the session branch, or the design is lost when this sandbox ends.` : ' Commit the design files and push the session branch (or open a pull request), or the design is lost when this sandbox ends.';
  return `\n\nCloud sandbox: this design reaches the person through this session's branch and pull request.${tail}`;
}

/**
 * After a register: give the manifest its id (done by the caller), save a
 * version in a library, or make the one closing offer when the design isn't in
 * one. Returns text to append to the register reply.
 */
export async function afterRegister(ctx: ToolContext, input: { entryPath: string; designId: string; title: string; text?: string }): Promise<string> {
  try {
    await ensureImplicitLibrary(ctx);
    const abs = entryAbs(ctx, input.entryPath);
    const library = await libraryForPath(abs);
    const configDir = libraryConfigDir(ctx);
    const notes: string[] = [];
    if (library) {
      const findings = (await checkLibraryRules({ libraryRoot: library.root, entryAbs: abs })).filter((f) => f.id !== 'library-reserved-folder');
      if (findings.length) notes.push(`Library findings:\n${formatLibraryFindings(findings)}`);
      notes.push(...(await versionAndCommit(ctx, library, { designId: input.designId, entry: abs, step: 'register', title: input.title })));
      const index = await loadLibraryIndex(library, { configDir }).catch(() => undefined);
      const dup = index?.duplicateIds?.find((d) => d.id === input.designId);
      if (dup) notes.push(`Another design in this library has the same id (${dup.paths.join(', ')}): it is a copy. Make one of them a new version of the other with add_to_feima_design_library, or delete the copy.`);
      if (configDir) {
        await recordSeenDesign(configDir, { workspaceRoot: ctx.workspaceRoot, designsDir: ctx.outputDir, designId: input.designId, inLibrary: true });
        await rememberLibrary(configDir, library, { workspaceRoot: ctx.workspaceRoot }).catch(() => undefined);
      }
      return (notes.length ? `\n\n${notes.join('\n')}` : '') + (await sandboxNote(ctx));
    }
    if (!configDir) return '';
    const seen = await recordSeenDesign(configDir, { workspaceRoot: ctx.workspaceRoot, designsDir: ctx.outputDir, designId: input.designId, inLibrary: false });
    const status = await libraryStatus({ workspaceRoot: ctx.workspaceRoot, designsDir: ctx.outputDir, configDir, knownHomes: kitKnownHomes() });
    const libs = await readLibrariesFile(configDir);
    const autoTarget = libs.autoLink ? (await listLibraries(configDir)).find((l) => l.id === libs.autoLink && l.found) : undefined;
    const offeredImport = await importOffered(configDir);
    const orphanCount = !offeredImport && status.status !== 'linked' ? await countOrphans(configDir, ctx.workspaceRoot) : 0;
    const offer = closingOffer({ status, designId: input.designId, seen, text: input.text, orphanCount, importOffered: offeredImport, autoLink: autoTarget ? { id: autoTarget.id, name: autoTarget.name, path: autoTarget.path } : undefined });
    if (offer.kind === 'auto-link' && autoTarget) {
      const marker = await findWorkspaceLibrary(autoTarget.path);
      if (marker) {
        const copy = await copyDesignIntoLibrary({ sourceEntry: abs, sourceWorkspaceRoot: ctx.workspaceRoot, target: marker, targetWorkspaceRoot: libraryWorkspaceRoot(autoTarget), place: await place(ctx, marker), configDir });
        return `\n\nLibrary: ${copy.status === 'version' ? 'updated the copy' : 'added a copy'} in ${autoTarget.name} (${copy.entryPath}), as the person asked ("always"). Mention it in one line; don't ask.` + (await sandboxNote(ctx));
      }
    }
    if (offer.kind !== 'none') {
      await recordOfferMade(configDir, ctx.workspaceRoot, input.designId);
      if (offer.kind === 'import') await recordImportOffered(configDir);
    }
    return closingOfferNote(offer) + (await sandboxNote(ctx));
  } catch (err) {
    return `\n\n(Library step skipped: ${err instanceof Error ? err.message : String(err)})`;
  }
}

async function countOrphans(configDir: string, exclude: string): Promise<number> {
  const seen = await readSeenFile(configDir);
  const groups = await listOrphans({ folders: seen.folders.map((f) => f.path).filter((f) => path.resolve(f) !== path.resolve(exclude)), knownHomes: kitKnownHomes(), exclude: [exclude] });
  return groups.reduce((n, g) => n + g.designs.length, 0);
}

async function manifestId(abs: string): Promise<string | undefined> {
  try {
    const manifest = JSON.parse(await fs.readFile(`${abs}.artifact.json`, 'utf8'));
    return typeof manifest.id === 'string' ? manifest.id : undefined;
  } catch {
    return undefined;
  }
}

/** After a check or export: save a version when something changed, else note the step on the latest one. */
export async function afterStep(ctx: ToolContext, input: { entryPath: string; step: 'check' | 'export' | 'publish' | 'import'; check?: VersionCheck; detail?: string }): Promise<string> {
  try {
    const abs = entryAbs(ctx, input.entryPath);
    const library = await libraryForPath(abs);
    if (!library) return '';
    const designId = await manifestId(abs);
    if (!designId) return '';
    const notes = await versionAndCommit(ctx, library, { designId, entry: abs, step: input.step, check: input.check, detail: input.detail, push: input.step !== 'check' && input.step !== 'import' });
    return notes.length ? `\n\n${notes.join('\n')}` : '';
  } catch {
    return '';
  }
}

/** The status object prepare_feima_design_brief and get_feima_design_artifact return. */
export async function statusForReply(ctx: ToolContext, brief?: string): Promise<LibraryStatus | undefined> {
  try {
    await ensureImplicitLibrary(ctx);
    const configDir = libraryConfigDir(ctx);
    if (!configDir) {
      const linked = await findWorkspaceLibrary(ctx.workspaceRoot, ctx.outputDir);
      return linked ? { status: 'linked', library: { id: linked.marker.id, name: linked.marker.name, path: '.', layout: linked.marker.layout, storage: 'project' } } : { status: 'none' };
    }
    const status = await libraryStatus({ workspaceRoot: ctx.workspaceRoot, designsDir: ctx.outputDir, configDir, knownHomes: kitKnownHomes(), brief });
    if (status.library?.storage.startsWith('GitHub')) {
      const linked = await findWorkspaceLibrary(ctx.workspaceRoot, ctx.outputDir);
      if (linked?.marker.gitMode === 'managed') {
        const opened = await openManagedLibrary(linked).catch(() => undefined);
        if (opened?.note) (status as LibraryStatus & { note?: string }).note = opened.note;
      }
    }
    return status;
  } catch {
    return undefined;
  }
}

/** The instruction a brief reply adds for a routed product. */
export function routeInstruction(status: LibraryStatus | undefined, currentRoot: string): string | undefined {
  if (!status?.route || path.resolve(status.route.workspaceRoot) === path.resolve(currentRoot)) return undefined;
  return `Product routing: ${status.route.product} is in the library ${status.route.library.name}. Say this one sentence at the start, as a statement (no question): "${status.route.sentence}" Then call set_feima_design_workspace with ${status.route.workspaceRoot} and prepare the brief again there before writing any file.`;
}

// ---- tools ----

function findLibraryRef(libraries: ListedLibrary[], ref: unknown): ListedLibrary | undefined {
  return typeof ref === 'string' && ref.trim() ? matchLibrary(libraries, ref.trim()) : libraries.find((l) => l.isDefault);
}

function hostedRefusal(tool: string): string {
  return `${tool} works with libraries on the person's own computer; on the hosted server each project is its own library.`;
}

/** list_feima_design_libraries */
export async function listLibrariesTool(ctx: ToolContext, input: { orphans?: boolean }): Promise<string> {
  const configDir = libraryConfigDir(ctx);
  const current = await findWorkspaceLibrary(ctx.workspaceRoot, ctx.outputDir).catch(() => undefined);
  if (!configDir) return JSON.stringify({ current: current ? { name: current.marker.name } : undefined, libraries: [] }, null, 2);
  await libraryStatus({ workspaceRoot: ctx.workspaceRoot, designsDir: ctx.outputDir, configDir, knownHomes: kitKnownHomes() }).catch(() => undefined);
  const libraries = await listLibraries(configDir);
  const withSync = await Promise.all(
    libraries.map(async (l) => {
      const found = l.found ? await findWorkspaceLibrary(l.path) : undefined;
      const sync = found ? await librarySyncStatus(found).catch(() => undefined) : undefined;
      return {
        name: l.name,
        id: l.id,
        path: l.path,
        default: l.isDefault || undefined,
        alwaysAddHere: l.isAutoLink || undefined,
        found: l.found,
        storage: found?.marker.backend.kind === 'github' ? `GitHub ${found.marker.backend.repo} (${found.marker.gitMode})` : 'folder',
        sync: sync && (sync.ahead || sync.behind || sync.conflictBranches.length) ? sync : undefined,
        note: l.found ? undefined : "Folder not found: it was moved or deleted. Ask the person; remove it with set_up_feima_design_library's remove.",
      };
    }),
  );
  const payload: Record<string, unknown> = {
    current: current ? { name: current.marker.name, id: current.marker.id, path: current.root } : null,
    libraries: withSync,
  };
  if (input.orphans) {
    const seen = await readSeenFile(configDir);
    const groups = await listOrphans({ folders: seen.folders.map((f) => f.path), knownHomes: kitKnownHomes() });
    const total = groups.reduce((n, g) => n + g.designs.length, 0);
    payload.orphans = groups.map((g) => ({ folder: g.folder, designs: g.designs.map((d) => ({ title: d.title, updatedAt: d.updatedAt, entry: d.entryAbs })) }));
    payload.orphanSummary = total ? `${total} design${total === 1 ? '' : 's'} in ${groups.length} folder${groups.length === 1 ? '' : 's'} are in no library.` : 'Every design the kit knows about is in a library.';
    await recordImportOffered(configDir);
  }
  return JSON.stringify(payload, null, 2);
}

/** find_feima_design_designs: the current library first, then the others, each result labelled with its library. */
export async function findDesignsTool(ctx: ToolContext, input: { query?: string; product?: string; kind?: string; since?: string; limit?: number; templates?: boolean }): Promise<string> {
  if (input.templates) return listTemplatesTool(ctx);
  const configDir = libraryConfigDir(ctx);
  const current = await findWorkspaceLibrary(ctx.workspaceRoot, ctx.outputDir).catch(() => undefined);
  const libraries: Array<{ library: FoundLibrary; workspaceRoot: string }> = [];
  if (current) libraries.push({ library: current, workspaceRoot: ctx.workspaceRoot });
  if (configDir) {
    for (const l of await listLibraries(configDir)) {
      if (!l.found || l.id === current?.marker.id) continue;
      const found = await findWorkspaceLibrary(l.path);
      if (found) libraries.push({ library: found, workspaceRoot: libraryWorkspaceRoot(l) });
    }
  }
  const words = (input.query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const since = input.since ? Date.parse(input.since) : undefined;
  const results: Array<Record<string, unknown>> = [];
  for (const { library, workspaceRoot } of libraries) {
    const index: LibraryIndex | undefined = await loadLibraryIndex(library, { configDir }).catch(() => undefined);
    for (const r of index?.records ?? []) {
      if (input.kind && r.kind !== input.kind && r.designKind !== input.kind) continue;
      if (input.product && !(r.product ?? '').toLowerCase().includes(input.product.toLowerCase())) continue;
      if (since && !(r.updatedAt && Date.parse(r.updatedAt) >= since)) continue;
      const hay = `${r.title} ${r.product ?? ''} ${r.group ?? ''} ${r.path} ${(r.tags ?? []).join(' ')}`.toLowerCase();
      if (words.length && !words.every((w) => hay.includes(w))) continue;
      const abs = path.join(library.root, r.path);
      results.push({
        library: library.marker.name,
        here: library === current || undefined,
        title: r.title,
        kind: r.kind === 'design' ? r.designKind : r.kind,
        product: r.product,
        group: r.group,
        updatedAt: r.updatedAt,
        check: r.checkStatus,
        id: r.id,
        entryPath: library === current ? path.relative(ctx.workspaceRoot, abs).split(path.sep).join('/') : undefined,
        path: abs,
        workspace: library === current ? undefined : workspaceRoot,
      });
    }
  }
  const limit = Math.max(1, Math.min(input.limit ?? 20, 100));
  if (!results.length) return libraries.length ? `No designs match${input.query ? ` "${input.query}"` : ''} in ${libraries.map((l) => l.library.marker.name).join(', ')}.` : 'No libraries yet: designs here are in no library. set_up_feima_design_library makes one.';
  const note = results.some((r) => !r.here) ? '\n\nA design from another library: to work on it, call set_feima_design_workspace with its "workspace" first (or copy it here with add_to_feima_design_library).' : '';
  return JSON.stringify({ results: results.slice(0, limit), more: results.length > limit ? results.length - limit : undefined }, null, 2) + note;
}

/** The newest designs across the person's libraries, this workspace's first on ties (openspec add-sidebar-home-page). */
export async function recentDesigns(ctx: ToolContext, limit = 6): Promise<Array<{ title: string; kind?: string; entryPath?: string; path: string; updatedAt?: string; library: string; root: string; rel: string; chatUrl?: string }>> {
  const configDir = libraryConfigDir(ctx);
  const current = await findWorkspaceLibrary(ctx.workspaceRoot, ctx.outputDir).catch(() => undefined);
  const libraries: FoundLibrary[] = current ? [current] : [];
  if (configDir) {
    for (const l of await listLibraries(configDir).catch(() => [])) {
      if (!l.found || l.id === current?.marker.id) continue;
      const found = await findWorkspaceLibrary(l.path).catch(() => undefined);
      if (found) libraries.push(found);
    }
  }
  const out: Array<{ title: string; kind?: string; entryPath?: string; path: string; updatedAt?: string; library: string; root: string; rel: string; chatUrl?: string }> = [];
  for (const library of libraries) {
    const index: LibraryIndex | undefined = await loadLibraryIndex(library, { configDir }).catch(() => undefined);
    for (const r of index?.records ?? []) {
      if (r.kind !== 'design') continue;
      const abs = path.join(library.root, r.path);
      out.push({
        title: r.title,
        kind: r.designKind,
        entryPath: library === current ? path.relative(ctx.workspaceRoot, abs).split(path.sep).join('/') : undefined,
        path: abs,
        updatedAt: r.updatedAt,
        library: library.marker.name,
        root: library.root,
        rel: r.path,
      });
    }
  }
  // Designs made in folders with no library (Iven, 23 Dec 2026: a new design didn't show): the folders the
  // person registered designs in lately, newest first, outside the libraries above.
  if (configDir) {
    const seen = await readSeenFile(configDir).catch(() => undefined);
    const roots = libraries.map((l) => path.resolve(l.root));
    const inLibrary = (p: string): boolean => roots.some((r) => p === r || p.startsWith(r + path.sep));
    const folders = (seen?.folders ?? [])
      .filter((f) => f.designs.length > 0 && !inLibrary(path.resolve(f.path)))
      .sort((a, b) => (b.lastSeenAt ?? '').localeCompare(a.lastSeenAt ?? ''))
      .slice(0, 8);
    for (const folder of folders) {
      const root = path.resolve(folder.path);
      for (const r of await readDesignRecords(root).catch(() => [])) {
        out.push({
          title: r.title,
          kind: r.designKind,
          entryPath: root === path.resolve(ctx.workspaceRoot) ? r.path : undefined,
          path: path.join(root, r.path),
          updatedAt: r.updatedAt,
          library: path.basename(root),
          root,
          rel: r.path,
        });
      }
    }
  }
  const time = (d: { updatedAt?: string }) => (d.updatedAt ? Date.parse(d.updatedAt) || 0 : 0);
  const newest = out.sort((a, b) => time(b) - time(a)).slice(0, limit);
  // The chat each was made in (metadata.chat), read from the shown designs' manifests only.
  if (limit <= 24) {
    await Promise.all(
      newest.map(async (d) => {
        const manifest = (await readArtifact({ workspaceRoot: d.root, entryPath: d.rel }).catch(() => null))?.manifest;
        const chatUrl = chatUrlFor((manifest?.metadata as { chat?: unknown } | undefined)?.chat);
        if (chatUrl) d.chatUrl = chatUrl;
      }),
    );
  }
  return newest;
}

/** find_feima_design_designs with templates: the brand templates here, each with the designs made from it (openspec add-brand-template-slots). */
async function listTemplatesTool(ctx: ToolContext): Promise<string> {
  const library = await findWorkspaceLibrary(ctx.workspaceRoot, ctx.outputDir).catch(() => undefined);
  if (!library) return 'No library here yet, so templates can\'t be listed: set_up_feima_design_library makes one. A template is any design saved with save_feima_design_template.';
  const index: LibraryIndex | undefined = await loadLibraryIndex(library, { configDir: libraryConfigDir(ctx), force: true }).catch(() => undefined);
  const records = index?.records ?? [];
  const rel = (p: string) => path.relative(ctx.workspaceRoot, path.join(library.root, p)).split(path.sep).join('/');
  const templates = records.filter((r) => r.template);
  if (!templates.length) return 'No templates in this library. save_feima_design_template turns a design into one.';
  const { templateUsage } = await import('@feimacode/open-design-agent-kit-core');
  const out = [];
  for (const t of templates) {
    const entryPath = rel(t.path);
    const made = records.filter((r) => r.fromTemplate?.path === entryPath).map((r) => rel(r.path));
    const usage = await templateUsage(ctx.workspaceRoot, entryPath, made);
    out.push({ template: t.template, title: t.title, entryPath, current: usage.current, outdated: usage.outdated, detached: usage.detached });
  }
  const outdated = out.reduce((n, t) => n + t.outdated.length, 0);
  return JSON.stringify({ templates: out }, null, 2) + (outdated ? `\n\n${outdated} design(s) were made from an older version of their template: fill_feima_design_template with refill: <entryPath> brings each up to date, keeping its values.` : '');
}

/** set_up_feima_design_library */
export async function setUpLibraryTool(ctx: ToolContext, input: { kind?: string; path?: string; name?: string; makeDefault?: boolean; repo?: string; mode?: string; branch?: string; gitMode?: string; remove?: string }): Promise<string> {
  const configDir = libraryConfigDir(ctx);
  if (!configDir) return hostedRefusal('set_up_feima_design_library');
  if (input.remove) {
    const file = await readLibrariesFile(configDir);
    const hit = matchLibrary(file.libraries, input.remove);
    if (!hit) return `No library "${input.remove}" on the list.`;
    const { forgetLibrary } = await import('@feimacode/open-design-agent-kit-core');
    await forgetLibrary(configDir, hit.id);
    return `Removed ${hit.name} from the list of libraries. Its folder (${hit.path}) wasn't touched.`;
  }
  const kind = input.kind ?? 'folder';
  const name = input.name?.trim() || undefined;
  if (kind === 'github') {
    if (!(await gitAvailable())) return GIT_REQUIRED;
    if (!input.repo) return 'kind "github" needs repo (owner/name).';
    const mode = input.mode === 'create' || input.mode === 'convert' ? input.mode : 'connect';
    const current = await findWorkspaceLibrary(ctx.workspaceRoot, ctx.outputDir).catch(() => undefined);
    const localPath = input.path ? path.resolve(ctx.workspaceRoot, input.path) : mode === 'convert' && current ? current.root : path.join(os.homedir(), 'Documents', 'Feima Design', input.repo.split('/')[1]);
    try {
      const result = await setUpGithubLibrary({ repo: input.repo, branch: input.branch, localPath, name: name ?? current?.marker.name ?? input.repo.split('/')[1], mode, gitMode: input.gitMode === 'follow' ? 'follow' : 'managed' });
      await rememberLibrary(configDir, result.library, { workspaceRoot: result.library.root, makeDefault: input.makeDefault });
      await buildLibraryIndex(result.library, { configDir });
      const visibility = await repoIsPublic(input.repo).catch(() => undefined);
      const warn = visibility ? `\nWarning: ${input.repo} is public, so everyone can see these designs. Portfolio pictures marked internal stay out of commits; anything unlisted would be public.` : '';
      return `Your library ${result.library.marker.name} is kept in GitHub (${input.repo}), at ${result.library.root} on this computer. ${result.pushed ? 'Pushed.' : ''} ${result.notes.join(' ')}${warn}\nFrom now on: I update it when I open it, save a commit for every version and push at the end of a task. Tell the person in one sentence where it is.`;
    } catch (err) {
      return `Couldn't set up the GitHub library: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
  if (kind !== 'folder') return `kind must be "folder" or "github".`;
  const target = input.path ? path.resolve(ctx.workspaceRoot, input.path.replace(/^~(?=$|\/)/, os.homedir())) : path.resolve(ctx.workspaceRoot, ctx.outputDir);
  const isThisFolder = target === path.resolve(ctx.workspaceRoot, ctx.outputDir);
  try {
    const layout = isThisFolder ? (ctx.layout === 'visible' ? 'visible' : 'hidden') : 'visible';
    const result = await linkInPlace({ designsDir: target, name: name ?? (isThisFolder ? `${path.basename(ctx.workspaceRoot)} designs` : path.basename(target)), layout, workspaceRoot: isThisFolder ? ctx.workspaceRoot : target, configDir, makeDefault: input.makeDefault, place: await detectPlace({ folder: target, clientName: ctx.clientName }) });
    if (input.makeDefault) await setDefaultLibrary(configDir, result.library.marker.id);
    const verb = result.created ? 'Set up' : 'Using';
    return `${verb} the library ${result.library.marker.name} at ${result.library.root}${result.designs ? ` with its ${result.designs} design(s) in place (nothing moved)` : ''}.${input.makeDefault ? ' It is the default library.' : ''} Tell the person in one sentence where their designs are kept.${isThisFolder ? '' : ` New designs go there when you call set_feima_design_workspace with ${result.library.root}; to bring designs from here, use add_to_feima_design_library.`}`;
  } catch (err) {
    return `Couldn't set up the library: ${err instanceof Error ? err.message : String(err)}`;
  }
}

/** add_to_feima_design_library */
export async function addToLibraryTool(ctx: ToolContext, input: { action?: string; entryPath?: string; entryPaths?: string[]; library?: string; product?: string; group?: string; name?: string }): Promise<string> {
  const configDir = libraryConfigDir(ctx);
  if (!configDir) return hostedRefusal('add_to_feima_design_library');
  const action = input.action ?? 'copy';
  const libraries = await listLibraries(configDir);
  if (action === 'not-now') {
    const until = await recordNotNow(configDir, ctx.workspaceRoot);
    return `Noted: no library offers in this folder until ${until.slice(0, 10)}, unless the person mentions another device, app, earlier version or a teammate. Don't mention it again.`;
  }
  if (action === 'always') {
    const lib = findLibraryRef(libraries, input.library);
    if (!lib) return libraries.length ? `Which library? ${libraries.map((l) => l.name).join(', ')}.` : 'There is no library yet: set one up first.';
    await setAutoLink(configDir, lib.id);
    return `From now on new designs made outside a library are copied into ${lib.name}, and you mention it in one line. Add this design now with action "copy".`;
  }
  if (action === 'link') {
    const designsDir = path.resolve(ctx.workspaceRoot, ctx.outputDir);
    const result = await linkInPlace({ designsDir, name: input.name?.trim() || `${path.basename(ctx.workspaceRoot)} designs`, layout: ctx.layout === 'visible' ? 'visible' : 'hidden', workspaceRoot: ctx.workspaceRoot, configDir, place: await detectPlace({ folder: designsDir, clientName: ctx.clientName }) });
    return `${result.created ? 'Made' : 'Kept'} ${designsDir} a library (${result.library.marker.name}) in place: no file moved. ${result.designs} design(s) in it, each with a first version.`;
  }
  const lib = findLibraryRef(libraries, input.library);
  if (!lib || !lib.found) return libraries.length ? `Which library? ${libraries.filter((l) => l.found).map((l) => l.name).join(', ') || 'none is reachable'}.` : 'There is no library yet: set_up_feima_design_library makes one (or action "link" makes this folder one).';
  const target = await findWorkspaceLibrary(lib.path);
  if (!target) return `${lib.name} has no marker at ${lib.path} any more.`;
  const targetWorkspaceRoot = libraryWorkspaceRoot(lib);
  const versionPlace = await detectPlace({ folder: target.root, clientName: ctx.clientName });
  if (action === 'gather') {
    const seen = await readSeenFile(configDir);
    const orphans = await listOrphans({ folders: seen.folders.map((f) => f.path), knownHomes: kitKnownHomes(), exclude: [target.root] });
    const result = await gatherOrphans({ orphans, target, targetWorkspaceRoot, place: versionPlace, configDir });
    await recordImportOffered(configDir);
    const folders = new Set(orphans.map((g) => g.folder)).size;
    const lines = [`Copied ${result.copied.length} design(s) from ${folders} folder(s) into ${lib.name}${result.versions.length ? `, and saved ${result.versions.length} as new versions of designs already there` : ''}. The originals stay where they were; nothing is kept in sync.`];
    if (result.skipped.length) lines.push(`Skipped as duplicates: ${result.skipped.map((s) => s.entryAbs).join(', ')}.`);
    if (result.failed.length) lines.push(`Couldn't copy: ${result.failed.map((f) => `${f.entryAbs} (${f.error})`).join('; ')}.`);
    return lines.join('\n');
  }
  if (action !== 'copy') return 'action must be copy, link, gather, always or not-now.';
  const entries = [...(input.entryPaths ?? []), ...(input.entryPath ? [input.entryPath] : [])];
  if (!entries.length) return 'Pass entryPath (or entryPaths) for the design(s) to copy.';
  const lines: string[] = [];
  for (const entry of entries) {
    try {
      const copy = await copyDesignIntoLibrary({ sourceEntry: entryAbs(ctx, entry), sourceWorkspaceRoot: ctx.workspaceRoot, target, targetWorkspaceRoot, product: input.product, group: input.group, place: versionPlace, configDir });
      lines.push(copy.status === 'version' ? `${entry}: already in ${lib.name}, saved as a new version of it (${copy.entryPath}).` : `${entry}: copied into ${lib.name} as ${copy.entryPath}${copy.rewritten.length ? `, with ${copy.rewritten.length} file(s)' paths rewritten` : ''}.`);
    } catch (err) {
      lines.push(`${entry}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  lines.push('The original stays here. Once the person has looked at the copy, you may offer once to remove the original.');
  return lines.join('\n');
}

async function libraryAndId(ctx: ToolContext, entryPath: string): Promise<{ library: FoundLibrary; designId: string; abs: string } | string> {
  const abs = entryAbs(ctx, entryPath);
  const library = await libraryForPath(abs);
  if (!library) return `${entryPath} isn't in a library, so it has no versions. set_up_feima_design_library (or add_to_feima_design_library with action "link") starts keeping them.`;
  const designId = await manifestId(abs);
  if (!designId) return `${entryPath} isn't registered yet. Call register_feima_design_artifact first.`;
  return { library, designId, abs };
}

/** get_feima_design_history */
export async function historyTool(ctx: ToolContext, input: { entryPath: string; limit?: number }): Promise<string> {
  const found = await libraryAndId(ctx, input.entryPath);
  if (typeof found === 'string') return found;
  const history = await designHistory(found.library.root, found.designId);
  if (!history.length) return `${input.entryPath} has no saved versions yet; the next register saves the first one.`;
  const limit = Math.max(1, Math.min(input.limit ?? 20, 200));
  // The person's sign-off on an import's differences (openspec add-import-diff-review).
  const art = await readArtifact({ workspaceRoot: ctx.workspaceRoot, entryPath: input.entryPath }).catch(() => null);
  const importReview = acceptedDifferencesLine((art?.manifest as { metadata?: unknown } | undefined)?.metadata);
  return JSON.stringify(
    {
      design: found.designId,
      library: found.library.marker.name,
      ...(importReview ? { importReview } : {}),
      versions: history.slice(0, limit).map((v) => ({
        version: v.number,
        id: v.id,
        at: v.createdAt,
        step: v.step,
        note: v.note,
        where: v.place ? [v.place.host, v.place.repo && `${v.place.repo}${v.place.branch ? `@${v.place.branch}` : ''}`, v.place.session].filter(Boolean).join(' · ') : undefined,
        changes: formatChanges(v.changes),
        check: v.check ? (v.check.errors ? `${v.check.errors} error(s), ${v.check.warnings} warning(s)` : v.check.warnings ? `passed with ${v.check.warnings} warning(s)` : 'passed') : undefined,
        later: v.events?.length ? v.events.map((e) => `${e.step}${e.detail ? ` ${e.detail}` : ''} ${e.at}`) : undefined,
        commit: v.commit,
      })),
      more: history.length > limit ? history.length - limit : undefined,
    },
    null,
    2,
  );
}

/** restore_feima_design_version (and naming a version) */
export async function restoreVersionTool(ctx: ToolContext, input: { entryPath: string; version: string; note?: string; nameOnly?: boolean }): Promise<string> {
  const found = await libraryAndId(ctx, input.entryPath);
  if (typeof found === 'string') return found;
  if (input.nameOnly) {
    if (!input.note) return 'Pass note to name a version.';
    const record = await readDesignVersions(found.library.root, found.designId);
    const v = record?.versions.find((x, i) => x.id === input.version || String(i + 1) === input.version);
    if (!v) return `No version ${input.version}.`;
    await nameVersion(found.library.root, found.designId, v.id, input.note);
    return `Named version ${input.version} "${input.note}"; named versions are always kept.`;
  }
  try {
    const result = await restoreVersion({
      library: found.library,
      designId: found.designId,
      versionId: input.version,
      note: input.note,
      place: await place(ctx, found.library),
      fallback: async (version, rel) => (version.commit ? fileAtCommit(found.library.root, version.commit, rel) : undefined),
    });
    const notes = found.library.marker.gitMode ? await versionAndCommit(ctx, found.library, { designId: found.designId, entry: found.abs, step: 'restore' }) : [];
    const history = await designHistory(found.library.root, found.designId);
    return `Restored ${input.entryPath} to the version from ${result.restored.createdAt} and saved that as version ${history[0]?.number} (step restore); comments added since were kept. To undo, restore version ${history[1]?.number}.${result.removed.length ? ` Removed files the restored version didn't have: ${result.removed.join(', ')}.` : ''}${notes.length ? `\n${notes.join('\n')}` : ''}\nCall check_feima_design_artifact before showing it again.`;
  } catch (err) {
    return `Couldn't restore: ${err instanceof Error ? err.message : String(err)}`;
  }
}

/** sync_feima_design_library: pull and push a GitHub library at the end of a task. */
export async function syncLibraryTool(ctx: ToolContext, input: { library?: string; confirmPublic?: boolean }): Promise<string> {
  const configDir = libraryConfigDir(ctx);
  let library = await findWorkspaceLibrary(ctx.workspaceRoot, ctx.outputDir).catch(() => undefined);
  if (input.library && configDir) {
    const lib = matchLibrary(await listLibraries(configDir), input.library);
    library = lib ? await findWorkspaceLibrary(lib.path) : undefined;
  }
  if (!library) return 'This folder is in no library.';
  if (library.marker.backend.kind !== 'github') return `${library.marker.name} is a folder library: there is nothing to sync.`;
  if (library.marker.gitMode === 'follow') return `${library.marker.name} lives in this app's repository and follows your own git: I never pull or push it. Push the branch as you usually do.`;
  const opened = await openManagedLibrary(library);
  await keepPrivateAssetsOutOfGit(library);
  await commitVersion({ library, paths: ['.'], message: 'Save library changes' }).catch(() => undefined);
  const warning = await publicPushWarning(library, input.confirmPublic === true);
  if (warning) return [opened.note ?? '', warning].filter(Boolean).join(' ');
  const pushed = await pushManagedLibrary(library, detectHost(ctx.clientName));
  const status = await librarySyncStatus(library);
  return [opened.note ?? (opened.updated ? 'Updated from GitHub.' : 'Already up to date with GitHub.'), pushed.note ?? (pushed.pushed ? 'Pushed to GitHub.' : ''), status?.conflictBranches.length ? `Conflict branches waiting for a choice: ${status.conflictBranches.join(', ')}.` : ''].filter(Boolean).join(' ');
}


/**
 * A review of every design in this workspace, library or not, read from the
 * manifests, saved check runs and comments: nothing is rendered or written,
 * so it answers in seconds however many designs there are.
 */
export async function reviewWorkspaceTool(ctx: ToolContext, input: { limit?: number }): Promise<string> {
  const designsDir = path.resolve(ctx.workspaceRoot, ctx.outputDir);
  const library = await findWorkspaceLibrary(ctx.workspaceRoot, ctx.outputDir).catch(() => undefined);
  const root = library?.root ?? designsDir;
  const records = library ? (await loadLibraryIndex(library, { configDir: libraryConfigDir(ctx) }).catch(() => undefined))?.records ?? (await readDesignRecords(root)) : await readDesignRecords(root);
  const designs = records.filter((r) => r.kind === 'design');
  if (!designs.length) return `No registered designs in ${path.relative(ctx.workspaceRoot, root) || '.'}.`;
  type Row = { title: string; entryPath: string; kind?: string; product?: string; group?: string; updatedAt?: string; check: string; checkErrors?: number; openComments?: number };
  const rows: Row[] = [];
  for (const r of designs) {
    const entryPath = path.relative(ctx.workspaceRoot, path.join(root, r.path)).split(path.sep).join('/');
    const comments = await readArtifactComments(ctx.workspaceRoot, entryPath).catch(() => []);
    const open = comments.filter((c) => c.status === 'open' || c.status === 'sent').length;
    rows.push({ title: r.title, entryPath, kind: r.designKind, product: r.product, group: r.group, updatedAt: r.updatedAt, check: r.checkStatus ?? 'never checked', checkErrors: r.checkErrors, openComments: open || undefined });
  }
  const count = (f: (x: Row) => boolean): number => rows.filter(f).length;
  const groups = new Map<string, number>();
  for (const r of rows) groups.set(r.product ?? r.kind ?? 'other', (groups.get(r.product ?? r.kind ?? 'other') ?? 0) + 1);
  const summary = {
    library: library ? library.marker.name : null,
    designs: rows.length,
    byProductOrKind: Object.fromEntries([...groups].sort((a, b) => b[1] - a[1])),
    checkErrors: count((r) => r.check === 'errors'),
    checkWarnings: count((r) => r.check === 'warnings'),
    checkPassed: count((r) => r.check === 'passed'),
    neverChecked: count((r) => r.check === 'never checked'),
    withOpenComments: count((r) => !!r.openComments),
  };
  const limit = Math.max(1, Math.min(input.limit ?? 60, 200));
  // Most in need of attention first: errors, open comments, never checked, then the rest.
  const rank = (r: Row): number => (r.check === 'errors' ? 0 : r.openComments ? 1 : r.check === 'never checked' ? 2 : r.check === 'warnings' ? 3 : 4);
  rows.sort((a, b) => rank(a) - rank(b) || (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
  const next = [
    'Reply with a short overview from this summary first (how many designs, grouped, which need attention), in plain words; do not render, check or open every design.',
    'Then offer at most two next steps: show them all in the preview (the Code tab: set_up_feima_design_browser_pane, start feima-design-preview, then "All designs" in the pane; elsewhere open_feima_design_preview with no entryPath), or check the ones that need it, a few at a time, starting with those listed first.',
    library ? '' : 'This folder is not a library: after the overview, the closing step may offer one in a sentence ("Want me to keep these in a library, with their versions?"); set_up_feima_design_library does it in place.',
    'Never write your own .claude/launch.json entry, start a static server or build an HTML catalog page for this.',
  ].filter(Boolean);
  return JSON.stringify({ summary, designs: rows.slice(0, limit), more: rows.length > limit ? rows.length - limit : undefined, next }, null, 2);
}
