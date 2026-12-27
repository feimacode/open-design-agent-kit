// Grid view for browsing/remixing Feima Design examples — modeled on
// feima-copilot-ai-flow's gallery (webview-src/gallery/App.tsx +
// FlowCard.tsx): search bar + filter chips above a CSS-grid of cards.
// Plain DOM/TS instead of React, consistent with this extension's other
// webview (src/webview/main.ts).
//
// Thumbnails are fetched lazily, one card at a time, only once a card
// actually scrolls into view (IntersectionObserver) — not all ~167 upfront.
// Each fetch is answered with the example's HTML as a plain string over
// postMessage (read from this extension's own bundled assets on the host
// side), rendered directly via `iframe.srcdoc` — no `asWebviewUri`/resource
// fetch involved, so nothing is ever "downloaded" by the webview's browser
// engine; it's in-memory data handed straight to the DOM.

export {}; // Force module scope — otherwise this file's top-level `const`s (no local import/export of its own) would collide with the other webview entry points' same-named top-level `const`s under a single `tsc -p src/webview` project compile.

declare function acquireVsCodeApi(): {
  postMessage(message: unknown): void;
};

interface GallerySurface {
  id: string;
  label: string;
  description: string;
}

interface GalleryExample {
  id: string;
  name: string;
  description: string;
  category?: string;
  mode: string;
  source?: string;
  /** A community design's creator. */
  by?: string;
}

// Unreviewed, runtime-fetched, third-party content — unlike every other
// source, which is curated and bundled with the extension. Drops
// `allow-same-origin` (kept for every other source) so a community
// example's own script can't reach back into the embedder's origin model;
// see resolveSandbox() below.
const RESTRICTED_SANDBOX = 'allow-scripts allow-forms allow-downloads allow-popups allow-pointer-lock allow-modals';
const DEFAULT_SANDBOX = 'allow-scripts allow-same-origin allow-forms allow-downloads allow-popups allow-pointer-lock allow-modals';

function resolveSandbox(source: string | undefined): string {
  return source === 'community' ? RESTRICTED_SANDBOX : DEFAULT_SANDBOX;
}

const THUMB_DESIGN_WIDTH = 1200; // matches .og-thumb's 16:9 aspect-ratio (1200x675)

const vscode = acquireVsCodeApi();

const root = document.getElementById('root')!;
root.innerHTML = `
  <div class="og-toolbar">
    <input id="og-search" class="og-search od-input" type="text" placeholder="Search examples…" autocomplete="off" spellcheck="false" />
  </div>
  <section id="og-new" class="og-new" hidden>
    <h2 class="og-section-title">New design</h2>
    <div id="og-surfaces" class="og-surfaces"></div>
  </section>
  <div id="og-chips" class="og-chips"></div>
  <div id="og-grid" class="og-grid"></div>
`;

const searchInput = document.getElementById('og-search') as HTMLInputElement;
const chipsEl = document.getElementById('og-chips')!;
const newEl = document.getElementById('og-new')!;
const surfacesEl = document.getElementById('og-surfaces')!;
const gridEl = document.getElementById('og-grid')!;

let examples: GalleryExample[] = [];
let surfaces: GallerySurface[] = [];
let query = '';
let activeCategory: string | undefined;

const previewCache = new Map<string, string>();
const motionCache = new Map<string, MotionPreview>();
const sourceById = new Map<string, string | undefined>();
const requestedIds = new Set<string>();
let observer: IntersectionObserver | undefined;

function requestPreview(id: string): void {
  if (requestedIds.has(id)) return;
  requestedIds.add(id);
  vscode.postMessage({ type: 'get-preview', id });
}

interface MotionPreview {
  video: string;
  poster: string;
}

const MOTION_CHIP = 'Motion';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// A motion example plays its own rendered film, muted, while the card is hovered or focused, and shows its poster
// otherwise; under reduced motion it never plays (openspec add-motion-examples).
function renderMotionThumbnail(thumbEl: HTMLElement, motion: MotionPreview): void {
  thumbEl.innerHTML = '';
  const video = document.createElement('video');
  video.className = 'og-thumb-video';
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'none';
  video.poster = motion.poster;
  video.src = motion.video;
  video.setAttribute('aria-hidden', 'true');
  thumbEl.appendChild(video);
  const card = thumbEl.closest('.og-card') as HTMLElement | null;
  if (!card) return;
  const play = (): void => {
    if (reducedMotion.matches) return;
    void video.play().catch(() => undefined);
  };
  const stop = (): void => {
    video.pause();
    video.currentTime = 0;
  };
  card.addEventListener('mouseenter', play);
  card.addEventListener('focusin', play);
  card.addEventListener('mouseleave', stop);
  card.addEventListener('focusout', stop);
}

function renderThumbnail(thumbEl: HTMLElement, html: string, source?: string, motion?: MotionPreview): void {
  if (motion) {
    renderMotionThumbnail(thumbEl, motion);
    return;
  }
  thumbEl.innerHTML = '';
  if (!html) {
    const placeholder = document.createElement('div');
    placeholder.className = 'og-thumb-placeholder';
    placeholder.textContent = 'No preview';
    thumbEl.appendChild(placeholder);
    return;
  }
  const iframe = document.createElement('iframe');
  // Thumbnails stay non-interactive via `pointer-events: none` on the
  // iframe (CSS below), not via an overall-restrictive sandbox — an
  // under-permissed sandbox instead risks the example's own init script
  // throwing early (e.g. a same-origin check) and rendering nothing at
  // all. Matches the sandbox used for the full-size preview panel, except
  // for community-sourced content — see resolveSandbox().
  iframe.setAttribute('sandbox', resolveSandbox(source));
  iframe.srcdoc = html;
  thumbEl.appendChild(iframe);
  const scale = thumbEl.clientWidth / THUMB_DESIGN_WIDTH;
  iframe.style.transform = `scale(${scale})`;
}

// "What do you want to make?" (openspec add-surface-picker): one tile per ready surface; a click opens
// chat with /feima-design-new <surface> prefilled. Hidden while searching, so results stay in view.
function renderSurfaces(): void {
  newEl.hidden = surfaces.length === 0 || query.trim() !== '';
  surfacesEl.innerHTML = '';
  for (const surface of surfaces) {
    const tile = document.createElement('button');
    tile.className = 'og-surface';
    tile.title = `${surface.description} Click to start one in chat.`;
    tile.innerHTML = `<span class="og-surface-label">${escapeHtml(surface.label)}</span><span class="og-surface-desc">${escapeHtml(surface.description)}</span>`;
    tile.addEventListener('click', () => vscode.postMessage({ type: 'open-surface', id: surface.id }));
    surfacesEl.appendChild(tile);
  }
}

function render(): void {
  renderSurfaces();
  const categories = [...new Set(examples.map((e) => e.category ?? 'Uncategorized'))].sort((a, b) => a.localeCompare(b));

  chipsEl.innerHTML = '';
  // One Motion chip for every film (mode video), whatever its category.
  const chipNames = examples.some((e) => e.mode === 'video') ? [MOTION_CHIP, ...categories] : categories;
  for (const category of chipNames) {
    const chip = document.createElement('button');
    chip.className = `og-chip od-badge ${activeCategory === category ? 'od-badge-active' : ''}`;
    chip.textContent = category;
    chip.addEventListener('click', () => {
      activeCategory = activeCategory === category ? undefined : category;
      render();
    });
    chipsEl.appendChild(chip);
  }

  const q = query.toLowerCase().trim();
  const filtered = examples.filter((e) => {
    if (activeCategory === MOTION_CHIP) {
      if (e.mode !== 'video') return false;
    } else if (activeCategory && (e.category ?? 'Uncategorized') !== activeCategory) return false;
    if (!q) return true;
    return (
      e.name.toLowerCase().includes(q) ||
      e.description.toLowerCase().includes(q) ||
      (e.category ?? '').toLowerCase().includes(q) ||
      e.mode.toLowerCase().includes(q)
    );
  });

  gridEl.innerHTML = '';
  observer?.disconnect();
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const id = (entry.target as HTMLElement).dataset.id;
        if (id) requestPreview(id);
        observer!.unobserve(entry.target);
      }
    },
    { root: gridEl, rootMargin: '200px' },
  );

  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'og-empty';
    empty.textContent = q ? `No examples match "${query}".` : 'No examples found.';
    gridEl.appendChild(empty);
    return;
  }

  for (const example of filtered) {
    const card = document.createElement('div');
    card.className = 'og-card';
    card.innerHTML = `
      <div class="og-thumb" data-id="${example.id}"><div class="og-thumb-placeholder">Loading…</div></div>
      <div class="og-card-title">${escapeHtml(example.name)}</div>
      <div class="og-card-desc">${escapeHtml(example.description || '')}</div>
      <div class="og-card-meta">
        ${example.category ? `<span class="od-badge">${escapeHtml(example.category)}</span>` : ''}
        <span class="od-badge">${escapeHtml(example.mode)}</span>
        ${example.source === 'community' ? `<span class="od-badge" title="Community-contributed, not reviewed by the extension author">Community</span>${example.by ? `<span class="od-badge">by ${escapeHtml(example.by)}</span>` : ''}` : ''}
      </div>
      <div class="og-actions">
        <button class="og-remix-btn od-btn od-btn-primary">Remix</button>
        <button class="og-preview-link">Preview</button>
      </div>
    `;
    card.querySelector('.og-remix-btn')!.addEventListener('click', (event) => {
      event.stopPropagation();
      vscode.postMessage({ type: 'remix', id: example.id });
    });
    card.querySelector('.og-preview-link')!.addEventListener('click', (event) => {
      event.stopPropagation();
      vscode.postMessage({ type: 'open-preview', id: example.id });
    });
    // Mirrors open-design's own Gallery: clicking a card populates the chat
    // composer with its prompt — nothing is written until the user sends
    // it. Preview and Remix (above) are separate, explicit actions.
    card.addEventListener('click', () => {
      vscode.postMessage({ type: 'open-chat', id: example.id });
    });
    gridEl.appendChild(card);

    sourceById.set(example.id, example.source);
    const thumbEl = card.querySelector('.og-thumb') as HTMLElement;
    const cached = previewCache.get(example.id);
    if (cached !== undefined) {
      renderThumbnail(thumbEl, cached, example.source, motionCache.get(example.id));
    } else {
      observer.observe(thumbEl);
    }
  }
}

searchInput.addEventListener('input', () => {
  query = searchInput.value;
  render();
});

window.addEventListener('message', (event) => {
  const message = event.data;
  if (message?.type === 'update') {
    examples = message.examples ?? [];
    surfaces = message.surfaces ?? [];
    render();
  } else if (message?.type === 'preview') {
    const html = (message.html as string) ?? '';
    previewCache.set(message.id, html);
    const motion = message.motion as MotionPreview | undefined;
    if (motion) motionCache.set(message.id, motion);
    const thumbEl = gridEl.querySelector<HTMLElement>(`.og-thumb[data-id="${message.id}"]`);
    if (thumbEl) renderThumbnail(thumbEl, html, (message.source as string | undefined) ?? sourceById.get(message.id), motion);
  }
});

vscode.postMessage({ type: 'ready' });

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
