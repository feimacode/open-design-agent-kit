// The browser preview's design index (openspec improve-preview-navigation):
// every registered entry grouped the way a designer thinks about it (one
// product across platforms, one flow, one exploration, or a design on its
// own), newest first, with what the index and the viewer show for each entry.
// groupDesigns is pure; buildDesignIndex reads the workspace.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { listCheckRuns } from '../../export/checkHistory';
import { flowRecordOf, type FlowPlan } from '../../generation/flowPlan';
import { readArtifactComments } from '../../workspace/artifactComments';
import { scanArtifactManifests } from '../../workspace/collectionScan';
import { readExplorationPlan } from '../../workspace/explorationStore';
import { platformForDevice, productOf, type Platform, type ProductRecord } from '../../workspace/productRecord';
import { parseDevice, type DeviceSpec } from '../deviceShell';

const ENTRY_EXT = /\.(html?|svg)$/i;

export interface IndexEntry {
  entryPath: string;
  title: string;
  /** The title without a leading group name ("Atlas — Saved" in the group Atlas reads "Saved"). */
  displayTitle: string;
  kind?: string;
  device?: DeviceSpec['device'];
  platform: Platform;
  /** Epoch ms: the later of the entry file's and its manifest's modification times. */
  editedAt: number;
  /** The latest saved check run, or null when there is none. */
  check: { errors: number; warnings: number; runId: string; image?: string } | null;
  openComments: number;
  collectionId?: string;
  collectionName?: string;
  screenIndex?: number;
  /** The flow plan's id for this screen, used to match screens across platforms. */
  screenId?: string;
  explorationId?: string;
  directionId?: string;
  product?: ProductRecord;
  /** Library fields, added by the server when the folder is a library (openspec add-library-preview-views). */
  designId?: string;
  libraryProduct?: string;
  libraryGroup?: string;
  origin?: string;
  versionCount?: number;
}

export type GroupType = 'product' | 'flow' | 'exploration' | 'single';

export interface IndexGroup {
  /** Stable within a workspace: `product:<id>`, `flow:<collectionId>`, `exploration:<id>` or `single:<entryPath>`. */
  id: string;
  type: GroupType;
  name: string;
  editedAt: number;
  /** In display order. For a product: each platform's entries, flows in order. */
  entries: IndexEntry[];
  /** Platforms present, for a product group. */
  platforms?: Platform[];
}

export interface RawEntry {
  entryPath: string;
  manifest: Record<string, unknown>;
  editedAt: number;
  device?: DeviceSpec['device'];
  check: IndexEntry['check'];
  openComments: number;
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

/** "Atlas — Saved" → "Saved" when the group is called Atlas; anything else unchanged. */
export function stripGroupPrefix(title: string, groupName: string): string {
  const name = groupName.trim();
  if (!name || !title.toLowerCase().startsWith(name.toLowerCase())) return title;
  const tail = title.slice(name.length);
  // "Atlas (Saved)" reads "Saved" too.
  const bracketed = /^\s*\((.+)\)\s*$/.exec(tail);
  if (bracketed) return bracketed[1].trim();
  const rest = tail.replace(/^\s*[—–:\-|·]\s*/, '');
  return rest && rest !== tail ? rest : title;
}

function toEntry(raw: RawEntry): IndexEntry {
  const m = raw.manifest;
  const title = str(m.title) ?? raw.entryPath;
  return {
    entryPath: raw.entryPath,
    title,
    displayTitle: title,
    kind: str(m.kind),
    device: raw.device,
    platform: platformForDevice(raw.device),
    editedAt: raw.editedAt,
    check: raw.check,
    openComments: raw.openComments,
    collectionId: str(m.collectionId),
    collectionName: str(m.collectionName),
    screenIndex: typeof m.screenIndex === 'number' ? m.screenIndex : undefined,
    screenId: flowRecordOf(m.metadata)?.screenId,
    explorationId: str(m.explorationId),
    directionId: str(m.directionId),
    product: productOf(m.metadata),
  };
}

const byScreenIndex = (a: IndexEntry, b: IndexEntry): number => (a.screenIndex ?? Number.MAX_SAFE_INTEGER) - (b.screenIndex ?? Number.MAX_SAFE_INTEGER) || a.entryPath.localeCompare(b.entryPath);

/**
 * Groups entries: a shared product id first (one group across platforms),
 * then a shared collection (by screen index), then a shared exploration (the
 * comparison or built-out pages first, then directions in `directionOrder`),
 * and every other entry alone. Groups are newest first.
 */
export function groupDesigns(raws: RawEntry[], directionOrder: Record<string, string[]> = {}): IndexGroup[] {
  const entries = raws.filter((r) => ENTRY_EXT.test(r.entryPath)).map(toEntry);
  const groups: IndexGroup[] = [];
  const taken = new Set<string>();
  const newest = (list: IndexEntry[]): number => Math.max(0, ...list.map((e) => e.editedAt));

  const products = new Map<string, IndexEntry[]>();
  for (const e of entries) if (e.product) (products.get(e.product.id) ?? products.set(e.product.id, []).get(e.product.id)!).push(e);
  for (const [id, list] of products) {
    const platforms = (['web', 'app'] as Platform[]).filter((p) => list.some((e) => e.platform === p));
    const ordered = platforms.flatMap((p) =>
      list.filter((e) => e.platform === p).sort((a, b) => (a.collectionId ?? '').localeCompare(b.collectionId ?? '') || byScreenIndex(a, b)),
    );
    const name = list.find((e) => e.product?.name)?.product?.name ?? id;
    for (const e of ordered) {
      e.displayTitle = stripGroupPrefix(e.title, name);
      taken.add(e.entryPath);
    }
    groups.push({ id: `product:${id}`, type: 'product', name, editedAt: newest(ordered), entries: ordered, platforms });
  }

  const flows = new Map<string, IndexEntry[]>();
  for (const e of entries) if (!taken.has(e.entryPath) && e.collectionId) (flows.get(e.collectionId) ?? flows.set(e.collectionId, []).get(e.collectionId)!).push(e);
  for (const [id, list] of flows) {
    list.sort(byScreenIndex);
    const name = list.find((e) => e.collectionName)?.collectionName ?? id;
    for (const e of list) {
      e.displayTitle = stripGroupPrefix(e.title, name);
      taken.add(e.entryPath);
    }
    groups.push({ id: `flow:${id}`, type: 'flow', name, editedAt: newest(list), entries: list });
  }

  const explorations = new Map<string, IndexEntry[]>();
  for (const e of entries) if (!taken.has(e.entryPath) && e.explorationId) (explorations.get(e.explorationId) ?? explorations.set(e.explorationId, []).get(e.explorationId)!).push(e);
  for (const [id, list] of explorations) {
    const order = directionOrder[id] ?? [];
    const rank = (e: IndexEntry): number => (e.directionId ? (order.indexOf(e.directionId) + 1 || order.length + 1) : 0);
    list.sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title));
    const name = commonTitlePrefix(list.map((e) => e.title)) || id;
    for (const e of list) {
      e.displayTitle = stripGroupPrefix(e.title, name);
      taken.add(e.entryPath);
    }
    groups.push({ id: `exploration:${id}`, type: 'exploration', name, editedAt: newest(list), entries: list });
  }

  for (const e of entries) if (!taken.has(e.entryPath)) groups.push({ id: `single:${e.entryPath}`, type: 'single', name: e.title, editedAt: e.editedAt, entries: [e] });

  return groups.sort((a, b) => b.editedAt - a.editedAt || a.name.localeCompare(b.name));
}

/** The words every title starts with, before a dash or colon ("Gallery — Brutalist", "Gallery — Dark" → "Gallery"). */
function commonTitlePrefix(titles: string[]): string {
  const heads = titles.map((t) => t.split(/\s*[—–:|]\s*/)[0].trim());
  return heads.length > 1 && heads.every((h) => h && h === heads[0]) ? heads[0] : '';
}

// ── Reading the workspace ─────────────────────────────────────────────────

const deviceCache = new Map<string, { mtime: number; device?: DeviceSpec['device'] }>();

async function mtime(abs: string): Promise<number> {
  return fs
    .stat(abs)
    .then((s) => s.mtimeMs)
    .catch(() => 0);
}

async function deviceOf(abs: string, at: number): Promise<DeviceSpec['device'] | undefined> {
  const cached = deviceCache.get(abs);
  if (cached && cached.mtime === at) return cached.device;
  const device = /\.html?$/i.test(abs) ? parseDevice(await fs.readFile(abs, 'utf8').catch(() => ''))?.device : undefined;
  deviceCache.set(abs, { mtime: at, device });
  return device;
}

/** One entry's index facts, read from the workspace. */
export async function readRawEntry(workspaceRoot: string, outputDir: string, entryPath: string, manifest: Record<string, unknown>): Promise<RawEntry> {
  const abs = path.join(workspaceRoot, entryPath);
  const [entryAt, manifestAt] = await Promise.all([mtime(abs), mtime(`${abs}.artifact.json`)]);
  const [device, runs, comments] = await Promise.all([
    deviceOf(abs, entryAt),
    listCheckRuns(workspaceRoot, outputDir, entryPath).catch(() => []),
    readArtifactComments(workspaceRoot, entryPath).catch(() => []),
  ]);
  const latest = runs[0];
  return {
    entryPath,
    manifest,
    editedAt: Math.max(entryAt, manifestAt),
    device,
    check: latest ? { errors: latest.errors, warnings: latest.warnings, runId: latest.id, image: latest.images[0]?.file } : null,
    openComments: comments.filter((c) => c.status === 'open' || c.status === 'sent').length,
  };
}

/** Every registered previewable entry in the workspace, grouped. */
export async function buildDesignIndex(workspaceRoot: string, outputDir: string): Promise<IndexGroup[]> {
  const found = (await scanArtifactManifests(workspaceRoot, outputDir)).filter((a) => ENTRY_EXT.test(a.entryPath));
  const raws = await Promise.all(found.map((a) => readRawEntry(workspaceRoot, outputDir, a.entryPath, a.manifest as Record<string, unknown>)));
  const directionOrder: Record<string, string[]> = {};
  for (const id of new Set(raws.map((r) => str(r.manifest.explorationId)).filter((x): x is string => !!x))) {
    const plan = await readExplorationPlan(workspaceRoot, outputDir, id).catch(() => undefined);
    if (plan) directionOrder[id] = plan.directions.map((d) => d.id);
  }
  return groupDesigns(raws, directionOrder);
}

// ── One entry's group, for the viewer ─────────────────────────────────────

export interface OverviewRow {
  /** The shared-navigation tab, or empty for a flow without one. */
  label: string;
  entryPaths: string[];
}

export interface GroupView {
  group: IndexGroup;
  /** The entries the switcher moves between: the open entry's platform within a product, else the whole group. */
  members: IndexEntry[];
  index: number;
  /** Overview rows and links, for a flow (or a product's platform) with two or more screens. */
  overview?: { rows: OverviewRow[]; links: Array<{ from: string; to: string; label: string }> };
  /** The same screen on the other platform of a product. */
  counterpart?: { platform: Platform; entryPath: string; matched: boolean };
}

/** The latest flow plan among the members. */
function planOf(members: IndexEntry[], manifests: Map<string, Record<string, unknown>>): FlowPlan | undefined {
  let best: { plan: FlowPlan; at: number } | undefined;
  for (const e of members) {
    const plan = flowRecordOf(manifests.get(e.entryPath)?.metadata)?.plan;
    if (plan && (!best || e.editedAt >= best.at)) best = { plan, at: e.editedAt };
  }
  return best?.plan;
}

/**
 * Overview rows: one per shared-navigation tab, holding the screens reachable
 * from that tab's screen over the plan's links without passing another tab's
 * screen; screens no tab reaches go in a last row. Without navigation, one
 * row in screen order.
 */
export function overviewRows(members: IndexEntry[], plan: FlowPlan | undefined): OverviewRow[] {
  const byId = new Map(members.filter((e) => e.screenId).map((e) => [e.screenId!, e]));
  const nav = (plan?.nav ?? []).filter((n) => byId.has(n.to));
  if (!plan || nav.length < 2) return [{ label: '', entryPaths: members.map((e) => e.entryPath) }];
  const tabScreens = new Set(nav.map((n) => n.to));
  const owner = new Map<string, number>();
  nav.forEach((n, i) => owner.set(n.to, i));
  nav.forEach((n, i) => {
    const queue = [n.to];
    while (queue.length) {
      const from = queue.shift()!;
      for (const link of plan.links) {
        if (link.from !== from || owner.has(link.to) || tabScreens.has(link.to) || !byId.has(link.to)) continue;
        owner.set(link.to, i);
        queue.push(link.to);
      }
    }
  });
  const rows: OverviewRow[] = nav.map((n) => ({ label: n.label, entryPaths: [] }));
  const rest: string[] = [];
  const planOrder = new Map(plan.screens.map((s, i) => [s.id, i]));
  const ordered = [...members].sort((a, b) => (planOrder.get(a.screenId ?? '') ?? 999) - (planOrder.get(b.screenId ?? '') ?? 999) || byScreenIndex(a, b));
  // Each tab's own screen first, then the rest in plan order.
  for (const n of nav) rows[owner.get(n.to)!].entryPaths.push(byId.get(n.to)!.entryPath);
  for (const e of ordered) {
    if (e.screenId && tabScreens.has(e.screenId)) continue;
    const i = e.screenId !== undefined ? owner.get(e.screenId) : undefined;
    if (i === undefined) rest.push(e.entryPath);
    else rows[i].entryPaths.push(e.entryPath);
  }
  if (rest.length) rows.push({ label: 'Other screens', entryPaths: rest });
  return rows.filter((r) => r.entryPaths.length);
}

/** The open entry's group, its position, overview and counterpart on the other platform. */
export async function buildGroupView(workspaceRoot: string, outputDir: string, entryPath: string): Promise<GroupView | undefined> {
  const groups = await buildDesignIndex(workspaceRoot, outputDir);
  const group = groups.find((g) => g.entries.some((e) => e.entryPath === entryPath));
  if (!group) return undefined;
  const current = group.entries.find((e) => e.entryPath === entryPath)!;
  const members = group.type === 'product' ? group.entries.filter((e) => e.platform === current.platform) : group.entries;
  const view: GroupView = { group, members, index: members.indexOf(current) };

  if ((group.type === 'flow' || group.type === 'product') && members.length >= 2) {
    const manifests = new Map(
      (await scanArtifactManifests(workspaceRoot, outputDir)).filter((a) => members.some((m) => m.entryPath === a.entryPath)).map((a) => [a.entryPath, a.manifest as Record<string, unknown>]),
    );
    const plan = planOf(members, manifests);
    const byId = new Map(members.filter((e) => e.screenId).map((e) => [e.screenId!, e.entryPath]));
    view.overview = {
      rows: overviewRows(members, plan),
      links: (plan?.links ?? []).filter((l) => byId.has(l.from) && byId.has(l.to)).map((l) => ({ from: byId.get(l.from)!, to: byId.get(l.to)!, label: l.trigger })),
    };
  }

  if (group.type === 'product' && group.platforms && group.platforms.length > 1) {
    const other: Platform = current.platform === 'web' ? 'app' : 'web';
    const candidates = group.entries.filter((e) => e.platform === other);
    const match = current.screenId ? candidates.find((e) => e.screenId === current.screenId) : undefined;
    const target = match ?? candidates[0];
    if (target) view.counterpart = { platform: other, entryPath: target.entryPath, matched: !!match };
  }
  return view;
}
