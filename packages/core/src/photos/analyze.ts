// Pixel facts for photo sets (openspec add-photo-intake), read in a browser
// page: the upright size (EXIF orientation applied), a 256 px thumbnail, a
// 1,600 px WebP screen copy for previews (openspec fix-photo-book-previews), a
// 64-bit difference hash for near-duplicates, a Laplacian-variance sharpness
// score and brightness with clipped shares. A photo whose camera orientation
// turns it is re-encoded upright, because stripping EXIF would drop the turn.
import type { Browser } from 'puppeteer-core';

export interface PhotoPixels {
  width: number;
  height: number;
  /** Upright JPEG, only when the orientation turned the photo. */
  upright?: Buffer;
  thumb: Buffer;
  /** WebP, at most SCREEN_PX on the long side: what previews show instead of the original. */
  screen: Buffer;
  hash: string;
  sharpness: number;
  brightness: number;
  clipLow: number;
  clipHigh: number;
}

export const THUMB_PX = 256;
/** Long side of a photo's screen copy: a spread at fit on a laptop, a page at 2x on a phone. */
export const SCREEN_PX = 1600;
export const SCREEN_QUALITY = 0.82;

export async function analyzePhoto(browser: Browser, data: Buffer, mime: string, orientation: number | undefined): Promise<PhotoPixels> {
  const page = await browser.newPage();
  // Bundlers that keep names wrap functions in __name(), which the page lacks.
  await page.evaluateOnNewDocument('globalThis.__name = globalThis.__name || ((fn) => fn)');
  await page.evaluate('globalThis.__name = globalThis.__name || ((fn) => fn)');
  try {
    const result = (await page.evaluate(
      async (b64: string, type: string, turn: boolean, thumbPx: number, screenPx: number, screenQuality: number) => {
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes], { type }), { imageOrientation: 'from-image' } as ImageBitmapOptions);
        const w = bitmap.width;
        const h = bitmap.height;
        const toB64 = (url: string) => url.slice(url.indexOf(',') + 1);
        let upright: string | undefined;
        if (turn) {
          const full = document.createElement('canvas');
          full.width = w;
          full.height = h;
          full.getContext('2d')!.drawImage(bitmap, 0, 0);
          upright = toB64(full.toDataURL('image/jpeg', 0.95));
        }
        const scale = Math.min(1, thumbPx / Math.max(w, h));
        const tw = Math.max(1, Math.round(w * scale));
        const th = Math.max(1, Math.round(h * scale));
        const thumb = document.createElement('canvas');
        thumb.width = tw;
        thumb.height = th;
        const tctx = thumb.getContext('2d')!;
        tctx.imageSmoothingQuality = 'high';
        tctx.drawImage(bitmap, 0, 0, tw, th);
        const thumbUrl = toB64(thumb.toDataURL('image/jpeg', 0.82));
        const sscale = Math.min(1, screenPx / Math.max(w, h));
        const screen = document.createElement('canvas');
        screen.width = Math.max(1, Math.round(w * sscale));
        screen.height = Math.max(1, Math.round(h * sscale));
        const sctx = screen.getContext('2d')!;
        sctx.imageSmoothingQuality = 'high';
        sctx.drawImage(bitmap, 0, 0, screen.width, screen.height);
        const screenUrl = toB64(screen.toDataURL('image/webp', screenQuality));
        // Grey values of the thumbnail.
        const px = tctx.getImageData(0, 0, tw, th).data;
        const grey = new Float32Array(tw * th);
        let sum = 0;
        let low = 0;
        let high = 0;
        for (let i = 0; i < tw * th; i++) {
          const g = 0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2];
          grey[i] = g;
          sum += g;
          if (g <= 8) low++;
          if (g >= 247) high++;
        }
        // Laplacian variance.
        let lsum = 0;
        let lsq = 0;
        let ln = 0;
        for (let y = 1; y < th - 1; y++) {
          for (let x = 1; x < tw - 1; x++) {
            const i = y * tw + x;
            const l = grey[i - 1] + grey[i + 1] + grey[i - tw] + grey[i + tw] - 4 * grey[i];
            lsum += l;
            lsq += l * l;
            ln++;
          }
        }
        const mean = ln ? lsum / ln : 0;
        const sharpness = ln ? lsq / ln - mean * mean : 0;
        // Difference hash: 9×8 grey, compare neighbours.
        const d = document.createElement('canvas');
        d.width = 9;
        d.height = 8;
        const dctx = d.getContext('2d')!;
        dctx.imageSmoothingQuality = 'high';
        dctx.drawImage(bitmap, 0, 0, 9, 8);
        const dp = dctx.getImageData(0, 0, 9, 8).data;
        const dg = (x: number, y: number) => {
          const i = (y * 9 + x) * 4;
          return 0.2126 * dp[i] + 0.7152 * dp[i + 1] + 0.0722 * dp[i + 2];
        };
        let hash = '';
        for (let y = 0; y < 8; y++) {
          let nibble = 0;
          for (let x = 0; x < 8; x++) {
            nibble = (nibble << 1) | (dg(x, y) > dg(x + 1, y) ? 1 : 0);
            if (x === 3 || x === 7) {
              hash += nibble.toString(16);
              nibble = 0;
            }
          }
        }
        bitmap.close();
        const n = tw * th;
        return { width: w, height: h, upright, thumb: thumbUrl, screen: screenUrl, hash, sharpness, brightness: sum / n / 255, clipLow: low / n, clipHigh: high / n };
      },
      data.toString('base64'),
      mime,
      orientation !== undefined && orientation > 1,
      THUMB_PX,
      SCREEN_PX,
      SCREEN_QUALITY,
    )) as { width: number; height: number; upright?: string; thumb: string; screen: string; hash: string; sharpness: number; brightness: number; clipLow: number; clipHigh: number };
    return {
      width: result.width,
      height: result.height,
      upright: result.upright ? Buffer.from(result.upright, 'base64') : undefined,
      thumb: Buffer.from(result.thumb, 'base64'),
      screen: Buffer.from(result.screen, 'base64'),
      hash: result.hash,
      sharpness: Math.round(result.sharpness * 10) / 10,
      brightness: Math.round(result.brightness * 1000) / 1000,
      clipLow: result.clipLow,
      clipHigh: result.clipHigh,
    };
  } finally {
    await page.close().catch(() => undefined);
  }
}

/** A screen copy of a stored photo (already upright), for sets imported before screen copies existed. */
export async function makeScreenCopy(browser: Browser, data: Buffer, mime: string): Promise<Buffer> {
  const page = await browser.newPage();
  await page.evaluateOnNewDocument('globalThis.__name = globalThis.__name || ((fn) => fn)');
  await page.evaluate('globalThis.__name = globalThis.__name || ((fn) => fn)');
  try {
    const b64 = (await page.evaluate(
      async (src: string, type: string, screenPx: number, quality: number) => {
        const bytes = Uint8Array.from(atob(src), (c) => c.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes], { type }), { imageOrientation: 'none' } as ImageBitmapOptions);
        const scale = Math.min(1, screenPx / Math.max(bitmap.width, bitmap.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(bitmap.width * scale));
        c.height = Math.max(1, Math.round(bitmap.height * scale));
        const ctx = c.getContext('2d')!;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bitmap, 0, 0, c.width, c.height);
        bitmap.close();
        const url = c.toDataURL('image/webp', quality);
        return url.slice(url.indexOf(',') + 1);
      },
      data.toString('base64'),
      mime,
      SCREEN_PX,
      SCREEN_QUALITY,
    )) as string;
    return Buffer.from(b64, 'base64');
  } finally {
    await page.close().catch(() => undefined);
  }
}
