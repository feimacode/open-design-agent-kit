// Named canvas formats (openspec poster-format-pipeline, "poster-formats"):
// the one table brief preparation, export presets, adaptation and the
// workflow prompts all read, so a size is never hand-copied between them.
// Screen formats are CSS pixels; print formats are trim sizes in mm, with
// bleed added around them (authored into the card, see composeCanvasSection).

import { promises as fs } from 'node:fs';
import * as path from 'node:path';

export type FormatMedium = 'screen' | 'print';

export interface CanvasFormat {
  id: string;
  label: string;
  medium: FormatMedium;
  /** Screen: CSS px. Print: trim size in mm. */
  width: number;
  height: number;
  unit: 'px' | 'mm';
  /** Short, file-name-safe size name for exports beside the design, e.g. "A4", "instagram-portrait" (openspec desktop-visible-design-folder). */
  fileLabel: string;
  /** Keep text and logos this far inside the trim edge (same unit). */
  safeInset: number;
  /** Print only: default bleed in mm on every side. */
  bleed?: number;
  /** Print only: the radius the printer cuts the trim corners to, in mm (cards). The design keeps square corners. */
  cornerRadius?: number;
  /** Print only: smallest readable body text, in points, at this size's viewing distance. */
  minTypePt?: number;
  /** Screen only: the platform's upload limit. */
  maxBytes?: number;
  /** Several same-size cards in one file (carousels, card sets). */
  multiCard?: boolean;
  /** The recipe to use when the user didn't name one. */
  skillHint?: string;
  /** Screen only: device scale factor for captures (e.g. 2 for retina email headers). Default 1. */
  scale?: number;
  /** False keeps it out of a shape sheet that names no presets (tiny ad sizes would fail on any poster). Default true. */
  inDefaultSheet?: boolean;
  /** Screen only: a PDF export is one page per card (LinkedIn document posts), and PDF is its default format. */
  documentPdf?: boolean;
  /** The platform in share-platforms.json whose upload limits apply (openspec add-portfolio-share-and-review). */
  platform?: string;
  /** Print only: a photo book page (openspec add-photo-book-layout). Made with render_feima_design_photo_book, not by hand. */
  book?: BookSpec;
  /** A restaurant menu (openspec add-menu-format) or menu board (add-menu-channels). Made with render_feima_design_menu, not by hand. */
  menu?: MenuSpec;
  /** Print only: a folded sheet that is not a menu, such as a tri-fold brochure (openspec add-flagship-examples-wave-2). Made by hand: one card per side, outside first. */
  fold?: FoldSpec;
}

/** A folded print sheet: panel sizes per side along one axis. Card 1 is the outside of the sheet, card 2 the inside. */
export interface FoldSpec {
  sides: number;
  /** Folds run across x (vertical folds, panels side by side) or y (horizontal folds, panels stacked). */
  axis: 'x' | 'y';
  /** Panel sizes in mm along the axis, per side, left to right (or top to bottom). */
  panels: number[][];
  /** Where the panel sizes come from. */
  source: string;
}

/** The fold positions of a folded format (a menu or a brochure) per side, in mm from the trim's left (x) or top (y); undefined when it doesn't fold. */
export function foldLinesMm(format: CanvasFormat | undefined): { axis: 'x' | 'y'; at: number[][] } | undefined {
  const spec = format?.fold ?? format?.menu;
  if (!spec || !spec.panels.some((p) => p.length > 1)) return undefined;
  const at = Array.from({ length: spec.sides }, (_, s) => {
    const sizes = spec.panels[Math.min(s, spec.panels.length - 1)];
    const out: number[] = [];
    let acc = 0;
    for (const size of sizes.slice(0, -1)) out.push((acc += size));
    return out;
  });
  return { axis: spec.axis, at };
}

/** A menu panel: one face a reader sees, on one side of the sheet. */
export interface MenuPanel {
  /** 0 = the outside (or only) side, 1 = the inside. */
  side: number;
  /** Position along the fold axis on that side, from the left (x) or top (y), 0-based. */
  index: number;
  /** cover: the restaurant's name; back: hours, the allergen note and the QR code; flow: menu sections. */
  role: 'cover' | 'back' | 'flow';
  /** Printed upside down (the top face of a table tent). */
  rotated?: boolean;
}

/** A menu format's sheet: how many sides, the panel sizes per side and the order a reader sees them. */
export interface MenuSpec {
  /** Print: 1 or 2 sides. Boards: 1. */
  sides: number;
  /** Folds run across x (vertical folds, panels side by side) or y (horizontal folds, panels stacked). */
  axis: 'x' | 'y';
  /** Panel sizes in mm along the axis, per side, left to right (or top to bottom). One entry for an unfolded side. */
  panels: number[][];
  /** Panels in the order a reader sees them. */
  order: MenuPanel[];
  /** Where the panel sizes come from. */
  source?: string;
  /** Boards: the viewing distance in metres that sets the smallest text. */
  viewingDistanceM?: number;
}

/** A photo book format's binding facts: the gutter by the fold and the default page-count rules (a printer's profile can narrow them). */
export interface BookSpec {
  /** Keep faces and text this far from the fold on each side, in mm. */
  gutter: number;
  pages: { min: number; max: number; step: number };
}

const BOOK_PAGES = { min: 20, max: 100, step: 2 };

/** 3 mm is the ISO convention; US printers ask for 0.125 in. */
const ISO_BLEED = 3;
const US_BLEED = 3.175;

const LIST: CanvasFormat[] = [
  { id: 'x-image', label: 'X single image', fileLabel: 'x-post', medium: 'screen', width: 1600, height: 900, unit: 'px', safeInset: 48, maxBytes: 5_000_000, skillHint: 'od:prototype:card-twitter' },
  { id: 'ig-square', label: 'Square carousel (Instagram / LinkedIn)', fileLabel: 'instagram-square', medium: 'screen', width: 1080, height: 1080, unit: 'px', safeInset: 48, maxBytes: 8_000_000, multiCard: true, skillHint: 'od:prototype:social-carousel' },
  { id: 'podcast-cover', label: 'Podcast cover (Apple Podcasts)', fileLabel: 'podcast-cover', medium: 'screen', width: 3000, height: 3000, unit: 'px', safeInset: 48, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'ig-portrait', label: 'Instagram portrait', fileLabel: 'instagram-portrait', medium: 'screen', width: 1080, height: 1350, unit: 'px', safeInset: 48, maxBytes: 8_000_000, skillHint: 'od:prototype:poster-hero' },
  { id: 'pinterest-pin', label: 'Pinterest Pin', fileLabel: 'pinterest-pin', medium: 'screen', width: 1000, height: 1500, unit: 'px', safeInset: 48, maxBytes: 20_000_000, skillHint: 'od:prototype:poster-hero' },
  { id: 'story', label: 'Story / Reels / TikTok cover', fileLabel: 'story', medium: 'screen', width: 1080, height: 1920, unit: 'px', safeInset: 48, maxBytes: 8_000_000, skillHint: 'od:prototype:poster-hero' },
  { id: 'xhs-card', label: 'Xiaohongshu cards', fileLabel: 'xiaohongshu', medium: 'screen', width: 1080, height: 1440, unit: 'px', safeInset: 48, multiCard: true, skillHint: 'od:prototype:card-xiaohongshu' },
  { id: 'yt-thumbnail', label: 'YouTube thumbnail', fileLabel: 'youtube-thumbnail', medium: 'screen', width: 1280, height: 720, unit: 'px', safeInset: 48, maxBytes: 2_000_000, skillHint: 'od:prototype:social-youtube-thumbnail' },
  // YouTube Help: https://support.google.com/youtube/answer/10456525
  // Scale its 1235×338 safe rectangle at 2048×1152 by 1.25, then round the
  // larger centered inset up (508.75 → 509px): a conservative 1542×422px area.
  { id: 'yt-banner', label: 'YouTube channel banner', fileLabel: 'youtube-banner', medium: 'screen', width: 2560, height: 1440, unit: 'px', safeInset: 509, maxBytes: 6_000_000, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'linkedin-image', label: 'LinkedIn image', fileLabel: 'linkedin', medium: 'screen', width: 1200, height: 627, unit: 'px', safeInset: 48, maxBytes: 5_000_000, skillHint: 'od:prototype:poster-hero' },
  { id: 'og-image', label: 'Link preview (Open Graph)', fileLabel: 'link-preview', medium: 'screen', width: 1200, height: 630, unit: 'px', safeInset: 60, maxBytes: 5_000_000, skillHint: 'od:prototype:poster-hero' },
  // A small uniform inset keeps the short canvas checkable; paste-html.md documents WeChat's centered square crop separately.
  { id: 'wechat-cover', label: 'WeChat article cover', fileLabel: 'wechat-cover', medium: 'screen', width: 900, height: 383, unit: 'px', safeInset: 24, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'x-header', label: 'X header', fileLabel: 'x-header', medium: 'screen', width: 1500, height: 500, unit: 'px', safeInset: 60, maxBytes: 5_000_000, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'linkedin-banner', label: 'LinkedIn banner', fileLabel: 'linkedin-banner', medium: 'screen', width: 1584, height: 396, unit: 'px', safeInset: 60, maxBytes: 8_000_000, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'facebook-event-cover', label: 'Facebook Event Cover', fileLabel: 'facebook-event-cover', medium: 'screen', width: 1920, height: 1005, unit: 'px', safeInset: 80, maxBytes: 8_000_000, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'email-header', label: 'Email header', fileLabel: 'email-header', medium: 'screen', width: 600, height: 200, unit: 'px', safeInset: 24, maxBytes: 1_000_000, scale: 2, skillHint: 'od:prototype:email-campaign', inDefaultSheet: false },
  { id: 'banner-mrec', label: 'Display ad 300×250 (medium rectangle)', fileLabel: 'ad-300x250', medium: 'screen', width: 300, height: 250, unit: 'px', safeInset: 12, maxBytes: 150_000, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'banner-leaderboard', label: 'Display ad 728×90 (leaderboard)', fileLabel: 'ad-728x90', medium: 'screen', width: 728, height: 90, unit: 'px', safeInset: 8, maxBytes: 150_000, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'banner-skyscraper', label: 'Display ad 160×600 (wide skyscraper)', fileLabel: 'ad-160x600', medium: 'screen', width: 160, height: 600, unit: 'px', safeInset: 10, maxBytes: 150_000, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'banner-mobile', label: 'Display ad 320×50 (mobile banner)', fileLabel: 'ad-320x50', medium: 'screen', width: 320, height: 50, unit: 'px', safeInset: 4, maxBytes: 150_000, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  // Portfolio sharing (openspec add-portfolio-share-and-review): sizes and limits from share-platforms.json, with sources and dates.
  { id: 'dribbble-shot', label: 'Dribbble shot', fileLabel: 'dribbble-shot', medium: 'screen', width: 1600, height: 1200, unit: 'px', safeInset: 80, maxBytes: 10_000_000, platform: 'dribbble', skillHint: 'od:prototype:portfolio-share-pack', inDefaultSheet: false },
  { id: 'behance-module', label: 'Behance project module', fileLabel: 'behance-module', medium: 'screen', width: 1400, height: 1050, unit: 'px', safeInset: 70, maxBytes: 10_000_000, multiCard: true, platform: 'behance', skillHint: 'od:prototype:portfolio-share-pack', inDefaultSheet: false },
  { id: 'behance-cover', label: 'Behance project cover', fileLabel: 'behance-cover', medium: 'screen', width: 808, height: 632, unit: 'px', safeInset: 40, scale: 2, platform: 'behance-cover', skillHint: 'od:prototype:portfolio-share-pack', inDefaultSheet: false },
  { id: 'linkedin-document', label: 'LinkedIn document post (PDF)', fileLabel: 'linkedin-document', medium: 'screen', width: 1080, height: 1350, unit: 'px', safeInset: 64, maxBytes: 100_000_000, multiCard: true, documentPdf: true, platform: 'linkedin-document', skillHint: 'od:prototype:portfolio-share-pack', inDefaultSheet: false },
  { id: 'marketplace-cover', label: 'Marketplace cover (Upwork, Contra, Fiverr)', fileLabel: 'marketplace-cover', medium: 'screen', width: 1000, height: 750, unit: 'px', safeInset: 60, scale: 2, platform: 'upwork', skillHint: 'od:prototype:portfolio-share-pack', inDefaultSheet: false },
  // Shop images: one generic set that fits Shopify, Big Cartel and Etsy (square product images of at least 2000 px are accepted by all three).
  { id: 'shop-product', label: 'Shop product image (square)', fileLabel: 'product', medium: 'screen', width: 2048, height: 2048, unit: 'px', safeInset: 96, maxBytes: 20_000_000, skillHint: 'od:prototype:shop-pack', inDefaultSheet: false },
  { id: 'shop-banner', label: 'Shop banner (wide)', fileLabel: 'shop-banner', medium: 'screen', width: 1920, height: 800, unit: 'px', safeInset: 120, maxBytes: 20_000_000, skillHint: 'od:prototype:shop-pack', inDefaultSheet: false },
  { id: 'shop-collection', label: 'Collection banner', fileLabel: 'collection-banner', medium: 'screen', width: 1920, height: 600, unit: 'px', safeInset: 120, maxBytes: 20_000_000, skillHint: 'od:prototype:shop-pack', inDefaultSheet: false },
  { id: 'ebook-cover', label: 'Ebook cover (Kindle)', fileLabel: 'ebook-cover', medium: 'screen', width: 1600, height: 2560, unit: 'px', safeInset: 80, maxBytes: 50_000_000, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'a4', label: 'A4 (210×297 mm)', fileLabel: 'A4', medium: 'print', width: 210, height: 297, unit: 'mm', safeInset: 5, bleed: ISO_BLEED, minTypePt: 9, skillHint: 'od:prototype:poster-hero' },
  { id: 'a3', label: 'A3 (297×420 mm)', fileLabel: 'A3', medium: 'print', width: 297, height: 420, unit: 'mm', safeInset: 5, bleed: ISO_BLEED, minTypePt: 10, skillHint: 'od:prototype:poster-hero' },
  { id: 'a2', label: 'A2 (420×594 mm)', fileLabel: 'A2', medium: 'print', width: 420, height: 594, unit: 'mm', safeInset: 10, bleed: ISO_BLEED, minTypePt: 14, skillHint: 'od:prototype:poster-hero' },
  { id: 'a1', label: 'A1 (594×841 mm)', fileLabel: 'A1', medium: 'print', width: 594, height: 841, unit: 'mm', safeInset: 10, bleed: ISO_BLEED, minTypePt: 18, skillHint: 'od:prototype:poster-hero' },
  { id: 'a0', label: 'A0 (841×1189 mm)', fileLabel: 'A0', medium: 'print', width: 841, height: 1189, unit: 'mm', safeInset: 15, bleed: ISO_BLEED, minTypePt: 24, skillHint: 'od:prototype:poster-hero' },
  // Small print (openspec add-card-and-shop-formats): parcel inserts, postcards, cards. A business card also fits jewelry display cards and swing tags.
  // Landscape sheets and a 5×7 in card (openspec add-flagship-examples-wave-2): certificates, invitations.
  { id: 'a4-landscape', label: 'A4 landscape (297×210 mm)', fileLabel: 'A4-landscape', medium: 'print', width: 297, height: 210, unit: 'mm', safeInset: 8, bleed: ISO_BLEED, minTypePt: 9, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'letter-landscape', label: 'US Letter landscape (11×8.5 in)', fileLabel: 'letter-landscape', medium: 'print', width: 279.4, height: 215.9, unit: 'mm', safeInset: 8, bleed: US_BLEED, minTypePt: 9, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'card-5x7', label: 'Card 5×7 in (invitations, greeting cards)', fileLabel: 'card-5x7in', medium: 'print', width: 127, height: 177.8, unit: 'mm', safeInset: 5, bleed: US_BLEED, minTypePt: 7, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'a5', label: 'A5 (148×210 mm)', fileLabel: 'A5', medium: 'print', width: 148, height: 210, unit: 'mm', safeInset: 5, bleed: ISO_BLEED, minTypePt: 8, skillHint: 'od:prototype:poster-hero' },
  { id: 'a6', label: 'A6 (105×148 mm)', fileLabel: 'A6', medium: 'print', width: 105, height: 148, unit: 'mm', safeInset: 4, bleed: ISO_BLEED, minTypePt: 7, skillHint: 'od:prototype:poster-hero' },
  { id: 'a7', label: 'A7 (74×105 mm)', fileLabel: 'A7', medium: 'print', width: 74, height: 105, unit: 'mm', safeInset: 3, bleed: ISO_BLEED, minTypePt: 6, skillHint: 'od:prototype:poster-hero' },
  { id: 'postcard-4x6', label: 'Postcard 4×6 in', fileLabel: 'postcard', medium: 'print', width: 101.6, height: 152.4, unit: 'mm', safeInset: 4, bleed: US_BLEED, minTypePt: 7, skillHint: 'od:prototype:poster-hero' },
  { id: 'business-card', label: 'Business card (85×55 mm)', fileLabel: 'business-card', medium: 'print', width: 85, height: 55, unit: 'mm', safeInset: 3, bleed: ISO_BLEED, minTypePt: 6, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'business-card-us', label: 'Business card 3.5×2 in', fileLabel: 'business-card-us', medium: 'print', width: 88.9, height: 50.8, unit: 'mm', safeInset: 3.175, bleed: US_BLEED, minTypePt: 6, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  // Game cards: 2.5×3.5 in is the size sleeves are made for; printers cut the corners round (about 1/8 in).
  // Sources: 4OVER4 trading card guide (0.125 in bleed and safe zone, ~1/8 in corners); Board Games Maker (63.5×88.9 mm, 36 px bleed at 300 dpi).
  { id: 'trading-card', label: 'Trading card 2.5×3.5 in', fileLabel: 'trading-card', medium: 'print', width: 63.5, height: 88.9, unit: 'mm', safeInset: 3.175, bleed: US_BLEED, cornerRadius: 3.175, minTypePt: 6, multiCard: true, skillHint: 'od:prototype:card-set', inDefaultSheet: false },
  { id: 'tarot-card', label: 'Tarot card 2.75×4.75 in', fileLabel: 'tarot-card', medium: 'print', width: 69.85, height: 120.65, unit: 'mm', safeInset: 3.175, bleed: US_BLEED, cornerRadius: 3.175, minTypePt: 6, multiCard: true, skillHint: 'od:prototype:card-set', inDefaultSheet: false },
  { id: 'mini-card', label: 'Mini card 1.75×2.5 in', fileLabel: 'mini-card', medium: 'print', width: 44.45, height: 63.5, unit: 'mm', safeInset: 3.175, bleed: US_BLEED, cornerRadius: 3.175, minTypePt: 5, multiCard: true, skillHint: 'od:prototype:card-set', inDefaultSheet: false },
  { id: 'dl-card', label: 'DL card 210×99 mm (gift vouchers, rack cards)', fileLabel: 'DL-card', medium: 'print', width: 210, height: 99, unit: 'mm', safeInset: 5, bleed: ISO_BLEED, minTypePt: 7, multiCard: true, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'ticket', label: 'Event ticket 5.5×2 in, with a tear-off stub', fileLabel: 'ticket', medium: 'print', width: 139.7, height: 50.8, unit: 'mm', safeInset: 3.175, bleed: US_BLEED, minTypePt: 6, multiCard: true, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false, fold: { sides: 1, axis: 'x', panels: [[101.6, 38.1]], source: 'Common event ticket: 5.5×2 in with a 1.5 in stub on the right, perforated at 4 in.' } },
  { id: 'bookmark', label: 'Bookmark 2×6 in', fileLabel: 'bookmark', medium: 'print', width: 50.8, height: 152.4, unit: 'mm', safeInset: 3.175, bleed: US_BLEED, minTypePt: 6, multiCard: true, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'flashcard', label: 'Flashcard 5×3 in (index card)', fileLabel: 'flashcard', medium: 'print', width: 127, height: 76.2, unit: 'mm', safeInset: 3.175, bleed: US_BLEED, minTypePt: 7, multiCard: true, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  // Name badge: 4×3 in is the insert size of the common horizontal badge holder.
  { id: 'name-badge', label: 'Name badge 4×3 in', fileLabel: 'name-badge', medium: 'print', width: 101.6, height: 76.2, unit: 'mm', safeInset: 3.175, bleed: US_BLEED, minTypePt: 7, multiCard: true, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'sticker-3x3', label: 'Sticker 3×3 in', fileLabel: 'sticker-3x3', medium: 'print', width: 76.2, height: 76.2, unit: 'mm', safeInset: 3.175, bleed: 1.5875, minTypePt: 6, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false },
  { id: 'letter', label: 'US Letter (8.5×11 in)', fileLabel: 'letter', medium: 'print', width: 215.9, height: 279.4, unit: 'mm', safeInset: 5, bleed: US_BLEED, minTypePt: 9, skillHint: 'od:prototype:poster-hero' },
  { id: 'tabloid', label: 'Tabloid (11×17 in)', fileLabel: 'tabloid', medium: 'print', width: 279.4, height: 431.8, unit: 'mm', safeInset: 5, bleed: US_BLEED, minTypePt: 10, skillHint: 'od:prototype:poster-hero' },
  { id: 'poster-18x24', label: 'Poster 18×24 in', fileLabel: 'poster-18x24in', medium: 'print', width: 457.2, height: 609.6, unit: 'mm', safeInset: 10, bleed: US_BLEED, minTypePt: 14, skillHint: 'od:prototype:poster-hero' },
  // Restaurant menus (openspec add-menu-format). Folded sizes follow common roll-fold printer templates: the
  // panel that folds in is a few millimetres narrower (A4: 100/100/97 mm; US Letter: 3.6875/3.6875/3.625 in).
  { id: 'menu-a4', label: 'Menu, A4 single page', fileLabel: 'menu-A4', medium: 'print', width: 210, height: 297, unit: 'mm', safeInset: 8, bleed: ISO_BLEED, minTypePt: 9, inDefaultSheet: false, menu: { sides: 1, axis: 'x', panels: [[210]], order: [{ side: 0, index: 0, role: 'flow' }] } },
  { id: 'menu-letter', label: 'Menu, US Letter single page', fileLabel: 'menu-letter', medium: 'print', width: 215.9, height: 279.4, unit: 'mm', safeInset: 8, bleed: US_BLEED, minTypePt: 9, inDefaultSheet: false, menu: { sides: 1, axis: 'x', panels: [[215.9]], order: [{ side: 0, index: 0, role: 'flow' }] } },
  { id: 'menu-a3', label: 'Menu, A3 single page', fileLabel: 'menu-A3', medium: 'print', width: 297, height: 420, unit: 'mm', safeInset: 10, bleed: ISO_BLEED, minTypePt: 9, inDefaultSheet: false, menu: { sides: 1, axis: 'x', panels: [[297]], order: [{ side: 0, index: 0, role: 'flow' }] } },
  { id: 'menu-tabloid', label: 'Menu, tabloid (11×17 in) single page', fileLabel: 'menu-tabloid', medium: 'print', width: 279.4, height: 431.8, unit: 'mm', safeInset: 10, bleed: US_BLEED, minTypePt: 9, inDefaultSheet: false, menu: { sides: 1, axis: 'x', panels: [[279.4]], order: [{ side: 0, index: 0, role: 'flow' }] } },
  { id: 'menu-dl', label: 'Menu insert, DL (99×210 mm)', fileLabel: 'menu-DL', medium: 'print', width: 99, height: 210, unit: 'mm', safeInset: 6, bleed: ISO_BLEED, minTypePt: 9, inDefaultSheet: false, menu: { sides: 1, axis: 'x', panels: [[99]], order: [{ side: 0, index: 0, role: 'flow' }] } },
  { id: 'menu-4x9', label: 'Menu insert, 4×9 in', fileLabel: 'menu-4x9in', medium: 'print', width: 101.6, height: 228.6, unit: 'mm', safeInset: 6, bleed: US_BLEED, minTypePt: 9, inDefaultSheet: false, menu: { sides: 1, axis: 'x', panels: [[101.6]], order: [{ side: 0, index: 0, role: 'flow' }] } },
  { id: 'menu-a4-trifold', label: 'Menu, A4 tri-fold (folds to 100×210 mm)', fileLabel: 'menu-A4-trifold', medium: 'print', width: 297, height: 210, unit: 'mm', safeInset: 6, bleed: ISO_BLEED, minTypePt: 9, inDefaultSheet: false, menu: { sides: 2, axis: 'x', panels: [[97, 100, 100], [100, 100, 97]], order: [{ side: 0, index: 2, role: 'cover' }, { side: 0, index: 0, role: 'flow' }, { side: 1, index: 0, role: 'flow' }, { side: 1, index: 1, role: 'flow' }, { side: 1, index: 2, role: 'flow' }, { side: 0, index: 1, role: 'back' }], source: 'Roll-fold template: panels 100/100/97 mm, the inside flap narrower (common A4 tri-fold printer templates).' } },
  { id: 'menu-letter-trifold', label: 'Menu, US Letter tri-fold (folds to 3.69×8.5 in)', fileLabel: 'menu-letter-trifold', medium: 'print', width: 279.4, height: 215.9, unit: 'mm', safeInset: 6, bleed: US_BLEED, minTypePt: 9, inDefaultSheet: false, menu: { sides: 2, axis: 'x', panels: [[92.08, 93.66, 93.66], [93.66, 93.66, 92.08]], order: [{ side: 0, index: 2, role: 'cover' }, { side: 0, index: 0, role: 'flow' }, { side: 1, index: 0, role: 'flow' }, { side: 1, index: 1, role: 'flow' }, { side: 1, index: 2, role: 'flow' }, { side: 0, index: 1, role: 'back' }], source: 'Roll-fold template: panels 3.6875/3.6875/3.625 in, the inside flap narrower (common US Letter tri-fold printer templates).' } },
  // Tri-fold brochures (openspec add-flagship-examples-wave-2): the menu tri-fold panels without the menu planning.
  // Card 1 is the outside (inside flap, back, cover from left to right), card 2 the inside.
  { id: 'brochure-a4-trifold', label: 'Brochure, A4 tri-fold (folds to 100×210 mm)', fileLabel: 'brochure-A4-trifold', medium: 'print', width: 297, height: 210, unit: 'mm', safeInset: 6, bleed: ISO_BLEED, minTypePt: 8, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false, fold: { sides: 2, axis: 'x', panels: [[97, 100, 100], [100, 100, 97]], source: 'Roll-fold template: panels 100/100/97 mm, the inside flap narrower (common A4 tri-fold printer templates).' } },
  { id: 'brochure-letter-trifold', label: 'Brochure, US Letter tri-fold (folds to 3.69×8.5 in)', fileLabel: 'brochure-letter-trifold', medium: 'print', width: 279.4, height: 215.9, unit: 'mm', safeInset: 6, bleed: US_BLEED, minTypePt: 8, skillHint: 'od:prototype:poster-hero', inDefaultSheet: false, fold: { sides: 2, axis: 'x', panels: [[92.08, 93.66, 93.66], [93.66, 93.66, 92.08]], source: 'Roll-fold template: panels 3.6875/3.6875/3.625 in, the inside flap narrower (common US Letter tri-fold printer templates).' } },
  { id: 'menu-a3-bifold', label: 'Menu, A3 bi-fold (folds to A4)', fileLabel: 'menu-A3-bifold', medium: 'print', width: 420, height: 297, unit: 'mm', safeInset: 8, bleed: ISO_BLEED, minTypePt: 9, inDefaultSheet: false, menu: { sides: 2, axis: 'x', panels: [[210, 210], [210, 210]], order: [{ side: 0, index: 1, role: 'cover' }, { side: 1, index: 0, role: 'flow' }, { side: 1, index: 1, role: 'flow' }, { side: 0, index: 0, role: 'back' }], source: 'Half fold: two equal A4 panels per side.' } },
  { id: 'menu-tabloid-bifold', label: 'Menu, tabloid bi-fold (folds to US Letter)', fileLabel: 'menu-tabloid-bifold', medium: 'print', width: 431.8, height: 279.4, unit: 'mm', safeInset: 8, bleed: US_BLEED, minTypePt: 9, inDefaultSheet: false, menu: { sides: 2, axis: 'x', panels: [[215.9, 215.9], [215.9, 215.9]], order: [{ side: 0, index: 1, role: 'cover' }, { side: 1, index: 0, role: 'flow' }, { side: 1, index: 1, role: 'flow' }, { side: 0, index: 0, role: 'back' }], source: 'Half fold: two equal Letter panels per side.' } },
  { id: 'menu-a6-tent', label: 'Table tent, A6 faces (folded A5 sheet)', fileLabel: 'table-tent-A6', medium: 'print', width: 105, height: 296, unit: 'mm', safeInset: 6, bleed: ISO_BLEED, minTypePt: 9, inDefaultSheet: false, menu: { sides: 1, axis: 'y', panels: [[148, 148]], order: [{ side: 0, index: 1, role: 'flow' }, { side: 0, index: 0, role: 'flow', rotated: true }], source: 'Tent fold: one sheet folded across the middle, two A6 faces back to back; the top face prints upside down.' } },
  { id: 'menu-4x6-tent', label: 'Table tent, 4×6 in faces', fileLabel: 'table-tent-4x6in', medium: 'print', width: 101.6, height: 304.8, unit: 'mm', safeInset: 6, bleed: US_BLEED, minTypePt: 9, inDefaultSheet: false, menu: { sides: 1, axis: 'y', panels: [[152.4, 152.4]], order: [{ side: 0, index: 1, role: 'flow' }, { side: 0, index: 0, role: 'flow', rotated: true }], source: 'Tent fold: one sheet folded across the middle, two 4×6 in faces back to back; the top face prints upside down.' } },
  // Menu boards (openspec add-menu-channels): text sized from a 3 m viewing distance.
  { id: 'menu-board-1080p', label: 'Menu board, 1920×1080 screen', fileLabel: 'menu-board-1080p', medium: 'screen', width: 1920, height: 1080, unit: 'px', safeInset: 64, multiCard: true, inDefaultSheet: false, menu: { sides: 1, axis: 'x', panels: [[1920]], order: [{ side: 0, index: 0, role: 'flow' }], viewingDistanceM: 3 } },
  { id: 'menu-board-1080p-portrait', label: 'Menu board, 1080×1920 screen', fileLabel: 'menu-board-1080p-portrait', medium: 'screen', width: 1080, height: 1920, unit: 'px', safeInset: 64, multiCard: true, inDefaultSheet: false, menu: { sides: 1, axis: 'x', panels: [[1080]], order: [{ side: 0, index: 0, role: 'flow' }], viewingDistanceM: 3 } },
  { id: 'menu-board-4k', label: 'Menu board, 3840×2160 screen', fileLabel: 'menu-board-4k', medium: 'screen', width: 3840, height: 2160, unit: 'px', safeInset: 128, multiCard: true, inDefaultSheet: false, menu: { sides: 1, axis: 'x', panels: [[3840]], order: [{ side: 0, index: 0, role: 'flow' }], viewingDistanceM: 3 } },
  { id: 'menu-board-4k-portrait', label: 'Menu board, 2160×3840 screen', fileLabel: 'menu-board-4k-portrait', medium: 'screen', width: 2160, height: 3840, unit: 'px', safeInset: 128, multiCard: true, inDefaultSheet: false, menu: { sides: 1, axis: 'x', panels: [[2160]], order: [{ side: 0, index: 0, role: 'flow' }], viewingDistanceM: 3 } },
  // Photo books (openspec add-photo-book-layout): one entry per page size; spreads are two of these side by side.
  { id: 'photobook-square-20', label: 'Photo book, square 20 cm', fileLabel: 'photobook-20cm', medium: 'print', width: 200, height: 200, unit: 'mm', safeInset: 8, bleed: ISO_BLEED, minTypePt: 8, inDefaultSheet: false, book: { gutter: 10, pages: BOOK_PAGES } },
  { id: 'photobook-square-30', label: 'Photo book, square 30 cm', fileLabel: 'photobook-30cm', medium: 'print', width: 300, height: 300, unit: 'mm', safeInset: 10, bleed: ISO_BLEED, minTypePt: 9, inDefaultSheet: false, book: { gutter: 12, pages: BOOK_PAGES } },
  { id: 'photobook-portrait-8x10', label: 'Photo book, portrait 8×10 in', fileLabel: 'photobook-8x10in', medium: 'print', width: 203.2, height: 254, unit: 'mm', safeInset: 8, bleed: US_BLEED, minTypePt: 8, inDefaultSheet: false, book: { gutter: 10, pages: BOOK_PAGES } },
  { id: 'photobook-square-8in', label: 'Photo book, square 8×8 in', fileLabel: 'photobook-8in', medium: 'print', width: 203.2, height: 203.2, unit: 'mm', safeInset: 8, bleed: US_BLEED, minTypePt: 8, inDefaultSheet: false, book: { gutter: 10, pages: BOOK_PAGES } },
  { id: 'photobook-square-8.5in', label: 'Photo book, square 8.5×8.5 in', fileLabel: 'photobook-8-5in', medium: 'print', width: 215.9, height: 215.9, unit: 'mm', safeInset: 8, bleed: US_BLEED, minTypePt: 8, inDefaultSheet: false, book: { gutter: 10, pages: BOOK_PAGES } },
  { id: 'photobook-square-12in', label: 'Photo book, square 12×12 in', fileLabel: 'photobook-12in', medium: 'print', width: 304.8, height: 304.8, unit: 'mm', safeInset: 10, bleed: US_BLEED, minTypePt: 9, inDefaultSheet: false, book: { gutter: 12, pages: BOOK_PAGES } },
  { id: 'photobook-landscape-11x8.5', label: 'Photo book, landscape 11×8.5 in', fileLabel: 'photobook-11x8-5in', medium: 'print', width: 279.4, height: 215.9, unit: 'mm', safeInset: 8, bleed: US_BLEED, minTypePt: 8, inDefaultSheet: false, book: { gutter: 10, pages: BOOK_PAGES } },
  { id: 'photobook-landscape-a4', label: 'Photo book, landscape A4', fileLabel: 'photobook-a4-landscape', medium: 'print', width: 297, height: 210, unit: 'mm', safeInset: 8, bleed: ISO_BLEED, minTypePt: 8, inDefaultSheet: false, book: { gutter: 10, pages: BOOK_PAGES } },
  { id: 'photobook-portrait-a4', label: 'Photo book, portrait A4', fileLabel: 'photobook-a4', medium: 'print', width: 210, height: 297, unit: 'mm', safeInset: 8, bleed: ISO_BLEED, minTypePt: 8, inDefaultSheet: false, book: { gutter: 10, pages: BOOK_PAGES } },
  { id: 'photobook-portrait-8.5x11', label: 'Photo book, portrait 8.5×11 in', fileLabel: 'photobook-8-5x11in', medium: 'print', width: 215.9, height: 279.4, unit: 'mm', safeInset: 8, bleed: US_BLEED, minTypePt: 8, inDefaultSheet: false, book: { gutter: 10, pages: BOOK_PAGES } },
  { id: 'poster-24x36', label: 'Poster 24×36 in', fileLabel: 'poster-24x36in', medium: 'print', width: 609.6, height: 914.4, unit: 'mm', safeInset: 12, bleed: US_BLEED, minTypePt: 18, skillHint: 'od:prototype:poster-hero' },
];

export const FORMATS: Readonly<Record<string, CanvasFormat>> = Object.freeze(Object.fromEntries(LIST.map((f) => [f.id, f])));
export const FORMAT_IDS: readonly string[] = LIST.map((f) => f.id);
/** The shapes a shape sheet shows when no presets are named. */
export const DEFAULT_SHEET_FORMAT_IDS: readonly string[] = LIST.filter((f) => f.inDefaultSheet !== false).map((f) => f.id);

export function getFormat(id: string | undefined): CanvasFormat | undefined {
  return id === undefined ? undefined : FORMATS[id];
}

export function unknownFormatError(id: string): string {
  return `Unknown format "${id}". Valid format ids: ${FORMAT_IDS.join(', ')}.`;
}

/** One line per format, for tool descriptions. */
export function formatCatalogSummary(): string {
  return LIST.map((f) => `${f.id} (${f.unit === 'px' ? `${f.width}×${f.height}px` : `${f.width}×${f.height}mm print`})`).join(', ');
}

export const MM_PER_INCH = 25.4;
export const CSS_PX_PER_INCH = 96;
export const mmToPx = (mm: number): number => (mm * CSS_PX_PER_INCH) / MM_PER_INCH;
export const pxToMm = (px: number): number => (px * MM_PER_INCH) / CSS_PX_PER_INCH;

/** Rounds to 0.01 mm, which keeps 3.175-mm bleeds readable without float noise. */
const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Trim plus bleed on every side, in mm. A screen format's box is its own size. */
export function bleedBox(format: CanvasFormat, bleed = format.bleed ?? 0): { width: number; height: number; bleed: number } {
  if (format.medium === 'screen') return { width: format.width, height: format.height, bleed: 0 };
  return { width: round2(format.width + 2 * bleed), height: round2(format.height + 2 * bleed), bleed };
}

const fmt = (n: number): string => String(round2(n));

/** The "Canvas" section appended to a brief when a format is given (poster-formats spec). */
const SHARED_CANVAS_RULES = `Every \`[data-od-field="<column>"]\` element marks text (or an \`img\` \`src\` / \`a\` \`href\`) that can be filled per row from a spreadsheet at export time, so give such fields room for longer values (\`text-wrap: balance\`, no fixed one-line widths). Put any QR code in as inline SVG carrying \`data-od-qr="<the encoded text>"\` (make one with create_feima_design_qr_code; never draw a fake one) or mark its slot \`data-od-qr-field="<column>"\` for a per-row code. Before exporting, run export_feima_design_artifact with \`checkOnly: true\` and fix every preflight error it reports.`;

/** Print pieces with rounded corners (cards): the printer cuts the round, so the design keeps square corners. */
function cornerRule(format: CanvasFormat): string {
  if (!format.cornerRadius) return '';
  return `- **Rounded corners:** the printer cuts the corners round (${fmt(format.cornerRadius)} mm radius). Keep the card's corners square with the background running into the bleed (never \`border-radius\` on the card), and keep text, numbers and icons clear of the corners. Preflight warns with \`corner-clearance\` when something sits in one.\n`;
}

export function composeCanvasSection(format: CanvasFormat): string {
  const shared = SHARED_CANVAS_RULES;
  if (format.medium === 'screen') {
    const cards = format.multiCard
      ? 'For several cards, stack them vertically in the one HTML file, each its own `[data-od-card]` element at exactly this size.'
      : 'The design is **one** `[data-od-card]` element at exactly this size.';
    return `## Canvas — ${format.label} (\`${format.id}\`)\n\n- Size: **${format.width}×${format.height} px**. ${cards} Give the card \`overflow: hidden\` and a fixed \`width\`/\`height\` in px.\n- Safe area: keep all text, logos and key subjects at least **${format.safeInset}px** inside the card's edges. Backgrounds can run to the edge.\n- Make the hook readable at thumbnail size.\n\n${shared}`;
  }
  const box = bleedBox(format);
  return `## Canvas — ${format.label} print (\`${format.id}\`)\n\nThis is a **print** piece. A print shop trims it to ${fmt(format.width)}×${fmt(format.height)} mm, and needs artwork that runs ${fmt(box.bleed)} mm past every trim edge (bleed) so no white slivers show after cutting.\n\n- The design is **one** \`[data-od-card]\` element${format.multiCard ? ' for the front' : ''} sized **${fmt(box.width)}mm × ${fmt(box.height)}mm** (the trim size plus ${fmt(box.bleed)} mm bleed on every side), with \`overflow: hidden\`, \`position: relative\` and \`box-sizing: border-box\`.${format.multiCard ? ' For a card back, add a second card the same size after it, `<div data-od-card data-od-side="back">`; export writes the faces as `-front` and `-back`. For a set, design one front and fill each card from a spreadsheet with `data-od-field`, rather than one card per element.' : ''} Use \`mm\` (or \`px\`) for the card; **never** viewport units (\`vw\`, \`vh\`, \`vmin\`), which change between the preview and the printer.\n- Page setup: \`body { margin: 0 }\`, and nothing else on the page outside the card${format.multiCard ? 's' : ''}.\n- Full-bleed backgrounds, photos and color fields fill the whole card, out to its edges.\n- Text, logos, QR codes and anything that must not be cut sit at least **${fmt(box.bleed + format.safeInset)} mm** inside the card's edges (bleed ${fmt(box.bleed)} mm plus a ${fmt(format.safeInset)} mm safe margin).\n- Minimum type size: **${format.minTypePt} pt** for any text meant to be read (1 pt = 1/72 in; \`font-size: ${format.minTypePt}pt\` works directly). ${format.width < 160 ? 'This piece is read in the hand: keep a clear hierarchy with few sizes.' : 'Headlines should be several times larger: a poster is read from a distance.'}\n${cornerRule(format)}- Raster images need at least 150 ppi at their printed size (an image printed 100 mm wide needs at least 591 px). Prefer SVG and CSS for graphics.\n- Colors print from RGB; very saturated screen colors (neon greens, electric blues) come out duller on paper.\n\n${shared}`;
}

/** A3: the default shape of a fluid poster brief that names no format. */
export const DEFAULT_FLUID_FORMAT_ID = 'a3';

/**
 * Resolves a brief's canvas: fluid by default for print formats, fixed for screen
 * formats (social recipes need exact pixels), and no canvas at all when neither a
 * format nor `fluid: true` is given. `fluid: true` alone defaults the shape to A3.
 */
export function resolveBriefCanvas(formatId: string | undefined, fluid: boolean | undefined): { format?: CanvasFormat; fluid: boolean } | { error: string } {
  const format = getFormat(formatId);
  if (formatId !== undefined && !format) return { error: unknownFormatError(formatId) };
  if (!format) return fluid ? { format: FORMATS[DEFAULT_FLUID_FORMAT_ID], fluid: true } : { fluid: false };
  return { format, fluid: fluid ?? format.medium === 'print' };
}

/** True when the HTML has a `[data-od-card]` element that also carries `data-od-fluid`. */
export function isFluidHtml(html: string): boolean {
  for (const m of html.matchAll(/<[a-z][\w-]*\b([^>]*)>/gi)) {
    const attrs = m[1];
    if (/(?:^|\s)data-od-card(?=[\s=/]|$)/i.test(attrs) && /(?:^|\s)data-od-fluid(?=[\s=/]|$)/i.test(attrs)) return true;
  }
  return false;
}

/** The "Canvas" section for a fluid brief (fluid-canvas spec): one design, any shape, chosen at export. */
export function composeFluidCanvasSection(format: CanvasFormat): string {
  const print = format.medium === 'print';
  const unit = print ? 'mm' : 'px';
  const w = `${fmt(format.width)}${unit}`;
  const h = `${fmt(format.height)}${unit}`;
  // 48px covers every screen format's safe margin, and is wider than every print safe area at its own size.
  const safe = print ? 'calc(var(--od-bleed) + max(48px, 6cqmin))' : 'max(48px, 6cqmin)';
  const typeRule = print
    ? `Body text at least **${format.minTypePt} pt** at this size: write it as \`font-size: max(${format.minTypePt}pt, 2.4cqmin)\` so it never drops below that on smaller shapes. Headlines are much larger, in \`cqmin\`/\`cqw\`.`
    : 'Body text at least 14px at this size: write it as `font-size: max(14px, 2.4cqmin)`. Headlines are much larger, in `cqmin`/`cqw`.';
  return `## Canvas — fluid poster, default shape ${format.label} (\`${format.id}\`)

This design is **fluid**: one file that reflows to any shape. Its default shape is ${fmt(format.width)}×${fmt(format.height)} ${unit}${print ? ' (trim size)' : ''}, but the user can pick another shape (A-series, US poster sizes, Instagram, Story, X) at export or in the preview, and export resizes the card by changing two CSS variables. Build it so every shape works.

\`\`\`html
<div data-od-card data-od-fluid>
  <div class="od-safe"> … all text, logos and QR codes … </div>
</div>
\`\`\`

\`\`\`css
body { margin: 0; }
[data-od-card] {
  --od-w: ${w}; --od-h: ${h};  /* the default shape; export overrides these */
  --od-bleed: 0mm;              /* export sets this for print; never set it yourself */
  width: calc(var(--od-w) + 2 * var(--od-bleed));
  height: calc(var(--od-h) + 2 * var(--od-bleed));
  container-type: size; position: relative; overflow: hidden; box-sizing: border-box;
}
.od-safe { position: absolute; inset: ${safe}; }
@container (aspect-ratio > 1.2) { /* wide shapes (X 16:9, landscape): e.g. headline left, details right */ }
@container (aspect-ratio < 0.6) { /* tall shapes (Story 9:16): e.g. bigger headline, more vertical rhythm */ }
\`\`\`

- **Size everything inside the card relative to it:** \`cqw\`, \`cqh\`, \`cqmin\`, \`%\`, \`em\` or \`fr\`. No \`px\`, \`mm\` or \`pt\` sizes except hairline borders (2px or less) and the \`max(…)\` minimums below. Preflight renders the poster at a second size and flags anything that didn't scale. Never use viewport units (\`vw\`, \`vh\`).
- **Lay out for three bands:** the default (portrait, about 1:1.3 to 1:1.6, which covers every print poster and Instagram 4:5), wide (\`aspect-ratio > 1.2\`) and tall (\`aspect-ratio < 0.6\`). Prefer grid/flex flow over absolute positions so blocks can't collide when the shape changes.
- **What to drop on small or extreme shapes:** mark secondary elements \`data-od-priority="2"\` (supporting details) or \`"3"\` (decoration) and hide them with \`display: none\` inside the wide or tall rule when space is tight. Never hide the headline, date/time/place, call to action, QR code or logo.
- **Photos:** \`object-fit: cover\` with an \`object-position\` on the part that matters (e.g. a face at \`50% 25%\`), so wide and tall crops keep it.
- ${typeRule}
${format.id === 'yt-banner' ? '- **YouTube crop:** at the 2560×1440 default size, keep text and logos in the centered 1542×422 px area (509 px from each edge); adapt the layout for this size instead of relying on the generic fluid inset. Backgrounds fill the entire canvas.\n' : ''}${print ? '- **Bleed:** build at the trim size. Backgrounds fill the whole card; export grows the card by the bleed and moves `.od-safe` in by the same amount.\n' + cornerRule(format) + '- Raster images need at least 150 ppi at their printed size; prefer SVG and CSS for graphics.\n' : ''}
${SHARED_CANVAS_RULES}`;
}

/**
 * The `metadata` registration writes. Re-registering an artifact (after an edit,
 * say) keeps what its manifest already recorded (the default shape, export and
 * share records, remix origin), then sets the canvas `format` when one is given
 * and `fluid` from the HTML as it is now. Undefined when there is nothing to record.
 */
export async function posterRegistrationMetadata(workspaceRoot: string, entryPath: string, format: string | undefined): Promise<Record<string, unknown> | undefined> {
  const abs = path.resolve(workspaceRoot, entryPath);
  let html = '';
  try {
    html = await fs.readFile(abs, 'utf8');
  } catch {
    // A missing entry is reported by the manifest writer itself.
  }
  let previous: Record<string, unknown> = {};
  try {
    const manifest = JSON.parse(await fs.readFile(`${abs}.artifact.json`, 'utf8'));
    if (manifest?.metadata && typeof manifest.metadata === 'object' && !Array.isArray(manifest.metadata)) previous = manifest.metadata;
  } catch {
    // First registration, or an unreadable sidecar: nothing to keep.
  }
  const metadata: Record<string, unknown> = { ...previous };
  if (format) metadata.format = format;
  if (isFluidHtml(html)) metadata.fluid = true;
  else delete metadata.fluid;
  return Object.keys(metadata).length > 0 ? metadata : undefined;
}
