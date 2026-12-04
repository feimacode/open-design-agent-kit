// GitHub as a library's source of truth (openspec add-github-library). Two git
// modes: `managed` for a user-level library in its own repository (the kit
// fast-forwards on open, commits each version, pushes at the end of a task and
// never forces), and `follow` for a workspace library inside an app repository
// (the kit never pulls, pushes or switches branches; it commits only design
// paths on the current branch, and not on the default branch). The kit uses
// the host's git and sign-in and never stores a token.
import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { exists, isWithin, toPosix } from './fsUtil';
import { ensureLibrary, readMarker, writeMarker, type FoundLibrary, type GitMode } from './marker';

export interface GitResult {
  ok: boolean;
  stdout: string;
  stderr: string;
}

export function runGit(cwd: string, args: string[], timeoutMs = 60000): Promise<GitResult> {
  return new Promise((resolve) => {
    execFile('git', args, { cwd, timeout: timeoutMs, maxBuffer: 16 * 1024 * 1024, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }, (err, stdout, stderr) =>
      resolve({ ok: !err, stdout: String(stdout).trim(), stderr: String(stderr).trim() || (err ? err.message : '') }),
    );
  });
}

function runCmd(cmd: string, args: string[], cwd: string): Promise<GitResult> {
  return new Promise((resolve) => {
    execFile(cmd, args, { cwd, timeout: 60000 }, (err, stdout, stderr) => resolve({ ok: !err, stdout: String(stdout).trim(), stderr: String(stderr).trim() || (err ? err.message : '') }));
  });
}

export async function gitAvailable(): Promise<boolean> {
  return (await runGit(process.cwd(), ['--version'])).ok;
}

export async function ghAvailable(): Promise<boolean> {
  return (await runCmd('gh', ['--version'], process.cwd())).ok;
}

export const GIT_REQUIRED = "Git isn't installed on this computer, so a GitHub library isn't available here. Install git (https://git-scm.com), then ask again; your designs stay in a folder library meanwhile.";

/** What a GitHub library keeps out of git: the derived index, caches, check screenshots, exports and the version store's file copies (git already holds them). */
export const LIBRARY_GITIGNORE = ['# Feima Design library: derived or large files stay out of git', '.feima/index.json', '.feima/cache/', '.feima/versions/objects/', '.checks/', 'exports/', '**/exports/', ''].join('\n');

export async function writeLibraryGitignore(libraryRoot: string, extra: string[] = []): Promise<void> {
  const file = path.join(libraryRoot, '.gitignore');
  const current = await fs.readFile(file, 'utf8').catch(() => '');
  const lines = new Set(current.split('\n').map((l) => l.trim()));
  const wanted = [...LIBRARY_GITIGNORE.split('\n'), ...extra].filter((l) => l && !lines.has(l));
  if (!wanted.length) return;
  await fs.writeFile(file, (current && !current.endsWith('\n') ? current + '\n' : current) + wanted.join('\n') + '\n', 'utf8');
}

export async function repoTop(dir: string): Promise<string | undefined> {
  const r = await runGit(dir, ['rev-parse', '--show-toplevel']);
  return r.ok ? r.stdout : undefined;
}

export async function currentBranch(dir: string): Promise<string | undefined> {
  const r = await runGit(dir, ['branch', '--show-current']);
  return r.ok && r.stdout ? r.stdout : undefined;
}

/** The remote's default branch, else main or master if one exists. */
export async function defaultBranch(dir: string): Promise<string> {
  const head = await runGit(dir, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']);
  if (head.ok && head.stdout) return head.stdout.replace(/^origin\//, '');
  for (const name of ['main', 'master']) if ((await runGit(dir, ['rev-parse', '--verify', '--quiet', name])).ok) return name;
  return 'main';
}

/** Branches the kit doesn't commit on in follow mode. */
export function isProtectedBranch(branch: string, defaultName: string): boolean {
  return branch === defaultName || /^(main|master|trunk|develop|dev|production|prod|release([/-].*)?)$/.test(branch);
}

// ---- setup ----

export interface GithubSetupInput {
  /** owner/name */
  repo: string;
  branch?: string;
  /** Where the library lives locally. */
  localPath: string;
  name: string;
  /** connect: clone an existing repo; create: make a private repo with gh; convert: push an existing folder library to a repo. */
  mode: 'connect' | 'create' | 'convert';
  gitMode?: GitMode;
  /** Remote URL override (tests, GitHub Enterprise); defaults to https://github.com/<repo>.git */
  remoteUrl?: string;
}

export interface GithubSetupResult {
  library: FoundLibrary;
  pushed: boolean;
  notes: string[];
}

function remoteFor(input: Pick<GithubSetupInput, 'repo' | 'remoteUrl'>): string {
  return input.remoteUrl ?? `https://github.com/${input.repo}.git`;
}

export async function setUpGithubLibrary(input: GithubSetupInput): Promise<GithubSetupResult> {
  if (!(await gitAvailable())) throw new Error(GIT_REQUIRED);
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(input.repo)) throw new Error(`"${input.repo}" isn't a GitHub repository name; pass owner/name.`);
  const notes: string[] = [];
  const local = path.resolve(input.localPath);
  const gitMode = input.gitMode ?? 'managed';
  if (input.mode === 'create') {
    if (!(await ghAvailable())) throw new Error('Creating a repository needs the GitHub CLI (gh) signed in. Create a private repository on github.com, then ask me to connect it.');
    const created = await runCmd('gh', ['repo', 'create', input.repo, '--private'], process.cwd());
    if (!created.ok && !/already exists/i.test(created.stderr)) throw new Error(`gh couldn't create ${input.repo}: ${created.stderr}`);
    notes.push(`Created the private repository ${input.repo}.`);
  }
  if (input.mode === 'connect') {
    if (!(await exists(path.join(local, '.git'))) && !(await repoTop(local).then((t) => !!t && path.resolve(t) === local))) {
      await fs.mkdir(path.dirname(local), { recursive: true });
      if ((await exists(local)) && (await fs.readdir(local)).length) throw new Error(`${local} isn't empty; pick an empty or new folder to clone ${input.repo} into.`);
      const clone = await runGit(path.dirname(local), ['clone', remoteFor(input), local], 300000);
      if (!clone.ok) throw new Error(`git couldn't clone ${input.repo}: ${clone.stderr}. Check that you're signed in to GitHub in git (gh auth login, or a credential helper).`);
      notes.push(`Cloned ${input.repo} into ${local}.`);
    }
  } else {
    await fs.mkdir(local, { recursive: true });
    if (!(await repoTop(local))) {
      await runGit(local, ['init', '-b', input.branch ?? 'main']);
      notes.push('Started a git repository in the library folder.');
    }
    const remotes = await runGit(local, ['remote']);
    if (!remotes.stdout.split('\n').includes('origin')) await runGit(local, ['remote', 'add', 'origin', remoteFor(input)]);
  }
  const branch = input.branch ?? (await currentBranch(local)) ?? 'main';
  const { library } = await ensureLibrary({ root: local, name: input.name, layout: 'visible', backend: { kind: 'github', repo: input.repo, branch }, gitMode });
  if (library.marker.backend.kind !== 'github' || library.marker.gitMode !== gitMode) {
    library.marker.backend = { kind: 'github', repo: input.repo, branch };
    library.marker.gitMode = gitMode;
    await writeMarker(library.root, library.marker);
  }
  await writeLibraryGitignore(library.root);
  await commitAll(library, 'Set up Feima Design library');
  const pushed = await runGit(local, ['push', '-u', 'origin', branch], 300000);
  if (!pushed.ok) notes.push(`Not pushed yet: ${pushed.stderr}. The library works locally and pushes once git can reach GitHub.`);
  return { library: { root: library.root, marker: (await readMarker(library.root)) ?? library.marker }, pushed: pushed.ok, notes };
}

async function commitAll(library: FoundLibrary, message: string): Promise<string | undefined> {
  await runGit(library.root, ['add', '-A', '--', '.']);
  const status = await runGit(library.root, ['status', '--porcelain', '--', '.']);
  if (!status.stdout) return undefined;
  // The person's own git identity when they have one, else a neutral one.
  const identity = (await hasIdentity(library.root)) ? [] : ['-c', 'user.name=Feima Design', '-c', 'user.email=design@feimacode.com'];
  const commit = await runGit(library.root, [...identity, 'commit', '-q', '-m', message, '--', '.'], 60000);
  if (!commit.ok) return undefined;
  const head = await runGit(library.root, ['rev-parse', 'HEAD']);
  return head.ok ? head.stdout : undefined;
}

async function hasIdentity(cwd: string): Promise<boolean> {
  return (await runGit(cwd, ['config', 'user.email'])).ok;
}

// ---- managed mode ----

export interface OpenResult {
  updated: boolean;
  note?: string;
}

/** On open: fetch and fast-forward. When that can't fast-forward, say so and keep working on the local copy. */
export async function openManagedLibrary(library: FoundLibrary): Promise<OpenResult> {
  if (library.marker.backend.kind !== 'github' || library.marker.gitMode !== 'managed') return { updated: false };
  const branch = library.marker.backend.branch;
  const fetch = await runGit(library.root, ['fetch', 'origin', branch], 120000);
  if (!fetch.ok) return { updated: false, note: `Couldn't reach GitHub (${fetch.stderr.split('\n')[0]}); working on the local copy.` };
  const before = (await runGit(library.root, ['rev-parse', 'HEAD'])).stdout;
  const ff = await runGit(library.root, ['merge', '--ff-only', `origin/${branch}`]);
  if (!ff.ok) return { updated: false, note: `This computer and GitHub both have new designs, so I couldn't simply update; I'm working on the local copy and will sort it out when I push.` };
  const after = (await runGit(library.root, ['rev-parse', 'HEAD'])).stdout;
  return { updated: before !== after };
}

export interface CommitResult {
  committed: boolean;
  commit?: string;
  note?: string;
}

/**
 * Commits a saved version. Managed: one commit with everything changed in the
 * library. Follow: only the given design paths, on the current branch, when
 * commitDesigns is on and the branch isn't the default or a protected one.
 */
export async function commitVersion(input: { library: FoundLibrary; paths: string[]; message: string; trailer?: Record<string, string> }): Promise<CommitResult> {
  const { library } = input;
  const mode = library.marker.gitMode;
  const top = await repoTop(library.root);
  if (!top || !mode) return { committed: false };
  const message = input.trailer ? `${input.message}\n\n${Object.entries(input.trailer).map(([k, v]) => `${k}: ${v}`).join('\n')}` : input.message;
  const identity = (await hasIdentity(library.root)) ? [] : ['-c', 'user.name=Feima Design', '-c', 'user.email=design@feimacode.com'];
  if (mode === 'managed') {
    await runGit(library.root, ['add', '-A', '--', '.']);
    const status = await runGit(library.root, ['status', '--porcelain', '--', '.']);
    if (!status.stdout) return { committed: false };
    const commit = await runGit(library.root, [...identity, 'commit', '-q', '-m', message, '--', '.']);
    if (!commit.ok) return { committed: false, note: commit.stderr };
    return { committed: true, commit: (await runGit(library.root, ['rev-parse', 'HEAD'])).stdout };
  }
  if (library.marker.settings?.commitDesigns === false) return { committed: false };
  const branch = await currentBranch(library.root);
  if (!branch) return { committed: false, note: 'The repository is in a detached state; designs are saved but not committed.' };
  const main = await defaultBranch(library.root);
  if (isProtectedBranch(branch, main)) {
    return { committed: false, note: `You're on ${branch}, so I didn't commit the design. If you'd like it committed, I can make a branch for it (for example design/${path.basename(path.dirname(input.paths[0] ?? 'design'))}).` };
  }
  const inside = input.paths.map((p) => path.resolve(library.root, p)).filter((p) => isWithin(library.root, p));
  if (!inside.length) return { committed: false };
  const rel = inside.map((p) => toPosix(path.relative(top, p)));
  await runGit(top, ['add', '-A', '--', ...rel]);
  const status = await runGit(top, ['status', '--porcelain', '--', ...rel]);
  if (!status.stdout) return { committed: false };
  const commit = await runGit(top, [...identity, 'commit', '-q', '-m', message, '--', ...rel]);
  if (!commit.ok) return { committed: false, note: commit.stderr };
  return { committed: true, commit: (await runGit(top, ['rev-parse', 'HEAD'])).stdout };
}

export interface PushResult {
  pushed: boolean;
  rebased?: boolean;
  conflictBranch?: string;
  note?: string;
}

/** Design folders (library-relative directories of entries) a list of changed files touches. */
function designFoldersOf(files: string[]): Set<string> {
  return new Set(files.filter((f) => !f.startsWith('.feima/') && f !== '.gitignore' && f !== 'feima-library.json').map((f) => path.posix.dirname(f)));
}

/**
 * Pushes a managed library. A rejected push is never forced: when the other
 * side changed different designs the kit rebases and pushes; when it changed
 * the same design, the local work goes to conflict/<design>-<host>-<time> and
 * the branch takes GitHub's version.
 */
export async function pushManagedLibrary(library: FoundLibrary, host = 'local'): Promise<PushResult> {
  if (library.marker.backend.kind !== 'github' || library.marker.gitMode !== 'managed') return { pushed: false };
  const branch = library.marker.backend.branch;
  const first = await runGit(library.root, ['push', 'origin', `HEAD:${branch}`], 300000);
  if (first.ok) return { pushed: true };
  const fetch = await runGit(library.root, ['fetch', 'origin', branch], 120000);
  if (!fetch.ok) return { pushed: false, note: `Couldn't reach GitHub; the commits wait here and push next time (${fetch.stderr.split('\n')[0]}).` };
  const base = (await runGit(library.root, ['merge-base', 'HEAD', `origin/${branch}`])).stdout;
  const theirs = (await runGit(library.root, ['diff', '--name-only', base, `origin/${branch}`])).stdout.split('\n').filter(Boolean);
  const ours = (await runGit(library.root, ['diff', '--name-only', base, 'HEAD'])).stdout.split('\n').filter(Boolean);
  const prefix = toPosix(path.relative((await repoTop(library.root)) ?? library.root, library.root));
  const strip = (f: string): string => (prefix && f.startsWith(prefix + '/') ? f.slice(prefix.length + 1) : f);
  const theirFolders = designFoldersOf(theirs.map(strip));
  const overlap = [...designFoldersOf(ours.map(strip))].filter((d) => theirFolders.has(d));
  if (!overlap.length) {
    const rebase = await runGit(library.root, ['rebase', `origin/${branch}`]);
    if (rebase.ok) {
      const again = await runGit(library.root, ['push', 'origin', `HEAD:${branch}`], 300000);
      if (again.ok) return { pushed: true, rebased: true };
    } else {
      await runGit(library.root, ['rebase', '--abort']);
    }
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').replace(/-\d+Z$/, 'Z');
  const design = (overlap[0] ?? 'library').split('/').pop()!.replace(/[^A-Za-z0-9_-]+/g, '-');
  const conflictBranch = `conflict/${design}-${host.replace(/[^A-Za-z0-9_-]+/g, '-')}-${stamp}`;
  const pushConflict = await runGit(library.root, ['push', 'origin', `HEAD:refs/heads/${conflictBranch}`], 300000);
  if (!pushConflict.ok) return { pushed: false, note: `GitHub has newer changes to the same design and I couldn't push a conflict branch (${pushConflict.stderr.split('\n')[0]}). Nothing was overwritten.` };
  await runGit(library.root, ['branch', '-f', conflictBranch, 'HEAD']);
  await runGit(library.root, ['reset', '--hard', `origin/${branch}`]);
  return {
    pushed: false,
    conflictBranch,
    note: `GitHub already had changes to ${overlap.join(', ') || 'the same design'} from another computer. I kept GitHub's version on ${branch} and pushed this computer's version to ${conflictBranch}; nothing was overwritten. Tell me which to keep.`,
  };
}

export interface SyncStatus {
  ahead: number;
  behind: number;
  conflictBranches: string[];
  branch?: string;
}

export async function librarySyncStatus(library: FoundLibrary): Promise<SyncStatus | undefined> {
  if (library.marker.backend.kind !== 'github') return undefined;
  const branch = library.marker.backend.branch;
  const counts = await runGit(library.root, ['rev-list', '--left-right', '--count', `HEAD...origin/${branch}`]);
  const [ahead, behind] = counts.ok ? counts.stdout.split(/\s+/).map((n) => Number(n) || 0) : [0, 0];
  const branches = await runGit(library.root, ['branch', '-r', '--list', 'origin/conflict/*']);
  return { ahead, behind, branch, conflictBranches: branches.stdout.split('\n').map((b) => b.trim().replace(/^origin\//, '')).filter(Boolean) };
}

/** A file's content at a commit, for versions whose stored copy isn't on this computer. */
export async function fileAtCommit(libraryRoot: string, commit: string, libraryRelative: string): Promise<Buffer | undefined> {
  const top = await repoTop(libraryRoot);
  if (!top) return undefined;
  const rel = toPosix(path.relative(top, path.join(libraryRoot, libraryRelative)));
  return new Promise((resolve) => {
    execFile('git', ['show', `${commit}:${rel}`], { cwd: top, encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 }, (err, stdout) => resolve(err ? undefined : (stdout as Buffer)));
  });
}

/** Whether the repository behind a library is public, via gh when present (undefined when unknown). */
export async function repoIsPublic(repo: string): Promise<boolean | undefined> {
  const r = await runCmd('gh', ['repo', 'view', repo, '--json', 'visibility', '-q', '.visibility'], process.cwd());
  return r.ok ? r.stdout.toUpperCase() === 'PUBLIC' : undefined;
}

/** Cloud sandboxes, where designs reach the person only through the session's branch and pull request. */
export function isCloudSandbox(host: string): boolean {
  return host === 'claude-code-cloud' || host === 'codex-cloud' || host === 'github-actions';
}

/** Unpushed commits on the current branch of the repository holding `dir` (sandbox warning). */
export async function unpushedCommits(dir: string): Promise<number | undefined> {
  const upstream = await runGit(dir, ['rev-list', '--count', '@{u}..HEAD']);
  if (upstream.ok) return Number(upstream.stdout) || 0;
  const any = await runGit(dir, ['rev-list', '--count', 'HEAD']);
  return any.ok ? Number(any.stdout) || 0 : undefined;
}
