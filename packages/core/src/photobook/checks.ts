// Photo book checks (openspec add-photo-book-layout): computed from the plan,
// the layouts' geometry and each photo's size, so they are exact and need no
// browser. The browser pass (checkPhotoBook) adds text overflow and broken
// images, and spread screenshots for the critic.
import type { PhotoSet } from '../photos/photoSet';
import { crossesFold, distanceFromFold, placePhoto, slotRect, visibleRect } from './geometry';
import { isPhotoFill, type AlbumPlan } from './plan';
import { ROLE_SIZE } from './render';

export type BookFindingId = 'resolution' | 'fold' | 'crop' | 'pages' | 'safe-area' | 'type-size' | 'repeat-photo' | 'repeat-twin' | 'repeat-layout' | 'pacing' | 'weak-hero' | 'text-overflow' | 'broken-image' | 'cover-spine';

export interface BookFinding {
  id: BookFindingId;
  severity: 'error' | 'warning' | 'info';
  where: string;
  message: string;
  page?: number;
  photo?: number;
}

export const DPI_ERROR = 150;
export const DPI_WARNING = 250;
export const CROP_WARNING = 0.4;
const PT_PER_MM = 72 / 25.4;

export interface PageRules {
  min: number;
  max: number;
  step: number;
  /** Who set them: the format's defaults or a printer's profile. */
  from: string;
}

export function nearestValidPageCounts(count: number, rules: PageRules): number[] {
  const valid = (n: number) => n >= rules.min && n <= rules.max && (n - rules.min) % rules.step === 0;
  const out = new Set<number>();
  for (let d = 0; d <= rules.max && out.size === 0; d++) {
    if (valid(count - d)) out.add(count - d);
    if (valid(count + d)) out.add(count + d);
  }
  return [...out].sort((a, b) => a - b);
}

/** Every geometric finding for a plan. */
export function bookFindings(plan: AlbumPlan, set: PhotoSet, printer: { rules?: PageRules; safeMm?: number; gutterMm?: number } = {}): BookFinding[] {
  const f = plan.format;
  const book = { ...f.book!, gutter: Math.max(f.book!.gutter, printer.gutterMm ?? 0) };
  const rules = printer.rules;
  const findings: BookFinding[] = [];
  const pageRules: PageRules = rules ?? { ...book.pages, from: `the ${f.label} format` };
  const count = plan.pageCount;
  if (count < pageRules.min || count > pageRules.max || (count - pageRules.min) % pageRules.step !== 0) {
    const near = nearestValidPageCounts(count, pageRules);
    findings.push({
      id: 'pages',
      severity: 'error',
      where: 'book',
      message: `The book has ${count} pages; ${pageRules.from} takes ${pageRules.min} to ${pageRules.max} pages in steps of ${pageRules.step}. ${near.length ? `Nearest valid: ${near.join(' or ')} pages (each spread is 2 pages).` : ''}`.trim(),
    });
  }
  const used = new Map<number, string>();
  const twins = new Map<number, string>();
  let lastLayouts: string[] = [];
  const heroes = new Map<number, boolean>();
  for (const unit of plan.units) {
    if (unit.chapter >= 0 && !heroes.has(unit.chapter)) heroes.set(unit.chapter, false);
    if (unit.layout.kind === 'spread') {
      lastLayouts = [...lastLayouts.slice(-2), unit.layout.id];
      if (lastLayouts.length === 3 && lastLayouts.every((l) => l === unit.layout.id)) {
        findings.push({ id: 'repeat-layout', severity: 'warning', where: unit.where, page: unit.firstPage, message: `${unit.layout.id} is used on three spreads in a row; vary the layout so the book doesn't read as a template.` });
      }
    }
    for (const slot of unit.layout.slots) {
      const fill = unit.fills[slot.id];
      const where = `${unit.where}, slot ${slot.id}`;
      const box = slotRect(f, unit.layout, slot);
      const visible = visibleRect(f, unit.layout, slot);
      const pageOf = (x: number) => unit.firstPage + (unit.layout.kind === 'spread' && x >= f.width ? 1 : 0);
      if (slot.type === 'text') {
        if (!fill) continue;
        const inset = Math.max(f.safeInset, printer.safeMm ?? 0);
        const pageX = visible.x >= f.width && unit.layout.kind === 'spread' ? visible.x - f.width : visible.x;
        if (pageX < inset - 0.01 || visible.y < inset - 0.01 || pageX + visible.w > f.width - inset + 0.01 || visible.y + visible.h > f.height - inset + 0.01) {
          findings.push({ id: 'safe-area', severity: 'error', where, page: pageOf(visible.x), message: `Text sits within ${inset} mm of the trim, where it may be cut.` });
        }
        if (unit.layout.kind === 'spread' && Math.min(distanceFromFold(f, visible.x), distanceFromFold(f, visible.x + visible.w)) < book.gutter && !(visible.x + visible.w <= f.width - book.gutter || visible.x >= f.width + book.gutter)) {
          findings.push({ id: 'fold', severity: 'error', where, page: pageOf(visible.x), message: `Text runs within ${book.gutter} mm of the fold, where the binding hides it.` });
        }
        const pt = ROLE_SIZE[slot.role ?? 'body'] * f.height * PT_PER_MM;
        if (f.minTypePt && pt < f.minTypePt - 0.05) {
          findings.push({ id: 'type-size', severity: 'warning', where, page: pageOf(visible.x), message: `${slot.role} text sets at ${pt.toFixed(1)} pt, under ${f.minTypePt} pt for this size.` });
        }
        continue;
      }
      if (!isPhotoFill(fill)) continue;
      const photo = set.photos.find((p) => p.n === fill.photo);
      if (!photo) continue;
      if (slot.hero && unit.chapter >= 0) heroes.set(unit.chapter, true);
      const place = placePhoto(box, visible, photo.width, photo.height, fill.focus);
      const page = pageOf(visible.x + visible.w / 2);
      if (place.dpi < DPI_ERROR) {
        findings.push({ id: 'resolution', severity: 'error', where, page, photo: photo.n, message: `Photo #${photo.n} (${photo.width}×${photo.height} px) prints at about ${Math.round(place.dpi)} dpi here; under ${DPI_ERROR} dpi it will look soft. Put it in a smaller slot, or import the original file${photo.maybePreview ? ' (this one came from a link and may be a preview)' : ''}.` });
      } else if (place.dpi < DPI_WARNING) {
        findings.push({ id: 'resolution', severity: 'warning', where, page, photo: photo.n, message: `Photo #${photo.n} prints at about ${Math.round(place.dpi)} dpi here; ${DPI_WARNING} dpi or more is safer for a photo book.` });
      }
      if (place.cropShare > CROP_WARNING) {
        findings.push({ id: 'crop', severity: 'warning', where, page, photo: photo.n, message: `${Math.round(place.cropShare * 100)}% of photo #${photo.n} is cut away to fill this ${box.w > box.h ? 'wide' : box.w < box.h ? 'tall' : 'square'} slot; pick a slot closer to its ${photo.width > photo.height ? 'landscape' : photo.width < photo.height ? 'portrait' : 'square'} shape.${place.focusClamped ? ' Its focus is too near the edge to centre.' : ''}` });
      }
      if (crossesFold(unit.layout, slot)) {
        if (place.focusAt && distanceFromFold(f, place.focusAt.x) < book.gutter * 1.5) {
          findings.push({ id: 'fold', severity: 'warning', where, page, photo: photo.n, message: `Photo #${photo.n}'s focus lands ${distanceFromFold(f, place.focusAt.x).toFixed(0)} mm from the fold, where the binding swallows it. Move the focus or pick a one-page layout.` });
        } else if (!fill.focus) {
          findings.push({ id: 'fold', severity: 'info', where, page, photo: photo.n, message: `Photo #${photo.n} crosses the fold with no focus set: give it a focus away from the middle so faces don't fall in the binding.` });
        }
      }
      const prev = used.get(photo.n);
      if (prev) findings.push({ id: 'repeat-photo', severity: 'warning', where, page, photo: photo.n, message: `Photo #${photo.n} is also used at ${prev}.` });
      else used.set(photo.n, where);
      if (photo.dupGroup) {
        const t = twins.get(photo.dupGroup);
        if (t && !prev) findings.push({ id: 'repeat-twin', severity: 'warning', where, page, photo: photo.n, message: `Photo #${photo.n} is a near-twin of one already used at ${t}; keep the better one.` });
        else if (!t) twins.set(photo.dupGroup, where);
      }
      if (slot.hero && photo.flags.some((x) => x === 'blurry' || x === 'dark' || x === 'blown')) {
        findings.push({ id: 'weak-hero', severity: 'warning', where, page, photo: photo.n, message: `Photo #${photo.n} is flagged ${photo.flags.filter((x) => x !== 'small').join(' and ')} but carries this spread; a sharper one would read better large.` });
      }
    }
  }
  for (const [ci, has] of heroes) {
    if (!has) {
      const ch = plan.chapters[ci];
      findings.push({ id: 'pacing', severity: 'warning', where: `chapter ${ci + 1}${ch?.title ? ` (${ch.title})` : ''}`, message: 'No spread in this chapter gives one photo the room to lead (every spread is a grid). Open or close it with a hero layout.' });
    }
  }
  if (plan.cover) {
    for (const [label, fill] of [['cover front', plan.cover.front], ['cover back', plan.cover.back?.photo]] as const) {
      if (!fill) continue;
      const photo = set.photos.find((p) => p.n === fill.photo);
      if (!photo) continue;
      const w = label === 'cover front' ? f.width + (f.bleed ?? 0) : f.width * 0.62;
      const dpi = photo.width / (w / 25.4);
      if (dpi < DPI_ERROR) findings.push({ id: 'resolution', severity: 'error', where: label, photo: photo.n, message: `Photo #${photo.n} prints at about ${Math.round(dpi)} dpi on the ${label}.` });
    }
  }
  return findings;
}

export function formatBookFindings(findings: BookFinding[]): string {
  if (!findings.length) return 'No problems found.';
  const order = { error: 0, warning: 1, info: 2 } as const;
  return [...findings]
    .sort((a, b) => order[a.severity] - order[b.severity] || (a.page ?? 0) - (b.page ?? 0))
    .map((x) => `- [${x.severity}] ${x.id}${x.page ? ` (page ${x.page})` : ''}, ${x.where}: ${x.message}`)
    .join('\n');
}
