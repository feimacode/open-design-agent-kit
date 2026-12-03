// Contact sheets (openspec add-photo-intake): numbered thumbnails, at most 24
// per sheet, in capture order with a divider at each new day, and marks on
// near-duplicates and soft, dark or blown-out shots. They are for the agent:
// it looks at a few sheets instead of hundreds of photos and picks by number.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import type { Browser } from 'puppeteer-core';
import { photoDay, photosByDate, photoSetAbsDir, type PhotoRecord, type PhotoSet } from './photoSet';

export const SHEET_PHOTOS = 24;
export const SHEET_COLUMNS = 6;
export const SHEETS_DIR = 'sheets';

export interface ContactSheet {
  /** Set-relative path of the sheet image. */
  file: string;
  photos: number[];
  /** "3 Apr 2026 – 5 Apr 2026", or one day. */
  days: string;
}

/** Splits photos (in capture order) into sheets of at most SHEET_PHOTOS. */
export function planSheets(set: PhotoSet): PhotoRecord[][] {
  const photos = photosByDate(set);
  const sheets: PhotoRecord[][] = [];
  for (let i = 0; i < photos.length; i += SHEET_PHOTOS) sheets.push(photos.slice(i, i + SHEET_PHOTOS));
  return sheets;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

function marks(p: PhotoRecord): string {
  const out: string[] = [];
  if (p.dupGroup) out.push(`<b class="dup">twin ${p.dupGroup}</b>`);
  for (const f of p.flags) if (f !== 'small') out.push(`<b class="flag">${f}</b>`);
  if (p.flags.includes('small')) out.push('<b class="flag">small</b>');
  return out.join('');
}

export function sheetHtml(setTitle: string, photos: PhotoRecord[], thumbs: Map<number, string>, index: number, total: number): string {
  const tiles: string[] = [];
  let day = '';
  for (const p of photos) {
    const d = photoDay(p.takenAt);
    if (d !== day) {
      day = d;
      tiles.push(`<div class="day">${escapeHtml(d)}</div>`);
    }
    const src = thumbs.get(p.n);
    const time = p.takenAt ? p.takenAt.slice(11, 16) : '';
    tiles.push(
      `<figure>${src ? `<img src="${src}" alt="">` : '<div class="missing">no preview</div>'}<figcaption><span class="n">#${p.n}</span><span>${escapeHtml(time)}</span><span class="dim">${p.width}×${p.height}</span></figcaption><div class="marks">${marks(p)}</div></figure>`,
    );
  }
  return `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;padding:16px;background:#f4f3ef;font:13px/1.3 system-ui,sans-serif;color:#222;width:${SHEET_COLUMNS * 206 + 32}px}
h1{font-size:15px;margin:0 0 10px}h1 span{font-weight:400;color:#666}
.grid{display:grid;grid-template-columns:repeat(${SHEET_COLUMNS},200px);gap:6px}
.day{grid-column:1/-1;font-weight:600;padding:6px 0 0;border-top:1px solid #ccc}
figure{margin:0;background:#fff;padding:4px;border:1px solid #ddd;position:relative}
img,.missing{display:block;width:192px;height:150px;object-fit:contain;background:#e8e8e8}
.missing{display:grid;place-items:center;color:#888}
figcaption{display:flex;gap:6px;align-items:baseline;padding-top:3px}
.n{font-weight:700;font-size:15px}.dim{color:#888;margin-left:auto;font-size:11px}
.marks{position:absolute;top:6px;left:6px;display:flex;gap:3px;flex-wrap:wrap}
.marks b{font-size:11px;padding:1px 4px;border-radius:3px;color:#fff}.dup{background:#2457c5}.flag{background:#b3261e}
</style></head><body><h1>${escapeHtml(setTitle)} <span>sheet ${index} of ${total} · ${photos.length} photos</span></h1><div class="grid">${tiles.join('')}</div></body></html>`;
}

/** Renders every contact sheet of a set to JPEGs under sheets/ and returns them. */
export async function writeContactSheets(browser: Browser, workspaceRoot: string, outputDir: string, set: PhotoSet): Promise<ContactSheet[]> {
  const dir = photoSetAbsDir(workspaceRoot, outputDir, set.id);
  const sheetsDir = path.join(dir, SHEETS_DIR);
  await fs.rm(sheetsDir, { recursive: true, force: true });
  await fs.mkdir(sheetsDir, { recursive: true });
  const plans = planSheets(set);
  const out: ContactSheet[] = [];
  const page = await browser.newPage();
  // Bundlers that keep names wrap functions in __name(), which the page lacks.
  await page.evaluateOnNewDocument('globalThis.__name = globalThis.__name || ((fn) => fn)');
  await page.evaluate('globalThis.__name = globalThis.__name || ((fn) => fn)');
  try {
    await page.setViewport({ width: SHEET_COLUMNS * 206 + 32, height: 800, deviceScaleFactor: 1 });
    for (const [i, photos] of plans.entries()) {
      const thumbs = new Map<number, string>();
      for (const p of photos) {
        if (!p.thumb) continue;
        const data = await fs.readFile(path.join(dir, p.thumb)).catch(() => undefined);
        if (data) thumbs.set(p.n, `data:image/jpeg;base64,${data.toString('base64')}`);
      }
      await page.setContent(sheetHtml(set.title ?? set.id, photos, thumbs, i + 1, plans.length), { waitUntil: 'load' });
      const image = Buffer.from(await page.screenshot({ type: 'jpeg', quality: 78, fullPage: true }));
      const file = `${SHEETS_DIR}/sheet-${String(i + 1).padStart(2, '0')}.jpg`;
      await fs.writeFile(path.join(dir, file), image);
      const first = photoDay(photos[0]?.takenAt);
      const last = photoDay(photos[photos.length - 1]?.takenAt);
      out.push({ file, photos: photos.map((p) => p.n), days: first === last ? first : `${first} – ${last}` });
    }
  } finally {
    await page.close().catch(() => undefined);
  }
  return out;
}
