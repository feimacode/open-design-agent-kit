// HEIC/HEIF decoding via libheif-js (LGPL-3.0 WASM): bundled hosts copy
// libheif.js and libheif.wasm to <out>/preview/heif/ (matching preview/pdfjs/);
// dev and test runs resolve libheif-js from node_modules.
import { promises as fs } from 'node:fs';
import { createRequire } from 'node:module';
import * as path from 'node:path';
import { PNG } from 'pngjs';

export interface HeifAssets {
  js: string;
  wasm: Buffer;
  jsPath: string;
}

interface LibheifImage {
  get_width(): number;
  get_height(): number;
  display(imageData: { data: Uint8ClampedArray; width: number; height: number }, cb: (out: unknown) => void): void;
  free(): void;
}

interface LibheifInstance {
  HeifDecoder: new () => {
    decode(bytes: Uint8Array): LibheifImage[];
    decoder: { delete(): void };
  };
}

let cachedAssets: Promise<HeifAssets> | undefined;
let cachedModule: Promise<LibheifInstance> | undefined;

/** Loads libheif.js and libheif.wasm from preview/heif/ or node_modules, cached for the process. */
export function heifFiles(): Promise<HeifAssets> {
  if (!cachedAssets) {
    cachedAssets = loadHeifAssets().catch((err) => {
      cachedAssets = undefined;
      throw err;
    });
  }
  return cachedAssets;
}

async function loadHeifAssets(): Promise<HeifAssets> {
  const candidates: string[] = [path.join(__dirname, 'preview', 'heif')];
  try {
    candidates.push(path.join(path.dirname(require.resolve('libheif-js/package.json')), 'libheif-wasm'));
  } catch {
    // Bundled: node_modules isn't present.
  }
  for (const dir of candidates) {
    try {
      const jsPath = path.join(dir, 'libheif.js');
      const [js, wasm] = await Promise.all([fs.readFile(jsPath, 'utf8'), fs.readFile(path.join(dir, 'libheif.wasm'))]);
      return { js, wasm, jsPath };
    } catch {
      // Try next location.
    }
  }
  throw new Error('libheif-js is missing from this install (preview/heif). Reinstall the package.');
}

async function loadNodeLibheif(): Promise<LibheifInstance> {
  if (!cachedModule) {
    cachedModule = (async () => {
      const { jsPath, wasm } = await heifFiles();
      const factory = createRequire(__filename)(jsPath) as (opts: { wasmBinary: Uint8Array; printErr?: () => void }) => LibheifInstance;
      return factory({ wasmBinary: new Uint8Array(wasm), printErr: () => {} });
    })().catch((err) => {
      cachedModule = undefined;
      throw err;
    });
  }
  return cachedModule;
}

/** Decodes a HEIC/HEIF image in Node to an upright PNG without EXIF or location metadata (no-browser fallback). */
export async function decodeHeicToPng(data: Buffer): Promise<{ png: Buffer; width: number; height: number }> {
  const libheif = await loadNodeLibheif();
  const decoder = new libheif.HeifDecoder();
  let images: LibheifImage[] = [];
  try {
    images = decoder.decode(new Uint8Array(data));
    if (!images.length) throw new Error('the HEIC file contains no image.');
    const image = images[0];
    const width = image.get_width();
    const height = image.get_height();
    if (!width || !height) throw new Error('the HEIC image has invalid dimensions.');
    const rgba = new Uint8ClampedArray(width * height * 4);
    await new Promise<void>((resolve, reject) => {
      image.display({ data: rgba, width, height }, (out) => {
        if (out) resolve();
        else reject(new Error('HEIC pixel decoding failed.'));
      });
    });
    const png = new PNG({ width, height });
    png.data = Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength);
    return { png: PNG.sync.write(png), width, height };
  } finally {
    for (const img of images) img.free();
    decoder.decoder.delete();
  }
}
