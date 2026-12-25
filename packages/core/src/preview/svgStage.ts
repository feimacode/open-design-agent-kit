// The stage page for SVG designs (openspec add-logo-and-icon-designs): an
// SVG file is shown at its own size on a light and a dark ground, with copies
// at 16, 32 and 128 px, so a logo, mark or icon is judged where it will live.
// Built in memory when the preview or the check navigates to the .svg file;
// nothing is written next to it. The light copy is inline, so comments pick
// its elements by data-od-id; the other copies are <img> of the same file.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { cleanSvgSource } from '../import/svgClean';

/** Metric lines drawn behind a font glyph (openspec add-display-fonts), in font units. */
export interface FontGuides {
  unitsPerEm: number;
  ascender: number;
  descender: number;
  capHeight: number;
  xHeight: number;
  overshoot: number;
}

/** A glyph file in a font folder (<font>/glyphs/X.svg with <font>/font.json) gets its font's metric lines. */
export async function fontGuidesForFile(absFile: string): Promise<FontGuides | undefined> {
  if (path.basename(path.dirname(absFile)) !== 'glyphs') return undefined;
  try {
    const o = JSON.parse(await fs.readFile(path.join(path.dirname(path.dirname(absFile)), 'font.json'), 'utf8')) as Record<string, unknown>;
    const n = (k: string, d: number): number => (typeof o[k] === 'number' && Number.isFinite(o[k]) ? (o[k] as number) : d);
    const upm = n('unitsPerEm', 1000);
    return { unitsPerEm: upm, ascender: n('ascender', upm * 0.8), descender: -Math.abs(n('descender', -upm * 0.2)), capHeight: n('capHeight', upm * 0.7), xHeight: n('xHeight', upm * 0.5), overshoot: n('overshoot', Math.round(upm * 0.012)) };
  } catch {
    return undefined;
  }
}

function guideOverlay(g: FontGuides, viewBox: string): string {
  const y = (v: number): number => g.ascender - v;
  const line = (v: number, label: string, cls: string): string =>
    `<line x1="0" x2="100%" y1="${y(v)}" y2="${y(v)}" class="${cls}"/><text x="4" y="${y(v) - 6}">${label}</text>`;
  return `<svg class="od-guides" viewBox="${viewBox}" preserveAspectRatio="xMinYMin meet" aria-hidden="true">${[
    line(g.capHeight + g.overshoot, '', 'ov'),
    line(-g.overshoot, '', 'ov'),
    line(g.ascender, 'ascender', 'm'),
    line(g.capHeight, `cap height ${g.capHeight}`, 'k'),
    line(g.xHeight, `x-height ${g.xHeight}`, 'm'),
    line(0, 'baseline', 'k'),
    line(g.descender, 'descender', 'm'),
  ].join('')}</svg>`;
}

export const SVG_STAGE_SIZES = [16, 32, 128] as const;

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** The natural size of an SVG from width/height or its viewBox (default 300×150, the browser's). */
export function svgNaturalSize(svg: string): { width: number; height: number } {
  const open = /<svg\b[^>]*>/i.exec(svg)?.[0] ?? '';
  const attr = (n: string) => new RegExp(`\\s${n}\\s*=\\s*["']([^"']+)["']`, 'i').exec(open)?.[1];
  const num = (v: string | undefined) => {
    const m = /^\s*([\d.]+)\s*(px)?\s*$/.exec(v ?? '');
    return m ? Number(m[1]) : undefined;
  };
  const vb = (attr('viewBox') ?? '').split(/[\s,]+/).map(Number);
  const hasVb = vb.length === 4 && vb.every(Number.isFinite) && vb[2]! > 0 && vb[3]! > 0;
  let w = num(attr('width'));
  let h = num(attr('height'));
  if (hasVb) {
    w ??= h !== undefined ? (h * vb[2]!) / vb[3]! : vb[2];
    h ??= (w! * vb[3]!) / vb[2]!;
  }
  return { width: w ?? 300, height: h ?? 150 };
}

/** imgSrc: the URL the copies load (default the file beside the page, ?raw); a data: URI for srcdoc previews. */
export function renderSvgStage(source: string, fileName: string, title?: string, imgSrc?: string, guides?: FontGuides): string {
  let inline: string;
  try {
    inline = cleanSvgSource(source).svg;
  } catch {
    inline = '<p>This file has no &lt;svg&gt; element.</p>';
  }
  const { width, height } = svgNaturalSize(inline);
  // Big marks are shown no larger than the stage; tiny icons at least 96 px tall so they can be read.
  let scale = Math.min(1, 720 / width, 480 / height);
  if (height * scale < 96) scale = Math.min(96 / height, 720 / width);
  const shownW = Math.round(width * scale);
  const viewBox = /\sviewBox\s*=\s*["']([^"']+)["']/i.exec(/<svg\b[^>]*>/i.exec(inline)?.[0] ?? '')?.[1] ?? `0 0 ${width} ${height}`;
  const mainInner = guides ? `<div class="od-glyph">${guideOverlay(guides, viewBox)}${inline}</div>` : inline;
  const src = imgSrc ?? `${encodeURIComponent(fileName).replace(/%2F/g, '/')}?raw`;
  const small = (ground: 'light' | 'dark') =>
    SVG_STAGE_SIZES.map((s) => `<figure><img src="${src}" alt="" height="${s}" style="height:${s}px;width:auto;max-width:${s * 8}px"><figcaption>${s} px</figcaption></figure>`).join('') + `<span class="label">${ground}</span>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title ?? fileName)}</title>
<style>
html,body{margin:0;background:#f4f4f5;color:#52525b;font:12px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif}
.od-stage{display:grid;gap:16px;padding:24px;max-width:1100px;margin:0 auto}
.od-ground{display:flex;align-items:center;justify-content:center;padding:32px;border-radius:12px;min-height:160px}
.od-light{background:#ffffff;box-shadow:0 0 0 1px #e4e4e7}
.od-dark{background:#18181b}
.od-main>svg{width:${shownW}px;height:auto;max-width:100%;display:block}
.od-glyph>svg:not(.od-guides){width:${shownW}px;height:auto;max-width:100%;display:block}
.od-glyph{position:relative;width:${shownW}px;max-width:100%}
.od-glyph>svg:not(.od-guides){position:relative;opacity:.92}
.od-guides{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.od-guides line{stroke-width:${guides ? Math.max(1, guides.unitsPerEm / 400) : 1};vector-effect:non-scaling-stroke}
.od-guides .k{stroke:#e11d48}.od-guides .m{stroke:#93c5fd}.od-guides .ov{stroke:#fda4af;stroke-dasharray:4 4}
.od-guides text{font:${guides ? Math.round(guides.unitsPerEm / 40) : 12}px system-ui,sans-serif;fill:#71717a}
.od-dark img.od-big{width:${shownW}px;height:auto;max-width:100%}
.od-sizes{display:flex;align-items:flex-end;gap:24px;padding:20px 24px;border-radius:12px}
.od-sizes figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:6px}
.od-sizes figcaption,.od-sizes .label{font-size:11px;color:#71717a}
.od-sizes.od-dark figcaption,.od-sizes.od-dark .label{color:#a1a1aa}
.od-sizes .label{margin-left:auto;align-self:center}
</style></head>
<body data-od-svg-stage>
<main class="od-stage">
<section class="od-ground od-light od-main" data-od-stage-main aria-label="${esc(title ?? fileName)}">${mainInner}</section>
<section class="od-ground od-dark" aria-hidden="true"><img class="od-big" src="${src}" alt=""></section>
<section class="od-sizes od-light" aria-hidden="true">${small('light')}</section>
<section class="od-sizes od-dark" aria-hidden="true">${small('dark')}</section>
</main>
</body></html>`;
}
