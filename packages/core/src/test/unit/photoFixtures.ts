// Test photos with real EXIF blocks (openspec add-photo-intake).
import type { Browser } from 'puppeteer-core';

export interface ExifSpec {
  date?: string; // "2026:04:03 10:22:11"
  orientation?: number;
  make?: string;
  gps?: { lat: number; lon: number };
}

/** A little-endian TIFF block holding the given tags (IFD0, Exif IFD, GPS IFD). */
export function tiffBlock(spec: ExifSpec): Buffer {
  const buf = Buffer.alloc(400);
  buf.write('II', 0, 'latin1');
  buf.writeUInt16LE(42, 2);
  buf.writeUInt32LE(8, 4);
  let heap = 200; // values that don't fit in 4 bytes go here
  const put = (bytes: Buffer): number => {
    const at = heap;
    bytes.copy(buf, at);
    heap += bytes.length + (bytes.length % 2);
    return at;
  };
  const writeIfd = (at: number, entries: Array<[number, number, number, number | Buffer]>): number => {
    buf.writeUInt16LE(entries.length, at);
    entries.forEach(([tag, type, count, value], i) => {
      const e = at + 2 + i * 12;
      buf.writeUInt16LE(tag, e);
      buf.writeUInt16LE(type, e + 2);
      buf.writeUInt32LE(count, e + 4);
      if (Buffer.isBuffer(value)) {
        if (value.length <= 4) value.copy(buf, e + 8);
        else buf.writeUInt32LE(put(value), e + 8);
      } else if (type === 3) buf.writeUInt16LE(value, e + 8);
      else buf.writeUInt32LE(value, e + 8);
    });
    buf.writeUInt32LE(0, at + 2 + entries.length * 12);
    return at + 2 + entries.length * 12 + 4;
  };
  const ascii = (s: string) => Buffer.from(`${s}\0`, 'latin1');
  const rationals = (v: number) => {
    const d = Math.floor(v);
    const mFloat = (v - d) * 60;
    const m = Math.floor(mFloat);
    const s = Math.round((mFloat - m) * 60 * 1000);
    const b = Buffer.alloc(24);
    [d, 1, m, 1, s, 1000].forEach((n, i) => b.writeUInt32LE(n, i * 4));
    return b;
  };
  const exifAt = 80;
  const gpsAt = 120;
  const ifd0: Array<[number, number, number, number | Buffer]> = [];
  if (spec.make) ifd0.push([0x010f, 2, spec.make.length + 1, ascii(spec.make)]);
  if (spec.orientation) ifd0.push([0x0112, 3, 1, spec.orientation]);
  if (spec.date) ifd0.push([0x8769, 4, 1, exifAt]);
  if (spec.gps) ifd0.push([0x8825, 4, 1, gpsAt]);
  writeIfd(8, ifd0);
  if (spec.date) writeIfd(exifAt, [[0x9003, 2, 20, ascii(spec.date)]]);
  if (spec.gps) {
    writeIfd(gpsAt, [
      [0x0001, 2, 2, ascii(spec.gps.lat < 0 ? 'S' : 'N')],
      [0x0002, 5, 3, rationals(Math.abs(spec.gps.lat))],
      [0x0003, 2, 2, ascii(spec.gps.lon < 0 ? 'W' : 'E')],
      [0x0004, 5, 3, rationals(Math.abs(spec.gps.lon))],
    ]);
  }
  return buf.subarray(0, heap);
}

/** The JPEG with an APP1 EXIF segment inserted after SOI. */
export function withExif(jpeg: Buffer, spec: ExifSpec): Buffer {
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiffBlock(spec)]);
  const app1 = Buffer.alloc(4);
  app1.writeUInt16BE(0xffe1, 0);
  app1.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([jpeg.subarray(0, 2), app1, body, jpeg.subarray(2)]);
}

/** A minimal JPEG header (SOF0 width×height); not decodable, enough for header parsing. */
export function fakeJpeg(width: number, height: number, salt = 0): Buffer {
  const sof = Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 255, width >> 8, width & 255, 0x03, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
  const sos = Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, salt & 255, 0x34, 0xff, 0xd9]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), sof, sos]);
}

/** A real JPEG drawn in the browser: a gradient with a coloured block, so hashes differ by `seed`. */
export async function realJpeg(browser: Browser, width: number, height: number, seed: number, options: { blur?: number } = {}): Promise<Buffer> {
  const page = await browser.newPage();
  try {
    const b64 = (await page.evaluate(
      (w: number, h: number, s: number, blur: number) => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d')!;
        const g = ctx.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, `hsl(${(s * 67) % 360} 60% 55%)`);
        g.addColorStop(1, `hsl(${(s * 67 + 140) % 360} 60% 35%)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        if (blur) ctx.filter = `blur(${blur}px)`;
        for (let i = 0; i < 40; i++) {
          ctx.fillStyle = i % 2 ? '#fff' : '#111';
          const x = ((i * 97 + s * 31) % 100) / 100;
          const y = ((i * 53 + s * 17) % 100) / 100;
          ctx.fillRect(x * w, y * h, w / 12, h / 20);
        }
        // A marker in the top-left, so a turn is visible.
        ctx.fillStyle = '#f00';
        ctx.fillRect(0, 0, w / 4, h / 8);
        const url = c.toDataURL('image/jpeg', 0.9);
        return url.slice(url.indexOf(',') + 1);
      },
      width,
      height,
      seed,
      options.blur ?? 0,
    )) as string;
    return Buffer.from(b64, 'base64');
  } finally {
    await page.close();
  }
}

// 400x200 HEVC image with an ISOBMFF `irot` 90° transform (200x400 upright) and an `Exif` item.
const REAL_HEIC_B64 =
  'AAAAJGZ0eXBoZWljAAAAAG1pZjFNaVBybWlhZk1pSEJoZWljAAABwm1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAHBpY3QAAAAAAAAAAAAAAAAAAAAAJGRpbmYAAAAcZHJlZgAAAAAAAAABAAAADHVybCAAAAABAAAADnBpdG0AAAAAAAEAAAA4aWluZgAAAAAAAgAAABVpbmZlAgAAAAABAABodmMxAAAAABVpbmZlAgAAAQACAABFeGlmAAAAABppcmVmAAAAAAAAAA5jZHNjAAIAAQABAAAA5WlwcnAAAADEaXBjbwAAABNjb2xybmNseAACAAIABoAAAAAMY2xsaQDLAEAAAAAUaXNwZQAAAAAAAADIAAABkAAAAAlpcm90AAAAABBwaXhpAAAAAAMICAgAAABwaHZjQwEDcAAAALAAAAAAADzwAPz9+PgAAAsDoAABABdAAQwB//8DcAAAAwCwAAADAAADADxwJKEAAQAiQgEBA3AAAAMAsAAAAwAAAwA8oBogGRy+Ie5FlU3AgIGAIKIAAQAJRAHAYXLIQFMkAAAAGWlwbWEAAAAAAAAAAQABBoECAwWGhAAAACxpbG9jAAAAAEQAAAIAAQAAAAEAAAJEAAAA2AACAAAAAQAAAfYAAABOAAAAAW1kYXQAAAAAAAABNgAAAAZFeGlmAABNTQAqAAAACAABh2kABAAAAAEAAAAaAAAAAAADoAEAAwAAAAEAAQAAoAIABAAAAAEAAAGQoAMABAAAAAEAAADIAAAAAAAAANQoAa+NN4WV2MMMKKKIHEaBfP/85wev99r//1fM+xb9oX+QKk3BHNlNtuhNkQspSSLdzrc6J2je64saCt7PZ3EsoLdPFxTOoyVq8Yo+bcX845lVfz4jpe4isWIj7vuIgewPoAqvXqOsCN8Gg22DETGU8j437aD9dLPnvxna/rZTP+PRXbAlYJ9KqebSYCV7inHziZ9WxnCk3es4dZFWgALh8KTgAYsD0sAAAHvAAAADAAASEAAAAwABBwAAAwALuAAAAwBAwAAAAwGBAAAF/AAAAwAISA==';

/** A small valid HEIC photo (200x400 upright via container `irot`). */
export function realHeic(): Buffer {
  return Buffer.from(REAL_HEIC_B64, 'base64');
}

/** A real HEIC photo with the given EXIF block attached to its ISOBMFF `Exif` item. */
export function withHeicExif(spec: ExifSpec): Buffer {
  const base = realHeic();
  const payload = Buffer.concat([Buffer.from([0, 0, 0, 6]), Buffer.from('Exif\0\0', 'latin1'), tiffBlock(spec)]);
  const out = Buffer.concat([base, payload]);
  // Update `iloc` item 2 (`Exif`) offset/length and `mdat` 64-bit size.
  out.writeUInt32BE(base.length, 478);
  out.writeUInt32BE(payload.length, 482);
  out.writeUInt32BE(base.readUInt32BE(498) + payload.length, 498);
  return out;
}
