// The spread layout library (openspec add-photo-book-layout). Geometry only:
// every box is a fraction of the trim spread (two facing pages, the fold at
// x = 0.5) or, for single pages, of the trim page. Colours, fonts and spacing
// come from the design system at render time, so one layout looks different
// in each style. Layouts live in code (not content files) so they ship with
// the renderer and the checks that read them, and a unit test guards them.

export type TextRole = 'title' | 'kicker' | 'body' | 'caption' | 'quote' | 'date';
export type LayoutUse = 'title' | 'opener' | 'photos' | 'hero' | 'text' | 'quiet' | 'closing';

export interface SlotDef {
  id: string;
  type: 'photo' | 'text';
  x: number;
  y: number;
  w: number;
  h: number;
  /** Text slots: how it is set. */
  role?: TextRole;
  /** Text slots: the longest text that fits at this role's size. */
  maxChars?: number;
  /** Text slots may be left empty. Photo slots are always filled. */
  optional?: boolean;
  /** The slot that carries a spread: a chapter needs at least one. */
  hero?: boolean;
  /** Text alignment inside its box. */
  align?: 'start' | 'center' | 'end';
  /** Vertical placement of text inside its box. */
  valign?: 'start' | 'center' | 'end';
}

export interface LayoutDef {
  id: string;
  label: string;
  kind: 'spread' | 'page';
  use: LayoutUse;
  slots: SlotDef[];
}

// Margins, as fractions of the spread's width (x) or height (y).
const OX = 0.04; // outer edge
const IX = 0.04; // from the fold
const OY = 0.075;
const GX = 0.012;
const GY = 0.024;
const LEFT = { x: OX, w: 0.5 - OX - IX };
const RIGHT = { x: 0.5 + IX, w: 0.5 - OX - IX };
const CONTENT_Y = { y: OY, h: 1 - 2 * OY };

type Box = Pick<SlotDef, 'x' | 'y' | 'w' | 'h'>;

/** A box inside one page's content area, in fractions of that area. */
function inPage(side: 'left' | 'right', fx: number, fy: number, fw: number, fh: number): Box {
  const area = side === 'left' ? LEFT : RIGHT;
  return { x: area.x + fx * area.w, y: CONTENT_Y.y + fy * CONTENT_Y.h, w: fw * area.w, h: fh * CONTENT_Y.h };
}

/** Rows of equal photos inside a page area: `cols`×`rows`, with gaps. */
function grid(side: 'left' | 'right', cols: number, rows: number, prefix: string, start = 1, box: Box = inPage(side, 0, 0, 1, 1)): SlotDef[] {
  const out: SlotDef[] = [];
  const cw = (box.w - GX * (cols - 1)) / cols;
  const rh = (box.h - GY * (rows - 1)) / rows;
  let i = start;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push({ id: `${prefix}${i++}`, type: 'photo', x: box.x + c * (cw + GX), y: box.y + r * (rh + GY), w: cw, h: rh });
  return out;
}

const photo = (id: string, b: Box, hero = false): SlotDef => ({ id, type: 'photo', ...b, ...(hero ? { hero: true } : {}) });
const text = (id: string, b: Box, role: TextRole, maxChars: number, extra: Partial<SlotDef> = {}): SlotDef => ({ id, type: 'text', ...b, role, maxChars, ...extra });

const FULL_LEFT: Box = { x: 0, y: 0, w: 0.5, h: 1 };
const FULL_RIGHT: Box = { x: 0.5, y: 0, w: 0.5, h: 1 };

/** Page layouts use the whole page as 0–1. */
const PO = 0.09;
const pageBox = (fx: number, fy: number, fw: number, fh: number): Box => ({ x: PO + fx * (1 - 2 * PO), y: PO + fy * (1 - 2 * PO), w: fw * (1 - 2 * PO), h: fh * (1 - 2 * PO) });

export const LAYOUTS: readonly LayoutDef[] = [
  // Single pages: the first page (a right-hand page) and the last (a left-hand page).
  { id: 'title-page', label: 'Title page', kind: 'page', use: 'title', slots: [text('title', pageBox(0, 0.3, 1, 0.22), 'title', 60, { align: 'center', valign: 'end' }), text('subtitle', pageBox(0.1, 0.55, 0.8, 0.15), 'kicker', 90, { align: 'center', optional: true })] },
  {
    id: 'title-photo-page',
    label: 'Title page with a photo',
    kind: 'page',
    use: 'title',
    slots: [photo('photo', { x: 0, y: 0, w: 1, h: 0.72 }, true), text('title', pageBox(0, 0.78, 1, 0.11), 'title', 50, { align: 'center' }), text('subtitle', pageBox(0, 0.92, 1, 0.08), 'kicker', 80, { align: 'center', optional: true })],
  },
  { id: 'closing-page', label: 'Closing page', kind: 'page', use: 'closing', slots: [text('text', pageBox(0.12, 0.3, 0.76, 0.4), 'body', 420, { align: 'center', valign: 'center' })] },
  { id: 'closing-photo-page', label: 'Closing page with a photo', kind: 'page', use: 'closing', slots: [photo('photo', pageBox(0.08, 0.06, 0.84, 0.66)), text('text', pageBox(0.08, 0.78, 0.84, 0.18), 'caption', 160, { align: 'center', optional: true })] },

  // Spreads.
  { id: 'full-bleed-spread', label: 'One photo across the spread', kind: 'spread', use: 'hero', slots: [photo('photo', { x: 0, y: 0, w: 1, h: 1 }, true)] },
  { id: 'full-bleed-pair', label: 'One photo per page, edge to edge', kind: 'spread', use: 'photos', slots: [photo('left', FULL_LEFT, true), photo('right', FULL_RIGHT)] },
  {
    id: 'opener-left-text',
    label: 'Chapter opener: title left, photo right',
    kind: 'spread',
    use: 'opener',
    slots: [text('kicker', inPage('left', 0, 0.5, 1, 0.08), 'kicker', 60, { optional: true }), text('title', inPage('left', 0, 0.58, 1, 0.2), 'title', 40), text('body', inPage('left', 0, 0.8, 0.85, 0.2), 'body', 220, { optional: true }), photo('photo', FULL_RIGHT, true)],
  },
  {
    id: 'opener-right-text',
    label: 'Chapter opener: photo left, title right',
    kind: 'spread',
    use: 'opener',
    slots: [photo('photo', FULL_LEFT, true), text('kicker', inPage('right', 0, 0.5, 1, 0.08), 'kicker', 60, { optional: true }), text('title', inPage('right', 0, 0.58, 1, 0.2), 'title', 40), text('body', inPage('right', 0, 0.8, 0.85, 0.2), 'body', 220, { optional: true })],
  },
  {
    id: 'opener-band',
    label: 'Chapter opener: wide photo over a title band',
    kind: 'spread',
    use: 'opener',
    slots: [photo('photo', { x: 0, y: 0, w: 1, h: 0.74 }, true), text('title', { x: OX, y: 0.79, w: 0.42, h: 0.14 }, 'title', 40, { valign: 'center' }), text('body', { x: 0.5 + IX, y: 0.79, w: 0.42, h: 0.14 }, 'body', 200, { optional: true, valign: 'center' })],
  },
  { id: 'hero-left-text-right', label: 'Photo left, story right', kind: 'spread', use: 'text', slots: [photo('photo', FULL_LEFT, true), text('body', inPage('right', 0.06, 0.2, 0.88, 0.6), 'body', 700, { valign: 'center' })] },
  { id: 'text-left-hero-right', label: 'Story left, photo right', kind: 'spread', use: 'text', slots: [text('body', inPage('left', 0.06, 0.2, 0.88, 0.6), 'body', 700, { valign: 'center' }), photo('photo', FULL_RIGHT, true)] },
  { id: 'quote-right', label: 'Photo left, quote right', kind: 'spread', use: 'text', slots: [photo('photo', FULL_LEFT, true), text('quote', inPage('right', 0.04, 0.25, 0.92, 0.4), 'quote', 180, { valign: 'center' }), text('by', inPage('right', 0.04, 0.68, 0.92, 0.08), 'caption', 60, { optional: true })] },
  { id: 'date-left', label: 'Date or place left, photo right', kind: 'spread', use: 'quiet', slots: [text('date', inPage('left', 0, 0.4, 1, 0.16), 'date', 40, { valign: 'end' }), text('caption', inPage('left', 0, 0.58, 0.8, 0.14), 'caption', 160, { optional: true }), photo('photo', inPage('right', 0, 0, 1, 1), true)] },
  { id: 'framed-pair', label: 'One framed photo per page', kind: 'spread', use: 'photos', slots: [photo('left', inPage('left', 0, 0, 1, 1), true), photo('right', inPage('right', 0, 0, 1, 1))] },
  {
    id: 'caption-pair',
    label: 'Two framed photos with captions',
    kind: 'spread',
    use: 'photos',
    slots: [photo('left', inPage('left', 0, 0, 1, 0.86), true), text('leftCaption', inPage('left', 0, 0.9, 1, 0.1), 'caption', 110, { optional: true }), photo('right', inPage('right', 0, 0, 1, 0.86)), text('rightCaption', inPage('right', 0, 0.9, 1, 0.1), 'caption', 110, { optional: true })],
  },
  { id: 'framed-single-right', label: 'Quiet: one framed photo on the right', kind: 'spread', use: 'quiet', slots: [text('caption', inPage('left', 0.1, 0.8, 0.8, 0.12), 'caption', 140, { optional: true, valign: 'end' }), photo('photo', inPage('right', 0.06, 0.1, 0.88, 0.8), true)] },
  { id: 'hero-plus-two', label: 'Hero left, two photos right', kind: 'spread', use: 'photos', slots: [photo('hero', FULL_LEFT, true), ...grid('right', 1, 2, 'p')] },
  { id: 'two-plus-hero', label: 'Two photos left, hero right', kind: 'spread', use: 'photos', slots: [...grid('left', 1, 2, 'p'), photo('hero', FULL_RIGHT, true)] },
  { id: 'hero-plus-four', label: 'Hero left, four photos right', kind: 'spread', use: 'photos', slots: [photo('hero', FULL_LEFT, true), ...grid('right', 2, 2, 'p')] },
  { id: 'three-side-by-side', label: 'Hero left, two side by side right', kind: 'spread', use: 'photos', slots: [photo('hero', inPage('left', 0, 0, 1, 1), true), ...grid('right', 2, 1, 'p')] },
  {
    id: 'strip-3',
    label: 'Three photos left, text right',
    kind: 'spread',
    use: 'photos',
    slots: [
      ...grid('left', 3, 1, 'p').map((s) => (s.id === 'p2' ? { ...s, hero: true } : s)),
      text('body', inPage('right', 0.06, 0.2, 0.88, 0.6), 'body', 700, { optional: true, valign: 'center' }),
    ],
  },
  { id: 'grid-4', label: 'Four photos, two per page', kind: 'spread', use: 'photos', slots: [...grid('left', 1, 2, 'p', 1), ...grid('right', 1, 2, 'p', 3)] },
  {
    id: 'grid-6',
    label: 'Six photos, three per page',
    kind: 'spread',
    use: 'photos',
    slots: [
      photo('p1', inPage('left', 0, 0, 1, 0.56)),
      ...grid('left', 2, 1, 'p', 2, inPage('left', 0, 0.56 + GY / CONTENT_Y.h, 1, 0.44 - GY / CONTENT_Y.h)),
      ...grid('right', 2, 1, 'p', 4, inPage('right', 0, 0, 1, 0.44 - GY / CONTENT_Y.h)),
      photo('p6', inPage('right', 0, 0.44, 1, 0.56)),
    ],
  },
  { id: 'grid-8', label: 'Eight photos, four per page', kind: 'spread', use: 'photos', slots: [...grid('left', 2, 2, 'p', 1), ...grid('right', 2, 2, 'p', 5)] },
  { id: 'panorama-band', label: 'A wide photo across the middle', kind: 'spread', use: 'hero', slots: [photo('photo', { x: 0, y: 0.2, w: 1, h: 0.6 }, true), text('caption', { x: OX, y: 0.83, w: 0.4, h: 0.09 }, 'caption', 140, { optional: true })] },
  { id: 'mosaic-left-grid', label: 'Four photos left, hero right', kind: 'spread', use: 'photos', slots: [...grid('left', 2, 2, 'p'), photo('hero', FULL_RIGHT, true)] },
];

const BY_ID = new Map(LAYOUTS.map((l) => [l.id, l]));

export function getLayout(id: string | undefined): LayoutDef | undefined {
  return id === undefined ? undefined : BY_ID.get(id);
}

export function photoSlots(layout: LayoutDef): SlotDef[] {
  return layout.slots.filter((s) => s.type === 'photo');
}

/** True when a spread slot runs across the fold. */
export function crossesFold(layout: LayoutDef, slot: Pick<SlotDef, 'x' | 'w'>): boolean {
  return layout.kind === 'spread' && slot.x < 0.5 - 1e-6 && slot.x + slot.w > 0.5 + 1e-6;
}

/** One line per layout, for the recipe and tool descriptions. */
export function layoutCatalog(): string {
  return LAYOUTS.map((l) => {
    const photos = photoSlots(l).map((s) => s.id);
    const texts = l.slots.filter((s) => s.type === 'text').map((s) => `${s.id}${s.optional ? '?' : ''} (${s.role}, ≤${s.maxChars})`);
    return `- ${l.id} [${l.kind}, ${l.use}]: ${l.label}. Photos: ${photos.join(', ') || 'none'}${texts.length ? `. Text: ${texts.join(', ')}` : ''}.`;
  }).join('\n');
}
