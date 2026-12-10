/// <reference lib="dom" />
// The browser preview's index (openspec improve-preview-navigation,
// improve-preview-stage): designs grouped by product, flow and exploration,
// newest first, as cards with the latest check screenshot, check status and
// open comments; search and kind filters above eight designs; a useful empty
// state; and a plain message when the preview has stopped.
import type { IndexEntry, IndexGroup } from '../server/designIndex';
import type { LibraryHeader, LibraryListItem, RecentItem } from '../server/libraryViews';
import { icon, type IconName } from '../dom/icons';
import { escapeHtml } from '../overlays';
import { DEVICE_CONTENT_SIZES } from '../deviceShell';
import { designUrl } from './overview';
import { checkStatus, deviceLabel, filterGroups, groupEyebrow, kindCounts, kindLabel, relativeTime, SEARCH_THRESHOLD } from './format';

export interface IndexPageOptions {
  root: HTMLElement;
  fetchIndex(): Promise<{ groups: IndexGroup[]; library?: LibraryHeader | null; designBase?: string }>;
  /** Other libraries and Recent (openspec add-library-preview-views); left out by older servers. */
  fetchLibraries?(): Promise<{ libraries: LibraryListItem[] }>;
  fetchRecent?(): Promise<{ recent: RecentItem[] }>;
  copy(text: string): Promise<boolean>;
  toast(text: string): void;
  /** Shown above the list, e.g. why a design couldn't be opened. */
  note?: string;
}

const EXAMPLES = ['Make a poster for a seed swap on Saturday morning', 'Design three screens for a habit tracker app', 'Show me three directions for a coffee subscription landing page'];

export const entryHref = (entryPath: string, extra = ''): string => `?entry=${encodeURIComponent(entryPath)}${extra}`;

const KIND_ICONS: Record<string, IconName> = { deck: 'layers', svg: 'image', diagram: 'share', 'mini-app': 'phone' };

// Where designs are served, for live thumbnails of designs with no check screenshot yet.
let designBase = '';

/** The size a design is drawn at in a live thumbnail: its device's screen, or a 1280 px wide page. */
function liveSize(entry: IndexEntry): { w: number; h: number } {
  const key = entry.device === 'tablet' ? 'tablet-portrait' : entry.device;
  const size = key ? DEVICE_CONTENT_SIZES[key] : undefined;
  return size ? { w: size.width, h: size.height } : { w: 1280, h: 960 };
}

function thumb(entry: IndexEntry): string {
  if (entry.check?.image) {
    const src = `api/check-image?entry=${encodeURIComponent(entry.entryPath)}&run=${encodeURIComponent(entry.check.runId)}&file=${encodeURIComponent(entry.check.image)}`;
    return `<div class="od-card-thumb"><img src="${src}" alt="" loading="lazy" decoding="async"></div>`;
  }
  // Not checked yet: the design itself, live and scaled down, as the overview shows it.
  if (designBase && /\.html?$/i.test(entry.entryPath)) {
    const { w, h } = liveSize(entry);
    return `<div class="od-card-thumb od-card-thumb-live" data-w="${w}" data-h="${h}"><iframe src="${designUrl(designBase, entry.entryPath)}" title="" aria-hidden="true" tabindex="-1" loading="lazy" style="width:${w}px;height:${h}px"></iframe></div>`;
  }
  const name: IconName = entry.platform === 'app' ? 'phone' : (entry.kind && KIND_ICONS[entry.kind]) || 'file';
  return `<div class="od-card-thumb od-card-thumb-empty">${icon(name, 28)}</div>`;
}

/** Scales each live thumbnail to its card: a page fills the width, a screen fits the height. */
function fitLiveThumbs(scope: ParentNode): void {
  scope.querySelectorAll<HTMLElement>('.od-card-thumb-live').forEach((box) => {
    const frame = box.querySelector('iframe');
    const w = Number(box.dataset.w);
    const h = Number(box.dataset.h);
    if (!frame || !w || !h || !box.clientWidth) return;
    const scale = w > h ? box.clientWidth / w : Math.min(box.clientHeight / h, box.clientWidth / w);
    frame.style.transform = `scale(${scale})`;
    frame.style.left = `${Math.max(0, (box.clientWidth - w * scale) / 2)}px`;
  });
}

/** The last two parts of a path or a label ("app/.open-design" from "/home/me/app/.open-design"). */
function shortPlace(place: string): string {
  const parts = place.split(/[\\/]/).filter(Boolean);
  return parts.length > 2 ? parts.slice(-2).join('/') : place;
}

function libraryHeaderHtml(library: LibraryHeader | null | undefined): string {
  if (library === undefined) return '';
  if (library === null) {
    return `<div class="od-library-head" role="note"><span><strong>Not in a library</strong> · these designs aren’t kept with their versions or found from your other folders.</span><button type="button" class="od-btn" data-setup-library>${icon('send')}<span>Set up a library</span></button></div>`;
  }
  const storage = library.storage === 'github' ? `GitHub ${escapeHtml(library.repo ?? '')}${library.branch ? ` · ${escapeHtml(library.branch)}` : ''}${library.gitMode === 'follow' ? ' · follows your git' : ''}` : 'Folder';
  const sync = library.sync;
  const chips = sync
    ? [
        sync.ahead ? `<span class="od-tag" title="Commits not pushed yet">${sync.ahead} not pushed</span>` : '',
        sync.behind ? `<span class="od-tag" title="Changes on GitHub not here yet">${sync.behind} to pull</span>` : '',
        ...sync.conflictBranches.map((b) => `<span class="od-tag od-tone-bad" title="Kept apart instead of overwriting; ask your agent which to keep">${escapeHtml(b)}</span>`),
      ].join('')
    : '';
  return `<div class="od-library-head"><span class="od-eyebrow">Library</span><strong>${escapeHtml(library.name)}</strong><span>${storage}</span>${chips}</div>`;
}

function sideLists(libraries: LibraryListItem[], recent: RecentItem[]): string {
  const others = libraries.filter((l) => !l.current);
  const recentHtml = recent.length
    ? `<h2 class="od-subhead">Recent</h2><ul class="od-side-list">${recent
        .map((r) =>
          r.entryPath
            ? `<li><a href="${entryHref(r.entryPath)}">${escapeHtml(r.title)}</a><span class="od-side-note">${escapeHtml(r.libraryName)}${r.updatedAt ? ` · ${escapeHtml(relativeTime(Date.parse(r.updatedAt)))}` : ''}</span></li>`
            : `<li><span>${escapeHtml(r.title)}</span><span class="od-side-note" title="${escapeHtml(r.location)}">${escapeHtml(r.libraryName)} · open it from that folder, or ask your agent</span></li>`,
        )
        .join('')}</ul>`
    : '';
  const othersHtml = others.length
    ? `<h2 class="od-subhead">Your other libraries</h2><ul class="od-side-list">${others
        .map(
          (l) =>
            `<li><span>${escapeHtml(l.name)}${l.isDefault ? ' · default' : ''}</span><span class="od-side-note" title="${escapeHtml(l.path)}">${l.found ? `${l.designs !== undefined ? `${l.designs} design${l.designs === 1 ? '' : 's'} · ` : ''}${escapeHtml(shortPlace(l.path))}` : 'Folder not found'}</span></li>`,
        )
        .join('')}</ul>`
    : '';
  return recentHtml + othersHtml;
}

/** A library's own product and group, then the usual groups inside. */
function renderLibraryGroups(groups: IndexGroup[], platforms: Map<string, string>): string {
  const productOf = (g: IndexGroup): string => g.entries.find((e) => e.libraryProduct)?.libraryProduct ?? '';
  if (!groups.some((g) => productOf(g))) return renderGroups(groups, platforms);
  const products = new Map<string, IndexGroup[]>();
  for (const g of groups) (products.get(productOf(g)) ?? products.set(productOf(g), []).get(productOf(g))!).push(g);
  return [...products]
    .map(([product, list]) => {
      if (!product) return `<h2 class="od-subhead">Other designs</h2>${renderGroups(list, platforms)}`;
      const byGroup = new Map<string, IndexGroup[]>();
      for (const g of list) {
        const key = g.entries.find((e) => e.libraryGroup)?.libraryGroup ?? '';
        (byGroup.get(key) ?? byGroup.set(key, []).get(key)!).push(g);
      }
      return `<h2 class="od-subhead od-product-head">${escapeHtml(product)}</h2>${[...byGroup]
        .map(([group, inner]) => `${group ? `<div class="od-eyebrow">${escapeHtml(group)}</div>` : ''}${renderGroups(inner, platforms)}`)
        .join('')}`;
    })
    .join('');
}

function card(entry: IndexEntry, position?: number): string {
  const status = checkStatus(entry.check);
  const tagList = [
    entry.origin ? `<span class="od-tag" title="Copied from ${escapeHtml(entry.origin)}">from ${escapeHtml(shortPlace(entry.origin))}</span>` : '',
    (entry.versionCount ?? 0) > 1 ? `<span class="od-tag" title="Saved versions">${entry.versionCount} versions</span>` : '',
  ].filter(Boolean);
  const tags = tagList.length ? `<span class="od-card-tags">${tagList.join('')}</span>` : '';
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
      ${tags}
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
  let library: LibraryHeader | null | undefined;
  try {
    let base: string | undefined;
    ({ groups, library, designBase: base } = await options.fetchIndex());
    designBase = base ?? '';
  } catch {
    noteEl.textContent = 'The preview has stopped, so the list can’t be loaded. Ask your agent to open the preview again.';
    noteEl.classList.add('od-index-stopped');
    return;
  }
  const total = groups.reduce((n, g) => n + g.entries.length, 0);
  main.querySelector('.od-index-intro')!.insertAdjacentHTML('beforeend', libraryHeaderHtml(library));
  main.querySelector<HTMLButtonElement>('[data-setup-library]')?.addEventListener('click', async () =>
    options.toast((await options.copy('Set up a library here')) ? 'Copied “Set up a library here”. Paste it into your agent.' : 'Ask your agent: “Set up a library here”.'),
  );
  const side = document.createElement('div');
  side.className = 'od-library-side';
  void Promise.all([options.fetchLibraries?.().catch(() => undefined), options.fetchRecent?.().catch(() => undefined)]).then(([libs, recent]) => {
    side.innerHTML = sideLists(libs?.libraries ?? [], recent?.recent ?? []);
  });
  if (total === 0) {
    main.appendChild(side);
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
  main.appendChild(side);

  const draw = (): void => {
    const shown = filterGroups(groups, query, kind);
    list.innerHTML = shown.length ? renderLibraryGroups(shown, platforms) : '<p class="od-index-none">No designs match.</p>';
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
    fitLiveThumbs(list);
  };
  draw();
  window.addEventListener('resize', () => fitLiveThumbs(list));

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
