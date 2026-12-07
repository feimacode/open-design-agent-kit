/// <reference lib="dom" />
// Photo book anchors for comments (openspec add-photo-book-steering): a book
// is rendered again after every plan edit, so a pin is placed by spread (or
// page) and slot rather than by CSS path. The book's HTML marks them:
// section.page[data-od-page][data-od-spread][data-od-layout] holds
// [data-od-slot] boxes, and photos are img[data-od-photo].
import type { BookAnchor } from '../../workspace/artifactCommentTypes';
import type { BookSnapshot } from '../protocol';

const num = (v: string | null | undefined): number | undefined => {
  const n = v ? Number(v) : NaN;
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

export function isPhotoBookDocument(doc: Document): boolean {
  return Boolean(doc.body?.hasAttribute('data-od-photobook'));
}

/** Where on the photo (0..1 across and down) a click landed, through object-fit: cover and object-position. */
export function photoPoint(img: HTMLImageElement, clientX: number, clientY: number): [number, number] | undefined {
  const box = img.getBoundingClientRect();
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  if (!box.width || !box.height || !nw || !nh) return undefined;
  const scale = Math.max(box.width / nw, box.height / nh);
  const dw = nw * scale;
  const dh = nh * scale;
  const [px, py] = (getComputedStyle(img).objectPosition || '50% 50%').split(/\s+/).map((v) => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5));
  const left = box.left + (box.width - dw) * (Number.isFinite(px) ? px : 0.5);
  const top = box.top + (box.height - dh) * (Number.isFinite(py) ? py : 0.5);
  const clamp = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 100) / 100;
  return [clamp((clientX - left) / dw), clamp((clientY - top) / dh)];
}

/** The book part an element is in, or undefined outside a photo book's pages. */
export function bookSnapshotOf(el: Element, click?: { clientX: number; clientY: number }): BookSnapshot | undefined {
  const doc = el.ownerDocument;
  if (!isPhotoBookDocument(doc)) return undefined;
  const page = el.closest('[data-od-page]');
  if (!page) return undefined;
  const slotEl = el.closest('[data-od-slot]');
  const img = (el.matches('img[data-od-photo]') ? el : slotEl?.querySelector('img[data-od-photo]')) as HTMLImageElement | null;
  const row = page.closest('[data-od-label]');
  const spread = num(page.getAttribute('data-od-spread'));
  const unit = spread ? Array.from(doc.querySelectorAll(`[data-od-spread="${spread}"]`)) : [page];
  const out: BookSnapshot = {
    ...(spread ? { spread } : { page: num(page.getAttribute('data-od-page')) }),
    ...(slotEl ? { slot: slotEl.getAttribute('data-od-slot') ?? undefined } : {}),
    ...(img ? { photo: num(img.getAttribute('data-od-photo')) } : {}),
    ...(row?.getAttribute('data-od-chapter') ? { chapter: row.getAttribute('data-od-chapter')! } : {}),
    layout: page.getAttribute('data-od-layout') ?? undefined,
    photosOnSpread: unit.reduce((n, p) => n + p.querySelectorAll('img[data-od-photo]').length, 0),
  };
  if (img && click) {
    const point = photoPoint(img, click.clientX, click.clientY);
    if (point) out.point = point;
  }
  return out;
}

/** The element a book anchor points at now: its photo wherever it is, else the slot in its spread, else the spread; null when that spread or page is gone (detached). */
export function resolveBookAnchor(doc: Document, book: BookAnchor): Element | null {
  // A photo is in the book once, so it is found wherever spreads added or removed before it moved it.
  if (book.photo) {
    const photos = doc.querySelectorAll(`img[data-od-photo="${book.photo}"]`);
    if (photos.length === 1) return photos[0];
  }
  const pages = book.spread
    ? Array.from(doc.querySelectorAll(`[data-od-spread="${book.spread}"]`))
    : book.page
      ? Array.from(doc.querySelectorAll(`[data-od-page="${book.page}"]`))
      : [];
  if (!pages.length) return null;
  if (book.slot) {
    for (const p of pages) {
      const slot = p.querySelector(`[data-od-slot="${CSS.escape(book.slot)}"]`);
      if (slot) return slot.querySelector('img[data-od-photo]') ?? slot;
    }
  }
  return pages[0];
}
