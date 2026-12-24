// The gallery-grade bar in the content package (openspec add-gallery-grade-bar):
// each gallery-grade example carries gallery-grade.json (the three gates'
// results) and IMAGES.md (where every image came from), keeps its images small,
// and passes a content lint. New overlay examples must be gallery grade; the
// examples that predate the bar are listed in local/gallery-grade-baseline.json.
import { promises as fs } from 'node:fs';
import path from 'node:path';

export const GALLERY_GRADE_FILE = 'gallery-grade.json';
export const IMAGES_FILE = 'IMAGES.md';
export const BASELINE_FILE = 'gallery-grade-baseline.json';
export const IMAGE_BUDGET_BYTES = 400 * 1024;
export const IMAGE_MAX_EDGE = 1600;
export const APPEAL_MIN = 4;
export const PANEL_MIN = 4;
/** Names a gallery example must not be about (the product itself). */
export const PRODUCT_NAMES = ['Feima Design', 'Open Design', 'OpenDesign', 'HTML Anything'];
export const DECK_MIN_SLIDES = 8;
export const LANDING_MIN_SECTIONS = 5;
const LANDING = /\b(landing|homepage|waitlist|saas|web-prototype|website)\b/;
const IMAGE_EXT = /\.(png|jpe?g|webp|gif|avif)$/i;
const SLIDE = /<(section|div)\b[^>]*class\s*=\s*["'][^"']*\b(slide|deck-slide|ppt-slide)\b[^"']*["']|data-screen-label\s*=/gi;

async function read(p) {
  try {
    return await fs.readFile(p, 'utf8');
  } catch {
    return undefined;
  }
}

async function walk(dir, base = dir) {
  const out = [];
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(full, base)));
    else if (e.isFile()) out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out;
}

/** Problems with a gallery-grade.json record, or [] when its three gates all passed. */
export function recordProblems(record) {
  const p = [];
  if (!record || typeof record !== 'object' || Array.isArray(record)) return ['must be an object with brief, check, critic and panel'];
  if (typeof record.brief !== 'string' || record.brief.trim().length < 20) p.push('brief: the brief it was made from, at least a sentence');
  const c = record.check;
  if (!c || !Number.isInteger(c.errors) || !Number.isInteger(c.warnings) || typeof c.at !== 'string') p.push('check: { errors, warnings, at, kit } from check_feima_design_artifact');
  else if (c.errors > 0) p.push(`check: ${c.errors} error(s); gate 1 needs none`);
  const k = record.critic;
  if (!k || typeof k.verdict !== 'string') p.push('critic: { verdict, appeal } from the critic with gallery: true');
  else {
    if (k.verdict !== 'ship') p.push(`critic: verdict ${k.verdict}; gate 2 needs ship`);
    if (!Number.isInteger(k.appeal) || k.appeal < APPEAL_MIN) p.push(`critic: appeal ${k.appeal ?? 'missing'}; gate 2 needs ${APPEAL_MIN} or more`);
  }
  const n = record.panel;
  if (!n || typeof n.by !== 'string' || !Number.isInteger(n.score) || typeof n.at !== 'string') p.push('panel: { by, score, at }, the panel\'s score out of 5');
  else if (n.score < PANEL_MIN) p.push(`panel: score ${n.score}; gate 3 needs ${PANEL_MIN} or more`);
  return p;
}

/** A WebP's width and height from its header, or undefined when it isn't one. */
export function webpSize(buf) {
  if (buf.length < 30 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return undefined;
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  if (chunk === 'VP8L') {
    const b = buf.readUInt32LE(21);
    return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8X') return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
  return undefined;
}

/** The text a visitor reads: no scripts, styles, comments or tags. */
export function visibleText(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|template|noscript)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<title>[\s\S]*?<\/title>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');
}

/** Content lint for a gallery-grade example's page (openspec add-gallery-grade-bar): product names, lang, counts. */
export function contentProblems(html, mode) {
  const p = [];
  const text = visibleText(html);
  for (const name of PRODUCT_NAMES) if (new RegExp(`\\b${name.replace(/ /g, '\\s*')}\\b`, 'i').test(text)) p.push(`names "${name}" in visible text; a gallery example is for a made-up client, not about the product`);
  if (!/<html\b[^>]*\blang\s*=\s*["'][a-z]{2}/i.test(html)) p.push('no lang on <html>');
  if (mode === 'deck') {
    const slides = (html.match(SLIDE) ?? []).length;
    if (slides < DECK_MIN_SLIDES) p.push(`${slides} slides; a gallery deck has at least ${DECK_MIN_SLIDES}`);
  }
  return p;
}

/** Landing pages and prototypes: count top-level sections. */
export function sectionCount(html) {
  return (html.match(/<section\b/gi) ?? []).length;
}

/** Problems with an example folder's images: every image listed in IMAGES.md, WebP, small edge, within budget. */
export async function imageProblems(dir) {
  const p = [];
  const files = (await walk(dir)).filter((f) => IMAGE_EXT.test(f));
  if (files.length === 0) return p;
  const listing = await read(path.join(dir, IMAGES_FILE));
  let total = 0;
  for (const f of files) {
    const buf = await fs.readFile(path.join(dir, f));
    total += buf.length;
    if (listing === undefined || !listing.includes(path.posix.basename(f))) p.push(`${f}: not listed in ${IMAGES_FILE} (source URL and licence, or model, prompt and date)`);
    if (!/\.webp$/i.test(f)) p.push(`${f}: images are WebP`);
    else {
      const size = webpSize(buf);
      if (size && Math.max(size.width, size.height) > IMAGE_MAX_EDGE) p.push(`${f}: ${size.width}×${size.height}; at most ${IMAGE_MAX_EDGE} px on the long side`);
    }
  }
  if (total > IMAGE_BUDGET_BYTES) p.push(`images total ${Math.round(total / 1024)} KB; the budget is ${IMAGE_BUDGET_BYTES / 1024} KB per example`);
  return p;
}

/**
 * The gallery-grade problems (fail the sync) and notes (printed) for the overlay examples and the featured
 * ones. `tiers` is the resolved tier map (exampleTiers.mjs); `modeOf(id)` gives an example's mode.
 */
export async function checkGalleryGrade({ localRoot, assetsRoot, tiers, modeOf }) {
  const problems = [];
  const notes = [];
  const baselineRaw = await read(path.join(localRoot, BASELINE_FILE));
  let baseline = new Set();
  try {
    baseline = new Set(baselineRaw ? JSON.parse(baselineRaw).examples ?? [] : []);
  } catch {
    problems.push(`${BASELINE_FILE}: malformed JSON`);
  }
  let overlay = [];
  try {
    overlay = (await fs.readdir(path.join(localRoot, 'examples'), { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    overlay = [];
  }
  const featured = [...tiers].filter(([, t]) => t.tier === 'featured').map(([id]) => id);
  const ids = new Set([...overlay, ...featured]);
  for (const id of [...ids].sort()) {
    const isOverlay = overlay.includes(id);
    const dir = path.join(isOverlay ? path.join(localRoot, 'examples') : path.join(assetsRoot, 'examples'), id);
    const raw = await read(path.join(dir, GALLERY_GRADE_FILE));
    const required = (isOverlay && !baseline.has(id)) || featured.includes(id);
    if (raw === undefined) {
      if (isOverlay && !baseline.has(id)) problems.push(`${id}: new examples need ${GALLERY_GRADE_FILE} (see docs/contributing/examples.md)`);
      else if (featured.includes(id)) notes.push(`${id}: featured without ${GALLERY_GRADE_FILE}; it predates the gallery-grade bar`);
      continue;
    }
    let record;
    try {
      record = JSON.parse(raw);
    } catch {
      problems.push(`${id}/${GALLERY_GRADE_FILE}: malformed JSON`);
      continue;
    }
    const rp = recordProblems(record);
    if (rp.length) (required ? problems : notes).push(...rp.map((m) => `${id}/${GALLERY_GRADE_FILE} ${m}`));
    const html = await read(path.join(dir, 'example.html'));
    if (html !== undefined) {
      const mode = modeOf(id);
      problems.push(...contentProblems(html, mode).map((m) => `${id}: ${m}`));
      if (LANDING.test(id) && sectionCount(html) < LANDING_MIN_SECTIONS) problems.push(`${id}: ${sectionCount(html)} sections; a gallery landing page or prototype has at least ${LANDING_MIN_SECTIONS}`);
    }
    if (isOverlay) problems.push(...(await imageProblems(dir)).map((m) => `${id}: ${m}`));
  }
  return { problems, notes };
}
