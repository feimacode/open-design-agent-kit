// An example's source file (openspec add-source-file-examples): read from
// open-design.json's od.source, kept inside the example folder.
import * as path from 'node:path';

export type ExampleSourceKind = 'menu' | 'photo-book';

/** An example's source, with every path relative to its content pool's root (like exampleArtifactPath). */
export interface ExampleSource {
  kind: ExampleSourceKind;
  /** The source file: examples/<id>/menu.json or examples/<id>/album.json. */
  file: string;
  /** Photo book: the folder of photos, examples/<id>/<photos>. */
  photos?: string;
}

const KINDS: ExampleSourceKind[] = ['menu', 'photo-book'];

/** True when rel (posix) stays inside the example folder. */
export function insideExampleFolder(rel: string): boolean {
  if (!rel || rel.includes('\\')) return false;
  const norm = path.posix.normalize(rel);
  return !norm.startsWith('../') && norm !== '..' && !path.posix.isAbsolute(norm);
}

/**
 * Reads `od.source` from an example's open-design.json. Returns undefined (and a
 * warning) when it is missing, malformed or points outside the example folder,
 * so the example remixes as an ordinary one.
 */
export function readExampleSource(id: string, od: unknown): { source?: ExampleSource; warning?: string } {
  const raw = od && typeof od === 'object' ? (od as Record<string, unknown>).source : undefined;
  if (raw === undefined) return {};
  const s = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const kind = s.kind as ExampleSourceKind;
  if (!KINDS.includes(kind)) return { warning: `example ${id}: od.source.kind must be menu or photo-book; ignoring the source.` };
  if (typeof s.file !== 'string' || !insideExampleFolder(s.file)) return { warning: `example ${id}: od.source.file must be a file inside the example folder; ignoring the source.` };
  if (kind === 'photo-book' && (typeof s.photos !== 'string' || !insideExampleFolder(s.photos)))
    return { warning: `example ${id}: od.source.photos must be a folder inside the example folder; ignoring the source.` };
  const base = path.posix.join('examples', id);
  return {
    source: {
      kind,
      file: path.posix.join(base, path.posix.normalize(s.file)),
      ...(kind === 'photo-book' ? { photos: path.posix.join(base, path.posix.normalize(s.photos as string)) } : {}),
    },
  };
}

