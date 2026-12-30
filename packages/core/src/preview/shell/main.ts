/// <reference lib="dom" />
// The browser preview shell (openspec add-browser-preview,
// improve-preview-navigation, improve-preview-stage): the grouped index, and
// for one design a viewer with a screen switcher, the flow overview, the Web /
// App toggle, View and Comment modes, the comments list, live reload, Send to
// agent, the Checks panel, and a stage that fits device frames to the window.
// Talks to the design through the preview bridge (postMessage, as the VS Code
// preview does) and to the preview server over fetch and an EventSource.
// Bundled by the MCP server and the CLI as shell.js.
import { bookAnchorLabel, bookCommentsMessage, isBookComment } from '../../photobook/bookVerbs';
import { isMenuComment, menuAnchorLabel, menuCommentsMessage } from '../../menu/menuComments';
import { boardAnchorLabel, boardCommentsMessage, isBoardComment } from '../../board/boardComments';
import type { BookPickerData } from '../../photobook/picker';
import type { ArtifactComment } from '../../workspace/artifactCommentTypes';
import type { CheckRun } from '../../export/checkHistory';
import { critiqueSummary, type CritiqueRecord } from '../../workspace/critiqueTypes';
import { createCommentController } from '../commentController';
import { steerCommentMessage } from '../../generation/steeringVerbs';
import { icon } from '../dom/icons';
import { escapeHtml, highlightBox, hostRectOf, selectionGuides } from '../overlays';
import { DEVICE_CONTENT_SIZES, fitScale, mountDeviceShell, scaleDeviceShell, type DeviceSpec } from '../deviceShell';
import { mountView } from '../views/mountView';
import { Presenter, type PresentCommand, type RemoteLinks } from '../present/presenter';
import { renderPresenterWindow } from '../present/presenterWindow';
import { availableViews, defaultView } from '../views/registry';
import { buildScene } from '../views/scenes';
import type { DesignFacts } from '../views/types';
import type { BoardReply } from '../board/protocol';
import { BRIDGE_TAG, isBridgeMessage, type BridgeRect, type ElementSnapshot, type FromBridge, type ToBridge, type Untagged } from '../protocol';
import type { GroupView } from '../server/designIndex';
import { checksButtonLabel, deviceLabel, isTypingTarget, relativeTime } from './format';
import { entryHref, renderIndexPage } from './indexPage';
import { renderOverview } from './overview';

type Mode = 'view' | 'comment';
type CropSupport = 'window' | 'rerender' | 'none';

const root = document.getElementById('root')!;
const config = JSON.parse(root.dataset.odConfig ?? '{}') as { entryPath: string | null; designOrigin: string };

// Dark tokens follow the system (theme.ts reads `od-dark`).
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
const applyScheme = (): void => {
  document.body.classList.toggle('od-dark', darkQuery.matches);
};
applyScheme();
darkQuery.addEventListener('change', applyScheme);

async function api<T>(route: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(route, {
    method: init?.method ?? 'GET',
    headers: init?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data;
}

// Per-profile settings; storage can be blocked, so every access is guarded.
const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* not remembered */
    }
  },
};

const toastEl = document.createElement('div');
toastEl.className = 'od-toast';
toastEl.hidden = true;
toastEl.setAttribute('role', 'status');
document.body.appendChild(toastEl);
let toastTimer = 0;
function toast(text: string): void {
  toastEl.textContent = text;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.hidden = true;
  }, 4000);
}

// Changes a screen reader should hear without moving focus.
const announcer = document.createElement('div');
announcer.className = 'od-sr-only';
announcer.setAttribute('aria-live', 'polite');
document.body.appendChild(announcer);
function announce(text: string): void {
  announcer.textContent = '';
  requestAnimationFrame(() => {
    announcer.textContent = text;
  });
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Some side browsers (ChatGPT's among them) refuse the async clipboard but still allow
    // execCommand('copy') from a click (openspec add-comments-on-every-route).
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}

// ── No entry: the index ───────────────────────────────────────────────────
function showIndex(note?: string): Promise<void> {
  return renderIndexPage({ root, note, fetchIndex: () => api('api/artifacts'), fetchLibraries: () => api('api/libraries'), fetchRecent: () => api('api/recent'), copy: copyText, toast });
}

// ── Stage sizes (openspec improve-preview-stage) ──────────────────────────
type Zoom = 'fit' | '50' | '75' | '100';
const ZOOMS: Array<{ value: Zoom; label: string }> = [
  { value: 'fit', label: 'Fit' },
  { value: '50', label: '50%' },
  { value: '75', label: '75%' },
  { value: '100', label: '100%' },
];
type Size = 'full' | 'desktop' | 'tablet' | 'phone';
const SIZES: Array<{ value: Size; label: string }> = [
  { value: 'full', label: 'Full width' },
  { value: 'desktop', label: 'Desktop 1440' },
  { value: 'tablet', label: 'Tablet 768' },
  { value: 'phone', label: 'Phone 390' },
];
function sizeBox(size: Size, landscape: boolean): { width: number; height: number } | undefined {
  if (size === 'desktop') return { width: 1440, height: 900 };
  if (size === 'phone') return DEVICE_CONTENT_SIZES.iphone;
  if (size === 'tablet') return DEVICE_CONTENT_SIZES[landscape ? 'tablet-landscape' : 'tablet-portrait'];
  return undefined;
}
const SHORTCUTS: Array<[string, string]> = [
  ['V', 'View'],
  ['C', 'Comment'],
  ['[  ]', 'Previous and next screen or spread'],
  ['O', 'Overview and back'],
  ['Esc', 'Close a panel'],
  ['?', 'These shortcuts'],
];

// ── The preview ───────────────────────────────────────────────────────────
async function startPreview(entryPath: string): Promise<void> {
  let state: { title: string; designId?: string; designUrl: string; designBase?: string; comments: ArtifactComment[]; cropSupport: CropSupport; facts?: DesignFacts; rehearsed?: number[] };
  let view: GroupView | undefined;
  try {
    [state, view] = await Promise.all([
      api<typeof state>(`api/state?entry=${encodeURIComponent(entryPath)}`),
      api<{ view?: GroupView }>(`api/group?entry=${encodeURIComponent(entryPath)}`)
        .then((r) => r.view)
        .catch(() => undefined),
    ]);
  } catch (err) {
    await showIndex(err instanceof Error ? err.message : String(err));
    return;
  }
  const params = new URLSearchParams(location.search);
  // The presenter window (openspec add-presenter-mode): notes, timers and controls for a deck shown in the other window.
  if (params.get('present') === 'presenter') {
    renderPresenterWindow({ root, title: state.title, designUrl: state.designUrl, designOrigin: config.designOrigin, channel: `od-present:${entryPath}` });
    return;
  }
  const overviewMode = params.get('view') === 'overview' && !!view?.overview;
  const query = `entry=${encodeURIComponent(entryPath)}`;
  const members = view?.members ?? [];
  const current = members[view?.index ?? -1];
  const grouped = !!view && view.group.type !== 'single';
  const screenName = current?.displayTitle ?? state.title;
  document.title = `${grouped ? `${view!.group.name} · ` : ''}${screenName} · Feima Design`;

  const platformToggle = view?.counterpart
    ? `<div class="od-segmented od-platforms" role="group" aria-label="Platform">${(['web', 'app'] as const)
        .map((p) => {
          const active = p === current?.platform;
          return `<button type="button" class="od-seg-btn${active ? ' active' : ''}" aria-pressed="${active}" data-platform="${p}" title="${p === 'web' ? 'Web' : 'App'} version">${icon(p === 'web' ? 'monitor' : 'phone')}<span class="od-label">${p === 'web' ? 'Web' : 'App'}</span></button>`;
        })
        .join('')}</div>`
    : '';
  const switcher =
    members.length > 1
      ? `<div class="od-switcher" role="group" aria-label="Screens">
        <button type="button" class="od-icon-btn" id="od-prev" title="Previous screen ([)" aria-label="Previous screen"${view!.index <= 0 ? ' disabled' : ''}>${icon('chevronLeft')}</button>
        <button type="button" class="od-btn od-switcher-pos" id="od-screens-toggle" aria-haspopup="true" aria-expanded="false" title="All screens in this ${view!.group.type === 'exploration' ? 'exploration' : 'flow'}">${view!.index + 1} of ${members.length}${icon('chevronDown', 12)}</button>
        <button type="button" class="od-icon-btn" id="od-next" title="Next screen (])" aria-label="Next screen"${view!.index >= members.length - 1 ? ' disabled' : ''}>${icon('chevronRight')}</button>
      </div>`
      : '';
  const layoutToggle = view?.overview
    ? `<div class="od-segmented" role="group" aria-label="Layout">
        <button type="button" class="od-seg-btn${overviewMode ? '' : ' active'}" aria-pressed="${!overviewMode}" data-layout="screen" title="One screen (O)">${icon('eye')}<span class="od-label">Screen</span></button>
        <button type="button" class="od-seg-btn${overviewMode ? ' active' : ''}" aria-pressed="${overviewMode}" data-layout="overview" title="Every screen and how they link (O)">${icon('grid')}<span class="od-label">Overview</span></button>
      </div>`
    : '';
  const titleHtml = `<h1 class="od-title">${grouped ? `<span class="od-title-group">${escapeHtml(view!.group.name)}</span><span class="od-title-sep" aria-hidden="true">/</span>` : ''}<span class="od-title-screen">${escapeHtml(overviewMode ? 'Overview' : screenName)}</span></h1>`;

  root.innerHTML = `
  <div class="od-shell">
  <div class="od-toolbar" role="toolbar" aria-label="Preview">
    <a class="od-btn od-back" href="./" title="All designs">${icon('chevronLeft')}<span class="od-label">All designs</span></a>
    ${titleHtml}
    ${platformToggle}
    ${overviewMode ? '' : switcher}
    <div class="od-switcher" id="od-book" role="group" aria-label="Spreads" hidden>
      <button type="button" class="od-icon-btn" id="od-book-prev" title="Previous spread ([)" aria-label="Previous spread">${icon('chevronLeft')}</button>
      <span class="od-switcher-pos" id="od-book-label" aria-live="polite"></span>
      <button type="button" class="od-icon-btn" id="od-book-next" title="Next spread (])" aria-label="Next spread">${icon('chevronRight')}</button>
      <button type="button" class="od-btn" id="od-book-overview" aria-pressed="false" title="Every spread (O)">${icon('grid')}<span class="od-label">Overview</span></button>
      <button type="button" class="od-btn" id="od-book-play" aria-pressed="false" title="Flip through the book"><span class="od-label">Play</span></button>
    </div>
    ${layoutToggle}
    <span class="od-toolbar-spacer"></span>
    <span id="od-live" class="od-live off" title="The preview reloads when your agent changes the design"><span id="od-live-text">Connecting…</span></span>
    <button type="button" id="od-live-reload" class="od-btn" hidden>${icon('refresh')}<span class="od-label">Reload</span></button>
    ${
      overviewMode
        ? ''
        : `<div class="od-stage-controls">
      <span id="od-device-name" class="od-device-name" hidden></span>
      <select id="od-view" class="od-select" aria-label="View" title="How the design is shown: a frame for its kind, or a mockup. The design itself never changes." hidden></select>
      <button type="button" id="od-guides" class="od-btn" aria-pressed="false" title="Trim, bleed, safe area and folds" hidden><span class="od-label">Guides</span></button>
      <button type="button" id="od-present" class="od-btn" title="Present this deck full screen (P)" hidden>${icon('monitor')}<span class="od-label">Present</span></button>
      <select id="od-size" class="od-select" aria-label="Page width" title="Page width" hidden>${SIZES.map((s) => `<option value="${s.value}">${s.label}</option>`).join('')}</select>
      <button type="button" id="od-rotate" class="od-icon-btn" title="Rotate" aria-label="Rotate" hidden>${icon('rotate')}</button>
      <select id="od-zoom" class="od-select" aria-label="Zoom" title="Zoom" hidden>${ZOOMS.map((z) => `<option value="${z.value}">${z.label}</option>`).join('')}</select>
    </div>
    <div class="od-segmented" role="radiogroup" aria-label="Mode">
      <button data-mode="view" class="od-seg-btn active" role="radio" aria-checked="true" title="View (V)">${icon('eye')}<span class="od-label">View</span></button>
      <button data-mode="comment" class="od-seg-btn" role="radio" aria-checked="false" tabindex="-1" title="Comment on elements (C)">${icon('comment')}<span class="od-label">Comment</span><span id="od-comment-count" class="od-count" hidden></span></button>
    </div>
    <button type="button" id="od-comments-toggle" class="od-btn" aria-pressed="false" title="All open comments" hidden>${icon('comment')}<span class="od-label">Comments</span></button>
    <button type="button" id="od-history-toggle" class="od-btn" title="Earlier versions of this design" aria-pressed="false" hidden>${icon('layers')}<span class="od-label">History</span></button>
    <button id="od-checks-toggle" class="od-btn" title="Check results and screenshots, before and after" aria-pressed="false">${icon('check')}<span class="od-label" id="od-checks-label">Checks</span><span id="od-checks-dot" class="od-dot" hidden></span></button>
    <button id="od-send-comments" class="od-btn od-btn-primary" title="Copy an instruction for your agent to apply the open comments" hidden>${icon('send')}<span class="od-label">Send to agent</span><span id="od-send-count" class="od-count"></span></button>`
    }
    <button type="button" id="od-help" class="od-icon-btn" title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">?</button>
  </div>
  <div class="od-body">
  <div class="od-stage${overviewMode ? ' od-stage-overview' : ''}" id="od-stage">
    ${
      overviewMode
        ? ''
        : `<div id="od-errors" class="od-errors" role="status" hidden>
      <div class="od-errors-text"><strong>This design has errors</strong><span id="od-errors-list"></span></div>
      <button id="od-errors-close" class="od-panel-close" aria-label="Dismiss">×</button>
    </div>
    <iframe id="od-preview" class="od-preview" title="Design: ${escapeHtml(screenName)}"></iframe>
    <div id="od-pins" class="od-pins"></div>`
    }
  </div>
  <div id="od-panel" class="od-panel" hidden></div>
  <div id="od-checks" class="od-panel od-checks" role="dialog" aria-label="Checks" hidden></div>
  <div id="od-comments" class="od-panel od-comments" role="dialog" aria-label="Comments" hidden></div>
  <div id="od-history" class="od-panel od-history" role="dialog" aria-label="History" hidden></div>
  <div id="od-screens" class="od-popover od-screens" hidden></div>
  <div id="od-shortcuts" class="od-panel od-shortcuts" role="dialog" aria-label="Keyboard shortcuts" hidden></div>
  </div>
  </div>`;

  const stage = document.getElementById('od-stage')!;
  const panel = document.getElementById('od-panel')!;
  const checksPanel = document.getElementById('od-checks')!;
  const commentsPanel = document.getElementById('od-comments')!;
  const screensPopover = document.getElementById('od-screens')!;
  const shortcutsPanel = document.getElementById('od-shortcuts')!;
  const live = document.getElementById('od-live')!;
  const liveText = document.getElementById('od-live-text')!;
  const liveReload = document.getElementById('od-live-reload') as HTMLButtonElement;

  // ── Navigation shared by both layouts ──
  const go = (target: string, extra = ''): void => {
    location.href = entryHref(target, extra);
  };
  const toggleLayout = (): void => {
    if (!view?.overview) return;
    go(entryPath, overviewMode ? '' : '&view=overview');
  };
  document.querySelectorAll<HTMLButtonElement>('[data-layout]').forEach((b) =>
    b.addEventListener('click', () => {
      if ((b.dataset.layout === 'overview') !== overviewMode) toggleLayout();
    }),
  );
  document.querySelectorAll<HTMLButtonElement>('[data-platform]').forEach((b) =>
    b.addEventListener('click', () => {
      const c = view?.counterpart;
      if (!c || b.dataset.platform !== c.platform) return;
      go(c.entryPath, `${overviewMode ? '&view=overview' : ''}${c.matched ? '' : '&nomatch=1'}`);
    }),
  );
  if (params.get('nomatch') && current) {
    toast(`This screen has no ${current.platform === 'app' ? 'App' : 'Web'} version yet, so the first ${current.platform === 'app' ? 'App' : 'Web'} screen is open.`);
  }

  // Panels close with Escape, newest first, and focus goes back to what opened them.
  const openers = new Map<HTMLElement, HTMLElement | null>();
  const openPanel = (el: HTMLElement, opener: Element | null): void => {
    el.hidden = false;
    openers.set(el, opener instanceof HTMLElement ? opener : null);
  };
  const closePanelEl = (el: HTMLElement): void => {
    el.hidden = true;
    const opener = openers.get(el);
    openers.delete(el);
    if (opener && document.body.contains(opener)) opener.focus();
  };

  const helpBtn = document.getElementById('od-help') as HTMLButtonElement;
  const toggleShortcuts = (open = shortcutsPanel.hidden): void => {
    if (!open) return closePanelEl(shortcutsPanel);
    shortcutsPanel.innerHTML = `<div class="od-panel-header"><span class="od-panel-header-title">Keyboard shortcuts</span><button class="od-panel-close" data-close aria-label="Close">×</button></div>
      <div class="od-panel-body"><dl class="od-keys">${SHORTCUTS.map(([k, what]) => `<dt>${k
        .split(/\s+/)
        .map((x) => `<kbd>${escapeHtml(x)}</kbd>`)
        .join(' ')}</dt><dd>${escapeHtml(what)}</dd>`).join('')}</dl></div>`;
    shortcutsPanel.querySelector('[data-close]')!.addEventListener('click', () => toggleShortcuts(false));
    openPanel(shortcutsPanel, helpBtn);
    shortcutsPanel.querySelector<HTMLElement>('[data-close]')!.focus();
  };
  helpBtn.addEventListener('click', () => toggleShortcuts());

  // ── Overview layout ──
  if (overviewMode) {
    const redraw = renderOverview(stage, view!, {
      designBase: state.designBase ?? '',
      current: entryPath,
      href: (p) => entryHref(p),
    });
    window.addEventListener('resize', () => requestAnimationFrame(redraw));
    stage.addEventListener('load', () => requestAnimationFrame(redraw), true);
    live.hidden = true;
    document.addEventListener('keydown', (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isTypingTarget(document.activeElement)) return;
      if (event.key === 'Escape' && !shortcutsPanel.hidden) toggleShortcuts(false);
      else if (event.key === 'o' || event.key === 'O') toggleLayout();
      else if (event.key === '?') toggleShortcuts();
    });
    return;
  }

  const iframe = document.getElementById('od-preview') as HTMLIFrameElement;
  const pinsLayer = document.getElementById('od-pins')!;
  const checksToggle = document.getElementById('od-checks-toggle') as HTMLButtonElement;
  const checksLabel = document.getElementById('od-checks-label')!;
  const checksDot = document.getElementById('od-checks-dot')!;
  const sendBtn = document.getElementById('od-send-comments') as HTMLButtonElement;
  const sendCount = document.getElementById('od-send-count')!;
  const commentCount = document.getElementById('od-comment-count')!;
  const commentsToggle = document.getElementById('od-comments-toggle') as HTMLButtonElement;
  const sizeSelect = document.getElementById('od-size') as HTMLSelectElement;
  const zoomSelect = document.getElementById('od-zoom') as HTMLSelectElement;
  const rotateBtn = document.getElementById('od-rotate') as HTMLButtonElement;
  const deviceName = document.getElementById('od-device-name')!;
  const viewSelect = document.getElementById('od-view') as HTMLSelectElement;
  const guidesBtn = document.getElementById('od-guides') as HTMLButtonElement;

  // ── Screen switcher ──
  const screensToggle = document.getElementById('od-screens-toggle') as HTMLButtonElement | null;
  // A photo book's spread view (openspec add-photo-book-mode): the book runs it; the toolbar mirrors and drives it.
  let bookBadgesDue = true;
  let bookState: { index: number; total: number; label: string; chapter: string; playing: boolean; overview: boolean } | undefined;
  const bookBar = document.getElementById('od-book') as HTMLElement;
  let bookRestore: number | undefined;
  const toBook = (message: Record<string, unknown>): void => {
    iframe.contentWindow?.postMessage(message, config.designOrigin);
  };
  const renderBook = (): void => {
    if (!bookState) return;
    bookBar.hidden = false;
    (document.getElementById('od-book-label') as HTMLElement).textContent = bookState.chapter ? `${bookState.label} · ${bookState.chapter}` : bookState.label;
    (document.getElementById('od-book-prev') as HTMLButtonElement).disabled = bookState.index <= 0;
    (document.getElementById('od-book-next') as HTMLButtonElement).disabled = bookState.index >= bookState.total - 1;
    const play = document.getElementById('od-book-play') as HTMLButtonElement;
    play.setAttribute('aria-pressed', String(bookState.playing));
    play.querySelector('.od-label')!.textContent = bookState.playing ? 'Pause' : 'Play';
    document.getElementById('od-book-overview')!.setAttribute('aria-pressed', String(bookState.overview));
  };
  document.getElementById('od-book-prev')!.addEventListener('click', () => toBook({ odBook: 'prev' }));
  document.getElementById('od-book-next')!.addEventListener('click', () => toBook({ odBook: 'next' }));
  document.getElementById('od-book-play')!.addEventListener('click', () => toBook({ odBook: 'play' }));
  document.getElementById('od-book-overview')!.addEventListener('click', () => toBook({ odBook: 'overview' }));

  const step = (delta: number): void => {
    if (!view) return;
    const target = members[view.index + delta];
    if (target) go(target.entryPath);
  };
  document.getElementById('od-prev')?.addEventListener('click', () => step(-1));
  document.getElementById('od-next')?.addEventListener('click', () => step(1));
  const toggleScreens = (open = screensPopover.hidden): void => {
    if (!screensToggle) return;
    screensToggle.setAttribute('aria-expanded', String(open));
    if (!open) return closePanelEl(screensPopover);
    screensPopover.innerHTML = `<ol class="od-screens-list">${members
      .map(
        (m, i) =>
          `<li><a href="${entryHref(m.entryPath)}"${i === view!.index ? ' aria-current="page"' : ''}><span class="od-card-pos">${i + 1}</span><span>${escapeHtml(m.displayTitle)}</span>${m.openComments ? `<span class="od-chip-count">${icon('comment', 12)}${m.openComments}</span>` : ''}</a></li>`,
      )
      .join('')}</ol>`;
    const box = screensToggle.getBoundingClientRect();
    screensPopover.style.left = `${Math.max(8, Math.min(box.left, window.innerWidth - 300))}px`;
    screensPopover.style.top = `${box.bottom + 6}px`;
    openPanel(screensPopover, screensToggle);
    (screensPopover.querySelector<HTMLElement>('[aria-current]') ?? screensPopover.querySelector<HTMLElement>('a'))?.focus();
  };
  screensToggle?.addEventListener('click', () => toggleScreens());
  document.addEventListener('click', (event) => {
    if (!screensPopover.hidden && !screensPopover.contains(event.target as Node) && event.target !== screensToggle && !screensToggle?.contains(event.target as Node)) toggleScreens(false);
  });

  let mode: Mode = 'view';
  let hoverRect: BridgeRect | null = null;
  let selection: ElementSnapshot | null = null;
  let selectionRect: BridgeRect | null = null;
  let pinRects: { commentId: string; rect: BridgeRect | null; hidden?: boolean }[] = [];
  let bridgeReady = false;
  let iframeLoaded = false;
  // Hidden while a crop is taken, so the screenshot shows the design only.
  let capturing = false;
  // The page's scroll position, restored after a live reload.
  let pageScroll = { x: 0, y: 0 };
  let restoreScroll: { x: number; y: number } | undefined;
  // A pin to flash once its rect arrives (after Show in the comments list).
  let flashId: string | undefined;

  let boardActive = false;
  const toBridge = (message: Untagged<ToBridge>): void => {
    iframe.contentWindow?.postMessage({ od: BRIDGE_TAG, ...message }, config.designOrigin);
  };

  const closePanel = (): void => {
    panel.hidden = true;
    selection = null;
    selectionRect = null;
    toBridge({ type: 'clear-selection' });
    renderOverlays();
  };

  const unresolved = (): ArtifactComment[] => comments.all().filter((c) => c.status === 'open' || c.status === 'sent');
  const updateSend = (): void => {
    const open = comments.open().length;
    sendBtn.hidden = mode !== 'comment' && open === 0;
    sendBtn.disabled = open === 0;
    sendCount.textContent = open ? String(open) : '';
    const n = unresolved().length;
    commentCount.hidden = n === 0;
    commentCount.textContent = n ? String(n) : '';
    commentCount.setAttribute('aria-label', `${n} open comment${n === 1 ? '' : 's'}`);
    commentsToggle.hidden = n === 0;
    if (!commentsPanel.hidden) renderCommentsList();
  };

  const comments = createCommentController({
    panel,
    iframe,
    host: 'browser',
    pinDetails: true,
    persist: (changed, deletedIds) => {
      api<{ comments: ArtifactComment[] }>(`api/comments?${query}`, { method: 'POST', body: { changed, deletedIds } }).catch((err) => toast(`Couldn't save the comment: ${err instanceof Error ? err.message : String(err)}`));
    },
    closePanel,
    onListChanged: () => {
      updateSend();
      toBridge({ type: 'set-comments', comments: comments.forBridge() });
      // A photo book's strip shows a badge on each spread with open comments.
      if (bookState) toBook({ odBook: 'badges', anchors: unresolved().filter((c) => c.book).map((c) => c.book) });
      renderOverlays();
    },
    // Photo books: the pickers' photos, layouts and chapters (openspec add-photo-book-steering).
    bookData: () => api<{ data: BookPickerData | null }>(`api/photobook?entry=${encodeURIComponent(entryPath)}`).then((r) => r.data ?? undefined),
    bookAssetUrl: (src) => new URL(src, state.designUrl).href,
    onAdded: (comment, target) => {
      announce('Comment saved.');
      void captureCrop(comment, target);
    },
    // A verb button copies the steering-edit request for the agent (openspec add-steering-edits).
    sendVerb: (comment) => {
      comments.patch(comment.id, { status: 'sent' });
      void copyForAgent(steerCommentMessage(entryPath, comment));
    },
  });

  function renderOverlays(): void {
    pinsLayer.innerHTML = '';
    if (mode === 'view' || capturing) return;
    if (hoverRect) pinsLayer.appendChild(highlightBox(hostRectOf(iframe, hoverRect), 'od-hover-box'));
    if (selection && selectionRect) {
      const rect = hostRectOf(iframe, selectionRect);
      selectionGuides(iframe, rect).forEach((line) => pinsLayer.appendChild(line));
      pinsLayer.appendChild(highlightBox(rect, 'od-select-box'));
    }
    comments.pins(pinRects).forEach((pin) => {
      if (flashId && pin.dataset.commentId === flashId) pin.classList.add('od-pin-flash');
      pinsLayer.appendChild(pin);
    });
  }

  const nextFrame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));

  async function captureCrop(comment: ArtifactComment, target: ElementSnapshot): Promise<void> {
    if (state.cropSupport === 'none') return;
    capturing = true;
    renderOverlays();
    await nextFrame();
    await nextFrame();
    // Both rects are as drawn, so a scaled device frame crops what the user sees.
    const stageRect = iframe.getBoundingClientRect();
    const element = hostRectOf(iframe, target.rect);
    try {
      const result = await api<{ comment?: ArtifactComment; reason?: string }>(`api/crop?${query}`, {
        method: 'POST',
        body: {
          commentId: comment.id,
          element: { x: element.left, y: element.top, width: element.width, height: element.height },
          stage: { x: stageRect.left, y: stageRect.top, width: stageRect.width, height: stageRect.height },
          docRect: { x: target.docRect.left, y: target.docRect.top, width: target.docRect.width, height: target.docRect.height },
          viewport: target.viewport,
        },
      });
      if (result.comment) comments.upsertLocal(result.comment);
      else if (result.reason) toast(result.reason);
    } catch (err) {
      toast(`The comment was saved without a screenshot: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      capturing = false;
      renderOverlays();
    }
  }

  function showBridgeUnavailable(): void {
    panel.hidden = false;
    panel.innerHTML = `
    <div class="od-panel-header">
      <span class="od-panel-header-title">Comment unavailable</span>
      <button id="od-bridge-close" class="od-panel-close" aria-label="Close">×</button>
    </div>
    <div class="od-panel-body"><p>This design's page didn't start the preview helper that Comment relies on, usually because one of its own scripts failed first. Check the error banner, or ask your agent to fix the page.</p></div>`;
    document.getElementById('od-bridge-close')!.addEventListener('click', () => {
      panel.hidden = true;
    });
  }

  // The first time someone comments, say what happens to comments.
  function firstTimeHint(): void {
    if (store.get('od-comment-hint')) return;
    store.set('od-comment-hint', '1');
    const hint = document.createElement('div');
    hint.className = 'od-hint';
    hint.setAttribute('role', 'note');
    hint.innerHTML = `<p><strong>Click any part of the design to comment on it.</strong> Comments stay with this design. When you're ready, press Send to agent and paste the request into your chat.</p><button type="button" class="od-btn">Got it</button>`;
    hint.querySelector('button')!.addEventListener('click', () => hint.remove());
    stage.appendChild(hint);
  }

  const modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.od-seg-btn[data-mode]'));
  function setMode(next: Mode): void {
    if (next === 'comment' && state.facts && iframe.parentElement?.classList.contains('od-view-scene')) {
      toast('Comments are off in mockups: switch the View to a frame or Plain to comment.');
      return;
    }
    if (next !== 'view' && iframeLoaded && !bridgeReady) {
      showBridgeUnavailable();
      return;
    }
    const changed = next !== mode;
    mode = next;
    modeButtons.forEach((btn) => {
      const active = btn.dataset.mode === next;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
      btn.tabIndex = active ? 0 : -1;
    });
    panel.hidden = true;
    selection = null;
    selectionRect = null;
    hoverRect = null;
    pinRects = [];
    updateSend();
    toBridge({ type: 'set-mode', mode: next });
    toBridge({ type: 'set-comments', comments: comments.forBridge() });
    renderOverlays();
    if (changed) announce(next === 'comment' ? 'Comment mode. Click part of the design to comment.' : 'View mode.');
    if (next === 'comment') firstTimeHint();
    else stage.querySelector('.od-hint')?.remove();
  }
  modeButtons.forEach((btn, i) => {
    btn.addEventListener('click', () => setMode(btn.dataset.mode as Mode));
    btn.addEventListener('keydown', (event) => {
      const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (!delta) return;
      event.preventDefault();
      const nextBtn = modeButtons[(i + delta + modeButtons.length) % modeButtons.length];
      setMode(nextBtn.dataset.mode as Mode);
      nextBtn.focus();
    });
  });

  // ── Comments list ──
  function renderCommentsList(): void {
    const list = unresolved();
    commentsPanel.innerHTML = `<div class="od-panel-header"><span class="od-panel-header-title">${list.length} open comment${list.length === 1 ? '' : 's'}</span><button class="od-panel-close" data-close aria-label="Close">×</button></div>
      <div class="od-panel-body">${
        list.length
          ? `<ol class="od-comment-list">${list
              .map(
                (c, i) => `<li data-comment="${escapeHtml(c.id)}"><span class="od-pin-mini">${i + 1}</span><div class="od-comment-item">
                <p class="od-comment-note">${escapeHtml(c.note)}</p>
                ${c.book ? `<p class="od-comment-target">${escapeHtml(bookAnchorLabel(c.book))}${detached(c) ? ' · detached: that spread is gone' : ''}</p>` : c.menu ? `<p class="od-comment-target">${escapeHtml(menuAnchorLabel(c.menu))}</p>` : c.board ? `<p class="od-comment-target">${escapeHtml(boardAnchorLabel(c.board))}${detached(c) ? ' · detached: that element is gone' : ''}</p>` : c.text ? `<p class="od-comment-target">On “${escapeHtml(c.text.slice(0, 80))}”</p>` : ''}
                <p class="od-comment-meta">${c.status === 'sent' ? 'Sent to agent' : 'Not sent yet'}${c.source === 'claude-artifact' || c.source === 'community' ? ` · from ${escapeHtml(c.author ?? 'a reviewer')}` : ''}</p>
                <div class="od-comment-actions">
                  <button type="button" class="od-btn" data-show>${icon('eye', 12)}<span>Show</span></button>
                  ${c.verb ? `<button type="button" class="od-btn" data-steer>${icon('send', 12)}<span>Send ${escapeHtml(c.verb)}</span></button>` : ''}
                  <button type="button" class="od-btn" data-resolve>${icon('check', 12)}<span>Resolve</span></button>
                </div></div></li>`,
              )
              .join('')}</ol>`
          : '<p class="od-check-empty">No open comments.</p>'
      }</div>`;
    commentsPanel.querySelector('[data-close]')!.addEventListener('click', () => toggleComments(false));
    commentsPanel.querySelectorAll<HTMLLIElement>('li[data-comment]').forEach((li) => {
      const comment = list.find((c) => c.id === li.dataset.comment)!;
      li.querySelector('[data-show]')!.addEventListener('click', () => jumpTo(comment));
      li.querySelector('[data-steer]')?.addEventListener('click', () => {
        comments.patch(comment.id, { status: 'sent' });
        void copyForAgent(steerCommentMessage(entryPath, comment));
      });
      li.querySelector('[data-resolve]')!.addEventListener('click', () => {
        comments.patch(comment.id, { status: 'resolved' });
        announce('Comment resolved.');
      });
    });
  }
  function toggleComments(open = commentsPanel.hidden): void {
    commentsToggle.classList.toggle('active', open);
    commentsToggle.setAttribute('aria-pressed', String(open));
    if (!open) return closePanelEl(commentsPanel);
    if (!checksPanel.hidden) toggleChecks(false);
    renderCommentsList();
    openPanel(commentsPanel, document.activeElement);
    commentsPanel.querySelector<HTMLElement>('[data-show], [data-close]')?.focus();
  }
  commentsToggle.addEventListener('click', () => toggleComments());
  commentCount.addEventListener('click', (event) => {
    // The count on the Comment toggle opens the list once Comment is on.
    if (mode !== 'comment') return;
    event.stopPropagation();
    toggleComments(true);
  });
  /** A book comment whose spread or page the book no longer has. */
  function detached(c: ArtifactComment): boolean {
    const placed = pinRects.find((p) => p.commentId === c.id);
    return Boolean((c.book || c.board) && placed && !placed.rect && !placed.hidden);
  }

  function jumpTo(comment: ArtifactComment): void {
    if (mode !== 'comment') setMode('comment');
    // A photo book shows one spread at a time: turn to the comment's spread first.
    if (comment.book && bookState) toBook({ odBook: 'go', anchor: { spread: comment.book.spread, page: comment.book.page, photo: comment.book.photo } });
    if (comment.rect) toBridge({ type: 'scroll-to', x: 0, y: Math.max(0, comment.rect.y - 120) });
    flashId = comment.id;
    renderOverlays();
    window.setTimeout(() => {
      flashId = undefined;
      renderOverlays();
    }, 1600);
  }

  // ── Errors the page reports (core's PREVIEW_ERROR_REPORTER) ──
  const errorsBanner = document.getElementById('od-errors')!;
  const errorsList = document.getElementById('od-errors-list')!;
  let previewErrors: string[] = [];
  const renderErrors = (): void => {
    errorsBanner.hidden = previewErrors.length === 0;
    errorsList.innerHTML =
      previewErrors
        .slice(0, 3)
        .map((e) => `<code>${escapeHtml(e)}</code>`)
        .join('') + (previewErrors.length > 3 ? `<span>and ${previewErrors.length - 3} more</span>` : '');
  };
  document.getElementById('od-errors-close')!.addEventListener('click', () => {
    errorsBanner.hidden = true;
  });

  // ── Stage: device frames fit the window; pages without a device get a width ──
  let device: DeviceSpec | undefined;
  let deviceTitle = '';
  let zoom: Zoom = (ZOOMS.find((z) => z.value === store.get('od-zoom'))?.value ?? 'fit') as Zoom;
  let size: Size = (SIZES.find((s) => s.value === store.get('od-size'))?.value ?? 'full') as Size;
  let landscape = store.get('od-landscape') === '1';
  zoomSelect.value = zoom;
  sizeSelect.value = size;

  const sizedWrapper = (): HTMLElement | null => (iframe.parentElement?.classList.contains('od-sized') ? iframe.parentElement : null);
  function unwrapSized(): void {
    const wrap = sizedWrapper();
    if (!wrap) return;
    wrap.parentElement!.insertBefore(iframe, wrap);
    wrap.remove();
    stage.classList.remove('od-device-stage');
    iframe.style.removeProperty('width');
    iframe.style.removeProperty('height');
  }
  // ── Design views (openspec add-design-views): a frame for the design's kind, guides, or a mockup ──
  const facts = state.facts;
  const viewKey = facts ? `od-view-${facts.channel}` : '';
  const offered = facts ? availableViews(facts) : [];
  let currentView = facts ? (offered.find((v) => v.id === store.get(viewKey))?.id ?? defaultView(facts)) : 'device';
  let guides = store.get('od-guides') === '1';
  if (offered.length > 1) {
    viewSelect.innerHTML = offered.map((v) => `<option value="${escapeHtml(v.id)}">${escapeHtml(v.label)}</option>`).join('');
    viewSelect.value = currentView;
  }
  const isScene = (): boolean => currentView.startsWith('mockup:');
  function applyFrame(): void {
    // Undo any view unless one is wanted: mountView keeps a view that is already up, so the
    // design isn't reloaded each time it says ready. Device shells and sized frames manage themselves.
    const framedView = !!facts && currentView !== 'plain' && currentView !== 'device';
    if (!framedView) mountView(document, iframe, undefined);
    if (framedView) {
      mountDeviceShell(document, iframe, undefined);
      unwrapSized();
      const scene = isScene() ? buildScene(currentView, facts!) : undefined;
      const drawn = mountView(document, iframe, { view: currentView, facts: facts!, guides, ...(scene ? { scene } : {}) });
      if (!drawn) {
        currentView = 'plain';
        viewSelect.value = 'plain';
      }
    }
    if (framedView && currentView !== 'plain') {
      // Comments can't follow a design drawn in perspective: a mockup is for looking only.
      const commentBtn = modeButtons.find((b) => b.dataset.mode === 'comment');
      if (commentBtn) {
        commentBtn.disabled = isScene();
        commentBtn.title = isScene() ? 'Comments are off in mockups: switch the View to a frame or Plain to comment' : 'Comment on elements (C)';
      }
      if (isScene() && mode === 'comment') setMode('view');
    } else if (device && currentView !== 'plain') {
      unwrapSized();
      // A tablet can be turned; the page reflows to the other width.
      const spec = device.device === 'tablet' ? { ...device, orientation: landscape ? ('landscape' as const) : ('portrait' as const) } : device;
      mountDeviceShell(document, iframe, spec, deviceTitle);
    } else {
      mountDeviceShell(document, iframe, undefined);
      const box = device ? DEVICE_CONTENT_SIZES[device.device === 'tablet' ? (landscape ? 'tablet-landscape' : 'tablet-portrait') : device.device] : sizeBox(size, landscape);
      if (!box) unwrapSized();
      else {
        let wrap = sizedWrapper();
        if (!wrap) {
          wrap = document.createElement('div');
          wrap.className = 'od-sized';
          iframe.parentElement!.insertBefore(wrap, iframe);
          wrap.appendChild(iframe);
        }
        iframe.style.width = `${box.width}px`;
        iframe.style.height = `${box.height}px`;
        stage.classList.add('od-device-stage');
      }
    }
    if (!isScene()) {
      const commentBtn = modeButtons.find((b) => b.dataset.mode === 'comment');
      if (commentBtn) {
        commentBtn.disabled = false;
        commentBtn.title = 'Comment on elements (C)';
      }
    }
    const inView = !!facts && currentView !== 'plain' && currentView !== 'device';
    const framed = !!device || size !== 'full' || inView;
    deviceName.hidden = !device || inView;
    deviceName.textContent = device ? (deviceLabel(device.device) ?? '') : '';
    viewSelect.hidden = offered.length <= 1;
    guidesBtn.hidden = !(facts?.print && currentView === 'paper');
    guidesBtn.setAttribute('aria-pressed', String(guides));
    sizeSelect.hidden = !!device || inView;
    rotateBtn.hidden = inView || (device ? device.device !== 'tablet' : size !== 'tablet');
    zoomSelect.hidden = !framed;
    applyZoom();
  }
  viewSelect.addEventListener('change', () => {
    currentView = viewSelect.value;
    if (facts) store.set(viewKey, currentView);
    applyFrame();
  });
  guidesBtn.addEventListener('click', () => {
    guides = !guides;
    store.set('od-guides', guides ? '1' : '0');
    applyFrame();
  });
  // ── Presenting (openspec add-presenter-mode) ──
  const presentBtn = document.getElementById('od-present') as HTMLButtonElement;
  presentBtn.hidden = facts?.channel !== 'deck';
  let roomId: string | undefined;
  let roomEvents: EventSource | undefined;
  let onRemoteCommand: (c: PresentCommand) => void = () => undefined;
  let onRemoteReaction: (emoji: string) => void = () => undefined;
  let lastPush = '';
  const presenter = new Presenter({
    doc: document,
    iframe,
    title: state.title,
    rehearsed: state.rehearsed,
    channel: `od-present:${entryPath}`,
    send: (m) => toBridge(m),
    prepare: () => {
      if (mode !== 'view') setMode('view');
      mountView(document, iframe, undefined);
      mountDeviceShell(document, iframe, undefined);
      unwrapSized();
      scaleDeviceShell(iframe, 1);
    },
    restore: () => applyFrame(),
    openPresenterWindow: () => !!window.open(`?${query}&present=presenter`, 'od-presenter', 'popup,width=1280,height=800'),
    saveRehearsal: async (seconds) => (await api<{ message: string }>(`api/present/rehearsal?${query}`, { method: 'POST', body: { seconds } })).message,
    remote: {
      start: async (input) => {
        const r = await api<RemoteLinks & { id: string }>(`api/present/remote?${query}`, { method: 'POST', body: input });
        roomId = r.id;
        roomEvents = new EventSource(`api/present/events?${query}&id=${encodeURIComponent(r.id)}`);
        roomEvents.onmessage = (e) => {
          const ev = JSON.parse(e.data as string) as { kind: string; command?: PresentCommand; emoji?: string };
          if (ev.kind === 'command' && ev.command) onRemoteCommand(ev.command);
          else if (ev.kind === 'reaction' && ev.emoji) onRemoteReaction(ev.emoji);
        };
        return r;
      },
      push: (st) => {
        const body = JSON.stringify(st);
        if (!roomId || body === lastPush) return;
        lastPush = body;
        void api(`api/present/state?${query}&id=${encodeURIComponent(roomId)}`, { method: 'POST', body: st }).catch(() => undefined);
      },
      stop: () => {
        roomEvents?.close();
        roomEvents = undefined;
        if (roomId) void api(`api/present/stop?${query}&id=${encodeURIComponent(roomId)}`, { method: 'POST', body: {} }).catch(() => undefined);
        roomId = undefined;
        lastPush = '';
      },
      onCommand: (cb) => (onRemoteCommand = cb),
      onReaction: (cb) => (onRemoteReaction = cb),
    },
  });
  function startPresenting(): void {
    presenter.start(0, { presenterWindow: true });
  }
  presentBtn.addEventListener('click', startPresenting);
  function applyZoom(): void {
    // Reset first, so the fit is measured at full size.
    scaleDeviceShell(iframe, 1);
    const scale = zoom === 'fit' ? fitScale(iframe) : Number(zoom) / 100;
    scaleDeviceShell(iframe, scale);
    const fitOption = zoomSelect.querySelector<HTMLOptionElement>('option[value="fit"]');
    if (fitOption) fitOption.textContent = zoom === 'fit' && scale < 0.999 ? `Fit (${Math.round(scale * 100)}%)` : 'Fit';
    renderOverlays();
  }
  zoomSelect.addEventListener('change', () => {
    zoom = zoomSelect.value as Zoom;
    store.set('od-zoom', zoom);
    applyZoom();
  });
  sizeSelect.addEventListener('change', () => {
    size = sizeSelect.value as Size;
    store.set('od-size', size);
    applyFrame();
  });
  rotateBtn.addEventListener('click', () => {
    landscape = !landscape;
    store.set('od-landscape', landscape ? '1' : '0');
    applyFrame();
  });
  let resizeFrame = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => (zoom === 'fit' ? applyZoom() : renderOverlays()));
  });
  stage.addEventListener('scroll', renderOverlays, { passive: true });
  applyFrame();

  // Messages from the page are untrusted: only this iframe's window, from the design origin.
  window.addEventListener('message', (event) => {
    if (event.source !== iframe.contentWindow || event.origin !== config.designOrigin) return;
    if (typeof event.data?.odPreviewError === 'string') {
      const text = event.data.odPreviewError as string;
      if (!previewErrors.includes(text) && previewErrors.length < 20) {
        previewErrors.push(text);
        renderErrors();
      }
      return;
    }
    if (event.data && event.data.odBook === 'state' && typeof event.data.index === 'number' && typeof event.data.total === 'number') {
      const d = event.data as Record<string, unknown>;
      if (bookRestore !== undefined && bookRestore !== d.index) {
        const index = bookRestore;
        bookRestore = undefined;
        toBook({ odBook: 'go', index });
        return;
      }
      bookRestore = undefined;
      bookState = { index: d.index as number, total: d.total as number, label: String(d.label ?? ''), chapter: String(d.chapter ?? ''), playing: d.playing === true, overview: d.overview === true };
      renderBook();
      if (bookBadgesDue) {
        bookBadgesDue = false;
        toBook({ odBook: 'badges', anchors: unresolved().filter((c) => c.book).map((c) => c.book) });
      }
      return;
    }
    if (!isBridgeMessage(event.data)) return;
    const message = event.data as FromBridge;
    switch (message.type) {
      case 'present-info':
      case 'present-key':
        presenter.bridge(message);
        break;
      case 'ready':
        bridgeReady = true;
        if (presenter.active) {
          // The deck changed while presenting: carry on at the same slide.
          toBridge({ type: 'present', action: 'start', index: presenter.state.index });
          break;
        }
        // The device the page declares gets the kit's frame around it (openspec add-platform-shells).
        device = message.device;
        deviceTitle = message.title;
        // A board's canvas follows changes itself (openspec add-board-canvas): no reloads under it.
        boardActive = message.board === true;
        applyFrame();
        toBridge({ type: 'set-mode', mode });
        toBridge({ type: 'set-comments', comments: comments.forBridge() });
        toBook({ odBook: 'hello' });
        if (restoreScroll) {
          toBridge({ type: 'scroll-to', ...restoreScroll });
          restoreScroll = undefined;
        }
        break;
      case 'select':
        if (mode === 'view') break;
        stage.querySelector('.od-hint')?.remove();
        selection = message.element;
        selectionRect = message.element.rect;
        hoverRect = null;
        renderOverlays();
        comments.openInput(selection);
        break;
      case 'rects':
        hoverRect = message.hover;
        selectionRect = selection ? message.selection : null;
        pinRects = Array.isArray(message.pins) ? message.pins : [];
        renderOverlays();
        break;
      case 'scroll':
        if (Number.isFinite(message.x) && Number.isFinite(message.y)) pageScroll = { x: message.x, y: message.y };
        break;
      case 'open-local-link':
        void openLocalLink(String(message.href ?? ''));
        break;
      case 'board-request': {
        const requestId = String(message.requestId);
        api<BoardReply>(`api/board?${query}`, { method: 'POST', body: { request: message.request } })
          .then((reply) => toBridge({ type: 'board-reply', requestId, reply }))
          .catch((err) => toBridge({ type: 'board-reply', requestId, reply: { ok: false, version: 0, errors: [err instanceof Error ? err.message : String(err)] } }));
        break;
      }
    }
  });

  // A relative link in View mode: another registered design opens in the
  // preview; any other workspace file loads in the frame.
  async function openLocalLink(href: string): Promise<void> {
    const target = new URL(href, state.designUrl);
    // Design URLs are /<token>/<workspace path>.
    const prefix = `/${new URL(state.designUrl).pathname.split('/')[1]}/`;
    const rel = decodeURIComponent(target.pathname.slice(prefix.length));
    try {
      await api(`api/state?entry=${encodeURIComponent(rel)}`);
      location.search = `?entry=${encodeURIComponent(rel)}`;
    } catch {
      iframe.src = target.href;
    }
  }

  let version = 0;
  function loadDesign(keepScroll: boolean): void {
    // A reloaded book opens on the spread it showed (add-photo-book-mode).
    bookRestore = keepScroll ? bookState?.index : undefined;
    // The reloaded book's strip needs its comment badges again.
    bookBadgesDue = true;
    bridgeReady = false;
    iframeLoaded = false;
    previewErrors = [];
    renderErrors();
    hoverRect = null;
    selection = null;
    selectionRect = null;
    pinRects = [];
    if (!panel.hidden && panel.querySelector('#od-comment-text')) {
      // Keep an unsaved comment's text visible; its element may be gone after the reload.
    } else panel.hidden = true;
    restoreScroll = keepScroll ? pageScroll : undefined;
    version++;
    iframe.src = `${state.designUrl}?v=${version}`;
    renderOverlays();
  }
  iframe.addEventListener('load', () => {
    iframeLoaded = true;
    toBridge({ type: 'hello' });
    renderOverlays();
  });

  // ── Send to agent ──
  sendBtn.addEventListener('click', async () => {
    const open = comments.open();
    if (open.length === 0) return;
    const instruction = boardActive || open.some(isBoardComment)
      ? boardCommentsMessage(entryPath, open)
      : open.some(isBookComment)
      ? bookCommentsMessage(entryPath, open)
      : open.some(isMenuComment)
        ? menuCommentsMessage(entryPath, open)
        : `Apply my ${open.length === 1 ? 'comment' : `${open.length} comments`} on the Feima Design artifact "${entryPath}": call get_feima_design_artifact for it, address each open comment, then pass their ids as resolvedCommentIds when you re-register it.`;
    comments.markOpenSent();
    await copyForAgent(instruction);
  });

  // The clipboard can't be trusted to reach the agent: a browser in WSL or on a remote
  // display may report success while the host's clipboard stays empty. So the text is
  // always shown too, and the user can simply tell the agent they left comments.
  async function copyForAgent(instruction: string): Promise<void> {
    const copied = await copyText(instruction);
    const opener = document.activeElement;
    panel.innerHTML = `
      <div class="od-panel-header"><span class="od-panel-header-title">${copied ? 'Copied. Paste this into your agent' : 'Paste this into your agent'}</span><button id="od-copy-close" class="od-panel-close" aria-label="Close">×</button></div>
      <div class="od-panel-body"><textarea class="od-textarea od-copy-text" readonly aria-label="Request for your agent">${escapeHtml(instruction)}</textarea>
      <p class="od-copy-hint">Nothing pastes? Copy the text above, or just tell your agent “I left comments on ${escapeHtml(entryPath)}”.</p></div>`;
    openPanel(panel, opener);
    announce(copied ? 'Copied. Paste it into your agent.' : 'Copy the request shown and paste it into your agent.');
    const area = panel.querySelector('textarea')!;
    area.select();
    document.getElementById('od-copy-close')!.addEventListener('click', () => closePanelEl(panel));
  }

  // ── Checks panel ──
  let runs: CheckRun[] = [];
  let critique: CritiqueRecord | undefined;
  let selectedRun: string | undefined;
  function updateChecksButton(): void {
    const label = checksButtonLabel(runs[0]);
    checksLabel.textContent = label.text;
    checksToggle.dataset.tone = label.tone;
  }
  async function loadRuns(): Promise<void> {
    try {
      ({ runs, critique } = await api<{ runs: CheckRun[]; critique?: CritiqueRecord }>(`api/checks?${query}`));
    } catch {
      runs = [];
      critique = undefined;
    }
    updateChecksButton();
    if (!checksPanel.hidden) renderChecks();
  }
  const imageUrl = (run: CheckRun, file: string): string => `api/check-image?${query}&run=${encodeURIComponent(run.id)}&file=${encodeURIComponent(file)}`;
  const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;
  const runLabel = (run: CheckRun): string => `${new Date(run.createdAt).toLocaleString()} · ${plural(run.errors, 'error')}, ${plural(run.warnings, 'warning')}`;
  const severityRank = (s: string): number => (s === 'error' ? 0 : s === 'warning' ? 1 : 2);
  const fixRequest = (run: CheckRun): string => {
    const items = [...run.findings].sort((a, b) => severityRank(a.severity) - severityRank(b.severity)).filter((f) => f.severity !== 'info');
    return `Fix the check findings on the Feima Design artifact "${entryPath}":\n${items.map((f) => `- ${f.severity} [${f.check}] ${f.message}`).join('\n')}\nThen run check_feima_design_artifact again and re-register it.`;
  };
  function renderChecks(): void {
    const latest = runs[0];
    const current = runs.find((r) => r.id === selectedRun) ?? latest;
    const previous = current ? runs[runs.indexOf(current) + 1] : undefined;
    // 1. Counts and the critic's verdict.
    const verdict = latest
      ? `<div class="od-check-verdict od-tone-${latest.errors ? 'bad' : 'good'}"><strong>${latest.errors ? plural(latest.errors, 'error') : 'No errors'}</strong><span>${plural(latest.warnings, 'warning')} · checked ${escapeHtml(relativeTime(Date.parse(latest.createdAt)))}</span></div>`
      : '';
    const critiqueHtml = critique
      ? `<div class="od-panel-section-title">${escapeHtml(critiqueSummary(critique))}</div>${
          critique.findings.length
            ? `<ul class="od-shape-findings">${critique.findings
                .map((f) => `<li class="od-shape-finding">${f.where ? `<b>${escapeHtml(f.where)}</b> ` : ''}${f.problem ? `${escapeHtml(f.problem)}. ` : ''}${escapeHtml(f.fix)}</li>`)
                .join('')}</ul>`
            : ''
        }`
      : '';
    // 2. Findings, errors first, and 3. a request to fix them.
    const findings = current?.findings.length
      ? `<div class="od-panel-section-title">Findings</div><ul class="od-shape-findings">${[...current.findings]
          .sort((a, b) => severityRank(a.severity) - severityRank(b.severity))
          .map((f) => `<li class="od-shape-finding od-sev-${escapeHtml(f.severity)}"><b>${escapeHtml(f.severity)}</b> [${escapeHtml(f.check)}] ${escapeHtml(f.message)}</li>`)
          .join('')}</ul>${current.findings.some((f) => f.severity !== 'info') ? `<button type="button" class="od-btn" id="od-fix-request">${icon('copy')}<span>Copy fix request</span></button>` : ''}`
      : '';
    // 4. Which run, then before and after.
    const body = !current
      ? '<p class="od-check-empty">No checks yet. Your agent runs one after making or changing a design.</p>'
      : `${findings}<div class="od-panel-section-title">Screenshots</div><div class="od-check-runs" role="group" aria-label="Check runs">${runs
          .map(
            (r, i) =>
              `<button class="od-btn od-check-run${r === current ? ' active' : ''}" aria-pressed="${r === current}" data-run="${escapeHtml(r.id)}">${i === 0 ? 'Latest · ' : ''}${escapeHtml(new Date(r.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))} · ${plural(r.errors, 'error')}</button>`,
          )
          .join('')}</div>
        <p class="od-check-summary">After: ${escapeHtml(runLabel(current))}${previous ? `<br>Before: ${escapeHtml(runLabel(previous))}` : '<br>No earlier check to compare with.'}</p>
        ${current.images
          .map((img) => {
            const before = previous?.images.find((p) => p.label === img.label);
            return `<div class="od-check-label">${escapeHtml(img.label)}</div><div class="od-check-pair">
              <figure>${before ? `<img src="${imageUrl(previous!, before.file)}" alt="Before: ${escapeHtml(img.label)}" loading="lazy">` : '<div class="od-check-empty">No earlier image</div>'}<figcaption>Before</figcaption></figure>
              <figure><img src="${imageUrl(current, img.file)}" alt="After: ${escapeHtml(img.label)}" loading="lazy"><figcaption>After</figcaption></figure></div>`;
          })
          .join('')}`;
    checksPanel.innerHTML = `
      <div class="od-panel-header"><span class="od-panel-header-title">Checks</span><button id="od-checks-close" class="od-panel-close" aria-label="Close">×</button></div>
      <div class="od-panel-body">${verdict}${critiqueHtml}${body}</div>`;
    document.getElementById('od-checks-close')!.addEventListener('click', () => toggleChecks(false));
    document.getElementById('od-fix-request')?.addEventListener('click', () => void copyForAgent(fixRequest(current!)));
    checksPanel.querySelectorAll<HTMLButtonElement>('[data-run]').forEach((b) =>
      b.addEventListener('click', () => {
        selectedRun = b.dataset.run;
        renderChecks();
        checksPanel.querySelector<HTMLElement>(`[data-run="${CSS.escape(b.dataset.run!)}"]`)?.focus();
      }),
    );
  }
  function toggleChecks(open = checksPanel.hidden): void {
    checksToggle.classList.toggle('active', open);
    checksToggle.setAttribute('aria-pressed', String(open));
    if (!open) return closePanelEl(checksPanel);
    checksDot.hidden = true;
    panel.hidden = true;
    if (!commentsPanel.hidden) toggleComments(false);
    renderChecks();
    openPanel(checksPanel, checksToggle);
    document.getElementById('od-checks-close')?.focus();
  }
  checksToggle.addEventListener('click', () => toggleChecks());

  // ── History (openspec add-library-preview-views): read-only; restoring goes through the agent ──
  const historyPanel = document.getElementById('od-history');
  const historyToggle = document.getElementById('od-history-toggle') as HTMLButtonElement | null;
  type HistoryVersion = {
    id: string;
    number: number;
    createdAt: string;
    step: string;
    note?: string;
    place?: { host?: string; folder?: string; repo?: string; branch?: string };
    check?: { errors: number; warnings: number };
    changes: { added: string[]; changed: string[]; removed: string[] };
  };
  let versions: HistoryVersion[] = [];
  let comparing: string | undefined;
  const STEP_WORDS: Record<string, string> = { register: 'Saved', check: 'Checked', export: 'Exported', restore: 'Restored', import: 'Brought in', publish: 'Published' };
  const versionLine = (v: HistoryVersion): string => {
    const files = v.changes.added.length + v.changes.changed.length + v.changes.removed.length;
    const check = v.check ? (v.check.errors ? `${v.check.errors} error${v.check.errors === 1 ? '' : 's'}` : v.check.warnings ? `${v.check.warnings} warning${v.check.warnings === 1 ? '' : 's'}` : 'check passed') : '';
    const where = [v.place?.host, v.place?.repo ? `${v.place.repo}${v.place.branch ? `@${v.place.branch}` : ''}` : v.place?.folder].filter(Boolean).join(' · ');
    return [`${STEP_WORDS[v.step] ?? v.step} ${relativeTime(Date.parse(v.createdAt))}`, files ? `${files} file${files === 1 ? '' : 's'} changed` : '', check, where].filter(Boolean).join(' · ');
  };
  function renderHistory(): void {
    if (!historyPanel) return;
    historyPanel.innerHTML = `<div class="od-panel-header"><span class="od-panel-header-title">History</span><button class="od-panel-close" data-close aria-label="Close">×</button></div>
      <div class="od-panel-body"><ol class="od-history-list">${versions
        .map(
          (v, i) => `<li class="od-history-item${comparing === v.id ? ' active' : ''}">
            <div class="od-history-head"><strong>Version ${v.number}</strong>${v.note ? ` <span class="od-history-note">${escapeHtml(v.note)}</span>` : ''}${i === 0 ? ' <span class="od-status od-tone-neutral">Current</span>' : ''}</div>
            <div class="od-history-meta">${escapeHtml(versionLine(v))}</div>
            ${i === 0 ? '' : `<div class="od-history-actions"><button type="button" class="od-btn" data-compare="${escapeHtml(v.id)}">${icon('layers')}<span>Compare</span></button><button type="button" class="od-btn" data-restore="${v.number}">${icon('refresh')}<span>Restore</span></button></div>`}
          </li>`,
        )
        .join('')}</ol><p class="od-copy-hint">Restoring saves a new version, so it can be undone. Your agent does it.</p></div>`;
    historyPanel.querySelector('[data-close]')!.addEventListener('click', () => toggleHistory(false));
    historyPanel.querySelectorAll<HTMLButtonElement>('[data-compare]').forEach((b) => b.addEventListener('click', () => void compareVersion(b.dataset.compare!)));
    historyPanel.querySelectorAll<HTMLButtonElement>('[data-restore]').forEach((b) =>
      b.addEventListener('click', () => void copyForAgent(`Restore version ${b.dataset.restore} of the Feima Design artifact "${entryPath}" with restore_feima_design_version.`)),
    );
  }
  async function compareVersion(versionId: string): Promise<void> {
    const v = versions.find((x) => x.id === versionId);
    if (!v || !state.designId) return;
    let designUrl: string;
    try {
      ({ designUrl } = await api<{ designUrl: string }>(`api/version-preview?design=${encodeURIComponent(state.designId)}&version=${encodeURIComponent(versionId)}`));
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
      return;
    }
    comparing = versionId;
    renderHistory();
    stage.querySelector('.od-compare')?.remove();
    stage.insertAdjacentHTML(
      'beforeend',
      `<div class="od-compare" role="region" aria-label="Compare versions">
        <figure><figcaption>Version ${v.number}${v.note ? ` · ${escapeHtml(v.note)}` : ''}</figcaption><iframe title="Version ${v.number}" src="${escapeHtml(designUrl)}"></iframe></figure>
        <figure><figcaption>Now</figcaption><iframe title="Current design" src="${escapeHtml(state.designUrl)}"></iframe></figure>
        <button type="button" class="od-btn od-compare-close">${icon('chevronLeft')}<span>Back to the design</span></button>
      </div>`,
    );
    stage.querySelector('.od-compare-close')!.addEventListener('click', closeCompare);
  }
  function closeCompare(): void {
    comparing = undefined;
    stage.querySelector('.od-compare')?.remove();
    if (historyPanel && !historyPanel.hidden) renderHistory();
  }
  function toggleHistory(open = !!historyPanel?.hidden): void {
    if (!historyPanel || !historyToggle) return;
    historyToggle.classList.toggle('active', open);
    historyToggle.setAttribute('aria-pressed', String(open));
    if (!open) {
      closeCompare();
      return closePanelEl(historyPanel);
    }
    panel.hidden = true;
    if (!checksPanel.hidden) toggleChecks(false);
    if (!commentsPanel.hidden) toggleComments(false);
    renderHistory();
    openPanel(historyPanel, historyToggle);
    historyPanel.querySelector<HTMLElement>('[data-close]')?.focus();
  }
  async function loadHistory(): Promise<void> {
    if (!historyToggle || !state.designId) return;
    try {
      versions = (await api<{ versions: HistoryVersion[] }>(`api/artifacts/${encodeURIComponent(state.designId)}/history`)).versions;
    } catch {
      versions = [];
    }
    historyToggle.hidden = versions.length < 2;
    if (historyPanel && !historyPanel.hidden) renderHistory();
  }
  historyToggle?.addEventListener('click', () => toggleHistory());
  void loadHistory();

  // ── Keyboard ──
  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || presenter.active) return;
    if ((event.key === 'p' || event.key === 'P') && !presentBtn.hidden && !isTypingTarget(event.target as Element | null)) {
      event.preventDefault();
      startPresenting();
      return;
    }
    if (event.key === 'Escape') {
      // The newest open panel closes first; then the selection; then Comment mode.
      const top = [...openers.keys()].reverse().find((el) => !el.hidden);
      if (top === checksPanel) toggleChecks(false);
      else if (top === historyPanel) toggleHistory(false);
      else if (top === commentsPanel) toggleComments(false);
      else if (top === screensPopover) toggleScreens(false);
      else if (top === shortcutsPanel) toggleShortcuts(false);
      else if (top) closePanelEl(top);
      else if (!panel.hidden) closePanel();
      else if (mode === 'comment') setMode('view');
      else return;
      event.preventDefault();
      return;
    }
    if (isTypingTarget(document.activeElement)) return;
    const key = event.key;
    if (key === 'v' || key === 'V') setMode('view');
    else if (key === 'c' || key === 'C') setMode('comment');
    else if (bookState && (key === '[' || key === 'ArrowLeft')) toBook({ odBook: 'prev' });
    else if (bookState && (key === ']' || key === 'ArrowRight')) toBook({ odBook: 'next' });
    else if (bookState && (key === 'o' || key === 'O')) toBook({ odBook: 'overview' });
    else if (key === '[') step(-1);
    else if (key === ']') step(1);
    else if (key === 'o' || key === 'O') toggleLayout();
    else if (key === '?') toggleShortcuts();
    else return;
    event.preventDefault();
  });

  // ── Live updates ──
  let changedAt: number | undefined;
  const renderLive = (): void => {
    if (live.classList.contains('off')) return;
    liveText.textContent = changedAt ? `Auto-updates · changed ${relativeTime(changedAt)}` : 'Auto-updates';
  };
  window.setInterval(renderLive, 30000);
  const events = new EventSource(`events?${query}`);
  events.addEventListener('open', () => {
    live.classList.remove('off');
    liveReload.hidden = true;
    renderLive();
  });
  events.addEventListener('error', () => {
    live.classList.add('off');
    liveText.textContent = 'Not updating';
    liveReload.hidden = false;
  });
  liveReload.addEventListener('click', () => location.reload());
  events.addEventListener('source-updated', () => {
    changedAt = Date.now();
    renderLive();
    if (boardActive) return;
    announce('The design changed and has been reloaded.');
    loadDesign(true);
  });
  // Re-registering rewrites the manifest, which may carry a new critique.
  events.addEventListener('manifest-updated', () => {
    void loadRuns();
    void loadHistory();
  });
  events.addEventListener('comments-updated', (e) => {
    const data = JSON.parse((e as MessageEvent).data) as { comments?: ArtifactComment[] };
    comments.setComments(data.comments ?? []);
  });
  events.addEventListener('checks-updated', (e) => {
    const data = JSON.parse((e as MessageEvent).data) as { runId?: string };
    selectedRun = data.runId;
    if (checksPanel.hidden) checksDot.hidden = false;
    announce('A new check finished.');
    void loadRuns();
  });

  comments.setComments(state.comments);
  updateSend();
  loadDesign(false);
  void loadRuns();
}

if (config.entryPath) void startPreview(config.entryPath);
else void showIndex();
