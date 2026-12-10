// The proof PDF (openspec add-print-proof): every page of the print PDF at
// 100% on an A4 or Letter sheet, with crop marks at the trim, "Proof, not for
// print" outside the trim, a label per sheet, and the findings on the last
// page. A page bigger than the sheet is tiled when it takes at most 4 tiles,
// else scaled down with the scale in its label.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

const MM = 72 / 25.4;
const SHEETS = { a4: [595.28, 841.89], letter: [612, 792] } as const;
const MARGIN = 14 * MM;
const OVERLAP = 10 * MM;

export interface ProofSheet {
  bytes: Uint8Array;
  pages: number;
  scaled: boolean;
}

/** WinAnsi-safe text for the standard fonts. */
function ascii(s: string): string {
  return s
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/×/g, 'x')
    .replace(/[^\x20-\x7e]/g, '?');
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const words = ascii(text).split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) > width && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function cropMarks(page: PDFPage, x: number, y: number, w: number, h: number): void {
  const len = 6 * MM;
  const gap = 2 * MM;
  const k = { thickness: 0.4, color: rgb(0, 0, 0) };
  for (const [cx, cy, dx, dy] of [
    [x, y, -1, -1],
    [x + w, y, 1, -1],
    [x, y + h, -1, 1],
    [x + w, y + h, 1, 1],
  ] as const) {
    page.drawLine({ start: { x: cx + dx * gap, y: cy }, end: { x: cx + dx * (gap + len), y: cy }, ...k });
    page.drawLine({ start: { x: cx, y: cy + dy * gap }, end: { x: cx, y: cy + dy * (gap + len) }, ...k });
  }
}

export async function buildProofPdf(input: {
  sources: { label: string; bytes: Uint8Array }[];
  bleedMm: number;
  sheet: 'a4' | 'letter';
  title: string;
  findings: { page: string; severity: string; check: string; message: string; fix: string; id: string }[];
  revision: string;
}): Promise<ProofSheet> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Proof: ${ascii(input.title)}`);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const bleed = input.bleedMm * MM;
  let scaled = false;
  const embeddedAll: { page: Awaited<ReturnType<PDFDocument['embedPage']>>; n: number; of: number; source: string }[] = [];
  for (const src of input.sources) {
    const pdf = await PDFDocument.load(src.bytes);
    const pages = await doc.embedPdf(pdf, pdf.getPageIndices());
    pages.forEach((p, i) => embeddedAll.push({ page: p, n: i + 1, of: pages.length, source: src.label }));
  }
  const label = (page: PDFPage, text: string, y: number): void => {
    page.drawText(ascii(text), { x: MARGIN, y, size: 8, font, color: rgb(0.25, 0.25, 0.25) });
  };
  const stamp = (page: PDFPage, sheetW: number, sheetH: number): void => {
    page.drawText('PROOF - NOT FOR PRINT', { x: MARGIN, y: sheetH - MARGIN + 3 * MM, size: 9, font: bold, color: rgb(0.85, 0.1, 0.2) });
    const rev = `rev ${input.revision}`;
    page.drawText(rev, { x: sheetW - MARGIN - font.widthOfTextAtSize(rev, 8), y: sheetH - MARGIN + 3 * MM, size: 8, font, color: rgb(0.4, 0.4, 0.4) });
  };
  for (const e of embeddedAll) {
    const w = e.page.width;
    const h = e.page.height;
    // Pick the sheet orientation that fits the page best.
    const [a, b] = SHEETS[input.sheet];
    const landscape = w > h;
    const sheetW = landscape ? b : a;
    const sheetH = landscape ? a : b;
    const availW = sheetW - 2 * MARGIN;
    const availH = sheetH - 2 * MARGIN - 8 * MM;
    const where = `${ascii(input.title)} - ${e.source} page ${e.n} of ${e.of}`;
    if (w <= availW && h <= availH) {
      const page = doc.addPage([sheetW, sheetH]);
      const x = (sheetW - w) / 2;
      const y = (sheetH - h) / 2 + 3 * MM;
      page.drawPage(e.page, { x, y });
      if (bleed > 0) cropMarks(page, x + bleed, y + bleed, w - 2 * bleed, h - 2 * bleed);
      stamp(page, sheetW, sheetH);
      label(page, `${where} - 100% (actual size): print at "Actual size", not "Fit"`, MARGIN - 4 * MM);
      continue;
    }
    const cols = Math.ceil((w - OVERLAP) / (availW - OVERLAP));
    const rows = Math.ceil((h - OVERLAP) / (availH - OVERLAP));
    if (cols * rows <= 4) {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const page = doc.addPage([sheetW, sheetH]);
          const ox = c * (availW - OVERLAP);
          const oy = h - Math.min(h, (r + 1) * (availH - OVERLAP) + OVERLAP);
          page.drawPage(e.page, { x: MARGIN - ox, y: MARGIN + 8 * MM - oy });
          // Cover what falls outside this tile.
          const white = { color: rgb(1, 1, 1) };
          page.drawRectangle({ x: 0, y: 0, width: sheetW, height: MARGIN + 8 * MM, ...white });
          page.drawRectangle({ x: 0, y: sheetH - MARGIN, width: sheetW, height: MARGIN, ...white });
          page.drawRectangle({ x: 0, y: 0, width: MARGIN, height: sheetH, ...white });
          page.drawRectangle({ x: sheetW - MARGIN, y: 0, width: MARGIN, height: sheetH, ...white });
          page.drawRectangle({ x: MARGIN, y: MARGIN + 8 * MM, width: availW, height: availH, borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 0.3, borderDashArray: [3, 3] });
          stamp(page, sheetW, sheetH);
          label(page, `${where} - 100%, tile ${r * cols + c + 1} of ${cols * rows} (row ${r + 1}, column ${c + 1}); tiles overlap by 10 mm`, MARGIN - 4 * MM);
        }
      }
      continue;
    }
    scaled = true;
    const s = Math.min(availW / w, availH / h);
    const page = doc.addPage([sheetW, sheetH]);
    const x = (sheetW - w * s) / 2;
    const y = (sheetH - h * s) / 2 + 3 * MM;
    page.drawPage(e.page, { x, y, xScale: s, yScale: s });
    if (bleed > 0) cropMarks(page, x + bleed * s, y + bleed * s, (w - 2 * bleed) * s, (h - 2 * bleed) * s);
    stamp(page, sheetW, sheetH);
    label(page, `${where} - scaled to ${Math.round(s * 100)}%: type size and sharpness can't be judged from this page`, MARGIN - 4 * MM);
  }
  // The findings, on the last page(s).
  const [sw, sh] = SHEETS[input.sheet];
  let page = doc.addPage([sw, sh]);
  let y = sh - MARGIN;
  const line = (text: string, f: PDFFont, size: number, indent = 0): void => {
    for (const l of wrap(text, f, size, sw - 2 * MARGIN - indent)) {
      if (y < MARGIN + size) {
        page = doc.addPage([sw, sh]);
        y = sh - MARGIN;
      }
      page.drawText(l, { x: MARGIN + indent, y, size, font: f, color: rgb(0.1, 0.1, 0.1) });
      y -= size * 1.35;
    }
  };
  line(`Proof findings - ${input.title}`, bold, 14);
  y -= 4;
  if (input.findings.length === 0) line('No problems found.', font, 10);
  for (const f of input.findings) {
    line(`${f.page} - ${f.severity} - ${f.check} [${f.id}]`, bold, 9);
    line(f.message, font, 9, 8);
    line(`Fix: ${f.fix}`, font, 9, 8);
    y -= 4;
  }
  return { bytes: await doc.save(), pages: doc.getPageCount(), scaled };
}
