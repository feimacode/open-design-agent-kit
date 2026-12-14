// Screen copies (openspec fix-photo-book-previews): a WebP of each photo at
// most SCREEN_PX on its long side, so previews, the inline preview and the
// standalone file carry a few hundred KB per photo instead of the original.
// Prints and the resolution check keep using the originals.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { findBrowser, openHeadlessBrowser } from '../export/browserDiscovery';
import { makeScreenCopy } from './analyze';
import { photoSetAbsDir, writePhotoSet, type PhotoSet } from './photoSet';

export const SCREEN_DIR = 'screen';

/** Set-relative path of photo n's screen copy. */
export function screenCopyPath(n: number): string {
  return `${SCREEN_DIR}/${String(n).padStart(3, '0')}.webp`;
}

export interface EnsureScreenCopiesResult {
  /** Photos given a screen copy now. */
  made: number;
  /** Photos still without one (no browser, or the photo couldn't be read). */
  missing: number;
}

/**
 * Makes the missing screen copies for the given photos (default: all) and
 * saves the set. Without a browser it changes nothing and reports them missing.
 */
export async function ensureScreenCopies(input: { workspaceRoot: string; outputDir: string; set: PhotoSet; photos?: number[]; browserPath?: string }): Promise<EnsureScreenCopiesResult> {
  const wanted = input.photos ? new Set(input.photos) : undefined;
  const dir = photoSetAbsDir(input.workspaceRoot, input.outputDir, input.set.id);
  const todo = [];
  for (const p of input.set.photos) {
    if (wanted && !wanted.has(p.n)) continue;
    if (p.screen && (await fs.stat(path.join(dir, p.screen)).catch(() => undefined))) continue;
    todo.push(p);
  }
  if (!todo.length) return { made: 0, missing: 0 };
  let handle: Awaited<ReturnType<typeof openHeadlessBrowser>> | undefined;
  try {
    if (process.env.OPEN_DESIGN_BROWSER_URL?.trim()) handle = await openHeadlessBrowser();
    else {
      const found = await findBrowser({ explicitPath: input.browserPath });
      if (found.ok) handle = await openHeadlessBrowser({ executablePath: found.executablePath });
    }
  } catch {
    handle = undefined;
  }
  if (!handle) return { made: 0, missing: todo.length };
  let made = 0;
  try {
    await fs.mkdir(path.join(dir, SCREEN_DIR), { recursive: true });
    for (const p of todo) {
      try {
        const data = await fs.readFile(path.join(dir, p.file));
        const screen = await makeScreenCopy(handle.browser, data, p.mime);
        const rel = screenCopyPath(p.n);
        await fs.writeFile(path.join(dir, rel), screen);
        p.screen = rel;
        made++;
      } catch {
        // Left on its original; the book still shows it.
      }
    }
  } finally {
    await handle.close().catch(() => undefined);
  }
  if (made) await writePhotoSet(input.workspaceRoot, input.outputDir, input.set);
  return { made, missing: todo.length - made };
}
