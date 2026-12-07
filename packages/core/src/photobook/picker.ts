// What the preview's book pickers show (openspec add-photo-book-steering):
// the set's photos (unused first, with lazy thumbnails), the spread layouts
// with their photo counts, and the chapters. Built from the plan and the
// photo set on disk; a preview that can't reach them shows the verbs without
// pickers and the agent chooses.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { photoPath, readPhotoSet } from '../photos/photoSet';
import { readArtifact } from '../vendored/artifactCreate';
import { photoBookMetadata } from './book';
import { LAYOUTS, photoSlots } from './layouts';
import { planPhotoNumbers, validateAlbumPlan } from './plan';

export interface BookPickerData {
  /** Photos in the set: unused ones first. `src` is relative to the book's entry file. */
  photos: Array<{ n: number; src: string; used: boolean; name: string }>;
  /** Spread layouts with the number of photos each holds. */
  layouts: Array<{ id: string; label: string; photos: number }>;
  /** Chapters, 0-based index. */
  chapters: Array<{ index: number; title: string; spreads: number[] }>;
}

export async function bookPickerData(input: { workspaceRoot: string; outputDir: string; entryPath: string }): Promise<BookPickerData | undefined> {
  const art = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: input.entryPath }).catch(() => null);
  const meta = photoBookMetadata(art?.manifest);
  if (!meta) return undefined;
  const dir = path.posix.dirname(input.entryPath.split(path.sep).join('/'));
  const set = await readPhotoSet(input.workspaceRoot, input.outputDir, meta.photoSet);
  if (!set) return undefined;
  let raw: unknown;
  try {
    raw = JSON.parse(await fs.readFile(path.resolve(input.workspaceRoot, dir, meta.plan), 'utf8'));
  } catch {
    return undefined;
  }
  const valid = validateAlbumPlan(raw, set);
  if (!valid.ok) return undefined;
  const used = new Set(planPhotoNumbers(valid.plan));
  const rel = (setRel: string): string =>
    path.posix
      .relative(dir, photoPath(input.outputDir, set.id, setRel).split(path.sep).join('/'))
      .split('/')
      .map(encodeURIComponent)
      .join('/');
  const photos = set.photos
    .map((p) => ({ n: p.n, src: rel(p.thumb ?? p.screen ?? p.file), used: used.has(p.n), name: p.name }))
    .sort((a, b) => Number(a.used) - Number(b.used) || a.n - b.n);
  const chapters = valid.plan.chapters.map((c, index) => ({
    index,
    title: c.title ?? `Chapter ${index + 1}`,
    spreads: valid.plan.units.filter((u) => u.chapter === index && u.spread).map((u) => u.spread!),
  }));
  const layouts = LAYOUTS.filter((l) => l.kind === 'spread').map((l) => ({ id: l.id, label: l.label, photos: photoSlots(l).length }));
  return { photos, layouts, chapters };
}
