/// <reference lib="dom" />
// Words the browser preview shows for designs (openspec
// improve-preview-navigation): relative times, kinds, devices, check status,
// group labels and the index filter. Pure and DOM-free, so it is unit tested.
import type { IndexEntry, IndexGroup } from '../server/designIndex';

export function relativeTime(at: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d === 1) return 'yesterday';
  if (d < 7) return `${d} days ago`;
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

const KIND_LABELS: Record<string, string> = {
  html: 'Page',
  deck: 'Slides',
  svg: 'Image',
  'mini-app': 'App',
  diagram: 'Diagram',
  'design-system': 'Design system',
  'markdown-document': 'Document',
  'react-component': 'Component',
  'code-snippet': 'Code',
};

export function kindLabel(kind: string | undefined): string {
  return (kind && KIND_LABELS[kind]) || 'Design';
}

const DEVICE_LABELS: Record<string, string> = { iphone: 'iPhone', android: 'Android', tablet: 'Tablet', 'desktop-app': 'Desktop app' };

export function deviceLabel(device: string | undefined): string | undefined {
  return device ? DEVICE_LABELS[device] : undefined;
}

/** What the index filters by: app screens when the entry is on a phone or tablet, else its kind. */
export function filterKind(entry: Pick<IndexEntry, 'kind' | 'platform' | 'device'>): string {
  return entry.platform === 'app' ? 'App screens' : kindLabel(entry.kind);
}

export type Tone = 'good' | 'bad' | 'none';

export function checkStatus(check: IndexEntry['check']): { text: string; tone: Tone } {
  if (!check) return { text: 'Not checked yet', tone: 'none' };
  if (check.errors > 0) return { text: `${check.errors} check error${check.errors === 1 ? '' : 's'}`, tone: 'bad' };
  return { text: 'Checks passed', tone: 'good' };
}

/** The Checks button's words for the latest run. */
export function checksButtonLabel(run: { errors: number } | undefined): { text: string; tone: Tone } {
  if (!run) return { text: 'Checks', tone: 'none' };
  if (run.errors > 0) return { text: `Checks · ${run.errors} error${run.errors === 1 ? '' : 's'}`, tone: 'bad' };
  return { text: 'Checks passed', tone: 'good' };
}

/** The small caps line above a group's name: "FLOW · IPHONE · 3 SCREENS". */
export function groupEyebrow(group: Pick<IndexGroup, 'type' | 'entries' | 'platforms'>): string {
  const n = group.entries.length;
  const devices = [...new Set(group.entries.map((e) => deviceLabel(e.device)).filter((d): d is string => !!d))];
  switch (group.type) {
    case 'product':
      return ['Product', (group.platforms ?? []).map((p) => (p === 'web' ? 'Web' : 'App')).join(' + '), `${n} screens`].join(' · ');
    case 'flow':
      return ['Flow', ...(devices.length === 1 ? devices : []), `${n} screen${n === 1 ? '' : 's'}`].join(' · ');
    case 'exploration':
      return ['Exploration', `${n} design${n === 1 ? '' : 's'}`].join(' · ');
    default:
      return kindLabel(group.entries[0]?.kind);
  }
}

/** Groups matching a search and a kind filter, with only their matching entries; an empty group is dropped. */
export function filterGroups(groups: IndexGroup[], query: string, kind: string): IndexGroup[] {
  const q = query.trim().toLowerCase();
  const out: IndexGroup[] = [];
  for (const g of groups) {
    const groupHit = !!q && g.name.toLowerCase().includes(q);
    const entries = g.entries.filter((e) => (!kind || filterKind(e) === kind) && (!q || groupHit || e.title.toLowerCase().includes(q)));
    if (entries.length) out.push({ ...g, entries });
  }
  return out;
}

/** Kind filters with counts, most common first. */
export function kindCounts(groups: IndexGroup[]): Array<{ kind: string; count: number }> {
  const counts = new Map<string, number>();
  for (const g of groups) for (const e of g.entries) counts.set(filterKind(e), (counts.get(filterKind(e)) ?? 0) + 1);
  return [...counts].map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count || a.kind.localeCompare(b.kind));
}

/** Search and filters appear only above this many designs. */
export const SEARCH_THRESHOLD = 8;

/** A shortcut key the shell handles, unless focus is in a text field. */
export function isTypingTarget(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el as HTMLElement).isContentEditable === true;
}
