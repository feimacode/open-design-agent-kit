// Where a version was made (openspec add-library-versions): the host, the
// folder, the git repository and branch when there is one, and the session
// link when the host gives one.
import { execFile } from 'node:child_process';
import * as path from 'node:path';

export interface VersionPlace {
  host: string;
  folder: string;
  repo?: string;
  branch?: string;
  commit?: string;
  session?: string;
}

/** Runs git in `cwd`; undefined when git is missing or the folder isn't a repository. */
export function git(cwd: string, args: string[], timeoutMs = 10000): Promise<string | undefined> {
  return new Promise((resolve) => {
    execFile('git', ['-C', cwd, ...args], { timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 }, (err, stdout) => resolve(err ? undefined : stdout.trim()));
  });
}

/** The host name for a version record, from the environment and the MCP client's name. */
export function detectHost(clientName: string | undefined, env: NodeJS.ProcessEnv = process.env): string {
  if (env.CLAUDE_CODE_REMOTE === 'true') return 'claude-code-cloud';
  if (env.CODEX_SANDBOX || env.CODEX_CLOUD) return 'codex-cloud';
  if (env.GITHUB_ACTIONS === 'true') return 'github-actions';
  if (env.OPEN_DESIGN_HOSTED === '1' || env.FEIMA_DESIGN_HOSTED === '1') return 'hosted-gateway';
  const name = (clientName ?? '').toLowerCase();
  if (name.includes('claude-code')) return 'claude-code';
  if (name.includes('claude')) return 'claude-desktop';
  if (name.includes('codex')) return 'codex';
  if (name.includes('visual studio code') || name.includes('vscode') || name.includes('copilot')) return 'vscode';
  if (name.includes('chatgpt') || name.includes('openai')) return 'chatgpt';
  return name || 'local';
}

/** A session or chat link the host provides, when it does. */
export function sessionLink(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const remote = env.CLAUDE_CODE_REMOTE_SESSION_ID?.trim();
  if (remote) return `https://claude.ai/code/${remote.replace(/^cse_/, 'session_')}`;
  return env.OPEN_DESIGN_SESSION_URL?.trim() || undefined;
}

/** A remote URL without credentials, shortened to owner/name for GitHub. */
export function cleanRemote(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const noCreds = url.replace(/\/\/[^@/]+@/, '//');
  const gh = noCreds.match(/github\.com[:/]+([^/]+\/[^/]+?)(?:\.git)?$/i);
  if (gh) return gh[1];
  // Proxied or local remotes: keep the last two path segments.
  const tail = noCreds.replace(/\.git$/, '').split(/[/:]/).filter(Boolean).slice(-2).join('/');
  return tail || undefined;
}

const cache = new Map<string, { at: number; value: Omit<VersionPlace, 'host' | 'session'> }>();

export async function detectPlace(input: { folder: string; clientName?: string; env?: NodeJS.ProcessEnv }): Promise<VersionPlace> {
  const env = input.env ?? process.env;
  const folder = path.resolve(input.folder);
  const hit = cache.get(folder);
  let repoInfo = hit && Date.now() - hit.at < 15000 ? hit.value : undefined;
  if (!repoInfo) {
    const top = await git(folder, ['rev-parse', '--show-toplevel']);
    repoInfo = { folder };
    if (top) {
      const [branch, remote, commit] = await Promise.all([git(folder, ['branch', '--show-current']), git(folder, ['remote', 'get-url', 'origin']), git(folder, ['rev-parse', 'HEAD'])]);
      repoInfo = { folder, repo: cleanRemote(remote) ?? path.basename(top), branch: branch || undefined, commit: commit || undefined };
    }
    cache.set(folder, { at: Date.now(), value: repoInfo });
  }
  return { host: detectHost(input.clientName, env), ...repoInfo, session: sessionLink(env) };
}
