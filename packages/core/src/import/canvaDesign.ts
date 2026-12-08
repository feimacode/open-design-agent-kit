// Canva design import (openspec add-canva-design-import). Canva's connector,
// asked to open an editing transaction, returns each page's structure: its
// size and background, and per element a box, rotation, opacity, type, text
// runs with their formatting and image fills with their crop. Fonts come only
// as opaque refs, and pictures only as small thumbnails, so the design's PPTX
// export supplies the font names (text runs) and the full-size pictures (its
// media), and a PNG export is the reference image. The agent reads all of
// this with its own Canva connector, always cancelling the transaction; this
// module never contacts Canva. It downloads export links only from Canva's
// export host (canvaLink.ts), rebuilds one fixed-size HTML design per page,
// and records where it came from, so importing again updates the same designs.
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import JSZip from 'jszip';
import type { Finding } from '../poster/preflight';
import { readArtifact, writeArtifactManifest } from '../vendored/artifactCreate';
import type { JsonRecord } from '../vendored/artifactManifest';
import { DEFAULT_CANVA_EXPORT_HOSTS, fetchExportFile, isAllowedExportUrl, parseCanvaUrl, type CanvaLinkRef } from '../generation/canvaLink';

export const CANVA_IMPORTS_DIR = 'imports';
export const CANVA_IMPORT_TOOL = 'import_feima_design_canva_design';
/** Pages read and rebuilt in one call. */
export const MAX_CANVA_PAGES = 10;
/** The PNG export's width cap, so each page stays under 4 MB. */
export const CANVA_PNG_MAX_WIDTH = 2400;

// ── Instructions (stage 1) ───────────────────────────────────────────────

export interface ComposeCanvaReadInput {
  ref?: CanvaLinkRef;
  /** A design id given on its own (`D…`). */
  designId?: string;
  /** A brand template id (`BTM…` or similar) given on its own. */
  brandTemplateId?: string;
  hosted?: boolean;
}

/** The steps for the agent's Canva connector: never a commit, always a cancel. */
export function composeCanvaReadInstructions(input: ComposeCanvaReadInput): string {
  const ref = input.ref;
  if (ref?.kind === 'template') {
    return `# Import a Canva design: this is a public template

This is a public Canva template (\`${ref.templateId}\`), not a design of theirs, and Canva's tools read designs only. Ask the person once to open it in Canva with "Customize this template", which makes it a design in their account, and send that design's link. Then call \`${CANVA_IMPORT_TOOL}\` again with that link. Don't read canva.com template pages any other way.`;
  }
  if (input.brandTemplateId && !ref && !input.designId) {
    return `# Import a Canva design: this is a brand template

\`${input.brandTemplateId}\` is a brand template. Canva reads designs, not templates, so a design has to be made from it first, which adds a design to their Canva account. Ask the person once whether to do that. If they agree, call \`create-design-from-brand-template\` with \`brand_template_id: "${input.brandTemplateId}"\`, then call \`${CANVA_IMPORT_TOOL}\` again with the new design's id. If they don't, ask for a design made from the template instead.`;
  }
  const idStep = input.designId
    ? `The design id is \`${input.designId}\`.`
    : ref?.kind === 'design'
      ? `The link names design \`${ref.designId}\`: use that id.`
      : ref?.kind === 'share'
        ? `This is a share link: call \`read-design\` with \`design_id\` set to the whole link and \`filter.fields: ["design_metadata"]\`; the design id is \`design_metadata.id\`.`
        : ref?.kind === 'shortlink'
          ? `This is a short link: call \`resolve-shortlink\` with \`shortlink_id: "${ref.code}"\`, then take the design id (\`D…\`) from the link it returns.`
          : 'Ask for the design\'s link, or find it with `search-designs` and show the person the candidates.';
  const manual = input.hosted
    ? 'If they would rather not connect it, the import needs the page structure, which only the connector gives: offer to remix from a PNG or PDF export instead (a picture to rebuild from by eye), and say the result will be less exact.'
    : 'If they would rather not connect it, the import needs the page structure, which only the connector gives: offer to remix from a PNG or PDF export in the workspace instead (a picture to rebuild from by eye), and say the result will be less exact.';
  return `# Import a Canva design

\`${CANVA_IMPORT_TOOL}\` rebuilds a Canva design's pages as kit designs from the page structure Canva's connector returns, plus its PPTX export (font names, full-size pictures) and PNG export (the reference picture). Feima Design doesn't contact Canva: you read with the Canva connector and call back.

**Read only.** Reading the structure opens an editing transaction. Cancel it straight away, before any other Canva call. Never apply operations to it and never commit it: nothing in the person's Canva may change.

## Step 1 — check the connector

Check your own tools, including deferred ones you can search for, for \`read-design\`, \`edit-design\`, \`get-export-formats\`, \`export-design\` and \`get-assets\`. If they aren't there, offer to connect Canva once (\`list_feima_design_integrations\` with \`integration: "canva"\` has the steps), only after the person says yes. ${manual}

## Step 2 — the design and its pages

${idStep} Call \`read-design\` with \`filter.fields: ["design_metadata", "page_metadata"]\` for the title, owner, design type and page list. Pick the pages to import: all of them for up to ${MAX_CANVA_PAGES} pages, otherwise ask which (at most ${MAX_CANVA_PAGES} a call). Canva Docs, Whiteboards, Websites and Canva Code designs (pages of type \`responsive\`, \`email\` or \`unsupported\`) aren't imported: say so.

## Step 3 — read each page's structure, then cancel

For each chosen page:
1. \`read-design\` with \`open_transaction: true\` and \`filter: { "fields": ["design_content"], "page_indices": [<page>] }\`.
2. At once, \`edit-design\` with that \`transaction_id\` and \`finalize: "cancel"\`, with no operations.
Keep each page's \`design_content.pages[0]\` object exactly as returned. Ignore the editing guide that comes with it: you are not editing.

## Step 4 — pictures' owners

Collect the \`mediaId\` of every image fill on the chosen pages and call \`get-assets\` with them (one call, up to 50 ids). Keep each asset's \`id\` and \`owner.team_id\`.

## Step 5 — exports

Call \`get-export-formats\`, then:
- \`export-design\` with \`format: { "type": "pptx", "pages": [<the pages>] }\`;
- \`export-design\` with \`format: { "type": "png", "pages": [<the pages>], "width": <the page width, at most ${CANVA_PNG_MAX_WIDTH}> }\`.
Export links expire within hours: call back right away.

## Step 6 — call back

\`\`\`json
{
  "link": "<the design link>",
  "designMetadata": <design_metadata as returned>,
  "pages": [ { "number": 1, "content": <design_content.pages[0] for page 1> } ],
  "assets": [ { "id": "<mediaId>", "ownerTeamId": "<owner.team_id>" } ],
  "pptx": { "fileUrl": "<the pptx link>" },
  "pngs": [ { "page": 1, "fileUrl": "<the PNG link for page 1>" } ]
}
\`\`\`

Pass the links exactly as Canva returned them; only Canva's export host (${DEFAULT_CANVA_EXPORT_HOSTS.join(', ')}) is accepted.`;
}

// ── Canva's page structure ───────────────────────────────────────────────

export interface CanvaTextFormatting {
  fontSize?: number;
  fontWeight?: string | number;
  fontStyle?: string;
  color?: string;
  textAlign?: string;
  decoration?: string;
  strikethrough?: string;
  link?: string;
  listMarker?: string;
  listLevel?: number;
  lineHeight?: number;
  letterSpacing?: number;
  fontRef?: string;
}

export interface CanvaTextRegion {
  characters: string;
  formatting?: CanvaTextFormatting;
}

export interface CanvaImageBox {
  top: number;
  left: number;
  width: number;
  height: number;
  rotation?: number;
}

export interface CanvaFill {
  color?: { type?: string; color?: string };
  media?: { type?: string; mediaId?: string; imageBox?: CanvaImageBox };
  flipX?: boolean;
  flipY?: boolean;
}

export interface CanvaElement {
  id: string;
  type: string;
  top: number;
  left: number;
  width: number;
  height: number;
  rotation?: number;
  opacity?: number;
  isLocked?: boolean;
  textRegions?: CanvaTextRegion[];
  fill?: CanvaFill;
  stroke?: { weight?: number; color?: { type?: string; color?: string } };
  cornerRounding?: number;
  path?: string;
  paths?: Array<{ d?: string; path?: string; fill?: CanvaFill | { color?: string } }>;
  viewBox?: { width: number; height: number };
  elements?: CanvaElement[];
  [key: string]: unknown;
}

export interface CanvaPage {
  id?: string;
  type?: string;
  dimensions: { width: number; height: number };
  background?: { color?: { type?: string; color?: string }; media?: CanvaFill['media'] };
  elements: CanvaElement[];
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

/** A page from what the agent passed: a page object, or a design_content with one page. */
export function parseCanvaPage(raw: unknown): CanvaPage | { error: string } {
  let page = raw;
  if (isRecord(raw) && Array.isArray(raw.pages)) {
    if (raw.pages.length !== 1) return { error: `pass one page per entry (this design_content holds ${raw.pages.length})` };
    page = raw.pages[0];
  }
  if (isRecord(page) && isRecord(page.design_content)) return parseCanvaPage(page.design_content);
  if (!isRecord(page)) return { error: 'the page content is not an object' };
  const dims = isRecord(page.dimensions) ? page.dimensions : undefined;
  const width = num(dims?.width);
  const height = num(dims?.height);
  if (!width || !height) return { error: 'the page has no dimensions (width and height)' };
  if (page.type === 'responsive' || page.type === 'email' || page.type === 'unsupported') return { error: `pages of type "${String(page.type)}" (Canva Docs, Whiteboards, Websites, Canva Code) aren't imported` };
  const elements = Array.isArray(page.elements) ? page.elements.filter(isCanvaElement) : [];
  return {
    id: typeof page.id === 'string' ? page.id : undefined,
    type: typeof page.type === 'string' ? page.type : undefined,
    dimensions: { width, height },
    background: isRecord(page.background) ? (page.background as CanvaPage['background']) : undefined,
    elements,
  };
}

function isCanvaElement(v: unknown): v is CanvaElement {
  return isRecord(v) && typeof v.type === 'string' && num(v.width) !== undefined && num(v.height) !== undefined && num(v.top) !== undefined && num(v.left) !== undefined;
}

// ── The PPTX export: text runs and pictures per slide ────────────────────

export interface PptxRun {
  text: string;
  typeface?: string;
  bold?: boolean;
  italic?: boolean;
}

export interface PptxPicture {
  /** The media file's name inside the package, e.g. `image3.png`. */
  name: string;
  data: Buffer;
  /** Its box on the slide, in EMU. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PptxSlide {
  runs: PptxRun[];
  pictures: PptxPicture[];
}

export interface PptxRead {
  /** Slide size, in EMU. */
  width: number;
  height: number;
  slides: PptxSlide[];
}

const attr = (tag: string, name: string): string | undefined => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1];
const decodeXml = (s: string): string => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** Reads the slides' text runs (typeface, bold, italic) and pictures (media and box) from a PPTX. */
export async function readCanvaPptx(data: Buffer): Promise<PptxRead> {
  const zip = await JSZip.loadAsync(data);
  const presentation = (await zip.file('ppt/presentation.xml')?.async('string')) ?? '';
  const size = /<p:sldSz\b[^>]*>/.exec(presentation)?.[0] ?? '';
  const width = Number(attr(size, 'cx')) || 0;
  const height = Number(attr(size, 'cy')) || 0;
  const slideFiles = Object.keys(zip.files)
    .map((name) => /^ppt\/slides\/slide(\d+)\.xml$/.exec(name))
    .filter((m): m is RegExpExecArray => m !== null)
    .sort((a, b) => Number(a[1]) - Number(b[1]))
    .map((m) => m[0]);
  const slides: PptxSlide[] = [];
  for (const file of slideFiles) {
    const xml = (await zip.file(file)?.async('string')) ?? '';
    const relsXml = (await zip.file(file.replace(/slides\/(slide\d+\.xml)$/, 'slides/_rels/$1.rels'))?.async('string')) ?? '';
    const rels = new Map<string, string>();
    for (const m of relsXml.matchAll(/<Relationship\b[^>]*>/g)) {
      const id = attr(m[0], 'Id');
      const target = attr(m[0], 'Target');
      if (id && target) rels.set(id, path.posix.normalize(path.posix.join('ppt/slides', target)));
    }
    const runs: PptxRun[] = [];
    for (const m of xml.matchAll(/<a:r>([\s\S]*?)<\/a:r>/g)) {
      const body = m[1];
      const text = decodeXml(/<a:t>([\s\S]*?)<\/a:t>/.exec(body)?.[1] ?? '');
      const rPr = /<a:rPr\b[^>]*\/?>(?:[\s\S]*?<\/a:rPr>)?/.exec(body)?.[0] ?? '';
      const latin = /<a:latin\b[^>]*>/.exec(rPr)?.[0] ?? '';
      const typeface = attr(latin, 'typeface');
      const rTag = /<a:rPr\b[^>]*>/.exec(rPr)?.[0] ?? '';
      if (text) runs.push({ text, typeface: typeface ? decodeXml(typeface) : undefined, bold: attr(rTag, 'b') === '1', italic: attr(rTag, 'i') === '1' });
    }
    const pictures: PptxPicture[] = [];
    for (const m of xml.matchAll(/<p:pic>([\s\S]*?)<\/p:pic>/g)) {
      const body = m[1];
      const embed = /<a:blip\b[^>]*r:embed="([^"]+)"/.exec(body)?.[1];
      const off = /<a:off\b[^>]*>/.exec(body)?.[0] ?? '';
      const ext = /<a:ext\b[^>]*\bcx="[^"]*"[^>]*>/.exec(body)?.[0] ?? '';
      const target = embed ? rels.get(embed) : undefined;
      const fileData = target ? await zip.file(target)?.async('nodebuffer') : undefined;
      if (!target || !fileData) continue;
      pictures.push({ name: path.posix.basename(target), data: fileData, x: Number(attr(off, 'x')) || 0, y: Number(attr(off, 'y')) || 0, w: Number(attr(ext, 'cx')) || 0, h: Number(attr(ext, 'cy')) || 0 });
    }
    slides.push({ runs, pictures });
  }
  return { width, height, slides };
}

// ── Fonts ────────────────────────────────────────────────────────────────

/** Weight and style words a PPTX typeface name can carry ("Aileron Bold"). */
const WEIGHT_WORDS: Array<[RegExp, number]> = [
  [/\b(thin|hairline)\b/i, 100],
  [/\b(extra[- ]?light|ultra[- ]?light)\b/i, 200],
  [/\blight\b/i, 300],
  [/\b(regular|book|normal|roman)\b/i, 400],
  [/\bmedium\b/i, 500],
  [/\b(semi[- ]?bold|demi[- ]?bold)\b/i, 600],
  [/\b(extra[- ]?bold|ultra[- ]?bold)\b/i, 800],
  [/\b(black|heavy)\b/i, 900],
  [/\bbold\b/i, 700],
];

/** A typeface name split into family and weight: "Aileron Bold" → Aileron, 700. */
export function splitTypeface(name: string): { family: string; weight?: number; italic: boolean } {
  let rest = name.trim();
  let weight: number | undefined;
  for (const [re, w] of WEIGHT_WORDS) {
    if (re.test(rest)) {
      weight ??= w;
      rest = rest.replace(re, ' ');
    }
  }
  const italic = /\b(italic|oblique)\b/i.test(rest);
  rest = rest.replace(/\b(italic|oblique)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  return { family: rest || name.trim(), weight, italic };
}

/**
 * Families served by Google Fonts that Canva designs use often (checked against
 * fonts.google.com, December 2026). A family not listed here is treated as not
 * on Google Fonts and gets a listed stand-in, so a miss costs a substitution
 * note, never a broken link.
 */
export const GOOGLE_FONT_FAMILIES: ReadonlySet<string> = new Set(
  [
    'Abril Fatface', 'Alegreya', 'Alfa Slab One', 'Amatic SC', 'Anton', 'Archivo', 'Archivo Black', 'Archivo Narrow', 'Arimo', 'Arvo', 'Asap', 'Barlow',
    'Barlow Condensed', 'Bebas Neue', 'Big Shoulders Display', 'Bitter', 'Bodoni Moda', 'Bungee', 'Cabin', 'Caveat', 'Cinzel', 'Comfortaa', 'Cormorant',
    'Cormorant Garamond', 'Crimson Text', 'DM Sans', 'DM Serif Display', 'Dancing Script', 'EB Garamond', 'Exo 2', 'Fira Sans', 'Fjalla One', 'Fraunces',
    'Gloria Hallelujah', 'Great Vibes', 'Heebo', 'IBM Plex Sans', 'IBM Plex Serif', 'IBM Plex Mono', 'Inconsolata', 'Inter', 'Josefin Sans', 'Kanit', 'Karla',
    'Lato', 'League Gothic', 'League Spartan', 'Libre Baskerville', 'Libre Franklin', 'Lilita One', 'Lobster', 'Lora', 'Manrope', 'Merriweather',
    'Montserrat', 'Mulish', 'Noto Sans', 'Noto Serif', 'Nunito', 'Nunito Sans', 'Open Sans', 'Oswald', 'Outfit', 'Pacifico', 'Permanent Marker',
    'Playfair Display', 'Plus Jakarta Sans', 'Poppins', 'Prata', 'PT Sans', 'PT Serif', 'Quicksand', 'Raleway', 'Roboto', 'Roboto Condensed', 'Roboto Mono',
    'Roboto Slab', 'Rubik', 'Sacramento', 'Satisfy', 'Shadows Into Light', 'Sora', 'Source Sans 3', 'Source Serif 4', 'Space Grotesk', 'Space Mono',
    'Spectral', 'Syne', 'Tenor Sans', 'Titillium Web', 'Ubuntu', 'Work Sans', 'Yeseva One', 'Zilla Slab',
  ].map((f) => f.toLowerCase()),
);

/** Stand-ins for families Canva offers that Google Fonts doesn't (Canva-licensed or commercial). */
const KNOWN_STAND_INS: Record<string, string> = {
  'canva sans': 'Inter',
  'canva student font': 'Patrick Hand',
  'extenda': 'Big Shoulders Display',
  'aileron': 'Inter',
  'glacial indifference': 'Questrial',
  'league spartan': 'League Spartan',
  'horizon': 'Michroma',
  'now': 'Montserrat',
  'more sugar': 'Fredoka',
  'brittany signature': 'Great Vibes',
  'the seasons': 'Playfair Display',
  'garet': 'Poppins',
  'agrandir': 'Syne',
  'codec pro': 'Manrope',
  'tt norms': 'Manrope',
  'tt commons': 'Plus Jakarta Sans',
  'helvetica': 'Inter',
  'helvetica neue': 'Inter',
  'arial': 'Arimo',
  'futura': 'Jost',
  'avenir': 'Nunito Sans',
  'gotham': 'Montserrat',
  'proxima nova': 'Montserrat',
  'garamond': 'EB Garamond',
  'didot': 'Bodoni Moda',
  'bodoni': 'Bodoni Moda',
};

export interface FontChoice {
  /** The family the design uses in CSS. */
  family: string;
  /** The family Canva's PPTX named, when it differs. */
  original?: string;
  google: boolean;
  generic: 'sans-serif' | 'serif' | 'monospace' | 'cursive';
}

const genericOf = (name: string): FontChoice['generic'] =>
  /mono|code|courier/i.test(name) ? 'monospace' : /script|hand|signature|brush|vibes|marker|caveat|pacifico/i.test(name) ? 'cursive' : /serif|garamond|baskerville|bodoni|didot|times|playfair|lora|merriweather|prata|cormorant|spectral|fraunces|seasons/i.test(name) && !/sans/i.test(name) ? 'serif' : 'sans-serif';

/** A family as the design uses it: Google Fonts when served there, else a listed stand-in. */
/**
 * Google Fonts links, one pair per family: the full weight range (variable
 * families) and the plain family (static ones, where a range request fails).
 * A failing link is ignored by the browser, so one family can't break another.
 */
export function googleFontLinks(families: Iterable<string>): string {
  const list = [...new Set(families)].sort();
  if (!list.length) return '';
  const fam = (f: string) => encodeURIComponent(f).replace(/%20/g, '+');
  return [
    '<link rel="preconnect" href="https://fonts.googleapis.com">',
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
    ...list.flatMap((f) => [
      `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${fam(f)}:ital,wght@0,100..900;1,100..900&amp;display=swap">`,
      `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${fam(f)}&amp;display=swap">`,
    ]),
  ].join('\n') + '\n';
}

export function chooseFont(family: string): FontChoice {
  const key = family.trim().toLowerCase();
  if (GOOGLE_FONT_FAMILIES.has(key)) return { family: family.trim(), google: true, generic: genericOf(family) };
  const stem = Object.keys(KNOWN_STAND_INS).find((k) => key === k || key.startsWith(`${k} `));
  const generic = genericOf(family);
  const standIn =
    stem !== undefined
      ? KNOWN_STAND_INS[stem]!
      : /condensed|compressed|narrow|deca|gothic/i.test(family)
        ? 'Big Shoulders Display'
        : generic === 'serif'
          ? 'Playfair Display'
          : generic === 'cursive'
            ? 'Caveat'
            : generic === 'monospace'
              ? 'IBM Plex Mono'
              : 'Inter';
  return { family: standIn, original: family.trim(), google: true, generic: genericOf(standIn) === 'sans-serif' ? generic : genericOf(standIn) };
}

const norm = (s: string): string => s.replace(/\s+/g, '').toLowerCase();

/**
 * Font refs to PPTX typefaces: each text element's characters are matched with
 * the slide's runs; a ref takes the typeface that covers most of its characters.
 */
export function mapFontRefs(pages: Array<{ page: CanvaPage; slide?: PptxSlide }>): Map<string, string> {
  const votes = new Map<string, Map<string, number>>();
  const vote = (ref: string, face: string, weight: number) => {
    const m = votes.get(ref) ?? new Map<string, number>();
    m.set(face, (m.get(face) ?? 0) + weight);
    votes.set(ref, m);
  };
  for (const { page, slide } of pages) {
    if (!slide) continue;
    const runs = slide.runs.filter((r) => r.typeface && norm(r.text).length > 0);
    for (const el of flattenElements(page.elements)) {
      for (const region of el.textRegions ?? []) {
        const ref = region.formatting?.fontRef;
        if (!ref) continue;
        const chars = norm(region.characters);
        if (!chars) continue;
        for (const run of runs) {
          const t = norm(run.text);
          if (t.length >= 2 && (chars.includes(t) || t.includes(chars))) vote(ref, run.typeface!, Math.min(t.length, chars.length));
        }
      }
    }
  }
  const out = new Map<string, string>();
  for (const [ref, m] of votes) out.set(ref, [...m.entries()].sort((a, b) => b[1] - a[1])[0]![0]);
  return out;
}

function flattenElements(elements: CanvaElement[]): CanvaElement[] {
  return elements.flatMap((e) => [e, ...(Array.isArray(e.elements) ? flattenElements(e.elements.filter(isCanvaElement)) : [])]);
}

// ── Rebuild ──────────────────────────────────────────────────────────────

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s: string): string => esc(s).replace(/"/g, '&quot;');
const px = (n: number): string => `${Math.round(n * 100) / 100}px`;
const colorOf = (c: unknown): string | undefined => (typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c) ? c : undefined);

export interface RebuildContext {
  pageNumber: number;
  fonts: Map<string, FontChoice>;
  /** Picture files for media ids, relative to the design (assets/...). */
  media: Map<string, string>;
  /** The page's reference PNG, relative to the design, when there is one. */
  referencePng?: string;
  findings: Finding[];
  usedFamilies: Set<string>;
}

function weightOf(f: CanvaTextFormatting | undefined, font: FontChoice | undefined): number {
  const w = f?.fontWeight;
  if (typeof w === 'number') return w;
  if (typeof w === 'string' && /^\d+$/.test(w)) return Number(w);
  if (w === 'bold') return 700;
  return font?.original ? (splitTypeface(font.original).weight ?? 400) : 400;
}

function textStyle(f: CanvaTextFormatting | undefined, ctx: RebuildContext): string {
  const font = f?.fontRef ? ctx.fonts.get(f.fontRef) : undefined;
  const parts: string[] = [];
  if (font) {
    parts.push(`font-family:'${font.family}', ${font.generic}`);
    ctx.usedFamilies.add(font.family);
  }
  if (num(f?.fontSize)) parts.push(`font-size:${px(f!.fontSize!)}`);
  const weight = weightOf(f, font);
  if (weight !== 400) parts.push(`font-weight:${weight}`);
  if (f?.fontStyle === 'italic') parts.push('font-style:italic');
  const color = colorOf(f?.color);
  if (color) parts.push(`color:${color}`);
  const deco = [f?.decoration === 'underline' ? 'underline' : '', f?.strikethrough === 'strikethrough' ? 'line-through' : ''].filter(Boolean).join(' ');
  if (deco) parts.push(`text-decoration:${deco}`);
  // Canva's letter spacing is a fraction of the font size (the probe's -0.01 on an 887 px headline).
  if (num(f?.letterSpacing) && f!.letterSpacing !== 0) parts.push(`letter-spacing:${Math.round(f!.letterSpacing! * 1000) / 1000}em`);
  return parts.join(';');
}

const ALIGN: Record<string, string> = { start: 'left', left: 'left', center: 'center', end: 'right', right: 'right', justify: 'justify' };

/** Text regions to paragraphs: a newline ends a paragraph, which takes the alignment of its first run. */
function textHtml(el: CanvaElement, ctx: RebuildContext): string {
  const paragraphs: Array<{ align?: string; lineHeight?: number; list?: boolean; html: string }> = [{ html: '' }];
  for (const region of el.textRegions ?? []) {
    const f = region.formatting;
    const style = textStyle(f, ctx);
    const pieces = region.characters.split('\n');
    pieces.forEach((piece, i) => {
      if (i > 0) paragraphs.push({ html: '' });
      const p = paragraphs[paragraphs.length - 1]!;
      if (piece === '') return;
      p.align ??= f?.textAlign;
      p.lineHeight ??= num(f?.lineHeight);
      p.list ||= (f?.listLevel ?? 0) > 0 && f?.listMarker !== undefined && f.listMarker !== 'none';
      const span = `<span style="${escAttr(style)}">${esc(piece)}</span>`;
      p.html += f?.link ? `<a href="${escAttr(f.link)}" style="color:inherit">${span}</a>` : span;
    });
  }
  // A trailing newline in Canva closes the last paragraph rather than opening an empty one.
  while (paragraphs.length > 1 && paragraphs[paragraphs.length - 1]!.html === '' && paragraphs.length > 1 && (el.textRegions ?? []).at(-1)?.characters.endsWith('\n')) paragraphs.pop();
  return paragraphs
    .map((p) => {
      const style = [`margin:0`, `text-align:${ALIGN[p.align ?? 'start'] ?? 'left'}`, p.lineHeight ? `line-height:${p.lineHeight}` : '', 'white-space:pre-wrap'].filter(Boolean).join(';');
      return `<p style="${style}">${p.list ? '• ' : ''}${p.html || '&#8203;'}</p>`;
    })
    .join('');
}

function boxStyle(el: CanvaElement, extra: string[] = []): string {
  const parts = [`position:absolute`, `top:${px(el.top)}`, `left:${px(el.left)}`, `width:${px(el.width)}`, `height:${px(el.height)}`];
  if (num(el.rotation)) parts.push(`transform:rotate(${el.rotation}deg)`);
  if (num(el.opacity) !== undefined && el.opacity! < 1) parts.push(`opacity:${el.opacity}`);
  return [...parts, ...extra].join(';');
}

/** A crop of the page's reference PNG in the element's box: how an element Canva doesn't describe well is shown. */
function referenceCrop(el: CanvaElement, page: CanvaPage, ctx: RebuildContext, why: string): string {
  if (!ctx.referencePng) {
    ctx.findings.push({ check: 'import-flattened', severity: 'warning', message: `Page ${ctx.pageNumber}: element ${el.id} (${el.type}${why ? `, ${why}` : ''}) couldn't be rebuilt and there is no PNG export to show it from, so its box is a labelled placeholder.` });
    return `<div data-canva-id="${escAttr(el.id)}" data-od-placeholder style="${boxStyle(el, ['outline:2px dashed #999', 'display:flex', 'align-items:center', 'justify-content:center', 'font:14px sans-serif', 'color:#666'])}">${esc(`${el.type} from Canva`)}</div>`;
  }
  ctx.findings.push({ check: 'import-flattened', severity: 'info', message: `Page ${ctx.pageNumber}: element ${el.id} (${el.type}${why ? `, ${why}` : ''}) is shown as a picture cut from Canva's PNG export, not rebuilt.` });
  const { width, height } = page.dimensions;
  return `<div data-canva-id="${escAttr(el.id)}" data-od-flattened style="${boxStyle({ ...el, rotation: 0 }, [`background-image:url('${ctx.referencePng}')`, `background-size:${px(width)} ${px(height)}`, `background-position:${px(-el.left)} ${px(-el.top)}`, 'background-repeat:no-repeat'])}"></div>`;
}

function imageFill(el: CanvaElement, media: NonNullable<CanvaFill['media']>, page: CanvaPage, ctx: RebuildContext, alt: string): string {
  const file = media.mediaId ? ctx.media.get(media.mediaId) : undefined;
  if (!file) return referenceCrop(el, page, ctx, 'picture not in the PPTX export');
  const box = media.imageBox ?? { top: 0, left: 0, width: el.width, height: el.height };
  const flip = [el.fill?.flipX ? 'scaleX(-1)' : '', el.fill?.flipY ? 'scaleY(-1)' : '', num(box.rotation) ? `rotate(${box.rotation}deg)` : ''].filter(Boolean).join(' ');
  const imgStyle = [`position:absolute`, `top:${px(box.top)}`, `left:${px(box.left)}`, `width:${px(box.width)}`, `height:${px(box.height)}`, 'max-width:none', flip ? `transform:${flip}` : ''].filter(Boolean).join(';');
  return `<div data-canva-id="${escAttr(el.id)}" style="${boxStyle(el, ['overflow:hidden'])}"><img src="${escAttr(file)}" alt="${escAttr(alt)}" style="${imgStyle}"></div>`;
}

function shapeHtml(el: CanvaElement, page: CanvaPage, ctx: RebuildContext): string | undefined {
  const paths = Array.isArray(el.paths) ? el.paths : el.path ? [{ d: el.path, fill: el.fill }] : [];
  const vb = isRecord(el.viewBox) && num(el.viewBox.width) && num(el.viewBox.height) ? el.viewBox : undefined;
  if (paths.length === 0 || !vb) return undefined;
  const fillOf = (f: unknown): string => (isRecord(f) ? (colorOf(f.color) ?? (isRecord(f.color) ? colorOf(f.color.color) : undefined)) : undefined) ?? 'none';
  const stroke = colorOf(el.stroke?.color?.color);
  const body = paths
    .map((p) => {
      const d = typeof p.d === 'string' ? p.d : typeof p.path === 'string' ? p.path : '';
      if (!/^[MmLlHhVvCcSsQqTtAaZz0-9,.+\-eE\s]+$/.test(d)) return '';
      return `<path d="${escAttr(d)}" fill="${fillOf(p.fill ?? el.fill)}"${stroke && el.stroke?.weight ? ` stroke="${stroke}" stroke-width="${el.stroke.weight}"` : ''}/>`;
    })
    .join('');
  if (!body) return referenceCrop(el, page, ctx, 'unreadable shape path');
  return `<svg data-canva-id="${escAttr(el.id)}" aria-hidden="true" viewBox="0 0 ${vb.width} ${vb.height}" preserveAspectRatio="none" style="${boxStyle(el)}">${body}</svg>`;
}

function elementHtml(el: CanvaElement, page: CanvaPage, ctx: RebuildContext, alts: Map<string, string>): string {
  if (el.type === 'text' && Array.isArray(el.textRegions)) {
    return `<div data-canva-id="${escAttr(el.id)}" data-od-id="canva-${escAttr(el.id)}" style="${boxStyle(el, ['overflow:visible'])}">${textHtml(el, ctx)}</div>`;
  }
  if (Array.isArray(el.elements) && el.elements.length) return referenceCrop(el, page, ctx, 'a group, not yet rebuilt element by element');
  const media = el.fill?.media;
  if (media && (media.type === 'image' || media.mediaId)) return imageFill(el, media, page, ctx, alts.get(media.mediaId ?? '') ?? '');
  if (media) return referenceCrop(el, page, ctx, `${media.type ?? 'media'} fill`);
  if (el.type === 'rect') {
    const fill = colorOf(el.fill?.color?.color);
    const stroke = colorOf(el.stroke?.color?.color);
    const extra = [fill ? `background:${fill}` : '', stroke && el.stroke?.weight ? `border:${px(el.stroke.weight)} solid ${stroke}` : '', 'box-sizing:border-box', num(el.cornerRounding) ? `border-radius:${px(el.cornerRounding!)}` : ''].filter(Boolean);
    return `<div data-canva-id="${escAttr(el.id)}" style="${boxStyle(el, extra)}"></div>`;
  }
  if (el.type === 'shape') return shapeHtml(el, page, ctx) ?? referenceCrop(el, page, ctx, 'no path given');
  return referenceCrop(el, page, ctx, '');
}

export interface RebuiltPage {
  html: string;
  body: string;
  families: string[];
}

/** One page as a fixed-size HTML document. */
export function rebuildCanvaPage(page: CanvaPage, ctx: RebuildContext, options: { title: string; lang?: string; alts?: Map<string, string> } ): RebuiltPage {
  const { width, height } = page.dimensions;
  const bgColor = colorOf(page.background?.color?.color);
  const bgMedia = page.background?.media;
  let background = bgColor ? `background:${bgColor};` : 'background:#ffffff;';
  let bgLayer = '';
  if (bgMedia?.mediaId) {
    const file = ctx.media.get(bgMedia.mediaId);
    if (file) bgLayer = `<img data-canva-background src="${escAttr(file)}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">`;
    else if (ctx.referencePng) {
      background += `background-image:url('${ctx.referencePng}');background-size:100% 100%;`;
      ctx.findings.push({ check: 'import-flattened', severity: 'info', message: `Page ${ctx.pageNumber}: the background picture is taken from Canva's PNG export.` });
    }
  }
  const elements = page.elements.map((el) => elementHtml(el, page, ctx, options.alts ?? new Map())).join('\n');
  const body = `<div class="od-canva-page" data-od-card data-canva-page="${escAttr(page.id ?? String(ctx.pageNumber))}" style="position:relative;width:${px(width)};height:${px(height)};overflow:hidden;${background}">\n${bgLayer}${elements}\n</div>`;
  const families = [...ctx.usedFamilies].sort();
  const fontsLink = googleFontLinks(families);
  const html = `<!doctype html>
<html lang="${escAttr(options.lang ?? 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${Math.round(width)}">
<title>${esc(options.title)}</title>
${fontsLink}<style>html,body{margin:0}body{width:${px(width)};min-height:${px(height)}}.od-canva-page p{margin:0}</style>
</head>
<body data-od-source="canva">
${body}
</body>
</html>
`;
  return { html, body, families };
}

// ── Pictures: PPTX media matched to image fills by position ─────────────

/** For each image fill, the PPTX picture whose box overlaps its box most (at least half). */
export function matchPictures(page: CanvaPage, slide: PptxSlide | undefined, slideSize: { width: number; height: number }): Map<string, PptxPicture> {
  const out = new Map<string, PptxPicture>();
  if (!slide || !slideSize.width || !slideSize.height) return out;
  const sx = page.dimensions.width / slideSize.width;
  const sy = page.dimensions.height / slideSize.height;
  const boxes = slide.pictures.map((p) => ({ p, x: p.x * sx, y: p.y * sy, w: p.w * sx, h: p.h * sy }));
  const fills = flattenElements(page.elements).filter((e) => e.fill?.media?.mediaId);
  if (page.background?.media?.mediaId) fills.push({ id: 'background', type: 'background', top: 0, left: 0, width: page.dimensions.width, height: page.dimensions.height, fill: { media: page.background.media } });
  for (const el of fills) {
    let best: { p: PptxPicture; score: number } | undefined;
    for (const b of boxes) {
      const ix = Math.max(0, Math.min(el.left + el.width, b.x + b.w) - Math.max(el.left, b.x));
      const iy = Math.max(0, Math.min(el.top + el.height, b.y + b.h) - Math.max(el.top, b.y));
      const inter = ix * iy;
      const union = el.width * el.height + b.w * b.h - inter;
      const score = union > 0 ? inter / union : 0;
      if (score >= 0.5 && (!best || score > best.score)) best = { p: b.p, score };
    }
    if (best && !out.has(el.fill!.media!.mediaId!)) out.set(el.fill!.media!.mediaId!, best.p);
  }
  return out;
}

// ── The import ───────────────────────────────────────────────────────────

export interface CanvaFileSource {
  fileUrl?: string;
  /** Workspace-relative path (local server only). */
  path?: string;
  /** Base64. */
  data?: string;
}

export interface CanvaImportInput {
  workspaceRoot: string;
  outputDir?: string;
  link?: string;
  designId?: string;
  designMetadata?: unknown;
  pages: Array<{ number: number; content: unknown }>;
  assets?: Array<{ id: string; ownerTeamId?: string; name?: string }>;
  pptx?: CanvaFileSource;
  pngs?: Array<{ page: number } & CanvaFileSource>;
  /** Folder name under imports/; from the title when omitted. */
  name?: string;
  /** Make a deck (one file, a slide per page) instead of one design per page. Default: presentations with more than one page. */
  asDeck?: boolean;
  /** The hosted server: no workspace paths. */
  hosted?: boolean;
  fetchImpl?: typeof fetch;
  exportHosts?: readonly string[];
  now?: Date;
}

export interface CanvaImportedPage {
  page: number;
  entryPath: string;
  status: 'new' | 'changed' | 'unchanged';
  width: number;
  height: number;
  /** Element boxes, for the fidelity check. */
  boxes: Array<{ id: string; top: number; left: number; width: number; height: number }>;
  referencePng?: string;
}

export type CanvaImportResult =
  | {
      ok: true;
      title: string;
      dir: string;
      collectionId?: string;
      deck: boolean;
      pages: CanvaImportedPage[];
      substitutions: Array<{ original: string; standIn: string }>;
      stockMedia: string[];
      findings: Finding[];
    }
  | { ok: false; error: string };

export function slugifyCanvaPart(text: string, fallback = 'canva-design'): string {
  return (
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48)
      .replace(/-+$/, '') || fallback
  );
}

async function loadSource(src: CanvaFileSource, label: string, input: CanvaImportInput): Promise<Buffer> {
  if (src.fileUrl) {
    if (!isAllowedExportUrl(src.fileUrl, input.exportHosts ?? DEFAULT_CANVA_EXPORT_HOSTS)) throw new Error(`${label}: only links on Canva's export host (${(input.exportHosts ?? DEFAULT_CANVA_EXPORT_HOSTS).join(', ')}) are downloaded; this one was refused`);
    return fetchExportFile(src.fileUrl, { hosts: input.exportHosts, fetchImpl: input.fetchImpl });
  }
  if (src.data) return Buffer.from(src.data, 'base64');
  if (src.path) {
    if (input.hosted) throw new Error(`${label}: workspace paths aren't available on the hosted server; pass fileUrl or data`);
    const abs = path.resolve(input.workspaceRoot, src.path);
    const rel = path.relative(input.workspaceRoot, abs);
    if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error(`${label}: ${src.path} is outside the workspace`);
    return fs.readFile(abs);
  }
  throw new Error(`${label}: pass fileUrl, path or data`);
}

const designIdOf = (input: CanvaImportInput, meta: Record<string, unknown> | undefined): string | undefined =>
  input.designId ?? (typeof meta?.id === 'string' ? meta.id : undefined) ?? (input.link ? parseCanvaUrl(input.link)?.designId : undefined);

/** Stable JSON for hashing: keys sorted. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (isRecord(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

/** Rebuilds the passed pages as kit designs under <outputDir>/imports/canva-<name>/ and registers them. */
export async function importCanvaDesign(input: CanvaImportInput): Promise<CanvaImportResult> {
  const outputDir = input.outputDir ?? '.open-design';
  if (!Array.isArray(input.pages) || input.pages.length === 0) return { ok: false, error: 'pass pages: each page number with its design_content page object.' };
  if (input.pages.length > MAX_CANVA_PAGES) return { ok: false, error: `${input.pages.length} pages passed; at most ${MAX_CANVA_PAGES} are imported in one call.` };
  const meta = isRecord(input.designMetadata) ? input.designMetadata : undefined;
  const designId = designIdOf(input, meta);
  const title = (typeof meta?.title === 'string' && meta.title.trim()) || input.name?.trim() || (designId ? `Canva design ${designId}` : 'Canva design');
  const parsed: Array<{ number: number; page: CanvaPage; raw: unknown }> = [];
  for (const p of input.pages) {
    const page = parseCanvaPage(p.content);
    if ('error' in page) return { ok: false, error: `Page ${p.number}: ${page.error}.` };
    parsed.push({ number: Math.max(1, Math.round(p.number)), page, raw: p.content });
  }
  parsed.sort((a, b) => a.number - b.number);
  const findings: Finding[] = [];

  // Exports.
  let pptx: PptxRead | undefined;
  if (input.pptx) {
    try {
      pptx = await readCanvaPptx(await loadSource(input.pptx, 'PPTX export', input));
      if (pptx.slides.length !== parsed.length) findings.push({ check: 'import-pptx-pages', severity: 'warning', message: `The PPTX export has ${pptx.slides.length} slides for ${parsed.length} pages, so fonts and pictures were matched by order and may be off. Export the same pages as PPTX and import again.` });
    } catch (err) {
      findings.push({ check: 'import-pptx-missing', severity: 'warning', message: `The PPTX export couldn't be read (${err instanceof Error ? err.message : String(err)}): fonts fall back to stand-ins and pictures to crops of the PNG export.` });
    }
  } else {
    findings.push({ check: 'import-pptx-missing', severity: 'warning', message: 'No PPTX export was passed: font names are unknown (stand-ins used) and pictures come from the PNG export at its resolution.' });
  }
  const pngs = new Map<number, Buffer>();
  for (const png of input.pngs ?? []) {
    try {
      pngs.set(Math.round(png.page), await loadSource(png, `PNG export of page ${png.page}`, input));
    } catch (err) {
      findings.push({ check: 'import-png-missing', severity: 'warning', message: err instanceof Error ? err.message : String(err) });
    }
  }
  if (!pngs.size) findings.push({ check: 'import-png-missing', severity: 'warning', message: 'No PNG export was passed: elements that can\'t be rebuilt become placeholders, and the result can\'t be checked against Canva.' });

  const slideFor = (i: number): PptxSlide | undefined => pptx?.slides[i];
  const refMap = mapFontRefs(parsed.map((p, i) => ({ page: p.page, slide: slideFor(i) })));
  const fonts = new Map<string, FontChoice>();
  const substitutions = new Map<string, string>();
  const allRefs = new Set(parsed.flatMap((p) => flattenElements(p.page.elements).flatMap((e) => (e.textRegions ?? []).map((r) => r.formatting?.fontRef).filter((x): x is string => !!x))));
  for (const ref of allRefs) {
    const face = refMap.get(ref);
    const choice = face ? chooseFont(splitTypeface(face).family) : { family: 'Inter', google: true, generic: 'sans-serif' as const, original: undefined };
    if (face && choice.original) substitutions.set(choice.original, choice.family);
    if (!face) findings.push({ check: 'import-font-unknown', severity: 'warning', message: `Font ref ${ref} wasn't found in the PPTX export's text, so Inter stands in for it.` });
    fonts.set(ref, { ...choice, ...(face && !choice.original ? {} : {}), original: face ? splitTypeface(face).family : choice.original });
  }

  // Stock media: an asset whose owner team isn't the design owner's team.
  const ownerTeam = isRecord(meta?.owner) && typeof meta!.owner.team_id === 'string' ? meta!.owner.team_id : undefined;
  const stockMedia = (input.assets ?? []).filter((a) => a.ownerTeamId && ownerTeam && a.ownerTeamId !== ownerTeam).map((a) => a.id);
  const alts = new Map((input.assets ?? []).filter((a) => a.name).map((a) => [a.id, a.name!] as [string, string]));

  const designTypes = Array.isArray(meta?.design_types) ? (meta!.design_types as unknown[]).map(String) : [];
  const deck = input.asDeck ?? (designTypes.includes('presentation') && parsed.length > 1);
  const name = slugifyCanvaPart(input.name?.trim() || title);
  const dirRel = path.posix.join(outputDir, CANVA_IMPORTS_DIR, `canva-${name}`.slice(0, 64));
  const dirAbs = path.join(input.workspaceRoot, dirRel);
  await fs.mkdir(path.join(dirAbs, 'assets'), { recursive: true });
  const now = (input.now ?? new Date()).toISOString();
  const collectionId = !deck && parsed.length > 1 ? `canva-${name}`.slice(0, 64) : undefined;

  const pagesOut: CanvaImportedPage[] = [];
  const deckBodies: string[] = [];
  const deckFamilies = new Set<string>();
  for (const [i, { number, page, raw }] of parsed.entries()) {
    const slide = slideFor(i);
    const matched = matchPictures(page, slide, { width: pptx?.width ?? 0, height: pptx?.height ?? 0 });
    const media = new Map<string, string>();
    for (const [mediaId, pic] of matched) {
      const ext = path.extname(pic.name).toLowerCase() || '.png';
      const file = `assets/${slugifyCanvaPart(mediaId, 'media')}${ext}`;
      await fs.writeFile(path.join(dirAbs, file), pic.data);
      media.set(mediaId, file);
    }
    let referencePng: string | undefined;
    const pngData = pngs.get(number);
    if (pngData) {
      referencePng = `assets/page-${number}.png`;
      await fs.writeFile(path.join(dirAbs, referencePng), pngData);
    }
    const ctx: RebuildContext = { pageNumber: number, fonts, media, referencePng, findings, usedFamilies: new Set() };
    const pageTitle = parsed.length > 1 ? `${title} (page ${number})` : title;
    const rebuilt = rebuildCanvaPage(page, ctx, { title: pageTitle, alts });
    const hash = createHash('sha256').update(stable(raw)).digest('hex').slice(0, 16);
    const boxes = flattenElements(page.elements).map((e) => ({ id: e.id, top: e.top, left: e.left, width: e.width, height: e.height }));
    if (deck) {
      deckBodies.push(rebuilt.body.replace('class="od-canva-page"', 'class="od-canva-page slide"'));
      rebuilt.families.forEach((f) => deckFamilies.add(f));
      pagesOut.push({ page: number, entryPath: path.posix.join(dirRel, 'deck.html'), status: 'new', width: page.dimensions.width, height: page.dimensions.height, boxes, referencePng: referencePng ? path.posix.join(dirRel, referencePng) : undefined });
      (pagesOut.at(-1) as CanvaImportedPage & { hash?: string }).hash = hash;
      continue;
    }
    const entryPath = path.posix.join(dirRel, `page-${number}.html`);
    const previous = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath }).catch(() => null);
    const prevMeta = isRecord(previous?.manifest?.metadata) ? (previous!.manifest!.metadata as JsonRecord) : {};
    const prevOrigin = isRecord(prevMeta.origin) ? prevMeta.origin : undefined;
    const status: CanvaImportedPage['status'] = !previous ? 'new' : prevOrigin?.hash === hash ? 'unchanged' : 'changed';
    await fs.writeFile(path.join(input.workspaceRoot, entryPath), rebuilt.html);
    await writeArtifactManifest({
      workspaceRoot: input.workspaceRoot,
      entryPath,
      artifactManifest: {
        kind: 'html',
        renderer: 'html',
        exports: ['html', 'standalone', 'site', 'png', 'jpeg', 'pdf'],
        title: pageTitle,
        supportingFiles: ['assets'],
        ...(collectionId ? { collectionId, collectionName: title, screenIndex: i } : {}),
        metadata: {
          ...prevMeta,
          size: { width: page.dimensions.width, height: page.dimensions.height },
          fonts: [...new Set([...fonts.values()].filter((f) => f.original && f.original !== f.family).map((f) => f.original!))],
          origin: { kind: 'canva', ...(designId ? { designId } : {}), ...(input.link ? { link: input.link } : {}), pages: [number], readAt: now, hash, ...(stockMedia.length ? { stockMedia } : {}) },
        },
      },
    });
    pagesOut.push({ page: number, entryPath, status, width: page.dimensions.width, height: page.dimensions.height, boxes, referencePng: referencePng ? path.posix.join(dirRel, referencePng) : undefined });
  }

  if (deck) {
    const entryPath = path.posix.join(dirRel, 'deck.html');
    const families = [...deckFamilies].sort();
    const first = parsed[0]!.page.dimensions;
    const fontsLink = googleFontLinks(families);
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${fontsLink}<style>html,body{margin:0;background:#e9e9e9}.od-canva-page{margin:0 auto 24px}.od-canva-page p{margin:0}</style>
</head>
<body data-od-source="canva" data-od-deck-size="${Math.round(first.width)}x${Math.round(first.height)}">
${deckBodies.join('\n')}
</body>
</html>
`;
    const hash = createHash('sha256').update(pagesOut.map((p) => (p as CanvaImportedPage & { hash?: string }).hash).join(',')).digest('hex').slice(0, 16);
    const previous = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath }).catch(() => null);
    const prevMeta = isRecord(previous?.manifest?.metadata) ? (previous!.manifest!.metadata as JsonRecord) : {};
    const prevOrigin = isRecord(prevMeta.origin) ? prevMeta.origin : undefined;
    const prevHashes = Array.isArray(prevOrigin?.pageHashes) ? (prevOrigin!.pageHashes as unknown[]) : [];
    for (const [i, p] of pagesOut.entries()) {
      const h = (p as CanvaImportedPage & { hash?: string }).hash;
      p.status = !previous ? 'new' : prevHashes[i] === h ? 'unchanged' : 'changed';
    }
    await fs.writeFile(path.join(input.workspaceRoot, entryPath), html);
    await writeArtifactManifest({
      workspaceRoot: input.workspaceRoot,
      entryPath,
      artifactManifest: {
        kind: 'deck',
        renderer: 'html',
        exports: ['html', 'standalone', 'site', 'png', 'jpeg', 'pdf', 'pptx'],
        title,
        supportingFiles: ['assets'],
        metadata: {
          ...prevMeta,
          size: { width: first.width, height: first.height },
          fonts: [...new Set([...fonts.values()].filter((f) => f.original && f.original !== f.family).map((f) => f.original!))],
          origin: { kind: 'canva', ...(designId ? { designId } : {}), ...(input.link ? { link: input.link } : {}), pages: parsed.map((p) => p.number), readAt: now, hash, pageHashes: pagesOut.map((p) => (p as CanvaImportedPage & { hash?: string }).hash), ...(stockMedia.length ? { stockMedia } : {}) },
        },
      },
    });
  }
  for (const p of pagesOut) delete (p as CanvaImportedPage & { hash?: string }).hash;

  // Group the flattened findings: one line per page, not per element.
  const grouped = groupFlattened(findings);
  return {
    ok: true,
    title,
    dir: dirRel,
    ...(collectionId ? { collectionId } : {}),
    deck,
    pages: pagesOut,
    substitutions: [...substitutions.entries()].filter(([o, s]) => o.toLowerCase() !== s.toLowerCase()).map(([original, standIn]) => ({ original, standIn })),
    stockMedia,
    findings: grouped,
  };
}

function groupFlattened(findings: Finding[]): Finding[] {
  const out: Finding[] = [];
  const counts = new Map<string, { n: number; first: Finding }>();
  for (const f of findings) {
    if (f.check !== 'import-flattened') {
      out.push(f);
      continue;
    }
    const key = `${f.severity}:${/^Page \d+/.exec(f.message)?.[0] ?? ''}`;
    const c = counts.get(key);
    if (c) c.n++;
    else counts.set(key, { n: 1, first: f });
  }
  for (const { n, first } of counts.values()) out.push(n === 1 ? first : { ...first, message: `${first.message} (and ${n - 1} more like it on this page)` });
  return out;
}

// ── Licence guards ───────────────────────────────────────────────────────

/** Canva stock media ids an imported design holds, from its manifest. */
export function canvaStockMediaOf(manifest: JsonRecord | null | undefined): string[] {
  const meta = manifest?.metadata;
  if (!isRecord(meta) || !isRecord(meta.origin) || meta.origin.kind !== 'canva') return [];
  return Array.isArray(meta.origin.stockMedia) ? meta.origin.stockMedia.filter((x): x is string => typeof x === 'string') : [];
}

export const CANVA_STOCK_REFUSAL =
  "This design was imported from Canva and holds Canva stock media (pictures Canva's library owns, licensed for the person's own designs only). Canva's content licence doesn't allow putting them into templates or sharing them on their own, so it can't be saved as a template, a remixable example or a gallery design. Replace the stock pictures with the person's own (and import again or edit the design), then try again.";

export const CANVA_STOCK_PUBLISH_WARNING =
  "Licence note: this design came from Canva and holds Canva stock media. Canva licenses those pictures for the person's own designs: a public link, a shop listing or print-on-demand products may need a Canva Pro licence or the person's own pictures instead. Tell the user once and go on if they agree.";

// ── Reply ────────────────────────────────────────────────────────────────

export function formatCanvaImportResult(result: CanvaImportResult, fidelity: Finding[] = []): string {
  if (!result.ok) return `Canva design not imported: ${result.error}`;
  const counts = (s: CanvaImportedPage['status']) => result.pages.filter((p) => p.status === s).length;
  const lines = [
    result.deck
      ? `Imported "${result.title}" as one deck (${result.pages.length} slides) at ${result.pages[0]!.entryPath} (${counts('new')} new, ${counts('changed')} changed, ${counts('unchanged')} unchanged slides).`
      : `Imported "${result.title}": ${result.pages.length} page${result.pages.length === 1 ? '' : 's'} under ${result.dir} (${counts('new')} new, ${counts('changed')} changed, ${counts('unchanged')} unchanged)${result.collectionId ? `, one collection "${result.collectionId}"` : ''}.`,
    ...(result.deck ? [] : result.pages.map((p) => `- Page ${p.page}: ${p.entryPath}, ${Math.round(p.width)}×${Math.round(p.height)} px, ${p.status}`)),
  ];
  if (result.substitutions.length) lines.push(`Fonts: Canva doesn't hand over font files, so these stand in (Google Fonts): ${result.substitutions.map((s) => `${s.original} → ${s.standIn}`).join(', ')}. If the person owns a font, put its files in the design's assets/ and add an @font-face.`);
  if (result.stockMedia.length) lines.push(`Licence: ${result.stockMedia.length} picture${result.stockMedia.length === 1 ? ' is' : 's are'} Canva stock media. Keep this design as the person's own work: it can't become a template, a remixable example or a gallery design, and publishing it publicly or selling it gets a licence note.`);
  for (const f of [...result.findings, ...fidelity]) lines.push(`${f.severity.toUpperCase()} [${f.check}] ${f.message}`);
  lines.push(
    '',
    'Next: the structure pass, so the design can be remixed. The rebuild places every element at Canva\'s box, which looks right but resists resizing and steering. For each page: group the elements into named regions (headline, meta, hero picture, footer…) with flex or grid inside the same fixed page, keep sizes, colours and positions, mark text and pictures that vary with data-od-field, and give each region a data-od-id. Keep the replica as the first version (the library keeps it), then run compare_feima_design_before_after or check_feima_design_artifact to show nothing visible changed. After that, steering edits (feima-design-edit), explorations, other sizes (adapt_feima_design_artifact), campaigns and one design per spreadsheet row work as on any kit design.',
    'To put it in Claude Design, export it with format "claude-design" (a canvas of artboards) or "claude-slides" (a deck) and publish with provider "claude-design".',
  );
  return lines.join('\n');
}
