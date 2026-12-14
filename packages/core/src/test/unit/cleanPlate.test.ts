// Clean plate, image intake and AI picture refine (openspec
// add-clean-plate-rebuild, add-image-intake, add-ai-image-refine). Synthetic
// posters are built here: a gradient with two suns, lettering drawn as bars
// (letters of a line close together, lines apart), and plates that are exact,
// shifted and lightened, recoloured, or textured.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { PNG } from 'pngjs';
import { decodePng, encodePng, fillPlate, measurePlate, printSizes } from '../../import/cleanPlate';
import { c2paGenerator, formatDesignFileImportResult, importDesignFile, REFINE_ROUND } from '../../import/designFile';
import { checkDownloadUrl, listUploads, saveChatGptFile, safeFileName } from '../../import/intake';
import type { Browser, Page } from 'puppeteer-core';
import { findBrowser } from '../../export/browserDiscovery';
import { runPreflight } from '../../poster/preflight';
import { readArtifact } from '../../vendored/artifactCreate';

const W = 600;
const H = 900;

function gradient(seed = 0, texture = false): PNG {
  const img = new PNG({ width: W, height: H });
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      let r = 120 + 80 * Math.sin((x + seed) / 90);
      let g = 90 + 70 * Math.cos(y / 120);
      let b = 160 + 60 * Math.sin((x + y) / 150);
      if (texture) {
        const n = ((x * 73856093) ^ (y * 19349663)) % 97;
        r = n * 2.6;
        g = 255 - n * 2.4;
        b = (n * 7) % 255;
      }
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  const sun = (cx: number, cy: number, rad: number, rgb: [number, number, number]) => {
    for (let y = cy - rad; y < cy + rad; y++) for (let x = cx - rad; x < cx + rad; x++) if ((x - cx) ** 2 + (y - cy) ** 2 < rad * rad) { const i = (y * W + x) * 4; img.data[i] = rgb[0]; img.data[i + 1] = rgb[1]; img.data[i + 2] = rgb[2]; }
  };
  if (!texture) {
    sun(180, 380, 90, [240, 200, 80]);
    sun(420, 560, 120, [240, 200, 80]);
  }
  return img;
}

/** Bars standing in for letters: `count` letters of a line starting at (x, y). */
function letters(img: PNG, x: number, y: number, count: number, size: number, rgb: [number, number, number]): void {
  for (let n = 0; n < count; n++) {
    const lx = x + n * Math.round(size * 0.8);
    for (let yy = y; yy < y + size; yy++) {
      for (let xx = lx; xx < lx + Math.round(size * 0.55); xx++) {
        const stroke = xx - lx < size * 0.15 || xx - lx > size * 0.4 || (yy - y) < size * 0.15 || Math.abs(yy - y - size / 2) < size * 0.08;
        if (!stroke) continue;
        const i = (yy * W + xx) * 4;
        img.data[i] = rgb[0];
        img.data[i + 1] = rgb[1];
        img.data[i + 2] = rgb[2];
      }
    }
  }
}

function poster(base: PNG): PNG {
  const p = new PNG({ width: W, height: H });
  base.data.copy(p.data);
  letters(p, 50, 60, 6, 60, [255, 255, 255]);
  letters(p, 50, 140, 8, 60, [255, 255, 255]);
  letters(p, 50, 800, 14, 26, [25, 22, 50]);
  return p;
}

function shiftAndLighten(src: PNG, dx: number, dy: number, k: number): PNG {
  const out = new PNG({ width: W, height: H });
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const sx = Math.min(W - 1, Math.max(0, x - dx));
      const sy = Math.min(H - 1, Math.max(0, y - dy));
      const s = (sy * W + sx) * 4;
      const o = (y * W + x) * 4;
      for (let c = 0; c < 3; c++) out.data[o + c] = Math.min(255, src.data[s + c]! * k);
      out.data[o + 3] = 255;
    }
  }
  return out;
}

const page = { width: W, height: H };

describe('Clean plate (add-clean-plate-rebuild)', function () {
  this.timeout(30000);
  it('finds one block per line of lettering, with its ink colour', () => {
    const base = gradient();
    const m = measurePlate(poster(base), base, page);
    assert.strictEqual(m.verdict, 'ok');
    const text = m.blocks.filter((b) => b.kind === 'text');
    assert.strictEqual(text.length, 3);
    assert.ok(Math.abs(text[0]!.x - 50) <= 6 && Math.abs(text[0]!.y - 60) <= 6, JSON.stringify(text[0]));
    assert.strictEqual(text[0]!.ink, '#ffffff');
    assert.ok(text[2]!.y > 780 && /^#1[0-9a-f]1[0-9a-f]3[0-9a-f]$/.test(text[2]!.ink), JSON.stringify(text[2]));
    assert.ok(m.drift < 0.005);
  });

  it('tolerates a plate a few pixels off and a little lighter', () => {
    const base = gradient();
    const m = measurePlate(poster(base), shiftAndLighten(base, -4, 6, 1.03), page);
    assert.notStrictEqual(m.verdict, 'redrawn');
    assert.strictEqual(m.blocks.filter((b) => b.kind === 'text').length, 3);
    assert.ok(m.drift < 0.02, String(m.drift));
  });

  it('refuses a plate whose editor repainted the art', () => {
    const base = gradient();
    const repainted = gradient(140);
    const m = measurePlate(poster(base), repainted, page);
    assert.strictEqual(m.verdict, 'redrawn');
  });

  it('fills text boxes on plain art and leaves detailed art alone', () => {
    const base = gradient();
    const p = poster(base);
    const boxes = measurePlate(p, base, page).blocks;
    const filled = fillPlate(p, boxes, page);
    assert.strictEqual(filled.filled.length, 3);
    assert.strictEqual(filled.busy.length, 0);
    let err = 0;
    let n = 0;
    for (const b of boxes) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { const i = (y * W + x) * 4; for (let c = 0; c < 3; c++) { err += Math.abs(filled.plate.data[i + c]! - base.data[i + c]!); n++; } }
    assert.ok(err / n < 12, `fill error ${err / n}`);
    const tex = gradient(0, true);
    const texPoster = poster(tex);
    const busy = fillPlate(texPoster, [{ x: 50, y: 60, w: 300, h: 60 }], page);
    assert.strictEqual(busy.filled.length, 0);
    assert.strictEqual(busy.busy.length, 1);
  });

  it('states print sizes from pixels', () => {
    assert.deepStrictEqual(printSizes({ width: 1024, height: 1536 }), { at150: [17, 26], at300: [9, 13] });
  });
});

describe('Clean plate in the file import (add-clean-plate-rebuild, add-ai-image-refine)', function () {
  this.timeout(60000);
  let root: string;
  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-plate-'));
  });
  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it('measures a plate, lists the blocks in the steps, and records it on the design', async () => {
    const base = gradient();
    await fs.writeFile(path.join(root, 'poster.png'), encodePng(poster(base)));
    await fs.writeFile(path.join(root, 'plate.png'), encodePng(base));
    const first = await importDesignFile({ workspaceRoot: root, path: 'poster.png', cleanPlate: { path: 'plate.png' } });
    assert.ok(first.ok && first.kind === 'imported');
    const plate = first.pending[0]!.plate!;
    assert.strictEqual(plate.source, 'editor');
    assert.strictEqual(plate.src, 'assets/plate-1.png');
    assert.strictEqual(plate.blocks.filter((b) => b.kind === 'text').length, 3);
    const text = formatDesignFileImportResult(first, [], { callArgs: 'path "poster.png"' });
    assert.match(text, /Clean plate \(from an image editor/);
    assert.match(text, /class="od-plate" src="assets\/plate-1\.png"/);
    assert.match(text, /ink #ffffff/);
    assert.doesNotMatch(text, /If the words are painted into the art/);
    assert.match(text, /\[plate-print-size\]/);
    assert.match(text, /Ask the person once where this picture came from/);
    assert.match(text, /not-ai \(a photo, scan, screenshot/);
    assert.ok(first.askGenerator);
    // The second call: the plate is kept from the first, and the design records it.
    const html = '<!doctype html><html><head></head><body><div data-od-import-page="1"><img class="od-plate" src="assets/plate-1.png" alt=""><h1 style="position:absolute;left:50px;top:60px;color:#fff">SUMMER</h1></div></body></html>';
    const second = await importDesignFile({ workspaceRoot: root, path: 'poster.png', rebuilds: [{ page: 1, html }], generator: 'chatgpt' });
    assert.ok(second.ok && second.kind === 'imported');
    assert.strictEqual(second.pages.length, 1);
    assert.ok(second.offerRefine);
    assert.ok(formatDesignFileImportResult(second).includes(REFINE_ROUND));
    const art = await readArtifact({ workspaceRoot: root, entryPath: second.pages[0]!.entryPath });
    const origin = (art!.manifest!.metadata as Record<string, any>).origin;
    assert.strictEqual(origin.plate.source, 'editor');
    assert.strictEqual(origin.plate.blocks, 3);
    assert.deepStrictEqual(origin.generator, { name: 'chatgpt', from: 'person' });
    assert.match(formatDesignFileImportResult(second), /visible watermark/);
    // A photo of a printed flyer: still offered the refine round, no watermark rule.
    const photo = await importDesignFile({ workspaceRoot: root, path: 'poster.png', rebuilds: [{ page: 1, html }], generator: 'not-ai' });
    assert.ok(photo.ok && photo.kind === 'imported' && photo.offerRefine);
    assert.doesNotMatch(formatDesignFileImportResult(photo), /visible watermark/);
  });

  it('makes a plate from fill boxes, and without a plate says where to get one', async () => {
    const base = gradient();
    await fs.writeFile(path.join(root, 'poster.png'), encodePng(poster(base)));
    const bare = await importDesignFile({ workspaceRoot: root, path: 'poster.png' });
    assert.ok(bare.ok && bare.kind === 'imported');
    const bareText = formatDesignFileImportResult(bare, [], { callArgs: 'path "poster.png"' });
    assert.match(bareText, /If the words are painted into the art/);
    assert.match(bareText, /Remove all text from this image/);
    assert.match(bareText, /separate-image-layers/);
    const filled = await importDesignFile({ workspaceRoot: root, path: 'poster.png', plateFill: [{ x: 46, y: 56, w: 380, h: 70 }, { x: 46, y: 136, w: 450, h: 70 }, { x: 46, y: 796, w: 400, h: 34 }] });
    assert.ok(filled.ok && filled.kind === 'imported');
    const plate = filled.pending[0]!.plate!;
    assert.strictEqual(plate.source, 'kit-fill');
    assert.ok(plate.src);
    assert.ok(plate.blocks.length >= 3, JSON.stringify(plate.blocks));
    assert.ok(decodePng(await fs.readFile(path.join(root, plate.path!))).width === W);
  });

  it('refuses a repainted plate and offers the other sources', async () => {
    const base = gradient();
    await fs.writeFile(path.join(root, 'poster.png'), encodePng(poster(base)));
    await fs.writeFile(path.join(root, 'plate.png'), encodePng(gradient(140)));
    const r = await importDesignFile({ workspaceRoot: root, path: 'poster.png', cleanPlate: { path: 'plate.png' } });
    assert.ok(r.ok && r.kind === 'imported');
    assert.ok(r.findings.some((f) => f.check === 'plate-redrawn'));
    assert.strictEqual(r.pending[0]!.plate!.src, undefined);
    assert.match(formatDesignFileImportResult(r), /If the words are painted into the art/);
  });

  it('reads the generator from C2PA credentials', () => {
    const chunk = (type: string, data: Buffer) => {
      const len = Buffer.alloc(4);
      len.writeUInt32BE(data.length);
      return Buffer.concat([len, Buffer.from(type, 'ascii'), data, Buffer.alloc(4)]);
    };
    const pngBytes = encodePng(gradient());
    const withC2pa = Buffer.concat([pngBytes.subarray(0, 8), chunk('caBX', Buffer.from('jumb c2pa claim_generator: ChatGPT (OpenAI) GPT-4o')), pngBytes.subarray(8)]);
    assert.deepStrictEqual(c2paGenerator(withC2pa), { present: true, name: 'chatgpt' });
    assert.deepStrictEqual(c2paGenerator(pngBytes), { present: false });
  });
});

describe('Image intake (add-image-intake)', () => {
  let root: string;
  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-intake-'));
  });
  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it('refuses links the server should not fetch', () => {
    assert.throws(() => checkDownloadUrl('http://files.example.com/a.png'), /HTTPS/);
    assert.throws(() => checkDownloadUrl('https://127.0.0.1/a.png'), /local or bare-IP/);
    assert.throws(() => checkDownloadUrl('https://localhost/a.png'), /local or bare-IP/);
    assert.throws(() => checkDownloadUrl('https://metadata.internal/a'), /local or bare-IP/);
    assert.ok(checkDownloadUrl('https://files.example.com/a.png'));
    assert.strictEqual(safeFileName('../../etc/passwd'), 'passwd');
  });

  it('saves a ChatGPT file into the uploads folder and lists it', async () => {
    const body = encodePng(gradient());
    const fetchImpl = (async () => new Response(new Uint8Array(body), { status: 200, headers: { 'content-type': 'image/png', 'content-length': String(body.length) } })) as unknown as typeof fetch;
    const rel = await saveChatGptFile({ workspaceRoot: root, outputDir: '.open-design', file: { download_url: 'https://files.example.com/x', file_id: 'file-abc123', mime_type: 'image/png' }, fetchImpl, prefix: 'picture' });
    assert.strictEqual(rel, '.open-design/imports/uploads/picture-fileabc123.png');
    assert.ok((await fs.readFile(path.join(root, rel))).equals(body));
    const listed = await listUploads({ workspaceRoot: root, outputDir: '.open-design' });
    assert.strictEqual(listed[0]!.path, rel);
    await assert.rejects(saveChatGptFile({ workspaceRoot: root, outputDir: '.open-design', file: { download_url: 'https://files.example.com/x', file_id: 'f' }, fetchImpl, maxBytes: 10 }), /at most|over/);
  });

  it('lists hosted upload-page files for design imports only', async () => {
    await fs.mkdir(path.join(root, '.photo-uploads', 'design-poster'), { recursive: true });
    await fs.mkdir(path.join(root, '.photo-uploads', 'japan-2026'), { recursive: true });
    await fs.writeFile(path.join(root, '.photo-uploads', 'design-poster', 'poster.png'), 'x');
    await fs.writeFile(path.join(root, '.photo-uploads', 'japan-2026', 'a.jpg'), 'x');
    const listed = await listUploads({ workspaceRoot: root, outputDir: '.open-design', hosted: true });
    assert.deepStrictEqual(listed.map((f) => f.path), ['.photo-uploads/design-poster/poster.png']);
  });
});

describe('contrast over pictures (real browser; skipped when none is installed)', function () {
  this.timeout(120000);
  let browser: Browser | undefined;
  let page: Page;
  before(async function () {
    const found = await findBrowser();
    if (!found.ok) return this.skip();
    const { default: puppeteer } = await import('puppeteer-core');
    browser = await puppeteer.launch({ executablePath: found.executablePath, headless: true });
    page = await browser.newPage();
    await page.setViewport({ width: 800, height: 900 });
  });
  after(async () => {
    await browser?.close();
  });
  const picture = (busy: boolean): string => {
    const art = busy ? gradient(0, true) : (() => { const p = new PNG({ width: 60, height: 60 }); p.data.fill(20); for (let i = 3; i < p.data.length; i += 4) p.data[i] = 255; return p; })();
    return `data:image/png;base64,${encodePng(art).toString('base64')}`;
  };
  const findings = async (busy: boolean) => {
    const html = `<!doctype html><html><body style="margin:0"><div data-od-card style="position:relative;width:600px;height:800px"><img src="${picture(busy)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"><h1 style="position:absolute;top:300px;left:40px;margin:0;color:#fff;font:700 56px/1.1 sans-serif">Summer night market</h1></div></body></html>`;
    await page.setContent(html, { waitUntil: 'load' });
    return (await runPreflight(page, { cardSelector: '[data-od-card]', viewport: 'desktop' })).filter((f) => f.check === 'contrast');
  };

  it('flags white text over a busy light picture and passes it over a dark one', async () => {
    const bad = await findings(true);
    assert.ok(bad.some((f) => /sits on a picture or gradient/.test(f.message)), JSON.stringify(bad));
    const good = await findings(false);
    assert.ok(!good.some((f) => /sits on a picture or gradient/.test(f.message)), JSON.stringify(good));
    assert.strictEqual(await page.evaluate(() => document.getElementById('od-hide-text-for-contrast')), null);
  });
});
