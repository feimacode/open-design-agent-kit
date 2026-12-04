/// <reference lib="dom" />
// The browser preview's index (openspec improve-preview-navigation,
// improve-preview-stage): designs grouped by product, flow and exploration,
// newest first, as cards with the latest check screenshot, check status and
// open comments; search and kind filters above eight designs; a useful empty
// state; and a plain message when the preview has stopped.
import type { IndexEntry, IndexGroup } from '../server/designIndex';
import { icon, type IconName } from '../dom/icons';
import { escapeHtml } from '../overlays';
import { checkStatus, deviceLabel, filterGroups, groupEyebrow, kindCounts, kindLabel, relativeTime, SEARCH_THRESHOLD } from './format';

export interface IndexPageOptions {
  root: HTMLElement;
  fetchIndex(): Promise<{ groups: IndexGroup[] }>;
  copy(text: string): Promise<boolean>;
  toast(text: string): void;
  /** Shown above the list, e.g. why a design couldn't be opened. */
  note?: string;
}

const EXAMPLES = ['Make a poster for a seed swap on Saturday morning', 'Design three screens for a habit tracker app', 'Show me three directions for a coffee subscription landing page'];

export const entryHref = (entryPath: string, extra = ''): string => `?entry=${encodeURIComponent(entryPath)}${extra}`;

const KIND_ICONS: Record<string, IconName> = { deck: 'layers', svg: 'image', diagram: 'share', 'mini-app': 'phone' };

function thumb(entry: IndexEntry): string {
  if (entry.check?.image) {
    const src = `api/check-image?entry=${encodeURIComponent(entry.entryPath)}&run=${encodeURIComponent(entry.check.runId)}&file=${encodeURIComponent(entry.check.image)}`;
    return `<div class="od-card-thumb"><img src="${src}" alt="" loading="lazy" decoding="async"></div>`;
  }
  const name: IconName = entry.platform === 'app' ? 'phone' : (entry.kind && KIND_ICONS[entry.kind]) || 'file';
  return `<div class="od-card-thumb od-card-thumb-empty">${icon(name, 28)}</div>`;
}

function card(entry: IndexEntry, position?: number): string {
  const status = checkStatus(entry.check);
  const meta = [deviceLabel(entry.device) ?? kindLabel(entry.kind), relativeTime(entry.editedAt)].join(' · ');
  return `<li class="od-card" title="${escapeHtml(entry.entryPath)}">
    ${thumb(entry)}
    <div class="od-card-body">
      <a class="od-card-link" href="${entryHref(entry.entryPath)}">${position !== undefined ? `<span class="od-card-pos">${position}</span>` : ''}${escapeHtml(entry.displayTitle)}</a>
      <span class="od-card-meta">${escapeHtml(meta)}</span>
      <span class="od-card-status">
        <span class="od-status od-tone-${status.tone}">${escapeHtml(status.text)}</span>
        ${entry.openComments ? `<span class="od-chip-count" title="Open comments">${icon('comment', 12)}${entry.openComments}</span>` : ''}
        <button type="button" class="od-icon-btn od-card-copy" data-copy-path="${escapeHtml(entry.entryPath)}" title="Copy path" aria-label="Copy the path of ${escapeHtml(entry.displayTitle)}">${icon('copy', 14)}</button>
      </span>
    </div>
  </li>`;
}

function groupSection(group: IndexGroup, platform: string | undefined): string {
  const first = group.entries[0];
  const visible = group.type === 'product' && platform ? group.entries.filter((e) => e.platform === platform) : group.entries;
  const numbered = group.type === 'flow' || group.type === 'product';
  const action =
    (group.type === 'flow' || group.type === 'product') && visible.length > 1
      ? `<a class="od-btn" href="${entryHref(visible[0].entryPath, '&view=overview')}">${icon('grid')}<span>Overview</span></a>`
      : group.type === 'exploration'
        ? `<a class="od-btn" href="${entryHref(first.entryPath)}">${icon('layers')}<span>Compare</span></a>`
        : '';
  const tabs =
    group.type === 'product' && (group.platforms?.length ?? 0) > 1
      ? `<div class="od-segmented" role="tablist" aria-label="Platform">${group.platforms!
          .map(
            (p) =>
              `<button type="button" role="tab" class="od-seg-btn${p === platform ? ' active' : ''}" aria-selected="${p === platform}" data-group="${escapeHtml(group.id)}" data-platform="${p}">${p === 'web' ? 'Web' : 'App'}</button>`,
          )
          .join('')}</div>`
      : '';
  const headingId = `g-${group.id.replace(/[^\w-]/g, '-')}`;
  return `<section class="od-group" aria-labelledby="${headingId}">
    <header class="od-group-head">
      <div class="od-group-title"><span class="od-eyebrow">${escapeHtml(groupEyebrow(group))}</span><h2 id="${headingId}">${escapeHtml(group.name)}</h2></div>
      ${tabs}
      <span class="od-group-time">Edited ${escapeHtml(relativeTime(group.editedAt))}</span>
      ${action}
    </header>
    <ul class="od-cards">${visible.map((e, i) => card(e, numbered ? i + 1 : undefined)).join('')}</ul>
  </section>`;
}

/** Runs of designs on their own share one untitled grid, so the page doesn't fill with one-card sections. */
function renderGroups(groups: IndexGroup[], platforms: Map<string, string>): string {
  const out: string[] = [];
  let singles: IndexEntry[] = [];
  const flush = (): void => {
    if (singles.length) out.push(`<section class="od-group" aria-label="Designs"><ul class="od-cards">${singles.map((e) => card(e)).join('')}</ul></section>`);
    singles = [];
  };
  for (const g of groups) {
    if (g.type === 'single') {
      singles.push(g.entries[0]);
      continue;
    }
    flush();
    out.push(groupSection(g, platforms.get(g.id) ?? g.platforms?.[0]));
  }
  flush();
  return out.join('');
}

export async function renderIndexPage(options: IndexPageOptions): Promise<void> {
  const { root } = options;
  document.title = 'Feima Design preview';
  root.innerHTML = `<div class="od-index">
    <header class="od-index-bar">
      <span class="od-brand"><span class="od-brand-mark" aria-hidden="true">{ }</span>Feima Design <span class="od-brand-sub">Preview</span></span>
      <span class="od-toolbar-spacer"></span>
      <label class="od-search" id="od-search-wrap" hidden>${icon('search')}<input id="od-search" type="search" placeholder="Search designs" aria-label="Search designs"><kbd>/</kbd></label>
    </header>
    <main class="od-index-main" id="od-index-main">
      <div class="od-index-intro"><h1>Your designs</h1><p id="od-index-note">${options.note ? escapeHtml(options.note) : 'Loading…'}</p></div>
    </main>
  </div>`;
  const main = document.getElementById('od-index-main')!;
  const noteEl = document.getElementById('od-index-note')!;
  let groups: IndexGroup[];
  try {
    groups = (await options.fetchIndex()).groups;
  } catch {
    noteEl.textContent = 'The preview has stopped, so the list can’t be loaded. Ask your agent to open the preview again.';
    noteEl.classList.add('od-index-stopped');
    return;
  }
  const total = groups.reduce((n, g) => n + g.entries.length, 0);
  if (total === 0) {
    noteEl.textContent = 'Designs your agent makes and registers appear here, grouped by flow and exploration, newest first.';
    main.insertAdjacentHTML(
      'beforeend',
      `<section class="od-empty"><h2>Try asking your agent</h2><ul>${EXAMPLES.map(
        (e) => `<li><span>${escapeHtml(e)}</span><button type="button" class="od-btn" data-copy-example="${escapeHtml(e)}">${icon('copy')}<span>Copy</span></button></li>`,
      ).join('')}</ul></section>`,
    );
    main.querySelectorAll<HTMLButtonElement>('[data-copy-example]').forEach((b) =>
      b.addEventListener('click', async () => options.toast((await options.copy(b.dataset.copyExample!)) ? 'Copied. Paste it into your agent.' : 'Couldn’t copy; select the text instead.')),
    );
    return;
  }
  noteEl.textContent = options.note ?? `${total} design${total === 1 ? '' : 's'}, newest first. Open one to see it live, comment on it and compare checks.`;

  const searchable = total > SEARCH_THRESHOLD;
  let query = '';
  let kind = '';
  const platforms = new Map<string, string>();
  const list = document.createElement('div');
  list.className = 'od-groups';
  if (searchable) {
    document.getElementById('od-search-wrap')!.hidden = false;
    const chips = [{ kind: '', count: total }, ...kindCounts(groups)];
    main.insertAdjacentHTML(
      'beforeend',
      `<div class="od-filters" role="group" aria-label="Filter by kind">${chips
        .map((c) => `<button type="button" class="od-chip${c.kind === '' ? ' active' : ''}" aria-pressed="${c.kind === ''}" data-kind="${escapeHtml(c.kind)}">${escapeHtml(c.kind || 'All')} <span>${c.count}</span></button>`)
        .join('')}</div>`,
    );
  }
  main.appendChild(list);

  const draw = (): void => {
    const shown = filterGroups(groups, query, kind);
    list.innerHTML = shown.length ? renderGroups(shown, platforms) : '<p class="od-index-none">No designs match.</p>';
    list.querySelectorAll<HTMLButtonElement>('[data-platform]').forEach((b) =>
      b.addEventListener('click', () => {
        platforms.set(b.dataset.group!, b.dataset.platform!);
        draw();
        list.querySelector<HTMLButtonElement>(`[data-group="${CSS.escape(b.dataset.group!)}"][data-platform="${b.dataset.platform}"]`)?.focus();
      }),
    );
    list.querySelectorAll<HTMLButtonElement>('[data-copy-path]').forEach((b) =>
      b.addEventListener('click', async () => options.toast((await options.copy(b.dataset.copyPath!)) ? 'Path copied.' : b.dataset.copyPath!)),
    );
  };
  draw();

  if (searchable) {
    const search = document.getElementById('od-search') as HTMLInputElement;
    search.addEventListener('input', () => {
      query = search.value;
      draw();
    });
    main.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach((b) =>
      b.addEventListener('click', () => {
        kind = b.dataset.kind!;
        main.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach((x) => {
          x.classList.toggle('active', x === b);
          x.setAttribute('aria-pressed', String(x === b));
        });
        draw();
      }),
    );
    document.addEventListener('keydown', (event) => {
      if (event.key !== '/' || document.activeElement === search) return;
      const el = document.activeElement;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      event.preventDefault();
      search.focus();
    });
  }
}
