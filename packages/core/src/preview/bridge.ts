/// <reference lib="dom" />
// The preview bridge (openspec add-preview-bridge): runs inside the previewed
// page, injected first in <head> as a preview-only script, and does for the
// artifact preview everything Comment, Edit and Figma capture need from the
// page — the preview itself never touches the page's DOM, because a served
// page has its own origin. Adapted from the same idea as open-design's
// apps/web/src/runtime/srcdoc.ts selection bridge; the DOM helpers are the
// ones the preview used directly before (dom/*.ts), unchanged.
import { captureFigmaIr } from '../figma/captureIr';
import { resolveCommentAnchor } from './dom/commentAnchors';
import { bookSnapshotOf, resolveBookAnchor } from './dom/bookAnchors';
import { menuSnapshotOf, resolveMenuAnchor } from './dom/menuAnchors';
import { commentTextExcerpt } from '../workspace/artifactCommentTypes';
import { ensureDataOdId, htmlHintFor, selectorFor, sourceDataOdId } from './dom/elementTargeting';
import { applyPatch, PREVIEW_ONLY_ATTR, PREVIEW_SRC_ATTR, serializeDocument } from './dom/sourcePatches';
import { installStateSwitcher } from './stateSwitcher';
import { setBlank, showSlide, startPresenting, stopPresenting } from './present/inPage';
import { deviceFromAttributes, type DeviceSpec } from './deviceShell';
import { installBoardCanvas, type CanvasHandle, type CanvasHit } from './board/canvas';
import type { BoardAnchor } from '../workspace/artifactCommentTypes';
import type { BoardReply } from './board/protocol';
import { BRIDGE_TAG, isBridgeMessage, type BridgeMode, type BridgeRect, type ElementSnapshot, type FromBridge, type ToBridge, type Untagged } from './protocol';

declare global {
  interface Window {
    __odPreviewBridge?: boolean;
  }
}

const PICK_STYLE_ID = 'od-bridge-pick';

function install(): void {
  if (window.__odPreviewBridge || window.parent === window) return;
  window.__odPreviewBridge = true;

  let mode: BridgeMode = 'view';
  let hover: Element | null = null;
  let selected: Element | null = null;
  // A board comment on empty canvas is on a point, not an element (openspec fix-board-comment-picking).
  let selectedPoint: BoardAnchor | undefined;
  let comments: Extract<ToBridge, { type: 'set-comments' }>['comments'] = [];
  let frame = 0;
  // The states board (openspec add-states-board): restores the frames' own hidden flags before a save.
  let restoreStates: (() => void) | undefined;
  // A board page gets the canvas (openspec add-board-canvas); its requests go through the preview.
  let canvas: CanvasHandle | undefined;
  const pendingBoard = new Map<string, (reply: BoardReply) => void>();
  let boardSeq = 0;
  const isBoardPage = (): boolean => !!document.body?.hasAttribute('data-od-board');

  const post = (message: Untagged<FromBridge>): void => {
    window.parent.postMessage({ od: BRIDGE_TAG, ...message }, '*');
  };

  const rectOf = (el: Element): BridgeRect => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  };

  const isInert = (el: Element | null): boolean => !!el?.closest?.('[data-od-inert]');

  const highlightable = (el: Element | null): el is HTMLElement => {
    if (!el || !el.isConnected) return false;
    const tag = el.tagName.toLowerCase();
    if (tag === 'html' || tag === 'body') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  /** A board anchor's place now: the element's box, a small box at a point, null when it isn't showing, undefined when it is gone. */
  const boardRect = (anchor: BoardAnchor): BridgeRect | null | undefined => {
    const where = canvas?.locate(anchor);
    if (where === undefined || where === null) return where;
    if (where instanceof Element) return highlightable(where) ? rectOf(where) : null;
    return { left: where.x - 6, top: where.y - 6, width: 12, height: 12 };
  };

  const reportRects = (): void => {
    frame = 0;
    if (mode === 'view') return;
    post({
      type: 'rects',
      hover: highlightable(hover) && hover !== selected ? rectOf(hover) : null,
      selection: selectedPoint ? (boardRect(selectedPoint) ?? null) : highlightable(selected) ? rectOf(selected) : null,
      pins:
        mode === 'comment'
          ? comments
              .filter((c) => c.status !== 'resolved')
              .map((c) => {
                if (c.board && canvas) {
                  const rect = boardRect(c.board);
                  return { commentId: c.id, rect: rect ?? null, ...(rect === null ? { hidden: true } : {}) };
                }
                // A photo book comment is placed by spread and slot: the book is rendered again after each edit.
                const el = c.book ? resolveBookAnchor(document, c.book) : c.menu ? resolveMenuAnchor(document, c.menu) : resolveCommentAnchor(document, c);
                // A pin on a part not showing (another spread of a photo book) has no place.
                const shown = el && highlightable(el);
                // hidden: the part exists but isn't showing (another spread); no rect and no hidden means detached.
                return { commentId: c.id, rect: shown ? rectOf(el) : null, ...(el && !shown ? { hidden: true } : {}) };
              })
          : [],
    });
  };
  const scheduleRects = (): void => {
    if (!frame) frame = requestAnimationFrame(reportRects);
  };

  // Every element hit-testable while picking, with a pointer cursor: many
  // generated pages set pointer-events: none on most of the page during an
  // entrance animation, so otherwise only buttons would be pickable.
  const updatePickStyle = (): void => {
    const existing = document.getElementById(PICK_STYLE_ID);
    // A board's canvas does its own hit testing: forcing pointer events would wake its see-through layers.
    if (mode === 'view' || isBoardPage()) {
      existing?.remove();
      return;
    }
    if (existing || !document.head) return;
    const style = document.createElement('style');
    style.id = PICK_STYLE_ID;
    style.setAttribute(PREVIEW_ONLY_ATTR, '');
    style.textContent = '* { pointer-events: auto !important; } body { cursor: pointer !important; }';
    document.head.appendChild(style);
  };

  const snapshot = (el: HTMLElement, click?: { clientX: number; clientY: number }, board?: BoardAnchor): ElementSnapshot => {
    // Read before ensureDataOdId, which may add an id only the live page has.
    const sourceElementId = sourceDataOdId(el);
    const selector = selectorFor(el);
    const htmlHint = htmlHintFor(el);
    const elementId = ensureDataOdId(el);
    const cs = getComputedStyle(el);
    const rect = rectOf(el);
    const book = bookSnapshotOf(el, click);
    const menu = menuSnapshotOf(el);
    return {
      ...(board ? { board } : {}),
      ...(book ? { book } : {}),
      ...(menu ? { menu } : {}),
      elementId,
      sourceElementId,
      selector,
      textExcerpt: commentTextExcerpt(el.textContent),
      docRect: { left: rect.left + window.scrollX, top: rect.top + window.scrollY, width: rect.width, height: rect.height },
      viewport: { width: window.innerWidth, height: window.innerHeight },
      htmlHint,
      tag: el.tagName,
      childCount: el.children.length,
      text: el.textContent ?? '',
      outerHTML: el.outerHTML,
      attrs: { src: el.getAttribute(PREVIEW_SRC_ATTR) ?? el.getAttribute('src'), alt: el.getAttribute('alt'), href: el.getAttribute('href') },
      rect,
      styles: {
        color: cs.color,
        backgroundColor: cs.backgroundColor,
        fontSize: cs.fontSize,
        fontWeight: cs.fontWeight,
        lineHeight: cs.lineHeight,
        letterSpacing: cs.letterSpacing,
        textAlign: cs.textAlign,
        borderTopLeftRadius: cs.borderTopLeftRadius,
        opacity: cs.opacity,
        borderColor: cs.borderColor,
        borderTopWidth: cs.borderTopWidth,
        borderTopStyle: cs.borderTopStyle,
        paddingTop: cs.paddingTop,
        paddingRight: cs.paddingRight,
        paddingBottom: cs.paddingBottom,
        paddingLeft: cs.paddingLeft,
        marginTop: cs.marginTop,
        marginRight: cs.marginRight,
        marginBottom: cs.marginBottom,
        marginLeft: cs.marginLeft,
      },
    };
  };

  // View mode: a relative link to a neighbouring file opens in its own editor
  // (the preview may be an embedded copy that can't navigate to it). An
  // embedded copy's <base> points at the design's folder, so `#hash` links
  // are scrolled here; a served page handles them natively.
  const followLink = (event: MouseEvent): void => {
    const link = (event.target as Element | null)?.closest?.('a[href]');
    if (!link) return;
    const href = (link.getAttribute('href') ?? '').trim();
    if (href.startsWith('#')) {
      if (location.href !== 'about:srcdoc') return;
      event.preventDefault();
      const id = decodeURIComponent(href.slice(1));
      if (!id) window.scrollTo({ top: 0 });
      else (document.getElementById(id) ?? document.getElementsByName(id)[0])?.scrollIntoView();
      return;
    }
    if (!href || href.startsWith('/') || /^[a-z][a-z0-9+.-]*:/i.test(href)) return;
    event.preventDefault();
    post({ type: 'open-local-link', href });
  };

  /** Picks what the board canvas says is under the pointer. */
  const pickOnBoard = (hit: CanvasHit, click?: MouseEvent): void => {
    hover = null;
    if (hit.anchor.elementId) {
      selected = hit.node;
      selectedPoint = undefined;
    } else {
      selected = null;
      selectedPoint = hit.anchor;
    }
    post({ type: 'select', element: snapshot(hit.node as HTMLElement, click, hit.anchor) });
    scheduleRects();
  };

  window.addEventListener(
    'click',
    (event) => {
      if (mode === 'view') {
        followLink(event);
        return;
      }
      if (canvas) {
        // A drag that panned ends in a click: not a pick.
        if (canvas.tookDrag()) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        const hit = canvas.hitTest(event.clientX, event.clientY);
        // Off the page or on the canvas's own controls: they keep working (zoom, page, list).
        if (!hit) return;
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        pickOnBoard(hit, event);
        return;
      }
      const target = event.target as Element | null;
      // A page's own controls and fillers (a photo book's spread view and blank pages) aren't
      // content: clicks on them still work in Comment mode and never pick them.
      if (isInert(target)) return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if (!highlightable(target)) return;
      selected = target;
      hover = null;
      post({ type: 'select', element: snapshot(target, event as MouseEvent) });
      scheduleRects();
    },
    true,
  );
  window.addEventListener(
    'mousemove',
    (event) => {
      if (mode === 'view' || !canvas) return;
      const hit = canvas.hitTest(event.clientX, event.clientY);
      const next = hit?.anchor.elementId ? hit.node : null;
      if (next !== hover) {
        hover = next;
        scheduleRects();
      }
    },
    true,
  );
  window.addEventListener(
    'mouseover',
    (event) => {
      if (mode === 'view' || canvas) return;
      const target = event.target as Element | null;
      hover = highlightable(target) && !isInert(target) ? target : null;
      scheduleRects();
    },
    true,
  );
  document.addEventListener('mouseleave', () => {
    hover = null;
    scheduleRects();
  });
  window.addEventListener('scroll', scheduleRects, true);
  // The page's own scroll position, so a shell can restore it after reloading the page.
  let scrollTimer = 0;
  window.addEventListener('scroll', () => {
    if (scrollTimer) return;
    scrollTimer = window.setTimeout(() => {
      scrollTimer = 0;
      post({ type: 'scroll', x: window.scrollX, y: window.scrollY });
    }, 100);
  });
  window.addEventListener('resize', scheduleRects);
  const watchLayout = (): void => {
    new MutationObserver(scheduleRects).observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    new ResizeObserver(scheduleRects).observe(document.documentElement);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchLayout);
  else watchLayout();

  // Present mode: keys, clicks and swipes go to the preview, which moves every window in step.
  let presenting = false;
  const PRESENT_KEYS = new Set(['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Enter', 'Home', 'End', 'Escape', 'b', 'B', 'n', 'N', 'p', 'P', '.', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0']);
  window.addEventListener(
    'keydown',
    (e) => {
      if (!presenting || e.metaKey || e.ctrlKey || e.altKey || !PRESENT_KEYS.has(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      post({ type: 'present-key', key: e.key });
    },
    true,
  );
  window.addEventListener(
    'click',
    (e) => {
      if (!presenting || e.button !== 0 || (e.target as Element | null)?.closest?.('a[href], button, input, select, textarea, video, [data-od-moment]')) return;
      post({ type: 'present-key', key: e.clientX < window.innerWidth / 4 ? 'ArrowLeft' : 'ArrowRight' });
    },
    true,
  );
  let touchX: number | undefined;
  window.addEventListener('touchstart', (e) => (touchX = presenting ? e.touches[0]?.clientX : undefined), { passive: true });
  window.addEventListener('touchend', (e) => {
    const end = e.changedTouches[0]?.clientX;
    if (!presenting || touchX === undefined || end === undefined || Math.abs(end - touchX) < 40) return;
    post({ type: 'present-key', key: end < touchX ? 'ArrowRight' : 'ArrowLeft' });
  });

  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || !isBridgeMessage(event.data)) return;
    const message = event.data as ToBridge;
    switch (message.type) {
      case 'hello':
        post({ type: 'ready', title: document.title, device: pageDevice(), board: isBoardPage() || undefined });
        break;
      case 'set-mode':
      {
        const was = mode;
        mode = message.mode;
        // One element selected on the board carries into Comment mode: the composer opens on it.
        const carried = canvas && was === 'view' && mode !== 'view' ? canvas.selection() : [];
        if (mode === 'view') {
          hover = null;
          selected = null;
          selectedPoint = undefined;
        }
        updatePickStyle();
        canvas?.setCommenting(mode !== 'view');
        const carriedHit = carried.length === 1 ? canvas?.hitFor(carried[0]) : undefined;
        if (carriedHit) pickOnBoard(carriedHit);
        scheduleRects();
        break;
      }
      case 'board-reply': {
        const resolve = pendingBoard.get(message.requestId);
        pendingBoard.delete(message.requestId);
        resolve?.(message.reply);
        break;
      }
      case 'clear-selection':
        selected = null;
        selectedPoint = undefined;
        scheduleRects();
        break;
      case 'set-comments':
        comments = Array.isArray(message.comments) ? message.comments : [];
        scheduleRects();
        break;
      case 'apply-patches': {
        // Saved when any patch applied: the page's DOM already reflects it.
        let ok = false;
        try {
          for (const patch of message.patches) ok = applyPatch(document, patch) || ok;
        } catch {
          // A later patch threw; whatever already applied is still saved.
        }
        if (selected && !selected.isConnected) selected = null;
        restoreStates?.();
        post({ type: 'patched', requestId: message.requestId, ok, newSource: ok ? serializeDocument(document) : undefined });
        scheduleRects();
        break;
      }
      case 'scroll-to':
        if (Number.isFinite(message.x) && Number.isFinite(message.y)) window.scrollTo(message.x, message.y);
        break;
      case 'present': {
        // Present mode (openspec add-presenter-mode): the preview decides the slide; keys come back to it.
        if (message.action === 'start') {
          presenting = true;
          const deck = startPresenting(document, message.index ?? 0);
          post({ type: 'present-info', deck, index: showSlide(document, message.index ?? 0) });
        } else if (message.action === 'go' && presenting) showSlide(document, message.index ?? 0);
        else if (message.action === 'blank' && presenting) setBlank(document, message.blank === true);
        else if (message.action === 'stop') {
          presenting = false;
          stopPresenting(document);
        }
        break;
      }
      case 'capture-figma': {
        const { capture, truncated } = captureFigmaIr(document, { title: document.title || 'Artifact' });
        post({ type: 'figma-capture', requestId: message.requestId, capture, truncated });
        break;
      }
    }
  });

  // Announce once the document is parsed, so `title` (and the head the pick
  // style goes into) exist; the preview also asks with `hello` on load.
  const announce = (): void => {
    updatePickStyle();
    restoreStates ??= installStateSwitcher(document);
    if (isBoardPage() && !canvas) {
      canvas = installBoardCanvas({
        send: (request) =>
          new Promise<BoardReply>((resolve, reject) => {
            const requestId = `b${++boardSeq}`;
            pendingBoard.set(requestId, resolve);
            post({ type: 'board-request', requestId, request });
            window.setTimeout(() => {
              if (pendingBoard.delete(requestId)) reject(new Error('the preview did not answer'));
            }, 20000);
          }),
      });
      canvas.setCommenting(mode !== 'view');
      updatePickStyle();
    }
    post({ type: 'ready', title: document.title, device: pageDevice(), board: isBoardPage() || undefined });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', announce);
  else announce();
}

const SCROLLBAR_STYLE_ID = 'od-device-scrollbar';

/** A device screen scrolls without a scrollbar, as on the device (openspec improve-preview-stage); preview-only, so never saved. */
function hideDeviceScrollbar(): void {
  if (document.getElementById(SCROLLBAR_STYLE_ID) || !document.head) return;
  const style = document.createElement('style');
  style.id = SCROLLBAR_STYLE_ID;
  style.setAttribute(PREVIEW_ONLY_ATTR, '');
  style.textContent = 'html, body { scrollbar-width: none !important; } html::-webkit-scrollbar, body::-webkit-scrollbar { display: none !important; }';
  document.head.appendChild(style);
}

/** The device the page declares (openspec add-platform-shells), with its background so the shell's bars match. */
function pageDevice(): DeviceSpec | undefined {
  const body = document.body;
  if (!body) return undefined;
  const spec = deviceFromAttributes((name) => body.getAttribute(name));
  if (!spec) return undefined;
  hideDeviceScrollbar();
  const clear = (c: string) => !c || c === 'transparent' || /^rgba\(0, 0, 0, 0\)$/.test(c);
  const bodyBg = getComputedStyle(body).backgroundColor;
  const htmlBg = getComputedStyle(document.documentElement).backgroundColor;
  const background = !clear(bodyBg) ? bodyBg : !clear(htmlBg) ? htmlBg : undefined;
  return background ? { ...spec, background } : spec;
}

install();
