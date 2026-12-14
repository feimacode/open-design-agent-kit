// The stage page for SVG designs (openspec add-logo-and-icon-designs): an
// SVG file is shown at its own size on a light and a dark ground, with copies
// at 16, 32 and 128 px, so a logo, mark or icon is judged where it will live.
// Built in memory when the preview or the check navigates to the .svg file;
// nothing is written next to it. The light copy is inline, so comments pick
// its elements by data-od-id; the other copies are <img> of the same file.
import { cleanSvgSource } from '../import/svgClean';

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
export function renderSvgStage(source: string, fileName: string, title?: string, imgSrc?: string): string {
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
.od-dark img.od-big{width:${shownW}px;height:auto;max-width:100%}
.od-sizes{display:flex;align-items:flex-end;gap:24px;padding:20px 24px;border-radius:12px}
.od-sizes figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:6px}
.od-sizes figcaption,.od-sizes .label{font-size:11px;color:#71717a}
.od-sizes.od-dark figcaption,.od-sizes.od-dark .label{color:#a1a1aa}
.od-sizes .label{margin-left:auto;align-self:center}
</style></head>
<body data-od-svg-stage>
<main class="od-stage">
<section class="od-ground od-light od-main" data-od-stage-main aria-label="${esc(title ?? fileName)}">${inline}</section>
<section class="od-ground od-dark" aria-hidden="true"><img class="od-big" src="${src}" alt=""></section>
<section class="od-sizes od-light" aria-hidden="true">${small('light')}</section>
<section class="od-sizes od-dark" aria-hidden="true">${small('dark')}</section>
</main>
</body></html>`;
}
