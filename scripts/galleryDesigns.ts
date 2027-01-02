// What the gallery knows about its designs beyond the content index: the type a
// person browses by, the order the grid shows them in, and the shape each one is
// pictured at (openspec redesign-gallery-pages). Pure except for `measureDesign`,
// which runs in the page the build takes its pictures from.
import type { Page } from 'puppeteer-core';
import { COMMUNITY_KIND_LABELS } from '../packages/core/src/community/galleryPreview';

export type DesignType = 'slides' | 'poster' | 'social' | 'web' | 'app' | 'card' | 'document' | 'dashboard' | 'menu' | 'motion' | 'brand' | 'effect';

/** The types in the order the home page shows them. `color` is the icon's ground; `icon` is Lucide path data. */
export const DESIGN_TYPES: ReadonlyArray<{ id: DesignType; label: string; color: string; icon: string }> = [
  { id: 'slides', label: 'Presentations', color: '#d9480f', icon: '<path d="M2 3h20"/><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3"/><path d="m7 21 5-5 5 5"/>' },
  { id: 'poster', label: 'Posters', color: '#7c3aed', icon: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 7h8M8 11h5"/><path d="m4 19 5-4 4 3 3-2 4 3"/>' },
  { id: 'social', label: 'Social posts', color: '#e11d48', icon: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>' },
  { id: 'web', label: 'Websites', color: '#4f46e5', icon: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 9h20M6 6.5h.01M9 6.5h.01"/>' },
  { id: 'app', label: 'App screens', color: '#0369a1', icon: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>' },
  { id: 'card', label: 'Cards & print', color: '#be185d', icon: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>' },
  { id: 'document', label: 'Documents', color: '#0f766e', icon: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h6M8 13h8M8 17h5"/>' },
  { id: 'dashboard', label: 'Dashboards', color: '#1d4ed8', icon: '<path d="M3 3v18h18"/><path d="M8 17v-5M13 17V7M18 17v-8"/>' },
  { id: 'menu', label: 'Menus', color: '#a16207', icon: '<path d="M3 2v7a3 3 0 0 0 6 0V2M6 2v20M21 15V2a5 5 0 0 0-4 5v6a2 2 0 0 0 2 2h2Zm0 0v7"/>' },
  { id: 'motion', label: 'Films', color: '#c2410c', icon: '<path d="m6 3 14 9-14 9Z"/>' },
  { id: 'brand', label: 'Brand & logos', color: '#15803d', icon: '<path d="m12 2 3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-7L2 9.3l7-.8Z"/>' },
  { id: 'effect', label: '3D & effects', color: '#6d28d9', icon: '<path d="M21 8 12 3 3 8v8l9 5 9-5Z"/><path d="m3 8 9 5 9-5M12 13v8"/>' },
];

/** Names decide first: the catalog's `poster` category also holds invitations, tickets, invoices and packaging. */
const BY_SLUG: ReadonlyArray<[RegExp, DesignType]> = [
  [/^(gallery-)?(menu|tent)-/, 'menu'],
  [/^gallery-(resume|invoice|letter|catalogue|newsletter|photo-book|agenda|worksheet|certificate|calendar|programme|comic|picture-book|chore-chart|colouring-page|magazine|advent-calendar)-/, 'document'],
  [/^gallery-(invite|card|cards|postcard|voucher|ticket|bookmark|labels|name-tags|save-the-date|seating|recipe|pack|stickers|tags|brochure|flashcards|game|placemat|tea-towel|gift-wrap|height-chart|mask|bingo|oracle-cards|tshirt|seed-packets|playing-cards|patches|packaging|tote-bag|coasters|skateboard-decks|matchbox-labels|bandana|paper-doll)(-|$)/, 'card'],
  [/^gallery-brand-|^(logo-pack|icon-set|display-font|style-tile)/, 'brand'],
  [/^gallery-(cover|shop|media-kit)-/, 'social'],
  [/^(webgl|3d)-|^(sprite-animation|mockup-device-3d|worker-visualizer)$/, 'effect'],
  [/^(motion|frame|video)-|^(vfx-text-cursor|audio-jingle)$/, 'motion'],
  [/dashboard|^kanban-board$|^experiment-readout|^trading-analysis|tracker/, 'dashboard'],
  [/^gallery-webapp-|^(mobile-app|wireframe-mobile-flow)$/, 'app'],
  [/^html-ppt-/, 'slides'],
  [/^web-prototype-|landing|^wireframe-|^tweaks$|^(gallery-)?email-/, 'web'],
];

const BY_CATEGORY: Readonly<Record<string, DesignType>> = {
  poster: 'poster', social: 'social', web: 'web', mobile: 'app', dashboard: 'dashboard', menu: 'menu', packaging: 'card', email: 'web', '3d': 'effect', 'brand-page': 'web',
};

/** The type a person would look for the design under. Anything that is mostly read is a document. */
export function designType(slug: string, mode: string, category?: string): DesignType {
  if (mode === 'deck') return 'slides';
  if (mode === 'video') return 'motion';
  return BY_SLUG.find(([re]) => re.test(slug))?.[1] ?? BY_CATEGORY[category ?? ''] ?? 'document';
}

/** What to call one design of a type when its name says nothing closer; the gallery preview uses the same words. */
const TYPE_LABEL: Readonly<Record<DesignType, string>> = COMMUNITY_KIND_LABELS;

/** Closer words for the kinds a type gathers, read from the design's folder name; the first match wins. */
const LABELS: Readonly<Partial<Record<DesignType, ReadonlyArray<[RegExp, string]>>>> = {
  poster: [[/flyer/, 'Flyer'], [/^gallery-sign-/, 'Sign'], [/family-tree/, 'Family tree'], [/infographic/, 'Infographic'], [/\bmap\b/, 'Map'], [/diagram/, 'Diagram']],
  social: [[/story/, 'Story'], [/carousel/, 'Carousel'], [/\bads\b/, 'Ads'], [/cover/, 'Cover'], [/headers|banner/, 'Banner'], [/youtube/, 'Thumbnail'], [/collage/, 'Collage'], [/media-kit/, 'Media kit'], [/wallpaper/, 'Wallpaper'], [/video-backgrounds/, 'Video background'], [/\bshop\b/, 'Product images']],
  web: [[/email|newsletter/, 'Email'], [/wireframe/, 'Wireframe']],
  app: [[/wireframe/, 'Wireframe'], [/webapp/, 'Web app']],
  card: [[/^gallery-game-/, 'Board game'], [/placemat/, 'Placemat'], [/tea-towel/, 'Tea towel'], [/gift-wrap/, 'Gift wrap'], [/height-chart/, 'Height chart'], [/^gallery-mask-/, 'Paper mask'], [/bingo/, 'Bingo cards'], [/oracle-cards/, 'Oracle cards'], [/tshirt/, 'T-shirt'], [/seed-packets/, 'Seed packets'], [/playing-cards/, 'Playing cards'], [/^gallery-patches-/, 'Patches'], [/^gallery-packaging-/, 'Packaging'], [/tote-bag/, 'Tote bag'], [/coasters/, 'Coasters'], [/skateboard/, 'Skateboard decks'], [/matchbox/, 'Matchbox labels'], [/bandana/, 'Bandana'], [/paper-doll/, 'Paper doll'], [/flashcard/, 'Flashcards'], [/trading-card|\bcards\b/, 'Trading cards'], [/business/, 'Business card'], [/recipe/, 'Recipe card'], [/loyalty/, 'Loyalty card'], [/holiday|thank-you|mothers-day/, 'Greeting card'], [/postcard/, 'Postcard'], [/invite/, 'Invitation'], [/save-the-date/, 'Save the date'], [/seating/, 'Seating chart'], [/ticket/, 'Ticket'], [/voucher/, 'Voucher'], [/brochure/, 'Brochure'], [/bookmark/, 'Bookmark'], [/name-tags/, 'Name tags'], [/stickers/, 'Stickers'], [/\b(pack|labels|tags)\b/, 'Packaging']],
  document: [[/^gallery-comic-/, 'Comic'], [/chore-chart/, 'Chore chart'], [/colouring-page/, 'Colouring page'], [/advent-calendar/, 'Advent calendar'], [/picture-book/, 'Picture book'], [/catalogue/, 'Catalogue'], [/newsletter/, 'Newsletter'], [/photo-book/, 'Photo book'], [/magazine/, 'Magazine'], [/article/, 'Article'], [/resume/, 'Résumé'], [/invoice/, 'Invoice'], [/letter/, 'Letter'], [/certificate/, 'Certificate'], [/calendar/, 'Calendar'], [/planner/, 'Planner'], [/worksheet/, 'Worksheet'], [/lesson-plan/, 'Lesson plan'], [/timetable/, 'Timetable'], [/agenda|programme/, 'Programme'], [/proposal/, 'Proposal'], [/roadmap/, 'Roadmap'], [/report/, 'Report'], [/diagram/, 'Diagram']],
  dashboard: [[/experiment-readout/, 'Report'], [/kanban/, 'Board']],
  menu: [[/tent/, 'Table tent'], [/board/, 'Menu board']],
  motion: [[/audio/, 'Audio'], [/logo/, 'Logo animation'], [/^frame-|frames$|^vfx-|loop|micro|countdown/, 'Animation']],
  brand: [[/logo/, 'Logo'], [/font/, 'Font'], [/icon/, 'Icons'], [/style-tile/, 'Style tile'], [/guidelines/, 'Brand guidelines']],
  effect: [[/^3d-.*logo/, '3D logo'], [/^3d-scene/, '3D scene'], [/^3d-/, '3D product'], [/mockup/, 'Mockup'], [/sprite/, 'Animation']],
};

/** The word on a design's card for what it is, such as Font, Logo or Flyer; closer than the type it's filed under. */
export function designLabel(slug: string, type: DesignType): string {
  return LABELS[type]?.find(([re]) => re.test(slug))?.[1] ?? TYPE_LABEL[type];
}

/**
 * The grid's order: the best first and the types mixed, so the first screen shows the range.
 * Featured designs and those the panel scored 5 come first, then the rest of the gallery-grade
 * ones, then everything else; within each step the types take turns. Community designs come first
 * when featured, in the maintainers' order, and otherwise right after ours of the first step, the
 * newest first, so new work is seen (openspec add-community-designs).
 */
export function orderDesigns<T extends { type?: DesignType; featured?: boolean; score?: number; community?: { submitted: string } }>(all: readonly T[]): T[] {
  const items = all.filter((i) => !i.community);
  const theirs = all.filter((i) => i.community);
  const step = (i: T): number => (i.featured || (i.score ?? 0) >= 5 ? 0 : i.score ? 1 : 2);
  const out: T[] = theirs.filter((i) => i.featured);
  for (const s of [0, 1, 2]) {
    if (s === 1) out.push(...theirs.filter((i) => !i.featured).sort((x, y) => y.community!.submitted.localeCompare(x.community!.submitted)));
    const queues = DESIGN_TYPES.map((t) => items.filter((i) => step(i) === s && (i.type ?? 'document') === t.id).sort((x, y) => (y.score ?? 0) - (x.score ?? 0)));
    while (queues.some((q) => q.length)) for (const q of queues) if (q.length) out.push(q.shift()!);
  }
  return out;
}

/** Up to `max` designs to look at next: the same type, starting after this one so every page shows a different set, then others. */
export function moreLikeThis<T extends { slug: string; type?: DesignType; community?: unknown }>(item: T, ordered: readonly T[], max = 12): T[] {
  const same = ordered.filter((i) => i.type === item.type);
  const at = same.findIndex((i) => i.slug === item.slug && !i.community === !item.community);
  return [...same.slice(at + 1), ...same.slice(0, Math.max(at, 0)), ...ordered.filter((i) => i.type !== item.type)].slice(0, max);
}

// ── Pictures ──────────────────────────────────────────────────────────────

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** How a design is pictured: `pages` are its whole cards or printed sides; otherwise one shot of the first screen. */
export interface DesignShape {
  /** The area for the card in the grid. */
  first: Box;
  /** Every card or side, when the design is made of them. */
  pages: Box[];
}

export const PAGE_VIEW = { width: 1280, height: 800 };
export const SLIDE_VIEW = { width: 1280, height: 720 };
/** A web page's picture shows this much of it at most, so long pages don't become slivers in the grid. */
const PAGE_SHOT_MAX = 960;
/** A design with more cards than this shows the first ones; the full-size page has them all. */
export const MAX_PAGES = 12;

/** The design's shape in an already loaded page. Cards wider than the window are measured again in a wider one. */
export async function measureDesign(tab: Page, slides: boolean): Promise<DesignShape> {
  const read = (): Promise<{ boxes: Box[]; height: number }> =>
    tab.evaluate(() => {
      const cards = document.querySelectorAll('[data-od-card]').length ? '[data-od-card]' : '.od-side';
      const boxes = [...document.querySelectorAll(cards)]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width > 20 && r.height > 20)
        .map((r) => ({ x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height }));
      return { boxes, height: document.documentElement.scrollHeight };
    });
  if (slides) return { first: { x: 0, y: 0, ...SLIDE_VIEW }, pages: [] };
  let m = await read();
  if (!m.boxes.length) return { first: { x: 0, y: 0, width: PAGE_VIEW.width, height: Math.min(Math.max(m.height, PAGE_VIEW.height), PAGE_SHOT_MAX) }, pages: [] };
  const left = Math.min(...m.boxes.map((b) => b.x));
  const right = Math.max(...m.boxes.map((b) => b.x + b.width));
  if (left < 0 || right > PAGE_VIEW.width) {
    await tab.setViewport({ width: Math.ceil(right - left + 160), height: PAGE_VIEW.height, deviceScaleFactor: 1 });
    m = await read();
  }
  const pages = m.boxes.slice(0, MAX_PAGES);
  return { first: pages[0], pages };
}
