// Library status, product routing and closing offers (openspec
// add-library-lifecycle). Nothing here asks a question before the first
// design: the brief and artifact replies carry the status, and a register
// reply may end with at most one library offer per design.
import * as path from 'node:path';
import { exists } from './fsUtil';
import { cachedLibraryIndex, loadLibraryIndex, type LibraryIndex } from './libraryIndex';
import { findWorkspaceLibrary, readMarker, type FoundLibrary } from './marker';
import { listLibraries, readLibrariesFile, readSeenFile, rememberLibrary, type ListedLibrary, type SeenFolder } from './userStore';

export interface DesignLibrarySummary {
  id: string;
  name: string;
  path: string;
  isDefault?: boolean;
}

export interface LibraryStatus {
  status: 'linked' | 'available' | 'none';
  library?: DesignLibrarySummary & { layout: string; storage: string };
  candidates?: DesignLibrarySummary[];
  /** A product the brief names that a listed library holds (product routing). */
  route?: { library: DesignLibrarySummary; product: string; workspaceRoot: string; sentence: string };
}

/** Where people's designs usually are: the default design folder, ~/Documents/Open Design and ~/Open Design. */
export function knownHomes(home: string, defaultWorkspace?: string): string[] {
  return [...new Set([defaultWorkspace, path.join(home, 'Documents', 'Open Design'), path.join(home, 'Open Design')].filter((p): p is string => !!p).map((p) => path.resolve(p)))];
}

function summary(l: ListedLibrary | FoundLibrary, isDefault?: boolean): DesignLibrarySummary {
  return 'marker' in l ? { id: l.marker.id, name: l.marker.name, path: l.root, isDefault } : { id: l.id, name: l.name, path: l.path, isDefault: l.isDefault };
}

/** Libraries in the known homes and host folders that aren't on the per-user list yet; they are added to it. */
async function discoverUnlisted(configDir: string, folders: string[]): Promise<void> {
  const listed = await readLibrariesFile(configDir);
  for (const folder of folders) {
    if (!(await exists(folder))) continue;
    const found = await findWorkspaceLibrary(folder);
    if (!found || listed.libraries.some((l) => l.id === found.marker.id)) continue;
    await rememberLibrary(configDir, found, { workspaceRoot: folder });
    listed.libraries.push({ id: found.marker.id, name: found.marker.name, path: found.root, addedAt: new Date().toISOString() });
  }
}

/** The words of a product name, for matching against a brief. */
function productPattern(name: string): RegExp | undefined {
  const clean = name.trim().replace(/[-_]+/g, ' ');
  if (clean.length < 3) return undefined;
  const words = clean.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`(^|[^\\p{L}\\p{N}])${words.join('[\\s_-]+')}($|[^\\p{L}\\p{N}])`, 'iu');
}

/** Products a library's index knows, by name. */
export function indexProducts(index: LibraryIndex): string[] {
  const names = new Set<string>();
  for (const r of index.records) if (r.kind === 'design' && r.product) names.add(r.product);
  return [...names];
}

/** The listed library whose index has a product the brief names, preferring the longest name. */
export async function routeByProduct(input: { brief: string; configDir: string; libraries: ListedLibrary[] }): Promise<{ library: ListedLibrary; product: string } | undefined> {
  let best: { library: ListedLibrary; product: string } | undefined;
  for (const library of input.libraries) {
    if (!library.found) continue;
    let index = await cachedLibraryIndex(input.configDir, library.id);
    if (!index) {
      const marker = await readMarker(library.path);
      if (!marker) continue;
      index = await loadLibraryIndex({ root: library.path, marker }, { configDir: input.configDir }).catch(() => undefined);
    }
    if (!index) continue;
    for (const product of indexProducts(index)) {
      const re = productPattern(product);
      if (re?.test(input.brief) && (!best || product.length > best.product.length)) best = { library, product };
    }
  }
  return best;
}

export async function libraryStatus(input: { workspaceRoot: string; designsDir?: string; configDir: string; knownHomes?: string[]; hostFolders?: string[]; brief?: string }): Promise<LibraryStatus> {
  await discoverUnlisted(input.configDir, [...(input.knownHomes ?? []), ...(input.hostFolders ?? [])]).catch(() => undefined);
  const libraries = (await listLibraries(input.configDir)).filter((l) => l.found);
  const linked = await findWorkspaceLibrary(input.workspaceRoot, input.designsDir);
  let route: LibraryStatus['route'];
  if (input.brief) {
    const match = await routeByProduct({ brief: input.brief, configDir: input.configDir, libraries });
    if (match && (!linked || match.library.id !== linked.marker.id)) {
      const workspaceRoot = match.library.workspaceRoot ?? (path.basename(match.library.path) === '.open-design' ? path.dirname(match.library.path) : match.library.path);
      route = { library: summary(match.library), product: match.product, workspaceRoot, sentence: `I'll make this in your library ${match.library.name}, with the other ${match.product} designs.` };
    }
  }
  if (linked) {
    const listed = libraries.find((l) => l.id === linked.marker.id);
    // Not listed yet, or listed at another path because the folder was moved or cloned elsewhere: the id follows it.
    if (!listed || path.resolve(listed.path) !== path.resolve(linked.root)) await rememberLibrary(input.configDir, linked, { workspaceRoot: input.workspaceRoot }).catch(() => undefined);
    const backend = linked.marker.backend;
    return {
      status: 'linked',
      library: { ...summary(linked, listed?.isDefault), layout: linked.marker.layout, storage: backend.kind === 'github' ? `GitHub ${backend.repo}` : 'folder' },
      route,
    };
  }
  if (libraries.length) return { status: 'available', candidates: libraries.map((l) => summary(l)), route };
  return { status: 'none', route };
}

// ---- closing offers ----

/** Words that mean the person will want their designs somewhere shared: another device or app, an earlier version, a teammate. */
export const OFFER_TRIGGER = /\b(another|other|second|my)\s+(device|computer|laptop|mac|pc|machine|phone|app)\b|\b(teammate|colleague|co-?worker|my team|share (it|this) with)\b|\b(earlier|older|previous|last)\s+(version|draft|one)\b|\b(on my (phone|laptop|mac|pc))\b/i;

export interface OfferInput {
  status: LibraryStatus;
  designId?: string;
  seen?: SeenFolder;
  /** Text from the brief or the person that might hold a trigger. */
  text?: string;
  /** Designs in no library found in other seen folders or known homes. */
  orphanCount?: number;
  autoLink?: DesignLibrarySummary;
  importOffered?: boolean;
  now?: Date;
}

export type ClosingOffer =
  | { kind: 'none' }
  | { kind: 'auto-link'; library: DesignLibrarySummary }
  | { kind: 'set-up'; reason: string; sentence: string }
  | { kind: 'add'; libraries: DesignLibrarySummary[]; sentence: string }
  | { kind: 'import'; orphanCount: number; sentence: string };

/** The one library offer (or none) to end a finished design with. */
export function closingOffer(input: OfferInput): ClosingOffer {
  if (input.status.status === 'linked') return { kind: 'none' };
  if (input.autoLink) return { kind: 'auto-link', library: input.autoLink };
  if (input.designId && input.seen?.offeredFor?.includes(input.designId)) return { kind: 'none' };
  const trigger = !!input.text && OFFER_TRIGGER.test(input.text);
  const now = (input.now ?? new Date()).getTime();
  const notNow = input.seen?.notNowUntil ? Date.parse(input.seen.notNowUntil) > now : false;
  if (notNow && !trigger) return { kind: 'none' };
  if (input.status.status === 'available' && input.status.candidates?.length) {
    const libs = input.status.candidates;
    const first = libs.find((l) => l.isDefault) ?? libs[0];
    const sentence =
      libs.length === 1
        ? `Add this to your library ${first.name}? (Or "always", and I'll add new designs there by myself.)`
        : `Add this to one of your libraries: ${libs.map((l) => l.name).join(', ')}? (Or "always" for one of them.)`;
    return { kind: 'add', libraries: libs, sentence };
  }
  const designsHere = input.seen?.designs.length ?? 0;
  const orphans = input.orphanCount ?? 0;
  if (orphans > 0 && !input.importOffered) {
    return { kind: 'import', orphanCount: orphans, sentence: `You have ${orphans} other design${orphans === 1 ? '' : 's'} in folders that aren't in a library. Want me to set up a library and bring copies of them in? The originals stay where they are.` };
  }
  const reason = trigger ? 'mentioned another device, app, version or teammate' : designsHere >= 2 ? 'second design in this folder' : orphans > 0 ? 'designs in other folders' : '';
  if (!reason) return { kind: 'none' };
  return { kind: 'set-up', reason, sentence: 'Want me to keep your designs in a library, so you can find them, see earlier versions and use them from other apps? I can set one up here.' };
}

/** The closing offer as instructions for the agent. */
export function closingOfferNote(offer: ClosingOffer): string {
  switch (offer.kind) {
    case 'none':
      return '';
    case 'auto-link':
      return `\n\nLibrary: added to ${offer.library.name} as the person asked ("always"). Mention it in one line; don't ask.`;
    case 'add':
      return `\n\nLibrary (closing next step, ask once, after the design is finished): "${offer.sentence}" Yes → add_to_feima_design_library with action "copy" (or "link" to make this folder a library in place). "Always" → action "always". "Not now" → action "not-now".`;
    case 'set-up':
      return `\n\nLibrary (closing next step, ask once, after the design is finished; ${offer.reason}): "${offer.sentence}" Yes → set_up_feima_design_library (kind "folder"; for this folder in place use add_to_feima_design_library with action "link"). "Not now" → add_to_feima_design_library with action "not-now".`;
    case 'import':
      return `\n\nLibrary (closing next step, ask once, after the design is finished): "${offer.sentence}" Yes → list_feima_design_libraries with orphans: true shows them; add_to_feima_design_library with action "gather" copies them. "Not now" → add_to_feima_design_library with action "not-now".`;
  }
}

export async function importOffered(configDir: string): Promise<boolean> {
  return !!(await readSeenFile(configDir)).importOfferedAt;
}
