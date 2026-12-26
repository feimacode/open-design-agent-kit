// Photo facts from EXIF (openspec add-photo-intake): capture date, camera
// orientation, camera name and, only when asked, location. Read before the
// metadata is stripped; nothing here writes EXIF back. JPEG (APP1), PNG (eXIf),
// WebP (EXIF chunk) and HEIC/HEIF (ISOBMFF Exif item) all carry the same TIFF
// structure.

export interface ExifFacts {
  /** Local capture time as written by the camera, "YYYY-MM-DDTHH:MM:SS" (no zone: cameras don't record one reliably). */
  takenAt?: string;
  /** EXIF orientation 1–8; 1 (or absent) means the pixels are already upright. */
  orientation?: number;
  camera?: string;
  /** Decimal degrees, only when the file has a GPS position. */
  gps?: { lat: number; lon: number };
}

const TAG_MAKE = 0x010f;
const TAG_MODEL = 0x0110;
const TAG_ORIENTATION = 0x0112;
const TAG_DATETIME = 0x0132;
const TAG_EXIF_IFD = 0x8769;
const TAG_GPS_IFD = 0x8825;
const TAG_DATETIME_ORIGINAL = 0x9003;
const TAG_DATETIME_DIGITIZED = 0x9004;
const GPS_LAT_REF = 0x0001;
const GPS_LAT = 0x0002;
const GPS_LON_REF = 0x0003;
const GPS_LON = 0x0004;

const TYPE_SIZES: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

interface Entry {
  type: number;
  count: number;
  /** Offset of the value inside the TIFF block (inline values point at the entry's value field). */
  valueOffset: number;
}

class Tiff {
  private readonly le: boolean;
  constructor(readonly buf: Buffer) {
    const order = buf.toString('latin1', 0, 2);
    if (order !== 'II' && order !== 'MM') throw new Error('not a TIFF block');
    this.le = order === 'II';
    if (this.u16(2) !== 42) throw new Error('bad TIFF magic');
  }
  u16(o: number): number {
    return this.le ? this.buf.readUInt16LE(o) : this.buf.readUInt16BE(o);
  }
  u32(o: number): number {
    return this.le ? this.buf.readUInt32LE(o) : this.buf.readUInt32BE(o);
  }
  firstIfd(): number {
    return this.u32(4);
  }
  /** The entries of the IFD at `offset`, by tag. */
  ifd(offset: number): Map<number, Entry> {
    const out = new Map<number, Entry>();
    if (offset <= 0 || offset + 2 > this.buf.length) return out;
    const n = this.u16(offset);
    for (let i = 0; i < n; i++) {
      const e = offset + 2 + i * 12;
      if (e + 12 > this.buf.length) break;
      const tag = this.u16(e);
      const type = this.u16(e + 2);
      const count = this.u32(e + 4);
      const size = (TYPE_SIZES[type] ?? 1) * count;
      const valueOffset = size <= 4 ? e + 8 : this.u32(e + 8);
      if (valueOffset + size > this.buf.length) continue;
      out.set(tag, { type, count, valueOffset });
    }
    return out;
  }
  ascii(e: Entry | undefined): string | undefined {
    if (!e || e.type !== 2) return undefined;
    const text = this.buf.toString('latin1', e.valueOffset, e.valueOffset + e.count).replace(/\0[\s\S]*$/, '').trim();
    return text || undefined;
  }
  short(e: Entry | undefined): number | undefined {
    if (!e) return undefined;
    if (e.type === 3) return this.u16(e.valueOffset);
    if (e.type === 4) return this.u32(e.valueOffset);
    return undefined;
  }
  long(e: Entry | undefined): number | undefined {
    if (!e || (e.type !== 4 && e.type !== 13)) return undefined;
    return this.u32(e.valueOffset);
  }
  rationals(e: Entry | undefined): number[] | undefined {
    if (!e || e.type !== 5) return undefined;
    const out: number[] = [];
    for (let i = 0; i < e.count; i++) {
      const num = this.u32(e.valueOffset + i * 8);
      const den = this.u32(e.valueOffset + i * 8 + 4);
      out.push(den === 0 ? 0 : num / den);
    }
    return out;
  }
}

/** "2026:04:03 10:22:11" → "2026-04-03T10:22:11", or undefined for a blank or zeroed date. */
export function exifDate(text: string | undefined): string | undefined {
  const m = text && /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(text);
  if (!m || m[1] === '0000' || m[2] === '00') return undefined;
  return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`;
}

function degrees(parts: number[] | undefined, ref: string | undefined, negative: string): number | undefined {
  if (!parts || parts.length < 3) return undefined;
  const value = parts[0] + parts[1] / 60 + parts[2] / 3600;
  if (!Number.isFinite(value)) return undefined;
  return Math.round((ref === negative ? -value : value) * 1e6) / 1e6;
}

/** Facts from a TIFF-structured EXIF block (starting at the byte-order mark). */
export function parseTiffExif(block: Buffer): ExifFacts {
  try {
    const t = new Tiff(block);
    const ifd0 = t.ifd(t.firstIfd());
    const facts: ExifFacts = {};
    const orientation = t.short(ifd0.get(TAG_ORIENTATION));
    if (orientation && orientation >= 1 && orientation <= 8) facts.orientation = orientation;
    const make = t.ascii(ifd0.get(TAG_MAKE));
    const model = t.ascii(ifd0.get(TAG_MODEL));
    if (make || model) facts.camera = model && make && model.toLowerCase().startsWith(make.toLowerCase()) ? model : [make, model].filter(Boolean).join(' ');
    const exifIfd = t.long(ifd0.get(TAG_EXIF_IFD));
    const sub = exifIfd ? t.ifd(exifIfd) : new Map<number, Entry>();
    facts.takenAt = exifDate(t.ascii(sub.get(TAG_DATETIME_ORIGINAL))) ?? exifDate(t.ascii(sub.get(TAG_DATETIME_DIGITIZED))) ?? exifDate(t.ascii(ifd0.get(TAG_DATETIME)));
    const gpsIfd = t.long(ifd0.get(TAG_GPS_IFD));
    if (gpsIfd) {
      const g = t.ifd(gpsIfd);
      const lat = degrees(t.rationals(g.get(GPS_LAT)), t.ascii(g.get(GPS_LAT_REF)), 'S');
      const lon = degrees(t.rationals(g.get(GPS_LON)), t.ascii(g.get(GPS_LON_REF)), 'W');
      if (lat !== undefined && lon !== undefined && !(lat === 0 && lon === 0)) facts.gps = { lat, lon };
    }
    if (!facts.takenAt) delete facts.takenAt;
    return facts;
  } catch {
    return {};
  }
}

/** The raw TIFF block of a JPEG, PNG or WebP file's EXIF, or undefined when it has none. */
export function findExifBlock(data: Buffer): Buffer | undefined {
  if (data.length > 4 && data[0] === 0xff && data[1] === 0xd8) {
    let i = 2;
    while (i + 4 < data.length) {
      if (data[i] !== 0xff) return undefined;
      const marker = data[i + 1];
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        i += 2;
        continue;
      }
      if (marker === 0xda || marker === 0xd9) return undefined; // start of scan: no more headers
      const len = data.readUInt16BE(i + 2);
      if (marker === 0xe1 && data.toString('latin1', i + 4, i + 10) === 'Exif\0\0') return data.subarray(i + 10, i + 2 + len);
      i += 2 + len;
    }
    return undefined;
  }
  if (data.length > 8 && data.readUInt32BE(0) === 0x89504e47) {
    let i = 8;
    while (i + 12 <= data.length) {
      const len = data.readUInt32BE(i);
      const type = data.toString('latin1', i + 4, i + 8);
      if (type === 'eXIf') return data.subarray(i + 8, i + 8 + len);
      if (type === 'IDAT' || type === 'IEND') return undefined;
      i += 12 + len;
    }
    return undefined;
  }
  if (data.length > 12 && data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') {
    let i = 12;
    while (i + 8 <= data.length) {
      const type = data.toString('latin1', i, i + 4);
      const len = data.readUInt32LE(i + 4);
      if (type === 'EXIF') {
        const block = data.subarray(i + 8, i + 8 + len);
        return block.toString('latin1', 0, 6) === 'Exif\0\0' ? block.subarray(6) : block;
      }
      i += 8 + len + (len % 2);
    }
  }
  if (isHeic(data)) return findIsobmffExif(data);
  return undefined;
}

interface IsoBox {
  type: string;
  start: number;
  end: number;
  payload: number;
}

function readIsoBoxes(data: Buffer, start: number, end: number): IsoBox[] {
  const out: IsoBox[] = [];
  let pos = start;
  while (pos + 8 <= end) {
    let size = data.readUInt32BE(pos);
    const type = data.toString('latin1', pos + 4, pos + 8);
    let hdr = 8;
    if (size === 1) {
      if (pos + 16 > end) break;
      size = Number(data.readBigUInt64BE(pos + 8));
      hdr = 16;
    } else if (size === 0) {
      size = end - pos;
    }
    if (!Number.isFinite(size) || size < hdr || pos + size > end) break;
    out.push({ type, start: pos, end: pos + size, payload: pos + hdr });
    pos += size;
  }
  return out;
}

function readIsoUint(data: Buffer, offset: number, bytes: number): number {
  let v = 0;
  for (let i = 0; i < bytes; i++) v = v * 256 + data[offset + i];
  return v;
}

function findIsobmffMeta(data: Buffer): IsoBox[] | undefined {
  const meta = readIsoBoxes(data, 0, data.length).find((b) => b.type === 'meta');
  if (!meta || meta.payload + 4 > meta.end) return undefined;
  return readIsoBoxes(data, meta.payload + 4, meta.end);
}

function findIsobmffExif(data: Buffer): Buffer | undefined {
  try {
    const metaChildren = findIsobmffMeta(data);
    if (!metaChildren) return undefined;
    const iinf = metaChildren.find((b) => b.type === 'iinf');
    const iloc = metaChildren.find((b) => b.type === 'iloc');
    if (!iinf || !iloc || iinf.payload + 6 > iinf.end || iloc.payload + 8 > iloc.end) return undefined;

    const iinfVer = data[iinf.payload];
    const entryCountOff = iinf.payload + 4;
    if (entryCountOff + (iinfVer === 0 ? 2 : 4) > iinf.end) return undefined;
    const infeStart = entryCountOff + (iinfVer === 0 ? 2 : 4);
    let exifItemId: number | undefined;
    for (const box of readIsoBoxes(data, infeStart, iinf.end)) {
      if (box.type !== 'infe' || box.payload + 8 > box.end) continue;
      const ver = data[box.payload];
      if (ver === 2 && box.payload + 12 <= box.end && data.toString('latin1', box.payload + 8, box.payload + 12) === 'Exif') {
        exifItemId = data.readUInt16BE(box.payload + 4);
        break;
      }
      if (ver === 3 && box.payload + 14 <= box.end && data.toString('latin1', box.payload + 10, box.payload + 14) === 'Exif') {
        exifItemId = data.readUInt32BE(box.payload + 4);
        break;
      }
    }
    if (exifItemId === undefined) return undefined;

    const ilocVer = data[iloc.payload];
    let p = iloc.payload + 4;
    const sizeByte1 = data[p++];
    const sizeByte2 = data[p++];
    const offsetSize = (sizeByte1 >> 4) & 0x0f;
    const lengthSize = sizeByte1 & 0x0f;
    const baseOffsetSize = (sizeByte2 >> 4) & 0x0f;
    const indexSize = ilocVer === 1 || ilocVer === 2 ? sizeByte2 & 0x0f : 0;
    const validSize = (n: number) => n === 0 || n === 4 || n === 8;
    if (!validSize(offsetSize) || !validSize(lengthSize) || !validSize(baseOffsetSize) || !validSize(indexSize)) return undefined;

    const itemCount = ilocVer < 2 ? data.readUInt16BE(p) : data.readUInt32BE(p);
    p += ilocVer < 2 ? 2 : 4;
    const idat = metaChildren.find((b) => b.type === 'idat');
    for (let i = 0; i < itemCount && p < iloc.end; i++) {
      const idBytes = ilocVer < 2 ? 2 : 4;
      if (p + idBytes + 4 > iloc.end) break;
      const itemId = readIsoUint(data, p, idBytes);
      p += idBytes;
      const method = ilocVer === 1 || ilocVer === 2 ? (data.readUInt16BE(p) & 0x0f) : 0;
      if (ilocVer === 1 || ilocVer === 2) p += 2;
      p += 2; // data_reference_index
      if (p + baseOffsetSize + 2 > iloc.end) break;
      const baseOffset = readIsoUint(data, p, baseOffsetSize);
      p += baseOffsetSize;
      const extentCount = data.readUInt16BE(p);
      p += 2;
      const extents: Buffer[] = [];
      for (let e = 0; e < extentCount; e++) {
        if (p + indexSize + offsetSize + lengthSize > iloc.end) return undefined;
        p += indexSize;
        const extOffset = readIsoUint(data, p, offsetSize);
        p += offsetSize;
        const extLength = readIsoUint(data, p, lengthSize);
        p += lengthSize;
        if (itemId === exifItemId && extLength > 0) {
          const absStart = (method === 1 && idat ? idat.payload : 0) + baseOffset + extOffset;
          if (absStart + extLength > data.length) return undefined;
          extents.push(data.subarray(absStart, absStart + extLength));
        }
      }
      if (itemId === exifItemId && extents.length) {
        const raw = extents.length === 1 ? extents[0] : Buffer.concat(extents);
        if (raw.length < 10) return undefined;
        const tiffOffset = raw.readUInt32BE(0);
        const candidate = 4 + tiffOffset;
        if (candidate + 8 <= raw.length) {
          const order = raw.toString('latin1', candidate, candidate + 2);
          if (order === 'II' || order === 'MM') return raw.subarray(candidate);
        }
        if (raw.toString('latin1', 4, 10) === 'Exif\0\0') return raw.subarray(10);
        return undefined;
      }
    }
    return undefined;
  } catch {
    return undefined;
  }
}

/** True when a HEIC/HEIF file transforms its primary image via ISOBMFF `irot` or `imir`, which libheif applies on decode. */
export function hasHeifTransform(data: Buffer): boolean {
  try {
    const metaChildren = findIsobmffMeta(data);
    if (!metaChildren) return false;
    const iprp = metaChildren.find((b) => b.type === 'iprp');
    if (!iprp) return false;
    const iprpChildren = readIsoBoxes(data, iprp.payload, iprp.end);
    const ipco = iprpChildren.find((b) => b.type === 'ipco');
    if (!ipco) return false;
    const props = readIsoBoxes(data, ipco.payload, ipco.end);
    const transformIndices = new Set<number>();
    props.forEach((b, i) => {
      if (b.type === 'irot' || b.type === 'imir') transformIndices.add(i + 1);
    });
    if (!transformIndices.size) return false;

    const pitm = metaChildren.find((b) => b.type === 'pitm');
    const ipma = iprpChildren.find((b) => b.type === 'ipma');
    if (!pitm || !ipma || pitm.payload + 6 > pitm.end || ipma.payload + 8 > ipma.end) return true;
    const pitmVer = data[pitm.payload];
    const primaryId = pitmVer === 0 ? data.readUInt16BE(pitm.payload + 4) : data.readUInt32BE(pitm.payload + 4);
    const ipmaVer = data[ipma.payload];
    const largeProp = (data[ipma.payload + 3] & 1) === 1;
    const entryCount = data.readUInt32BE(ipma.payload + 4);
    let p = ipma.payload + 8;
    for (let i = 0; i < entryCount && p < ipma.end; i++) {
      const idBytes = ipmaVer < 1 ? 2 : 4;
      if (p + idBytes + 1 > ipma.end) break;
      const itemId = readIsoUint(data, p, idBytes);
      p += idBytes;
      const assocCount = data[p++];
      for (let a = 0; a < assocCount; a++) {
        if (p + (largeProp ? 2 : 1) > ipma.end) return false;
        const propIdx = largeProp ? data.readUInt16BE(p) & 0x7fff : data[p] & 0x7f;
        p += largeProp ? 2 : 1;
        if (itemId === primaryId && transformIndices.has(propIdx)) return true;
      }
      if (itemId === primaryId) return false;
    }
    return false;
  } catch {
    return false;
  }
}

/** Capture date, orientation, camera and GPS from an image file, as far as it records them. */
export function readExif(data: Buffer): ExifFacts {
  const block = findExifBlock(data);
  return block ? parseTiffExif(block) : {};
}

/** True for orientations that swap width and height (90° turns). */
export function orientationSwapsSides(orientation: number | undefined): boolean {
  return orientation !== undefined && orientation >= 5 && orientation <= 8;
}

/** Sniffs HEIC/HEIF, which browsers can't decode natively. */
export function isHeic(data: Buffer): boolean {
  if (data.length < 12 || data.toString('latin1', 4, 8) !== 'ftyp') return false;
  const brand = data.toString('latin1', 8, 12);
  return ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1', 'avif'].includes(brand) && brand !== 'avif';
}
