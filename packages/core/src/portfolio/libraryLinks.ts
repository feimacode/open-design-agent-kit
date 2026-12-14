// The portfolio inside a library (openspec portfolio-in-library): projects link
// the library's designs by id (or entry path), and private assets stay out of
// git when the library is kept in GitHub.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { loadLibraryIndex } from '../library/libraryIndex';
import { findWorkspaceLibrary } from '../library/marker';
import { designHistory } from '../library/versions';
import { assetPrivacy, libraryPaths, readAllProjects, type Project } from './library';

export interface ResolvedDesignLink {
  /** As stored on the project: the design id when it has one, else the entry path. */
  ref: string;
  entryPath: string;
  title: string;
  id?: string;
}

export type DesignLinksResult = { ok: true; links: ResolvedDesignLink[] } | { ok: false; error: string };

function looksLikePath(value: string): boolean {
  return value.includes('/') || /\.(html?|svg|md)$/i.test(value);
}

/**
 * Checks a project's linked designs: each must be a design in the same
 * library (or, with no library, in this designs folder). A design from another
 * library has to be copied in first.
 */
export async function resolveDesignLinks(input: { workspaceRoot: string; outputDir: string; designs: string[] }): Promise<DesignLinksResult> {
  const library = await findWorkspaceLibrary(input.workspaceRoot, input.outputDir);
  const designsRoot = path.resolve(input.workspaceRoot, input.outputDir);
  const root = library?.root ?? designsRoot;
  const index = library ? await loadLibraryIndex(library) : undefined;
  const links: ResolvedDesignLink[] = [];
  for (const raw of input.designs) {
    const value = raw.trim();
    if (!value) continue;
    if (looksLikePath(value)) {
      const abs = path.resolve(input.workspaceRoot, value);
      const rel = path.relative(root, abs);
      if (rel.startsWith('..') || path.isAbsolute(rel)) return { ok: false, error: `${value} isn't in ${library ? `the library ${library.marker.name}` : 'this designs folder'}. Copy it in first (add_to_feima_design_library), then link it.` };
      let manifest: { id?: string; title?: string } | undefined;
      try {
        manifest = JSON.parse(await fs.readFile(`${abs}.artifact.json`, 'utf8'));
      } catch {
        return { ok: false, error: `${value} isn't a registered design.` };
      }
      links.push({ ref: manifest?.id ?? value, entryPath: value, title: manifest?.title ?? value, id: manifest?.id });
      continue;
    }
    const record = index?.records.find((r) => r.kind === 'design' && r.id === value);
    if (!record) return { ok: false, error: `No design with id ${value} in ${library ? `the library ${library.marker.name}` : 'this folder'}. A design from another library has to be copied into this one first (add_to_feima_design_library), then linked.` };
    const abs = path.join(root, record.path);
    links.push({ ref: value, entryPath: path.relative(input.workspaceRoot, abs).split(path.sep).join('/'), title: record.title, id: value });
  }
  return { ok: true, links };
}

/** The entry path a stored link points at now (ids follow a design through renames). */
export async function designLinkEntryPaths(workspaceRoot: string, outputDir: string, designs: string[] | undefined): Promise<string[]> {
  if (!designs?.length) return [];
  const resolved = await resolveDesignLinks({ workspaceRoot, outputDir, designs }).catch(() => undefined);
  if (resolved?.ok) return resolved.links.map((l) => l.entryPath);
  return designs.filter(looksLikePath);
}

/** One line per linked design with its latest version, for the project reply. */
export async function describeDesignLinks(workspaceRoot: string, outputDir: string, project: Project): Promise<string[]> {
  if (!project.designs?.length) return [];
  const resolved = await resolveDesignLinks({ workspaceRoot, outputDir, designs: project.designs }).catch(() => undefined);
  if (!resolved?.ok) return [`Kit designs: ${project.designs.join(', ')}${resolved && !resolved.ok ? ` (${resolved.error})` : ''}`];
  const library = await findWorkspaceLibrary(workspaceRoot, outputDir);
  const lines: string[] = [];
  for (const link of resolved.links) {
    const latest = library && link.id ? (await designHistory(library.root, link.id))[0] : undefined;
    lines.push(`Kit design: ${link.title} (${link.entryPath}${link.id ? `, id ${link.id}` : ''})${latest ? `, latest version ${latest.number} from ${latest.createdAt.slice(0, 10)}${latest.check ? `, check ${latest.check.errors ? `${latest.check.errors} error(s)` : 'passed'}` : ''}` : ''}`);
  }
  return lines;
}

/** .gitignore lines for the originals of internal assets (and every asset of an internal project), library-relative. */
export async function privateAssetIgnores(workspaceRoot: string, outputDir: string): Promise<string[]> {
  const lines: string[] = [];
  const dir = libraryPaths('.').dir.replace(/^\.\//, '');
  for (const project of await readAllProjects(workspaceRoot, outputDir)) {
    if (project.privacy === 'internal') {
      lines.push(`${dir}/projects/${project.slug}/assets/`);
      continue;
    }
    for (const asset of project.assets) {
      if (assetPrivacy(project, asset) !== 'internal') continue;
      for (const f of [asset.file, asset.redactedFile, asset.framedFile, ...(asset.variants ?? []).map((v) => v.file)]) if (f) lines.push(`${dir}/projects/${project.slug}/${f}`);
    }
  }
  return lines;
}

/** Assets a push would make public: unlisted ones (internal ones are kept out of git). */
export async function assetsAPublicPushWouldShow(workspaceRoot: string, outputDir: string): Promise<string[]> {
  const out: string[] = [];
  for (const project of await readAllProjects(workspaceRoot, outputDir)) {
    if (project.privacy === 'internal') continue;
    for (const asset of project.assets) if (assetPrivacy(project, asset) === 'unlisted') out.push(`${project.slug}/${asset.id}`);
  }
  return out;
}
