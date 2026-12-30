// What a library keeps out of git (openspec add-github-library), written when
// any library is made, so a folder library that later goes into git (a
// repo's .open-design/, or a folder pushed by hand) never commits derived or
// large files.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

/** What a library keeps out of git: the derived index, caches, check screenshots, exports and the version store's file copies (git already holds them). */
export const LIBRARY_GITIGNORE = ['# Feima Design library: derived or large files stay out of git', '.feima/index.json', '.feima/cache/', '.feima/versions/objects/', '.checks/', 'exports/', '**/exports/', '**/.preview/', '# Shared board room tokens and canvas views', '**/.room.json', '**/.view.json', ''].join('\n');

export async function writeLibraryGitignore(libraryRoot: string, extra: string[] = []): Promise<void> {
  const file = path.join(libraryRoot, '.gitignore');
  const current = await fs.readFile(file, 'utf8').catch(() => '');
  const lines = new Set(current.split('\n').map((l) => l.trim()));
  const wanted = [...LIBRARY_GITIGNORE.split('\n'), ...extra].filter((l) => l && !lines.has(l));
  if (!wanted.length) return;
  await fs.writeFile(file, (current && !current.endsWith('\n') ? current + '\n' : current) + wanted.join('\n') + '\n', 'utf8');
}
