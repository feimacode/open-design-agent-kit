// The album plan (openspec add-photo-book-layout): album.json is the only
// thing the agent writes for a photo book. It names the format, style, photo
// set and, chapter by chapter, which layout each spread uses and what goes in
// its slots. The validator names every problem by place before anything
// renders; the renderer and the checks read the normalised plan.
import { getFormat, type CanvasFormat } from '../poster/formats';
import type { PhotoSet } from '../photos/photoSet';
import { getLayout, LAYOUTS, type LayoutDef, type SlotDef } from './layouts';

export const ALBUM_PLAN_FILE = 'album.json';

export interface PhotoFill {
  photo: number;
  /** The point to keep in view, as fractions of the photo's width and height (0–1). Centre by default. */
  focus?: [number, number];
}

export interface TextFill {
  text: string;
}

export type SlotFill = PhotoFill | TextFill;

export interface CoverPlan {
  front: PhotoFill;
  title: string;
  subtitle?: string;
  back?: { photo?: PhotoFill; text?: string };
  /** Text on the spine; dropped with a warning when the spine is too narrow. */
  spine?: string;
}

/** A unit of the book: a single page (first and last) or a spread. */
export interface BookUnit {
  layout: LayoutDef;
  fills: Record<string, SlotFill>;
  /** 0-based chapter, or -1 for the first and last pages. */
  chapter: number;
  /** 1-based spread number in the book (spreads only). */
  spread?: number;
  /** Where it is, in words, for messages. */
  where: string;
  /** First page number it covers (1-based). */
  firstPage: number;
}

export interface AlbumPlan {
  format: CanvasFormat;
  designSystem?: string;
  photoSet: string;
  title: string;
  printHouse?: string;
  paper?: string;
  /** A spine width the user gave, in mm (overrides a printer's formula). */
  spineMm?: number;
  chapters: Array<{ title?: string; spreads: number }>;
  units: BookUnit[];
  cover?: CoverPlan;
  pageCount: number;
}

export type PlanResult = { ok: true; plan: AlbumPlan; warnings: string[] } | { ok: false; errors: string[] };

const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

function readFocus(v: unknown): [number, number] | undefined | 'bad' {
  if (v === undefined) return undefined;
  if (!Array.isArray(v) || v.length !== 2 || !v.every((n) => typeof n === 'number' && n >= 0 && n <= 1)) return 'bad';
  return [v[0], v[1]];
}

function readPhotoFill(v: unknown): PhotoFill | string {
  if (typeof v === 'number') return Number.isInteger(v) && v > 0 ? { photo: v } : 'a photo number (#1 is 1)';
  if (!isObj(v) || typeof v.photo !== 'number' || !Number.isInteger(v.photo) || v.photo < 1) return '{ photo: <number>, focus?: [x, y] }';
  const focus = readFocus(v.focus);
  if (focus === 'bad') return 'focus must be [x, y] with each between 0 and 1';
  return { photo: v.photo, ...(focus ? { focus } : {}) };
}

function readTextFill(v: unknown): TextFill | string | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v === 'string') return v.trim() ? { text: v.trim() } : undefined;
  if (isObj(v) && typeof v.text === 'string') return v.text.trim() ? { text: v.text.trim() } : undefined;
  return 'text, as a string or { text }';
}

function readUnit(raw: unknown, where: string, kind: 'page' | 'spread', set: PhotoSet | undefined, errors: string[]): { layout: LayoutDef; fills: Record<string, SlotFill> } | undefined {
  if (!isObj(raw)) {
    errors.push(`${where}: expected { layout, slots }.`);
    return undefined;
  }
  const layout = getLayout(typeof raw.layout === 'string' ? raw.layout : undefined);
  if (!layout) {
    const options = LAYOUTS.filter((l) => l.kind === kind).map((l) => l.id);
    errors.push(`${where}: unknown layout ${JSON.stringify(raw.layout)}. ${kind === 'page' ? 'Single-page' : 'Spread'} layouts: ${options.join(', ')}.`);
    return undefined;
  }
  if (layout.kind !== kind) {
    errors.push(`${where}: ${layout.id} is a ${layout.kind === 'page' ? 'single-page layout (first or last page only)' : 'spread layout'}; this place needs a ${kind === 'page' ? 'single-page' : 'spread'} layout.`);
    return undefined;
  }
  const slots = isObj(raw.slots) ? raw.slots : {};
  const fills: Record<string, SlotFill> = {};
  const known = new Set(layout.slots.map((s) => s.id));
  for (const key of Object.keys(slots)) if (!known.has(key)) errors.push(`${where}: ${layout.id} has no slot "${key}" (its slots: ${layout.slots.map((s) => s.id).join(', ')}).`);
  for (const slot of layout.slots) {
    const v = slots[slot.id];
    if (slot.type === 'photo') {
      if (v === undefined) {
        errors.push(`${where}, slot ${slot.id}: a photo is required.`);
        continue;
      }
      const fill = readPhotoFill(v);
      if (typeof fill === 'string') {
        errors.push(`${where}, slot ${slot.id}: expected ${fill}.`);
        continue;
      }
      if (set && !set.photos.some((p) => p.n === fill.photo)) {
        errors.push(`${where}, slot ${slot.id}: there is no photo #${fill.photo} in the set "${set.id}" (it holds ${set.photos.length}, numbered up to #${Math.max(0, ...set.photos.map((p) => p.n))}).`);
        continue;
      }
      fills[slot.id] = fill;
    } else {
      const fill = readTextFill(v);
      if (typeof fill === 'string') {
        errors.push(`${where}, slot ${slot.id}: expected ${fill}.`);
        continue;
      }
      if (!fill) {
        if (!slot.optional) errors.push(`${where}, slot ${slot.id}: text is required (${slot.role}, up to ${slot.maxChars} characters).`);
        continue;
      }
      if (slot.maxChars && fill.text.length > slot.maxChars) {
        errors.push(`${where}, slot ${slot.id}: the text is ${fill.text.length} characters; this ${slot.role} slot holds up to ${slot.maxChars}. Shorten it or pick a layout with more room.`);
        continue;
      }
      fills[slot.id] = fill;
    }
  }
  return { layout, fills };
}

/** Validates a raw album.json against the layouts and (when given) the photo set. */
export function validateAlbumPlan(raw: unknown, set?: PhotoSet): PlanResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!isObj(raw)) return { ok: false, errors: ['The plan must be a JSON object: { format, photoSet, title, opening, chapters, closing }.'] };
  const format = getFormat(typeof raw.format === 'string' ? raw.format : undefined);
  if (!format?.book) {
    const books = ['photobook-square-20', 'photobook-square-30', 'photobook-square-8in', 'photobook-square-8.5in', 'photobook-square-12in', 'photobook-landscape-11x8.5', 'photobook-landscape-a4', 'photobook-portrait-a4', 'photobook-portrait-8x10', 'photobook-portrait-8.5x11'];
    errors.push(`format: ${JSON.stringify(raw.format)} is not a photo book format. Use one of ${books.join(', ')}.`);
  }
  const photoSet = typeof raw.photoSet === 'string' && raw.photoSet.trim() ? raw.photoSet.trim() : undefined;
  if (!photoSet) errors.push('photoSet: the photo set this book draws from (from import_feima_design_photos).');
  else if (set && set.id !== photoSet) errors.push(`photoSet: "${photoSet}" doesn't match the set read ("${set.id}").`);
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (!title) errors.push('title: the book\'s title.');
  const units: BookUnit[] = [];
  const opening = readUnit(raw.opening, 'opening (page 1)', 'page', set, errors);
  if (opening) units.push({ ...opening, chapter: -1, where: 'opening (page 1)', firstPage: 1 });
  const chapters: AlbumPlan['chapters'] = [];
  let spread = 0;
  if (!Array.isArray(raw.chapters) || raw.chapters.length === 0) errors.push('chapters: at least one chapter, each { title?, spreads: [...] }.');
  else {
    for (const [ci, ch] of raw.chapters.entries()) {
      const chTitle = isObj(ch) && typeof ch.title === 'string' && ch.title.trim() ? ch.title.trim() : undefined;
      const label = `chapter ${ci + 1}${chTitle ? ` (${chTitle})` : ''}`;
      const spreads = isObj(ch) && Array.isArray(ch.spreads) ? ch.spreads : undefined;
      if (!spreads?.length) {
        errors.push(`${label}: spreads must be a non-empty list.`);
        chapters.push({ title: chTitle, spreads: 0 });
        continue;
      }
      chapters.push({ title: chTitle, spreads: spreads.length });
      for (const [si, s] of spreads.entries()) {
        spread++;
        const where = `${label}, spread ${si + 1} (pages ${2 * spread}–${2 * spread + 1})`;
        const unit = readUnit(s, where, 'spread', set, errors);
        if (unit) units.push({ ...unit, chapter: ci, spread, where, firstPage: 2 * spread });
      }
    }
  }
  const closingPage = 2 * spread + 2;
  const closing = readUnit(raw.closing, `closing (page ${closingPage})`, 'page', set, errors);
  if (closing) units.push({ ...closing, chapter: -1, where: `closing (page ${closingPage})`, firstPage: closingPage });
  let cover: CoverPlan | undefined;
  if (raw.cover !== undefined) {
    const c = raw.cover;
    if (!isObj(c)) errors.push('cover: expected { front: { photo }, title, subtitle?, back?, spine? }.');
    else {
      const front = readPhotoFill(c.front);
      if (typeof front === 'string') errors.push(`cover.front: expected ${front}.`);
      else if (set && !set.photos.some((p) => p.n === front.photo)) errors.push(`cover.front: there is no photo #${front.photo} in the set.`);
      const coverTitle = typeof c.title === 'string' && c.title.trim() ? c.title.trim() : title;
      let back: CoverPlan['back'];
      if (c.back !== undefined) {
        if (!isObj(c.back)) errors.push('cover.back: expected { photo?, text? }.');
        else {
          const bp = c.back.photo === undefined ? undefined : readPhotoFill(c.back.photo);
          if (typeof bp === 'string') errors.push(`cover.back.photo: expected ${bp}.`);
          else if (bp && set && !set.photos.some((p) => p.n === bp.photo)) errors.push(`cover.back.photo: there is no photo #${bp.photo} in the set.`);
          const bt = typeof c.back.text === 'string' && c.back.text.trim() ? c.back.text.trim().slice(0, 600) : undefined;
          back = { ...(bp && typeof bp !== 'string' ? { photo: bp } : {}), ...(bt ? { text: bt } : {}) };
        }
      }
      if (typeof front !== 'string') {
        cover = {
          front,
          title: coverTitle.slice(0, 80),
          ...(typeof c.subtitle === 'string' && c.subtitle.trim() ? { subtitle: c.subtitle.trim().slice(0, 120) } : {}),
          ...(back && (back.photo || back.text) ? { back } : {}),
          ...(typeof c.spine === 'string' && c.spine.trim() ? { spine: c.spine.trim().slice(0, 80) } : {}),
        };
      }
    }
  }
  const spineMm = typeof raw.spineMm === 'number' && raw.spineMm > 0 && raw.spineMm < 100 ? raw.spineMm : undefined;
  if (raw.spineMm !== undefined && spineMm === undefined) errors.push('spineMm: a spine width in mm, more than 0 and under 100.');
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    warnings,
    plan: {
      format: format!,
      designSystem: typeof raw.designSystem === 'string' && raw.designSystem.trim() ? raw.designSystem.trim() : undefined,
      photoSet: photoSet!,
      title,
      printHouse: typeof raw.printHouse === 'string' && raw.printHouse.trim() ? raw.printHouse.trim() : undefined,
      paper: typeof raw.paper === 'string' && raw.paper.trim() ? raw.paper.trim() : undefined,
      spineMm,
      chapters,
      units,
      cover,
      pageCount: closingPage,
    },
  };
}

export function isPhotoFill(f: SlotFill | undefined): f is PhotoFill {
  return !!f && typeof (f as PhotoFill).photo === 'number';
}

/** Every photo number the plan places, cover included. */
export function planPhotoNumbers(plan: AlbumPlan): number[] {
  const out = new Set<number>();
  for (const u of plan.units) for (const f of Object.values(u.fills)) if (isPhotoFill(f)) out.add(f.photo);
  if (plan.cover) {
    out.add(plan.cover.front.photo);
    if (plan.cover.back?.photo) out.add(plan.cover.back.photo.photo);
  }
  return [...out].sort((a, b) => a - b);
}

export function slotsWithFills(unit: BookUnit): Array<{ slot: SlotDef; fill?: SlotFill }> {
  return unit.layout.slots.map((slot) => ({ slot, fill: unit.fills[slot.id] }));
}
