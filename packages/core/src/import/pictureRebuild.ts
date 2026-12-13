// Picture route for the file import (openspec add-design-file-import). A PNG,
// JPEG or WebP (or a scanned PDF page) holds no structure to read, so the kit
// can't rebuild it alone: it returns `needs-visual-rebuild` steps with the
// page size and the picture's colours, the agent looks at the picture and
// writes the page, and calls back with the HTML and the regions to cut from
// the original (photos, logos, art). The kit saves the crops, writes the page
// at the picture's size, checks it against the picture and marks it as an
// approximate reconstruction.
import * as cheerio from 'cheerio';
import { screenshotPalette } from '../generation/screenshotPalette';
import { escAttr, px } from './layoutWriter';

/** The longest side of a design made from a picture, in CSS px. */
export const PICTURE_PAGE_MAX = 1600;

/** Pixel size of a PNG, JPEG or WebP from its header; undefined when unreadable. */
export function pictureSize(data: Buffer): { width: number; height: number } | undefined {
  if (data.length >= 24 && data.readUInt32BE(0) === 0x89504e47) return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
  if (data.length > 4 && data[0] === 0xff && data[1] === 0xd8) {
    let i = 2;
    while (i + 9 < data.length) {
      if (data[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = data[i + 1]!;
      const len = data.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { height: data.readUInt16BE(i + 5), width: data.readUInt16BE(i + 7) };
      i += 2 + len;
    }
    return undefined;
  }
  if (data.length >= 30 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = data.toString('ascii', 12, 16);
    if (chunk === 'VP8 ') return { width: data.readUInt16LE(26) & 0x3fff, height: data.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L') {
      const b = data.readUInt32LE(21);
      return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8X') return { width: 1 + data.readUIntLE(24, 3), height: 1 + data.readUIntLE(27, 3) };
  }
  return undefined;
}

/** The design's size for a picture: its pixel size, scaled down so the longest side is at most PICTURE_PAGE_MAX. */
export function designSizeFor(pixels: { width: number; height: number }): { width: number; height: number; scale: number } {
  const scale = Math.min(1, PICTURE_PAGE_MAX / Math.max(pixels.width, pixels.height));
  return { width: Math.round(pixels.width * scale), height: Math.round(pixels.height * scale), scale };
}

/** The picture's main colours, darkest-to-lightest roles first. */
export function pictureColors(png: Buffer): string[] {
  try {
    const p = screenshotPalette(png);
    const hex = (c: { rgb: number[] }) => `#${c.rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
    const roles = Object.entries(p.roles).map(([role, c]) => `${role.replace(/^--/, '')} ${hex(c!)}`);
    const others = p.clusters.slice(0, 8).map(hex).filter((h) => !roles.some((r) => r.endsWith(h)));
    return [...roles, ...others];
  } catch {
    return [];
  }
}

export interface PendingRebuild {
  page: number;
  /** Design size, CSS px. */
  width: number;
  height: number;
  /** The picture to look at, workspace-relative. */
  reference: string;
  colors: string[];
  /** Why this page goes the picture route. */
  why: 'picture' | 'scan';
  /** A clean plate (the picture with its text removed) measured against the picture (openspec add-clean-plate-rebuild). */
  plate?: PlateInfo;
}

export interface PlateInfo {
  /** Workspace-relative path of the saved plate, when it was accepted. */
  path?: string;
  /** The plate's path as the page uses it (assets/plate-<page>.png). */
  src?: string;
  source: 'editor' | 'canva' | 'kit-fill';
  verdict: 'ok' | 'drift' | 'redrawn';
  drift: number;
  /** Text blocks in page px, with their ink colour. */
  blocks: Array<{ x: number; y: number; w: number; h: number; ink: string; kind: 'text' | 'art' }>;
}

/** What to do without a clean plate: where one comes from, in order. */
export function plateSourcesText(input: { tool: string; canva?: boolean }): string {
  return `## If the words are painted into the art

In a flat picture the lettering is part of the pixels: a poster from an image model (Gemini's Nano Banana, ChatGPT, Midjourney, made in this chat or long before), a screenshot, a photo of a printed flyer, an exported PNG. Where the words sit on art or a photo rather than a plain box, a crop of that art keeps the old words and live text on top doubles them, so don't crop it. Get a clean plate, the same picture with the text removed, and call \`${input.tool}\` again with it before writing the page:

1. **An image editor the person has.** If this chat can't edit pictures, ask them to open the picture in the image tool that made it, or any they use (Gemini, ChatGPT; a new chat is fine), and send: "Remove all text from this image. Change nothing else: keep the size, the layout, the colours and every other detail." Bring the result in the same way as the picture and import it as \`cleanPlate\` (a path or base64 data; in ChatGPT, \`plateFile\`).
2. **Canva**${input.canva === false ? ' (not connected here)' : ''}: with the Canva connector, upload the picture and use its \`separate-image-layers\` tool, which splits a flat graphic into text, objects and background; then import that design with import_feima_design_canva_design instead. Photos convert poorly.
3. **The kit fills it.** Call again with \`plateFill\`: the text boxes you see, in page px (\`[{ "x": …, "y": …, "w": …, "h": … }]\`). The kit fills each box from its surroundings where the art there is plain (flat colour, gradients) and leaves detailed ones alone, naming them.

The kit then measures where each line of text was and its colour, so you place the live text exactly.`;
}

function plateText(p: PendingRebuild): string {
  const plate = p.plate!;
  const text = plate.blocks.filter((b) => b.kind === 'text');
  const lines = text.map((b, i) => `  ${i + 1}. x ${b.x}, y ${b.y}, ${b.w}×${b.h} px, ink ${b.ink}`).join('\n');
  return `- Clean plate (${plate.source === 'kit-fill' ? 'filled by the kit' : plate.source === 'canva' ? 'from Canva' : 'from an image editor'}, drift ${(plate.drift * 100).toFixed(1)}%): \`${plate.src}\`. Put it as the page's first child, \`<img class="od-plate" src="${plate.src}" alt="" style="position:absolute;inset:0;width:100%;height:100%">\`, and don't crop art from the original. Measured text blocks (one per line of lettering, read the words from the original):\n${lines || '  (none found)'}\n  Set each block as live text at its box, in its ink colour, in the nearest Google Font at a size that fills the box's height.`;
}

export function composeVisualRebuildSteps(input: { tool: string; pending: PendingRebuild[]; callArgs: string; hosted?: boolean; canva?: boolean }): string {
  const pages = input.pending
    .map((p) => `- Page ${p.page}${p.why === 'scan' ? ' (a scan: no text layer)' : ''}: ${p.width}×${p.height} px. Look at \`${p.reference}\`.${p.colors.length ? ` Its colours: ${p.colors.join(', ')}.` : ''}${p.plate?.src ? `\n${plateText(p)}` : ''}`)
    .join('\n');
  const needPlate = input.pending.some((p) => !p.plate?.src);
  return `# Rebuild from a picture

The kit can't read structure from a picture, so you rebuild it by eye and the kit checks the result against the picture. The result is a reconstruction, never an exact copy: say so to the person.

${pages}

For each page:
1. Open the picture with your own file or image tool${input.hosted ? ' (it is in the workspace on the server; read it with read_feima_design_source if you can\'t open it directly)' : ''} and read it: the text, the layout, the colours.
2. Write the page as one HTML document whose body holds one root element: \`<div class="od-import-page" data-od-card data-od-import-page="<page>" style="position:relative;width:<width>px;height:<height>px;overflow:hidden">\`. Inside it, place each part with absolute positions in px on that page, or with flex and grid where the layout is regular. Real text for every word you can read, in the nearest Google Font (link it in the head) at the size and weight you see. Plain shapes and colour blocks as CSS.
3. Photos, logos, illustrations and anything you can't draw in CSS: don't redraw them. Name a crop of the picture for each one (\`{ "name": "hero-photo", "x": …, "y": …, "w": …, "h": … }\` in page px) and use \`assets/<name>.png\` (or \`.jpg\` with \`"type": "jpeg"\` for photos) in an \`<img>\` at that box. Don't crop regions that are mostly text. With a clean plate, the plate already holds the art: crop only what must sit above the text.
4. Call \`${input.tool}\` again with ${input.callArgs} and \`rebuilds: [{ "page": <page>, "html": "<the document>", "crops": [ … ] }]\`.

The kit saves the crops, writes the page, compares it with the picture (import-fidelity), and marks it \`origin.approximate\`.${needPlate ? `\n\n${plateSourcesText({ tool: input.tool, canva: input.canva })}` : ''}`;
}

/** Google families a document links to (fonts.googleapis.com css2 links). */
export function linkedFamilies(html: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(/fonts\.googleapis\.com\/css2?\?([^"'>\s]+)/g)) {
    for (const fam of m[1]!.replace(/&amp;/g, '&').split('&')) {
      const f = /^family=([^:&]+)/.exec(fam)?.[1];
      if (f) out.add(decodeURIComponent(f.replace(/\+/g, ' ')));
    }
  }
  return [...out];
}

/**
 * The agent's page, made safe to keep as a design: one root marked as the
 * page at the right size (wrapped in one when it isn't), scripts and outside
 * pictures removed. Returns the document, the root for a deck, and the fonts.
 */
export function acceptRebuildHtml(html: string, page: { number: number; width: number; height: number; title: string }): { html: string; body: string; families: string[]; notes: string[] } {
  const notes: string[] = [];
  const $ = cheerio.load(html);
  if ($('script').length) {
    $('script').remove();
    notes.push('scripts removed');
  }
  $('img[src]').each((_, el) => {
    const src = $(el).attr('src') ?? '';
    if (/^(https?:)?\/\//i.test(src) || /^javascript:/i.test(src)) {
      $(el).attr('src', '');
      notes.push(`an outside picture (${src.slice(0, 60)}) removed: crop it from the original instead`);
    }
  });
  let root = $('[data-od-import-page]').first();
  if (!root.length) {
    const inner = $('body').html() ?? '';
    $('body').html(`<div class="od-import-page" data-od-card data-od-import-page="${page.number}">${inner}</div>`);
    root = $('[data-od-import-page]').first();
    notes.push('the page had no root marked data-od-import-page, so its body was wrapped in one');
  }
  root.attr('data-od-import-page', String(page.number));
  root.attr('data-od-card', '');
  root.addClass('od-import-page');
  const style = (root.attr('style') ?? '').replace(/(^|;)\s*(width|height|position|overflow)\s*:[^;]*/gi, '');
  root.attr('style', `position:relative;width:${px(page.width)};height:${px(page.height)};overflow:hidden;${style.replace(/^;+/, '')}`);
  if (!$('title').length) $('head').append(`<title>${escAttr(page.title)}</title>`);
  if (!$('meta[charset]').length) $('head').prepend('<meta charset="utf-8">');
  $('body').attr('data-od-source', 'file');
  const out = `<!doctype html>\n${$.html().replace(/^<!DOCTYPE html>\s*/i, '')}\n`;
  return { html: out, body: $.html(root), families: linkedFamilies(html), notes };
}
