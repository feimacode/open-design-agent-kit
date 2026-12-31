// The home page's data, shared by every host that shows it (openspec
// add-sidebar-home-page, add-vscode-home-gallery): ChatGPT and Codex through
// the MCP server's open_feima_design_home, and VS Code's Gallery panel.
import * as path from 'node:path';
import type { ContentIndex } from '../../content/contentIndex';
import { loadLibraryIndex, readDesignRecords, type LibraryIndex } from '../../library/libraryIndex';
import { findWorkspaceLibrary, type FoundLibrary } from '../../library/marker';
import { listLibraries, readSeenFile } from '../../library/userStore';
import { readArtifact } from '../../vendored/artifactCreate';
import { HOME_FEATURED_EXAMPLES, HOME_STARTERS, type PreviewAppHome } from '../mcpApp/protocol';

export interface HomeRecentDesign {
  title: string;
  kind?: string;
  /** Workspace-relative, when the design is in this workspace's library or folder. */
  entryPath?: string;
  /** Absolute path of the design's entry file. */
  path: string;
  updatedAt?: string;
  library: string;
  root: string;
  rel: string;
  chatUrl?: string;
}

export interface HomeRecentOptions {
  workspaceRoot: string;
  outputDir: string;
  /** Where the person's libraries are listed ($XDG_CONFIG_HOME/open-design); undefined: this workspace's library only. */
  configDir?: string;
  limit?: number;
  /** The chat a design was made in, from its manifest's metadata.chat, as a link the host opens. */
  chatUrlFor?: (chat: unknown) => string | undefined;
}

/** The newest designs across the person's libraries, this workspace's first on ties. */
export async function listHomeRecentDesigns(options: HomeRecentOptions): Promise<HomeRecentDesign[]> {
  const { workspaceRoot, outputDir, configDir, limit = 6, chatUrlFor } = options;
  const current = await findWorkspaceLibrary(workspaceRoot, outputDir).catch(() => undefined);
  const libraries: FoundLibrary[] = current ? [current] : [];
  if (configDir) {
    for (const l of await listLibraries(configDir).catch(() => [])) {
      if (!l.found || l.id === current?.marker.id) continue;
      const found = await findWorkspaceLibrary(l.path).catch(() => undefined);
      if (found) libraries.push(found);
    }
  }
  const out: HomeRecentDesign[] = [];
  for (const library of libraries) {
    const index: LibraryIndex | undefined = await loadLibraryIndex(library, { configDir }).catch(() => undefined);
    for (const r of index?.records ?? []) {
      if (r.kind !== 'design') continue;
      const abs = path.join(library.root, r.path);
      out.push({
        title: r.title,
        kind: r.designKind,
        entryPath: library === current ? path.relative(workspaceRoot, abs).split(path.sep).join('/') : undefined,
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
          entryPath: root === path.resolve(workspaceRoot) ? r.path : undefined,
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
  if (chatUrlFor && limit <= 24) {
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

/** The typical four examples by kind that exist here; a hidden one is left out (openspec add-example-gallery-tiers). */
export async function homeFeaturedExamples(index: ContentIndex): Promise<NonNullable<PreviewAppHome['featured']>> {
  const featured: NonNullable<PreviewAppHome['featured']> = [];
  for (const { id, label } of HOME_FEATURED_EXAMPLES) {
    const skill = await index.getSkill(id).catch(() => undefined);
    if (skill?.exampleArtifactPath && !skill.stub && skill.galleryTier !== 'hidden') featured.push({ id, name: label, mode: skill.mode, summary: skill.description.replace(/\s+/g, ' ').trim().slice(0, 160) });
  }
  return featured;
}

/** The home page's whole state, as its view takes it in the show result. */
export async function buildHomeState(
  index: ContentIndex,
  input: { entry: PreviewAppHome['entry']; recent?: HomeRecentDesign[]; docsUrl: string; issuesUrl: string },
): Promise<PreviewAppHome> {
  const site = await index.getLiveGallery();
  const featured = await homeFeaturedExamples(index);
  const recent = input.recent?.map(({ root: _root, rel: _rel, ...r }) => r);
  return {
    entry: input.entry,
    starters: [...HOME_STARTERS],
    ...(featured.length ? { featured } : {}),
    ...(recent?.length ? { recent } : {}),
    ...(site ? { galleryUrl: site.url } : {}),
    docsUrl: input.docsUrl,
    issuesUrl: input.issuesUrl,
  };
}
