// Clean plate for the picture route (openspec add-clean-plate-rebuild). An
// AI-generated poster paints its words into the art, so a crop of the art
// carries the old words. A clean plate is the same picture with the text
// removed (from an image editor, Canva's layer separation, or the kit's own
// fill). Diffing the poster with its plate shows where each text block was
// and its ink colour; drift outside the blocks shows whether the editor moved
// or redrew the art. Pure functions over pngjs images: no browser, no model.

import { PNG } from 'pngjs';

/** Longest side, in px, of the copies used to align and diff. */
export const PLATE_WORK = 512;
/** Mean channel difference (0-255) beyond the plate's local range that counts as text. */
export const PLATE_DIFF = 40;
/** Plain difference (0-255) outside the text that counts as the art changing. */
export const PLATE_DRIFT_DIFF = 15;
/** Drift under this share: the plate is used as it is. */
export const PLATE_DRIFT_OK = 0.02;
/** Drift over this share: the plate is refused. */
export const PLATE_DRIFT_MAX = 0.08;
/** A changed block over this share of the page is art, not text. */
export const PLATE_TEXT_MAX_AREA = 0.15;
/** Fine detail around a box above which the kit fill would smear. */
export const PLATE_FILL_MAX_DETAIL = 6;

export interface PlateBlock {
  /** Page px. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Median colour of the changed pixels: the lettering's ink. */
  ink: string;
  /** Share of the box's pixels that changed (letters fill 5-70% of their box). */
  strokes: number;
  kind: 'text' | 'art';
}

export interface PlateMeasure {
  /** Shift of the plate onto the poster, in work px. */
  shift: [number, number];
  blocks: PlateBlock[];
  /** Share of pixels outside the text blocks that changed. */
  drift: number;
  verdict: 'ok' | 'drift' | 'redrawn';
}

interface Img {
  w: number;
  h: number;
  /** RGB, 3 floats per pixel. */
  d: Float32Array;
}

export function decodePng(data: Buffer): PNG {
  return PNG.sync.read(data);
}

/** An area-averaged RGB copy of a PNG at w×h (alpha composited on white). */
function resample(png: PNG, w: number, h: number): Img {
  const d = new Float32Array(w * h * 3);
  const sx = png.width / w;
  const sy = png.height / h;
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor(y * sy);
    const y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x * sx);
      const x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let yy = y0; yy < y1 && yy < png.height; yy++) {
        for (let xx = x0; xx < x1 && xx < png.width; xx++) {
          const i = (yy * png.width + xx) * 4;
          const a = png.data[i + 3]! / 255;
          r += png.data[i]! * a + 255 * (1 - a);
          g += png.data[i + 1]! * a + 255 * (1 - a);
          b += png.data[i + 2]! * a + 255 * (1 - a);
          n++;
        }
      }
      const o = (y * w + x) * 3;
      d[o] = r / n;
      d[o + 1] = g / n;
      d[o + 2] = b / n;
    }
  }
  return { w, h, d };
}

export function workSize(width: number, height: number): { w: number; h: number } {
  const k = PLATE_WORK / Math.max(width, height);
  return { w: Math.max(1, Math.round(width * k)), h: Math.max(1, Math.round(height * k)) };
}

function grey(img: Img): Float32Array {
  const g = new Float32Array(img.w * img.h);
  for (let i = 0; i < g.length; i++) g[i] = 0.299 * img.d[i * 3]! + 0.587 * img.d[i * 3 + 1]! + 0.114 * img.d[i * 3 + 2]!;
  return g;
}

/** Best integer shift (dx, dy) of b onto a, by mean grey difference. */
function align(a: Img, b: Img, r = 12): { dx: number; dy: number } {
  const ga = grey(a);
  const gb = grey(b);
  const { w, h } = a;
  let best = { err: Infinity, dx: 0, dy: 0 };
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      let sum = 0;
      let n = 0;
      // Every other pixel is plenty to rank shifts.
      for (let y = Math.max(0, dy); y < Math.min(h, h + dy); y += 2) {
        for (let x = Math.max(0, dx); x < Math.min(w, w + dx); x += 2) {
          sum += Math.abs(ga[y * w + x]! - gb[(y - dy) * w + (x - dx)]!);
          n++;
        }
      }
      const err = n ? sum / n : Infinity;
      if (err < best.err) best = { err, dx, dy };
    }
  }
  return { dx: best.dx, dy: best.dy };
}

/** b moved by (dx, dy); uncovered edges repeat the nearest pixel. */
function shifted(b: Img, dx: number, dy: number): Img {
  const d = new Float32Array(b.d.length);
  for (let y = 0; y < b.h; y++) {
    const sy = Math.min(b.h - 1, Math.max(0, y - dy));
    for (let x = 0; x < b.w; x++) {
      const sx = Math.min(b.w - 1, Math.max(0, x - dx));
      const o = (y * b.w + x) * 3;
      const s = (sy * b.w + sx) * 3;
      d[o] = b.d[s]!;
      d[o + 1] = b.d[s + 1]!;
      d[o + 2] = b.d[s + 2]!;
    }
  }
  return { w: b.w, h: b.h, d };
}

/** Fits b's colours to a, per channel (a regenerated plate is often a little lighter or warmer). */
function fitColours(a: Img, b: Img): void {
  const n = a.w * a.h;
  for (let c = 0; c < 3; c++) {
    let sx = 0;
    let sy = 0;
    let sxx = 0;
    let sxy = 0;
    for (let i = 0; i < n; i++) {
      const x = b.d[i * 3 + c]!;
      const y = a.d[i * 3 + c]!;
      sx += x;
      sy += y;
      sxx += x * x;
      sxy += x * y;
    }
    const den = n * sxx - sx * sx;
    const k = den > 1e-6 ? (n * sxy - sx * sy) / den : 1;
    const m = (sy - k * sx) / n;
    for (let i = 0; i < n; i++) b.d[i * 3 + c] = b.d[i * 3 + c]! * k + m;
  }
}

/** Per-channel min or max over a (2r+1)² window. */
function rangeFilter(img: Img, r: number, pick: (a: number, b: number) => number): Float32Array {
  const { w, h, d } = img;
  const tmp = new Float32Array(d.length);
  const out = new Float32Array(d.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 3; c++) {
        let v = d[(y * w + x) * 3 + c]!;
        for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) v = pick(v, d[(y * w + k) * 3 + c]!);
        tmp[(y * w + x) * 3 + c] = v;
      }
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 3; c++) {
        let v = tmp[(y * w + x) * 3 + c]!;
        for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) v = pick(v, tmp[(k * w + x) * 3 + c]!);
        out[(y * w + x) * 3 + c] = v;
      }
    }
  }
  return out;
}

/** Binary max (grow) or min (shrink) over a (2r+1)² window. */
function morph(mask: Uint8Array, w: number, h: number, r: number, grow: boolean): Uint8Array {
  const tmp = new Uint8Array(mask.length);
  const out = new Uint8Array(mask.length);
  const want = grow ? 1 : 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = 1 - want;
      for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) if (mask[y * w + k] === want) { v = want; break; }
      tmp[y * w + x] = v;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = 1 - want;
      for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) if (tmp[k * w + x] === want) { v = want; break; }
      out[y * w + x] = v;
    }
  }
  return out;
}

/** Bounding boxes [x0, y0, x1, y1) of 4-connected regions with at least minArea pixels. */
function components(mask: Uint8Array, w: number, h: number, minArea: number): Array<[number, number, number, number]> {
  const seen = new Uint8Array(mask.length);
  const out: Array<[number, number, number, number]> = [];
  const stack: number[] = [];
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || seen[i]) continue;
    seen[i] = 1;
    stack.push(i);
    let x0 = w;
    let y0 = h;
    let x1 = 0;
    let y1 = 0;
    let area = 0;
    while (stack.length) {
      const p = stack.pop()!;
      const x = p % w;
      const y = (p - x) / w;
      area++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      const near = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
      for (const q of near) {
        if (q >= 0 && mask[q] && !seen[q]) {
          seen[q] = 1;
          stack.push(q);
        }
      }
    }
    if (area >= minArea) out.push([x0, y0, x1 + 1, y1 + 1]);
  }
  return out;
}

/** Merges boxes on one line: they share most of their height and sit close together. */
function mergeLines(rects: Array<[number, number, number, number]>): Array<[number, number, number, number]> {
  const r = rects.map((b) => [...b] as [number, number, number, number]);
  for (let merged = true; merged; ) {
    merged = false;
    outer: for (let i = 0; i < r.length; i++) {
      for (let j = i + 1; j < r.length; j++) {
        const a = r[i]!;
        const b = r[j]!;
        const overlap = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
        const shorter = Math.min(a[3] - a[1], b[3] - b[1]);
        const taller = Math.max(a[3] - a[1], b[3] - b[1]);
        const gap = Math.max(a[0], b[0]) - Math.min(a[2], b[2]);
        if (shorter > 0 && overlap > 0.5 * shorter && gap < 1.2 * taller) {
          r[i] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
          r.splice(j, 1);
          merged = true;
          break outer;
        }
      }
    }
  }
  return r;
}

const hex = (rgb: number[]): string => `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;

function median(values: number[]): number {
  if (!values.length) return 0;
  const s = values.slice().sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

/**
 * Compares a poster with its clean plate. Boxes come back in page px
 * (`page` is the design's size); both pictures may have any pixel size.
 */
export function measurePlate(poster: PNG, plate: PNG, page: { width: number; height: number }): PlateMeasure {
  const { w, h } = workSize(poster.width, poster.height);
  const a = resample(poster, w, h);
  const b0 = resample(plate, w, h);
  const { dx, dy } = align(a, b0);
  const b = shifted(b0, dx, dy);
  fitColours(a, b);
  // A poster pixel counts as changed only when it falls outside the range of
  // the plate's pixels around it: small shifts and softening don't count.
  const lo = rangeFilter(b, 2, Math.min);
  const hi = rangeFilter(b, 2, Math.max);
  const changed = new Uint8Array(w * h);
  const raw = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    let out = 0;
    let plain = 0;
    for (let c = 0; c < 3; c++) {
      const v = a.d[i * 3 + c]!;
      out += Math.max(0, lo[i * 3 + c]! - v) + Math.max(0, v - hi[i * 3 + c]!);
      plain += Math.abs(v - b.d[i * 3 + c]!);
    }
    changed[i] = out / 3 > PLATE_DIFF ? 1 : 0;
    raw[i] = plain / 3;
  }
  // Grow strokes into blocks: letters of one line join, lines stay apart.
  const grown = morph(morph(changed, w, h, 3, true), w, h, 1, false);
  const rects = mergeLines(components(grown, w, h, Math.max(4, 0.0004 * w * h)));
  const kx = page.width / w;
  const ky = page.height / h;
  const inside = new Uint8Array(w * h);
  const blocks: PlateBlock[] = [];
  for (const [x0, y0, x1, y1] of rects.sort((p, q) => p[1] - q[1] || p[0] - q[0])) {
    const ink: number[][] = [[], [], []];
    let count = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = y * w + x;
        if (!changed[i]) continue;
        count++;
        for (let c = 0; c < 3; c++) ink[c]!.push(a.d[i * 3 + c]!);
      }
    }
    const area = (x1 - x0) * (y1 - y0);
    const strokes = area ? count / area : 0;
    const kind = area / (w * h) <= PLATE_TEXT_MAX_AREA && strokes >= 0.05 && strokes <= 0.7 ? 'text' : 'art';
    if (kind === 'text') for (let y = y0; y < y1; y++) inside.fill(1, y * w + x0, y * w + x1);
    blocks.push({ x: Math.round(x0 * kx), y: Math.round(y0 * ky), w: Math.round((x1 - x0) * kx), h: Math.round((y1 - y0) * ky), ink: hex(ink.map(median)), strokes: Math.round(strokes * 1000) / 1000, kind });
  }
  // Drift: plain change outside the text blocks, away from the edges a shift uncovers.
  const border = 2 * Math.max(Math.abs(dx), Math.abs(dy)) + 2;
  let moved = 0;
  let total = 0;
  for (let y = border; y < h - border; y++) {
    for (let x = border; x < w - border; x++) {
      const i = y * w + x;
      if (inside[i]) continue;
      total++;
      if (raw[i]! > PLATE_DRIFT_DIFF) moved++;
    }
  }
  const drift = total ? moved / total : 0;
  const artChanged = blocks.some((bl) => bl.kind === 'art');
  const verdict = drift > PLATE_DRIFT_MAX || artChanged ? 'redrawn' : drift > PLATE_DRIFT_OK ? 'drift' : 'ok';
  return { shift: [dx, dy], blocks, drift: Math.round(drift * 10000) / 10000, verdict };
}

// ── Kit fill ─────────────────────────────────────────────────────────────

export interface FillBox {
  /** Page px. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FillResult {
  plate: PNG;
  filled: FillBox[];
  /** Boxes left alone because the art around them is too detailed. */
  busy: Array<FillBox & { detail: number }>;
}

/** Relaxes the masked pixels of a w×h RGB region towards the mean of their neighbours. */
function relax(d: Float32Array, mask: Uint8Array, w: number, h: number, iterations: number): void {
  for (let it = 0; it < iterations; it++) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (!mask[i]) continue;
        const up = y > 0 ? i - w : i;
        const dn = y < h - 1 ? i + w : i;
        const lf = x > 0 ? i - 1 : i;
        const rt = x < w - 1 ? i + 1 : i;
        for (let c = 0; c < 3; c++) d[i * 3 + c] = (d[up * 3 + c]! + d[dn * 3 + c]! + d[lf * 3 + c]! + d[rt * 3 + c]!) / 4;
      }
    }
  }
}

/** Mean distance of the ring's pixels from a softened copy of themselves: fine texture and edges. */
function ringDetail(d: Float32Array, mask: Uint8Array, w: number, h: number): number {
  // Three box blurs of radius 1 approximate a small Gaussian.
  let src = d;
  for (let pass = 0; pass < 3; pass++) {
    const out = new Float32Array(src.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        for (let c = 0; c < 3; c++) {
          let s = 0;
          let n = 0;
          for (let yy = Math.max(0, y - 1); yy <= Math.min(h - 1, y + 1); yy++) for (let xx = Math.max(0, x - 1); xx <= Math.min(w - 1, x + 1); xx++) { s += src[(yy * w + xx) * 3 + c]!; n++; }
          out[(y * w + x) * 3 + c] = s / n;
        }
      }
    }
    src = out;
  }
  let sum = 0;
  let n = 0;
  for (let i = 0; i < w * h; i++) {
    if (mask[i]) continue;
    for (let c = 0; c < 3; c++) sum += Math.abs(d[i * 3 + c]! - src[i * 3 + c]!);
    n += 3;
  }
  return n ? sum / n : 0;
}

/**
 * Fills each box of the picture from its surroundings where the art around it
 * is plain (flat colour, gradients); detailed boxes are returned as busy.
 * Boxes are in page px; `page` is the design size the boxes refer to.
 */
export function fillPlate(picture: PNG, boxes: FillBox[], page: { width: number; height: number }, options: { pad?: number; ring?: number } = {}): FillResult {
  const plate = new PNG({ width: picture.width, height: picture.height });
  picture.data.copy(plate.data);
  const k = picture.width / page.width;
  const pad = options.pad ?? 4;
  const ring = options.ring ?? 6;
  const filled: FillBox[] = [];
  const busy: FillResult['busy'] = [];
  for (const box of boxes) {
    const x0 = Math.max(0, Math.floor((box.x - pad) * k));
    const y0 = Math.max(0, Math.floor((box.y - pad) * k));
    const x1 = Math.min(picture.width, Math.ceil((box.x + box.w + pad) * k));
    const y1 = Math.min(picture.height, Math.ceil((box.y + box.h + pad) * k));
    if (x1 <= x0 || y1 <= y0) continue;
    const m = Math.max(2, Math.round(ring * k));
    const X0 = Math.max(0, x0 - m);
    const Y0 = Math.max(0, y0 - m);
    const X1 = Math.min(picture.width, x1 + m);
    const Y1 = Math.min(picture.height, y1 + m);
    const w = X1 - X0;
    const h = Y1 - Y0;
    const d = new Float32Array(w * h * 3);
    const mask = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const s = ((Y0 + y) * picture.width + X0 + x) * 4;
        const o = y * w + x;
        for (let c = 0; c < 3; c++) d[o * 3 + c] = plate.data[s + c]!;
        mask[o] = X0 + x >= x0 && X0 + x < x1 && Y0 + y >= y0 && Y0 + y < y1 ? 1 : 0;
      }
    }
    const detail = ringDetail(d, mask, w, h);
    if (detail > PLATE_FILL_MAX_DETAIL) {
      busy.push({ ...box, detail: Math.round(detail * 10) / 10 });
      continue;
    }
    // Start from the ring's mean, solve on a small copy, then refine at full size.
    const mean = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < w * h; i++) if (!mask[i]) { for (let c = 0; c < 3; c++) mean[c]! += d[i * 3 + c]!; n++; }
    for (let i = 0; i < w * h; i++) if (mask[i]) for (let c = 0; c < 3; c++) d[i * 3 + c] = n ? mean[c]! / n : 128;
    const step = Math.max(1, Math.floor(Math.max(w, h) / 64));
    if (step > 1) {
      const sw = Math.ceil(w / step);
      const sh = Math.ceil(h / step);
      const sd = new Float32Array(sw * sh * 3);
      const sm = new Uint8Array(sw * sh);
      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
          const src = Math.min(h - 1, y * step) * w + Math.min(w - 1, x * step);
          for (let c = 0; c < 3; c++) sd[(y * sw + x) * 3 + c] = d[src * 3 + c]!;
          sm[y * sw + x] = mask[src]!;
        }
      }
      relax(sd, sm, sw, sh, 400);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (!mask[i]) continue;
          const fx = Math.min(sw - 1, x / step);
          const fy = Math.min(sh - 1, y / step);
          const ax = Math.floor(fx);
          const ay = Math.floor(fy);
          const bx = Math.min(sw - 1, ax + 1);
          const by = Math.min(sh - 1, ay + 1);
          const tx = fx - ax;
          const ty = fy - ay;
          for (let c = 0; c < 3; c++) {
            const top = sd[(ay * sw + ax) * 3 + c]! * (1 - tx) + sd[(ay * sw + bx) * 3 + c]! * tx;
            const bot = sd[(by * sw + ax) * 3 + c]! * (1 - tx) + sd[(by * sw + bx) * 3 + c]! * tx;
            d[i * 3 + c] = top * (1 - ty) + bot * ty;
          }
        }
      }
    }
    relax(d, mask, w, h, step > 1 ? 120 : 400);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const o = y * w + x;
        if (!mask[o]) continue;
        const s = ((Y0 + y) * picture.width + X0 + x) * 4;
        for (let c = 0; c < 3; c++) plate.data[s + c] = Math.max(0, Math.min(255, Math.round(d[o * 3 + c]!)));
        plate.data[s + 3] = 255;
      }
    }
    filled.push(box);
  }
  return { plate, filled, busy };
}

export function encodePng(png: PNG): Buffer {
  return PNG.sync.write(png);
}

/** The largest print size a picture supports, in cm, at 150 and 300 ppi. */
export function printSizes(pixels: { width: number; height: number }): { at150: [number, number]; at300: [number, number] } {
  const cm = (px: number, ppi: number) => Math.round((px / ppi) * 2.54);
  return { at150: [cm(pixels.width, 150), cm(pixels.height, 150)], at300: [cm(pixels.width, 300), cm(pixels.height, 300)] };
}
