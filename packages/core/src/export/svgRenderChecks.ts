// Rendered checks for SVG designs (openspec add-svg-checks): small-size
// legibility, reversed-logo contrast, mark shape and icon optical size. The
// file is drawn into a canvas from a data: URI (it holds no outside
// references once it passes svg-unsafe), so the checks work with a local or a
// remote browser alike. The static checks (file, one colour, stroke and grid)
// live in svgChecks.ts; checkArtifact runs both for .svg entries.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import type { Page } from 'puppeteer-core';
import { contrastRatio } from '../generation/colorMix';
import type { Finding } from '../poster/preflight';
import { renderSvgStage, svgNaturalSize } from '../preview/svgStage';
import { iconSetFindings, logoFileFindings, svgFileFindings, type SvgRole } from './svgChecks';

/* eslint-disable @typescript-eslint/no-explicit-any */
declare const document: any;

/** Detail measured on a render this tall, then judged at the small size. */
export const DETAIL_RENDER_PX = 256;
/** Share of the ink (or of the gaps) thinner than 1 px at the small size that is reported. */
export const SMALL_DETAIL_SHARE = 0.2;
/** Reversed logos need this contrast on their ground (WCAG 1.4.11 for graphics is 3:1; logos meant to be read use text's 4.5:1). */
export const REVERSED_MIN_CONTRAST = 4.5;
export const DEFAULT_REVERSED_GROUND = '#18181b';
/**
 * Icons with more ink than this share of the set's median look heavier than the rest. Light glyphs (check, x)
 * are drawn small on purpose, so only the heavy side is reported; tuned on Lucide, where none passes 1.5.
 */
export const OPTICAL_HEAVY = 1.5;
/** Icons keep a padding of 1 unit on the 24 grid: ink beyond it looks bigger than its neighbours. */
export const ICON_PADDING = 1 / 24;
/** Sibling icons read for the set checks. */
const MAX_SET_ICONS = 200;

export function svgDataUri(svg: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

/** The size a role is judged at: favicons, marks and icons at 16 px, full logos at 32 px (they are not used smaller). */
export function smallSizeFor(role: SvgRole): number | undefined {
  if (role === 'favicon' || role === 'mark' || role === 'icon') return 16;
  if (role === 'logo' || role === 'logo-one-colour' || role === 'logo-reversed') return 32;
  return undefined;
}

export interface SvgRaster {
  width: number;
  height: number;
  /** Ink pixels (alpha at least half). */
  ink: number;
  /** Ink thinner than the radius: lost when the ink is eroded and grown back. */
  thinInk: number;
  /** Gaps inside the ink's bounds thinner than the radius: filled when the ink is grown and eroded back. */
  thinGaps: number;
  /** Colours of opaque ink by area, as #rrggbb, most first. */
  colours: Array<{ hex: string; share: number }>;
  /** The share of the box one colour covers, when the drawing paints its own ground. */
  groundShare: number;
  /** The ink's bounds in pixels of the render, [x0, y0, x1, y1] (exclusive), or undefined with no ink. */
  bounds?: [number, number, number, number];
}

/**
 * In-page: draws an SVG data URI at the given height (width from its aspect, capped) and measures it.
 * radius is in pixels of this render; 0 skips the thin-detail measures. SELF-CONTAINED.
 */
export async function measureSvgRaster(opts: { src: string; height: number; maxWidth: number; radius: number }): Promise<SvgRaster | { error: string }> {
  const img = new (globalThis as any).Image();
  img.src = opts.src;
  try {
    await img.decode();
  } catch {
    return { error: 'the browser could not draw the SVG' };
  }
  const nw = img.naturalWidth || 300;
  const nh = img.naturalHeight || 150;
  const height = opts.height;
  const width = Math.max(1, Math.min(opts.maxWidth, Math.round((nw * height) / nh)));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height).data;
  const n = width * height;
  const ink = new Uint8Array(n);
  let inkCount = 0;
  const counts = new Map<string, number>();
  let opaque = 0;
  for (let i = 0; i < n; i++) {
    const a = data[i * 4 + 3];
    if (a >= 128) {
      ink[i] = 1;
      inkCount++;
    }
    if (a >= 230) {
      opaque++;
      // Quantised to 4 bits a channel so anti-aliasing doesn't split one colour into many.
      const q = (v: number) => Math.min(255, Math.round(v / 17) * 17);
      const hex = '#' + [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]].map((v: number) => q(v).toString(16).padStart(2, '0')).join('');
      counts.set(hex, (counts.get(hex) ?? 0) + 1);
    }
  }
  const colours = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([hex, c]) => ({ hex, share: opaque ? c / opaque : 0 }));
  const groundShare = colours.length ? (colours[0].share * opaque) / n : 0;
  // Chamfer (3-4) distance to the nearest pixel outside the set, in pixels.
  const distance = (inside: Uint8Array): Float32Array => {
    const d = new Float32Array(n);
    const BIG = 1e9;
    for (let i = 0; i < n; i++) d[i] = inside[i] ? BIG : 0;
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : d[y * width + x]);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (!d[i]) continue;
        d[i] = Math.min(d[i], at(x - 1, y) + 3, at(x, y - 1) + 3, at(x - 1, y - 1) + 4, at(x + 1, y - 1) + 4);
      }
    for (let y = height - 1; y >= 0; y--)
      for (let x = width - 1; x >= 0; x--) {
        const i = y * width + x;
        if (!d[i]) continue;
        d[i] = Math.min(d[i], at(x + 1, y) + 3, at(x, y + 1) + 3, at(x + 1, y + 1) + 4, at(x - 1, y + 1) + 4);
      }
    for (let i = 0; i < n; i++) d[i] = d[i] / 3;
    return d;
  };
  // Opening: keep the ink at least r from the edge, grow it back by r; what doesn't come back is thinner than 2r.
  const opened = (inside: Uint8Array, r: number): Uint8Array => {
    const din = distance(inside);
    const core = new Uint8Array(n);
    for (let i = 0; i < n; i++) core[i] = din[i] >= r ? 1 : 0;
    const notCore = new Uint8Array(n);
    for (let i = 0; i < n; i++) notCore[i] = core[i] ? 0 : 1;
    const dout = distance(notCore);
    const back = new Uint8Array(n);
    for (let i = 0; i < n; i++) back[i] = core[i] || dout[i] <= r ? 1 : 0;
    return back;
  };
  let thinInk = 0;
  let thinGaps = 0;
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (ink[y * width + x]) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (opts.radius > 0 && inkCount > 0) {
    const r = opts.radius;
    const kept = opened(ink, r);
    for (let i = 0; i < n; i++) if (ink[i] && !kept[i]) thinInk++;
    // Gaps: the same opening on the background, counted inside the ink's bounds only.
    const bg = new Uint8Array(n);
    for (let i = 0; i < n; i++) bg[i] = ink[i] ? 0 : 1;
    const keptBg = opened(bg, r);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (bg[y * width + x] && !keptBg[y * width + x]) thinGaps++;
  }
  return { width, height, ink: inkCount, thinInk, thinGaps, colours, groundShare, bounds: inkCount ? [x0, y0, x1 + 1, y1 + 1] : undefined };
}

async function raster(page: Page, svg: string, height: number, radius: number): Promise<SvgRaster | undefined> {
  const out = (await page.evaluate(measureSvgRaster, { src: svgDataUri(svg), height, maxWidth: height * 6, radius })) as SvgRaster | { error: string };
  return 'error' in out ? undefined : out;
}

/** svg-small-detail from a render at DETAIL_RENDER_PX: ink or gaps thinner than 1 px at the small size. */
export function smallDetailFinding(r: SvgRaster, size: number, role: SvgRole, file: string): Finding | undefined {
  if (!r.ink) return undefined;
  const inkShare = r.thinInk / r.ink;
  const gapShare = r.thinGaps / r.ink;
  if (inkShare < SMALL_DETAIL_SHARE && gapShare < SMALL_DETAIL_SHARE) return undefined;
  const what = inkShare >= SMALL_DETAIL_SHARE ? `${Math.round(inkShare * 100)}% of the strokes and shapes are thinner than 1 px` : `gaps covering ${Math.round(gapShare * 100)}% of the ink are narrower than 1 px, so shapes merge`;
  const fix =
    role === 'favicon' || role === 'logo' || role === 'logo-one-colour' || role === 'logo-reversed'
      ? 'Use the symbol-only mark at this size, or a simplified version with thicker strokes and wider gaps.'
      : 'Thicken strokes and widen gaps, or drop detail that small sizes lose.';
  return { check: 'svg-small-detail', severity: 'warning', message: `${file}: at ${size} px ${what}. ${fix}` };
}

/** logo-reversed-contrast: the least-contrasting colour that covers at least a tenth of the ink, against the ground. */
export function reversedContrastFinding(r: SvgRaster, ground: string, file: string): Finding | undefined {
  let colours = r.colours;
  let against = ground;
  // A drawing that paints its own ground: measure the rest against that colour.
  if (r.groundShare > 0.9 && colours.length > 1) {
    against = colours[0]!.hex;
    const rest = colours.slice(1);
    const total = rest.reduce((s, c) => s + c.share, 0) || 1;
    colours = rest.map((c) => ({ hex: c.hex, share: c.share / total }));
  }
  let worst: { hex: string; ratio: number } | undefined;
  for (const c of colours) {
    if (c.share < 0.1) continue;
    const ratio = contrastRatio(c.hex, against);
    if (ratio !== undefined && (!worst || ratio < worst.ratio)) worst = { hex: c.hex, ratio };
  }
  if (!worst || worst.ratio >= REVERSED_MIN_CONTRAST) return undefined;
  return {
    check: 'logo-reversed-contrast',
    severity: 'error',
    message: `${file}: ${worst.hex} on the ground ${against} is ${worst.ratio.toFixed(1)}:1; a reversed logo needs at least ${REVERSED_MIN_CONTRAST}:1. Use white or the lightest brand colour.`,
  };
}

/** logo-mark-shape: marks and favicons sit in a square (within 10%). */
export function markShapeFinding(svg: string, role: SvgRole, file: string): Finding | undefined {
  if (role !== 'mark' && role !== 'favicon') return undefined;
  const { width, height } = svgNaturalSize(svg);
  const ratio = width / height;
  if (ratio >= 0.9 && ratio <= 1 / 0.9) return undefined;
  return { check: 'logo-mark-shape', severity: 'warning', message: `${file}: the ${role} is ${Math.round(width)}×${Math.round(height)}; app icons, favicons and avatars crop to a square. Draw it on a square viewBox.` };
}

/** icon-optical-size: much more ink than the set's median, or ink in the padding (size is the render's square side). */
export function opticalSizeFindings(icons: Array<{ file: string; ink: number; bounds?: [number, number, number, number] }>, size = 64): Finding[] {
  const out: Finding[] = [];
  const pad = Math.floor(size * ICON_PADDING) - 1;
  const sorted = icons.map((i) => i.ink).sort((a, b) => a - b);
  const median = icons.length >= 4 ? sorted[Math.floor(sorted.length / 2)]! : 0;
  for (const i of icons) {
    const k = median ? i.ink / median : 1;
    const b = i.bounds;
    const outside = b !== undefined && (b[0] < pad || b[1] < pad || b[2] > size - pad || b[3] > size - pad);
    if (k > OPTICAL_HEAVY) out.push({ check: 'icon-optical-size', severity: 'info', message: `${i.file}: ${Math.round(k * 100)}% of the set's typical ink, so it looks heavier than the others. Lighten it or draw it smaller inside the keylines.` });
    else if (outside) out.push({ check: 'icon-optical-size', severity: 'info', message: `${i.file}: the drawing reaches into the 1-unit padding, so it looks bigger than the others. Keep it inside the 22-unit live area.` });
  }
  return out;
}

export interface SvgDesignCheck {
  findings: Finding[];
  /** The stage (light, dark, 16/32/128 px) as PNG. */
  stage?: Buffer;
}

/** Every check for one SVG design, run in an open page (its content is replaced). */
export async function checkSvgDesign(
  page: Page,
  opts: { workspaceRoot: string; entryPath: string; svg: string; role: SvgRole; title?: string; ground?: string; screenshot: boolean },
): Promise<SvgDesignCheck> {
  const file = path.posix.basename(opts.entryPath);
  const findings: Finding[] = svgFileFindings(opts.svg, { file }).filter((f) => !(opts.role === 'icon' && f.check === 'svg-no-title'));
  findings.push(...logoFileFindings(opts.svg, opts.role, file));
  const shape = markShapeFinding(opts.svg, opts.role, file);
  if (shape) findings.push(shape);
  const unsafe = findings.some((f) => f.check === 'svg-unsafe');

  const size = smallSizeFor(opts.role);
  if (size && !unsafe) {
    const big = await raster(page, opts.svg, DETAIL_RENDER_PX, DETAIL_RENDER_PX / size / 2);
    const detail = big && smallDetailFinding(big, size, opts.role, file);
    if (detail) findings.push(detail);
    if (opts.role === 'logo-reversed' && big) {
      const c = reversedContrastFinding(big, opts.ground ?? DEFAULT_REVERSED_GROUND, file);
      if (c) findings.push(c);
    }
  }

  if (opts.role === 'icon') findings.push(...(await iconSetChecks(page, opts.workspaceRoot, opts.entryPath)));

  let stage: Buffer | undefined;
  if (opts.screenshot) {
    await page.setViewport({ width: 1148, height: 800, deviceScaleFactor: 1 });
    await page.setContent(renderSvgStage(opts.svg, file, opts.title, svgDataUri(opts.svg)), { waitUntil: 'load' });
    await page.evaluate('Promise.all([...document.images].map((i) => i.decode().catch(() => undefined)))');
    const main = await page.$('main');
    stage = main ? Buffer.from(await main.screenshot({ type: 'png' })) : Buffer.from(await page.screenshot({ type: 'png', fullPage: true }));
  }
  return { findings, stage };
}

/** The set is the .svg files in the icon's folder; findings name each file, and only once per set. */
async function iconSetChecks(page: Page, workspaceRoot: string, entryPath: string): Promise<Finding[]> {
  const dir = path.resolve(workspaceRoot, path.dirname(entryPath));
  const names = (await fs.readdir(dir).catch(() => [] as string[])).filter((n) => /\.svg$/i.test(n)).sort().slice(0, MAX_SET_ICONS);
  if (names.length < 2) return [];
  const icons = await Promise.all(names.map(async (file) => ({ file, svg: await fs.readFile(path.join(dir, file), 'utf8').catch(() => '') })));
  const set = icons.filter((i) => /<svg\b/i.test(i.svg));
  const out = iconSetFindings(set);
  const inks: Array<{ file: string; ink: number; bounds?: [number, number, number, number] }> = [];
  for (const i of set) {
    const r = await raster(page, i.svg, 64, 0);
    if (r) inks.push({ file: i.file, ink: r.ink, bounds: r.width === 64 ? r.bounds : undefined });
  }
  out.push(...opticalSizeFindings(inks));
  return out;
}
