// GitHub libraries (openspec add-github-library), against a local bare
// repository: two computers fast-forward, a conflict goes to a branch and
// nothing is forced, follow mode commits design paths only and never on main.
import * as assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  commitVersion,
  ensureLibrary,
  fileAtCommit,
  isProtectedBranch,
  librarySyncStatus,
  openManagedLibrary,
  pushManagedLibrary,
  readMarker,
  setUpGithubLibrary,
  LIBRARY_GITIGNORE,
  type FoundLibrary,
} from '../../library';

const hasGit = (() => {
  try {
    execFileSync('git', ['--version']);
    return true;
  } catch {
    return false;
  }
})();

function sh(cwd: string, ...args: string[]): string {
  return execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.com', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
}

async function tmp(prefix: string): Promise<string> {
  return fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), prefix)));
}

async function bareRepo(): Promise<string> {
  const dir = await tmp('gh-bare-');
  sh(dir, 'init', '--bare', '-b', 'main');
  return dir;
}

async function writeDesign(root: string, rel: string, html: string): Promise<void> {
  await fs.mkdir(path.dirname(path.join(root, rel)), { recursive: true });
  await fs.writeFile(path.join(root, rel), html);
}

(hasGit ? describe : describe.skip)('library: GitHub storage', function () {
  this.timeout(20000);

  async function twoComputers(): Promise<{ a: FoundLibrary; b: FoundLibrary; bare: string }> {
    const bare = await bareRepo();
    const a = await setUpGithubLibrary({ repo: 'me/designs', localPath: path.join(await tmp('gh-a-'), 'lib'), name: 'My designs', mode: 'convert', remoteUrl: bare, branch: 'main' });
    assert.strictEqual(a.pushed, true, a.notes.join(' '));
    const b = await setUpGithubLibrary({ repo: 'me/designs', localPath: path.join(await tmp('gh-b-'), 'lib'), name: 'My designs', mode: 'connect', remoteUrl: bare, branch: 'main' });
    return { a: a.library, b: b.library, bare };
  }

  it('sets up a managed library with a gitignore and the storage in the marker', async () => {
    const { a } = await twoComputers();
    const marker = await readMarker(a.root);
    assert.deepStrictEqual(marker?.backend, { kind: 'github', repo: 'me/designs', branch: 'main' });
    assert.strictEqual(marker?.gitMode, 'managed');
    const ignore = await fs.readFile(path.join(a.root, '.gitignore'), 'utf8');
    for (const line of LIBRARY_GITIGNORE.split('\n').filter(Boolean)) assert.ok(ignore.includes(line), line);
  });

  it('brings a design saved on one computer to the other with a fast-forward', async () => {
    const { a, b } = await twoComputers();
    await writeDesign(a.root, 'poster/poster.html', '<h1>Hi</h1>');
    const commit = await commitVersion({ library: a, paths: ['poster/poster.html'], message: 'Save poster', trailer: { 'Feima-Version': 'v1' } });
    assert.strictEqual(commit.committed, true);
    assert.strictEqual((await pushManagedLibrary(a)).pushed, true);
    const opened = await openManagedLibrary(b);
    assert.strictEqual(opened.updated, true);
    assert.strictEqual(await fs.readFile(path.join(b.root, 'poster/poster.html'), 'utf8'), '<h1>Hi</h1>');
    assert.strictEqual((await fileAtCommit(b.root, commit.commit!, 'poster/poster.html'))?.toString(), '<h1>Hi</h1>');
  });

  it('rebases when the two computers changed different designs', async () => {
    const { a, b } = await twoComputers();
    await writeDesign(a.root, 'one/one.html', 'a');
    await commitVersion({ library: a, paths: ['one'], message: 'one' });
    await pushManagedLibrary(a);
    await writeDesign(b.root, 'two/two.html', 'b');
    await commitVersion({ library: b, paths: ['two'], message: 'two' });
    const pushed = await pushManagedLibrary(b);
    assert.strictEqual(pushed.pushed, true);
    assert.strictEqual(pushed.rebased, true);
  });

  it('pushes to a conflict branch when both computers changed the same design, and never forces', async () => {
    const { a, b, bare } = await twoComputers();
    await writeDesign(a.root, 'poster/poster.html', 'base');
    await commitVersion({ library: a, paths: ['poster'], message: 'base' });
    await pushManagedLibrary(a);
    await openManagedLibrary(b);
    await writeDesign(a.root, 'poster/poster.html', 'from a');
    await commitVersion({ library: a, paths: ['poster'], message: 'a edit' });
    await pushManagedLibrary(a);
    await writeDesign(b.root, 'poster/poster.html', 'from b');
    await commitVersion({ library: b, paths: ['poster'], message: 'b edit' });
    const result = await pushManagedLibrary(b, 'laptop');
    assert.strictEqual(result.pushed, false);
    assert.ok(result.conflictBranch?.startsWith('conflict/poster-laptop-'), result.conflictBranch);
    assert.strictEqual(sh(bare, 'show', 'main:poster/poster.html'), 'from a');
    assert.strictEqual(sh(bare, 'show', `${result.conflictBranch}:poster/poster.html`), 'from b');
    assert.strictEqual(await fs.readFile(path.join(b.root, 'poster/poster.html'), 'utf8'), 'from a');
    const status = await librarySyncStatus(b);
    assert.ok(status?.conflictBranches.some((c) => c === result.conflictBranch));
  });

  it('follow mode commits only design paths on a feature branch, and nothing on main', async () => {
    const repo = await tmp('gh-follow-');
    sh(repo, 'init', '-b', 'main');
    await fs.writeFile(path.join(repo, 'app.ts'), 'code');
    sh(repo, 'add', '.');
    sh(repo, 'commit', '-m', 'app');
    const { library } = await ensureLibrary({ root: path.join(repo, '.open-design'), name: 'App designs', layout: 'hidden', gitMode: 'follow' });
    await writeDesign(library.root, 'onboarding/welcome.html', 'w');
    await fs.writeFile(path.join(repo, 'app.ts'), 'changed code');
    const onMain = await commitVersion({ library, paths: ['onboarding/welcome.html'], message: 'Design: welcome' });
    assert.strictEqual(onMain.committed, false);
    assert.ok(onMain.note?.includes('main'));
    sh(repo, 'checkout', '-b', 'feature/onboarding');
    const onBranch = await commitVersion({ library, paths: ['onboarding/welcome.html'], message: 'Design: welcome' });
    assert.strictEqual(onBranch.committed, true);
    const files = sh(repo, 'show', '--name-only', '--pretty=format:', 'HEAD').split('\n').filter(Boolean);
    assert.deepStrictEqual(files, ['.open-design/onboarding/welcome.html']);
    assert.strictEqual(sh(repo, 'status', '--porcelain', 'app.ts'), 'M app.ts');
  });

  it('follow mode respects commitDesigns: false', async () => {
    const repo = await tmp('gh-follow-off-');
    sh(repo, 'init', '-b', 'work');
    await fs.writeFile(path.join(repo, 'x'), 'x');
    sh(repo, 'add', '.');
    sh(repo, 'commit', '-m', 'x');
    const { library } = await ensureLibrary({ root: path.join(repo, '.open-design'), name: 'L', layout: 'hidden', gitMode: 'follow', settings: { commitDesigns: false } });
    await writeDesign(library.root, 'd/d.html', 'd');
    assert.strictEqual((await commitVersion({ library, paths: ['d/d.html'], message: 'd' })).committed, false);
  });

  it('treats main, master and release branches as protected', () => {
    assert.ok(isProtectedBranch('main', 'main'));
    assert.ok(isProtectedBranch('trunk', 'trunk'));
    assert.ok(isProtectedBranch('release/1.2', 'main'));
    assert.ok(!isProtectedBranch('feature/x', 'main'));
  });
});
