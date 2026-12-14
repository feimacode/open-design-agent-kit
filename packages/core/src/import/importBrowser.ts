// The kit's browser for the file import (openspec add-design-file-import): a
// page on a made-up origin whose files are served from memory, so a PDF, an
// SVG or a picture never needs a server or a file URL, and nothing on the
// page can reach the network.
import type { Page } from 'puppeteer-core';
import { findBrowser, openHeadlessBrowser } from '../export/browserDiscovery';

export const IMPORT_ORIGIN = 'https://od-import.invalid';

export type ServedFile = { contentType: string; body: string | Buffer };

/** Opens a page at IMPORT_ORIGIN/ serving `files` (path → file), runs `fn`, and closes the browser. */
export async function withImportPage<T>(files: Record<string, ServedFile>, fn: (page: Page) => Promise<T>, options: { browserPath?: string; purpose?: string } = {}): Promise<T> {
  const browser = await findBrowser({ explicitPath: options.browserPath });
  if (!browser.ok) throw new Error(`${options.purpose ?? 'this import'} needs a browser, and none was found. ${browser.message}`);
  const headless = await openHeadlessBrowser({ executablePath: browser.executablePath });
  try {
    const page = await headless.browser.newPage();
    await page.evaluateOnNewDocument('globalThis.__name = globalThis.__name || ((fn) => fn)');
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      const url = req.url();
      if (url.startsWith('data:') || url.startsWith('blob:')) return void req.continue().catch(() => undefined);
      if (!url.startsWith(`${IMPORT_ORIGIN}/`)) return void req.abort().catch(() => undefined);
      const file = files[new URL(url).pathname];
      void req.respond(file ? { status: 200, contentType: file.contentType, body: file.body } : { status: 404, body: '' }).catch(() => undefined);
    });
    return await fn(page);
  } finally {
    await headless.close();
  }
}

const dataUrl = (u: string): Buffer => Buffer.from(u.replace(/^data:[^,]*,/, ''), 'base64');

const PICTURE_SCRIPT = `
globalThis.odPicture = async (crops) => {
  const img = document.getElementById('pic');
  await img.decode();
  const W = img.naturalWidth, H = img.naturalHeight;
  const whole = document.createElement('canvas');
  whole.width = W; whole.height = H;
  whole.getContext('2d').drawImage(img, 0, 0);
  const out = { width: W, height: H, png: whole.toDataURL('image/png'), crops: [] };
  for (const c of crops) {
    const x = Math.max(0, Math.round(c.x)), y = Math.max(0, Math.round(c.y));
    const w = Math.min(W - x, Math.round(c.w)), h = Math.min(H - y, Math.round(c.h));
    if (w < 1 || h < 1) { out.crops.push(null); continue; }
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    cv.getContext('2d').drawImage(whole, x, y, w, h, 0, 0, w, h);
    out.crops.push(cv.toDataURL(c.type === 'jpeg' ? 'image/jpeg' : 'image/png', 0.9));
  }
  return out;
};
globalThis.odReady = true;
`;

/** A picture (PNG, JPEG, WebP) as PNG with its pixel size, and crops of it (in its own pixels). */
export async function pictureToPng(
  data: Buffer,
  contentType: string,
  crops: Array<{ x: number; y: number; w: number; h: number; type?: 'png' | 'jpeg' }> = [],
  options: { browserPath?: string } = {},
): Promise<{ width: number; height: number; png: Buffer; crops: Array<Buffer | null> }> {
  return withImportPage(
    {
      '/': { contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><img id="pic" src="/picture"><script src="/run.js"></script>' },
      '/picture': { contentType, body: data },
      '/run.js': { contentType: 'text/javascript', body: PICTURE_SCRIPT },
    },
    async (page) => {
      await page.goto(`${IMPORT_ORIGIN}/`, { waitUntil: 'load', timeout: 30000 });
      await page.waitForFunction('globalThis.odReady === true', { timeout: 30000 });
      const r = (await page.evaluate(`globalThis.odPicture(${JSON.stringify(crops)})`)) as { width: number; height: number; png: string; crops: Array<string | null> };
      return { width: r.width, height: r.height, png: dataUrl(r.png), crops: r.crops.map((c) => (c ? dataUrl(c) : null)) };
    },
    { ...options, purpose: 'Reading a picture' },
  );
}

/** Renders an SVG (as an image, so no script runs) at its own size, to PNG. */
export async function svgToPng(svg: string, width: number, height: number, options: { browserPath?: string; scale?: number } = {}): Promise<Buffer> {
  const scale = options.scale ?? 1;
  return withImportPage(
    {
      '/': { contentType: 'text/html', body: `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#fff}img{display:block;width:${width}px;height:${height}px}</style><img id="pic" src="/file.svg">` },
      '/file.svg': { contentType: 'image/svg+xml', body: svg },
    },
    async (page) => {
      await page.setViewport({ width: Math.max(1, Math.ceil(width)), height: Math.max(1, Math.ceil(height)), deviceScaleFactor: scale });
      await page.goto(`${IMPORT_ORIGIN}/`, { waitUntil: 'load', timeout: 30000 });
      await page.evaluate("document.getElementById('pic').decode().catch(() => null)");
      return Buffer.from(await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: Math.ceil(width), height: Math.ceil(height) } }));
    },
    { ...options, purpose: 'Rendering an SVG' },
  );
}
