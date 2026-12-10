/// <reference lib="dom" />
// Present mode inside the deck page (openspec add-presenter-mode). The preview
// bridge calls these: they find the slides the way deck export does
// (export/deck/selectors.ts), read each slide's words and notes, and show one
// slide at a time, full window. A deck with a <deck-stage> runtime is driven
// through the deck protocol (`od:slide`); any other deck gets a stylesheet that
// shows one slide, scaled to fit, and hides presenter chrome and notes.
import { DECK_STAGE_SELECTOR, DEFAULT_SLIDE_H, DEFAULT_SLIDE_W, HIDE_CHROME_SELECTOR, NOTES_SELECTOR, PRESENTER_CLONE_SELECTOR, SLIDE_SELECTOR } from '../../export/deck/selectors';

export interface PresentSlideInfo {
  /** The slide's first heading, or its first words. */
  title: string;
  /** Words on the slide, notes left out. */
  words: number;
  /** The slide's speaker notes, as plain text. */
  notes: string;
}

export interface PresentDeckInfo {
  slides: PresentSlideInfo[];
  /** The deck has a <deck-stage> runtime that answers the deck protocol. */
  protocol: boolean;
  width: number;
  height: number;
}

const STYLE_ID = 'od-present-style';
const SLIDE_ATTR = 'data-od-present-slide';
const ON_ATTR = 'data-od-present-on';

const wordsIn = (text: string): number => (text.trim() ? text.trim().split(/\s+/).length : 0);

/** The deck's slides, in order: top-level matches only, presenter clones left out. */
export function findSlides(doc: Document): HTMLElement[] {
  const all = Array.from(doc.querySelectorAll<HTMLElement>(SLIDE_SELECTOR)).filter((el) => !el.closest(PRESENTER_CLONE_SELECTOR));
  return all.filter((el) => !all.some((other) => other !== el && other.contains(el)));
}

function textWithout(el: HTMLElement, selector: string): string {
  const clone = el.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(`${selector}, script, style, template`).forEach((n) => n.remove());
  return (clone.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function notesOf(slide: HTMLElement): string {
  const own = Array.from(slide.querySelectorAll<HTMLElement>(NOTES_SELECTOR))
    .map((n) => (n.textContent ?? '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const attr = slide.getAttribute('data-notes')?.trim();
  return [...own, ...(attr ? [attr] : [])].join('\n');
}

/** Reads the deck: slides, words, notes and slide size. Changes nothing. */
export function readDeck(doc: Document): PresentDeckInfo {
  const slides = findSlides(doc);
  const stage = doc.querySelector<HTMLElement>(DECK_STAGE_SELECTOR);
  const win = doc.defaultView as (Window & { customElements?: CustomElementRegistry }) | null;
  const protocol = !!stage && stage.tagName.toLowerCase() === 'deck-stage' && !!win?.customElements?.get('deck-stage');
  const num = (v: string | null | undefined, d: number): number => {
    const n = Number(v);
    return Number.isFinite(n) && n >= 320 && n <= 8192 ? n : d;
  };
  const first = slides[0];
  const box = first?.getBoundingClientRect();
  const width = num(stage?.getAttribute('width'), box && box.width >= 320 ? Math.round(box.width) : DEFAULT_SLIDE_W);
  const height = num(stage?.getAttribute('height'), box && box.height >= 180 ? Math.round(box.height) : DEFAULT_SLIDE_H);
  return {
    protocol,
    width,
    height,
    slides: slides.map((s) => {
      const text = textWithout(s, NOTES_SELECTOR);
      const heading = s.querySelector('h1, h2, h3')?.textContent?.replace(/\s+/g, ' ').trim();
      return { title: (heading || text).slice(0, 80), words: wordsIn(text), notes: notesOf(s) };
    }),
  };
}

let info: PresentDeckInfo | undefined;

/** Enters present mode: returns what the deck holds and shows slide `index`. */
export function startPresenting(doc: Document, index = 0): PresentDeckInfo {
  info = readDeck(doc);
  const slides = findSlides(doc);
  slides.forEach((s, i) => s.setAttribute(SLIDE_ATTR, String(i)));
  if (!doc.getElementById(STYLE_ID)) {
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.setAttribute('data-od-preview-only', '');
    const generic = info.protocol
      ? ''
      : [
          `html.od-presenting body{visibility:hidden!important;overflow:hidden!important}`,
          `html.od-presenting [${SLIDE_ATTR}]:not([${ON_ATTR}]){display:none!important}`,
          `html.od-presenting [${ON_ATTR}]{visibility:visible!important;position:fixed!important;left:50%!important;top:50%!important;margin:0!important;` +
            `width:var(--od-present-w)!important;height:var(--od-present-h)!important;max-width:none!important;max-height:none!important;` +
            `transform:translate(-50%,-50%) scale(var(--od-present-scale,1))!important;transform-origin:center center!important;z-index:2147483000!important;box-sizing:border-box}`,
        ].join('\n');
    style.textContent = [
      `html.od-presenting,html.od-presenting body{background:#000!important;overflow:hidden!important;scrollbar-width:none}`,
      `html.od-presenting ${HIDE_CHROME_SELECTOR.split(',').map((s) => s.trim()).join(`,html.od-presenting `)}{display:none!important}`,
      `html.od-presenting .od-present-blank{position:fixed;inset:0;background:#000;z-index:2147483600}`,
      generic,
    ].join('\n');
    doc.head.appendChild(style);
  }
  doc.documentElement.classList.add('od-presenting');
  doc.documentElement.style.setProperty('--od-present-w', `${info.width}px`);
  doc.documentElement.style.setProperty('--od-present-h', `${info.height}px`);
  fit(doc);
  doc.defaultView?.addEventListener('resize', onResize);
  showSlide(doc, index);
  return info;
}

function onResize(this: Window): void {
  fit(this.document);
}

function fit(doc: Document): void {
  if (!info) return;
  const win = doc.defaultView;
  if (!win) return;
  const scale = Math.min(win.innerWidth / info.width, win.innerHeight / info.height);
  doc.documentElement.style.setProperty('--od-present-scale', String(Number.isFinite(scale) && scale > 0 ? scale : 1));
}

/** Shows one slide (clamped to the deck). Returns the index shown. */
export function showSlide(doc: Document, index: number): number {
  const slides = findSlides(doc);
  if (!slides.length) return 0;
  const i = Math.max(0, Math.min(slides.length - 1, Math.round(index)));
  if (info?.protocol) {
    doc.defaultView?.postMessage({ type: 'od:slide', protocolVersion: 1, action: 'go', index: i }, '*');
  } else {
    slides.forEach((s, k) => (k === i ? s.setAttribute(ON_ATTR, '') : s.removeAttribute(ON_ATTR)));
  }
  return i;
}

/** Covers the slide with black (B), or uncovers it. */
export function setBlank(doc: Document, blank: boolean): void {
  let cover = doc.querySelector('.od-present-blank');
  if (blank && !cover) {
    cover = doc.createElement('div');
    cover.className = 'od-present-blank';
    cover.setAttribute('data-od-preview-only', '');
    doc.body.appendChild(cover);
  } else if (!blank) cover?.remove();
}

/** Leaves present mode: the page is as it was. */
export function stopPresenting(doc: Document): void {
  doc.documentElement.classList.remove('od-presenting');
  ['--od-present-w', '--od-present-h', '--od-present-scale'].forEach((p) => doc.documentElement.style.removeProperty(p));
  doc.getElementById(STYLE_ID)?.remove();
  doc.querySelector('.od-present-blank')?.remove();
  doc.querySelectorAll(`[${SLIDE_ATTR}]`).forEach((s) => {
    s.removeAttribute(SLIDE_ATTR);
    s.removeAttribute(ON_ATTR);
  });
  doc.defaultView?.removeEventListener('resize', onResize);
  info = undefined;
}
