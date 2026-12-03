// Photo book geometry (openspec add-photo-book-layout): slot boxes in mm,
// how each photo fills its slot (cover fit around a focal point), the share
// cropped away and the resolution it prints at. Pure functions, so the
// renderer and the checks agree without a browser.
import type { CanvasFormat } from '../poster/formats';
import { crossesFold, type LayoutDef, type SlotDef } from './layouts';

export const MM_PER_INCH = 25.4;
const EDGE = 1e-6;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The trim size of a unit (a spread is two pages wide). */
export function unitTrim(format: CanvasFormat, layout: LayoutDef): { w: number; h: number } {
  return { w: layout.kind === 'spread' ? 2 * format.width : format.width, h: format.height };
}

/** A slot's box in mm on the unit's trim, grown into the bleed on every trim edge it touches. */
export function slotRect(format: CanvasFormat, layout: LayoutDef, slot: Pick<SlotDef, 'x' | 'y' | 'w' | 'h'>, bleed = format.bleed ?? 0): Rect {
  const t = unitTrim(format, layout);
  let x = slot.x * t.w;
  let y = slot.y * t.h;
  let w = slot.w * t.w;
  let h = slot.h * t.h;
  if (slot.x <= EDGE) {
    x -= bleed;
    w += bleed;
  }
  if (slot.y <= EDGE) {
    y -= bleed;
    h += bleed;
  }
  if (slot.x + slot.w >= 1 - EDGE) w += bleed;
  if (slot.y + slot.h >= 1 - EDGE) h += bleed;
  return { x, y, w, h };
}

/** The part of a slot inside the trim (what the reader sees). */
export function visibleRect(format: CanvasFormat, layout: LayoutDef, slot: Pick<SlotDef, 'x' | 'y' | 'w' | 'h'>): Rect {
  const t = unitTrim(format, layout);
  return { x: slot.x * t.w, y: slot.y * t.h, w: slot.w * t.w, h: slot.h * t.h };
}

export interface Placement {
  /** CSS object-position, in percent. */
  posX: number;
  posY: number;
  /** The photo's drawn size in mm (cover fit). */
  drawnW: number;
  drawnH: number;
  /** Share of the photo's area cut away by the visible box (0–1). */
  cropShare: number;
  /** Pixels per inch at print size. */
  dpi: number;
  /** The focal point's position on the unit, in mm, or undefined with no focus. */
  focusAt?: { x: number; y: number };
  /** True when the focus had to move to keep the box filled (it sits near an edge of the photo). */
  focusClamped: boolean;
}

/**
 * How a photo of pw×ph px fills a box (cover fit), centred on `focus` as far as
 * the photo allows. `box` is the drawn box (with bleed); `visible` the trim part.
 */
export function placePhoto(box: Rect, visible: Rect, pw: number, ph: number, focus?: [number, number]): Placement {
  const scale = Math.max(box.w / pw, box.h / ph); // mm per px
  const drawnW = pw * scale;
  const drawnH = ph * scale;
  const [fx, fy] = focus ?? [0.5, 0.5];
  // Left/top of the drawn photo relative to the box, keeping the focus at the box centre when it can.
  const wantLeft = box.w / 2 - fx * drawnW;
  const wantTop = box.h / 2 - fy * drawnH;
  const left = Math.min(0, Math.max(box.w - drawnW, wantLeft));
  const top = Math.min(0, Math.max(box.h - drawnH, wantTop));
  const posX = drawnW - box.w > 1e-9 ? (left / (box.w - drawnW)) * 100 : 50;
  const posY = drawnH - box.h > 1e-9 ? (top / (box.h - drawnH)) * 100 : 50;
  const cropShare = Math.max(0, 1 - (visible.w * visible.h) / (drawnW * drawnH));
  const dpi = pw / (drawnW / MM_PER_INCH);
  const focusClamped = focus !== undefined && (Math.abs(left - wantLeft) > box.w * 0.08 || Math.abs(top - wantTop) > box.h * 0.08);
  return {
    posX: Math.round(posX * 100) / 100,
    posY: Math.round(posY * 100) / 100,
    drawnW,
    drawnH,
    cropShare,
    dpi,
    focusAt: focus ? { x: box.x + left + fx * drawnW, y: box.y + top + fy * drawnH } : undefined,
    focusClamped,
  };
}

/** Distance in mm from the fold for a point on a spread (spreads only). */
export function distanceFromFold(format: CanvasFormat, x: number): number {
  return Math.abs(x - format.width);
}

export { crossesFold };
