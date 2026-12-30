// Display fonts from SVG glyphs (openspec add-display-fonts): a font folder
// (font.json + glyphs/*.svg) built into an OTF (opentype.js), a WOFF2
// (wawoff2), font.css and a registered specimen page, then checked.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import * as opentype from 'opentype.js';
import type { Finding } from '../poster/preflight';
import { readArtifact, writeArtifactManifest } from '../vendored/artifactCreate';
import type { JsonRecord } from '../vendored/artifactManifest';
import { fontFindings, suggestKerning } from '../export/fontChecks';
import { glyphNameForCode, readFontSpec, readGlyphSvg, type FontSpec } from './fontGlyphs';
import { outlineGlyph, type GlyphOutline } from './fontOutline';

export const FONT_SPEC_FILE = 'font.json';
export const FONT_GLYPHS_DIR = 'glyphs';
export const FONT_BUILD_DIR = 'build';
export const FONT_CSS_FILE = 'font.css';
export const FONT_SPECIMEN_FILE = 'specimen.html';
/** First line of every font.css the kit writes; the design check finds kit fonts by it. */
export const FONT_CSS_MARKER = '/* feima-design-font */';
export const FONT_SKILL_ID = 'feima-design-font';
/** Most glyphs a display font may hold. */
export const MAX_FONT_GLYPHS = 400;

const OFL_TEXT = 'This Font Software is licensed under the SIL Open Font License, Version 1.1. This license is available with a FAQ at: https://openfontlicense.org';
const OFL_URL = 'https://openfontlicense.org';

export interface FontBuildInput {
  workspaceRoot: string;
  /** The font folder, or its font.json, workspace-relative. */
  folder: string;
  /** A user design system folder (workspace-relative) to install the built font into: fonts/, --font-display, a DESIGN.md line. */
  installTo?: string;
}

export interface FontBuildResult {
  family: string;
  style: string;
  folder: string;
  files: { otf: string; woff2: string; css: string; specimen: string };
  glyphs: number;
  characters: string;
  missing: string[];
  kerningPairs: number;
  findings: Finding[];
  /** Kerning the checks suggest, as font.json entries. */
  suggestedKerning: Record<string, number>;
  installed?: { dir: string; files: string[]; tokens: string };
  notes: string[];
}

const toPosix = (p: string): string => p.split(path.sep).join('/');

async function exists(p: string): Promise<boolean> {
  return fs.stat(p).then(() => true, () => false);
}

/** The font folder (workspace-relative) for a folder or font.json path. */
export async function resolveFontFolder(workspaceRoot: string, folderOrFile: string): Promise<string> {
  const rel = toPosix(folderOrFile).replace(/^\.\//, '').replace(/\/+$/, '');
  const abs = path.resolve(workspaceRoot, rel);
  const relCheck = path.relative(workspaceRoot, abs);
  if (relCheck.startsWith('..') || path.isAbsolute(relCheck)) throw new Error(`The font folder must be inside the workspace: ${folderOrFile}`);
  const st = await fs.stat(abs).catch(() => undefined);
  if (!st) throw new Error(`No font folder at ${rel}. Make a folder with font.json and glyphs/*.svg (one SVG per character).`);
  const folder = st.isDirectory() ? rel : path.posix.dirname(rel);
  // A glyph or build file names the folder above it.
  const base = path.posix.basename(folder);
  if ((base === FONT_GLYPHS_DIR || base === FONT_BUILD_DIR) && !(await exists(path.resolve(workspaceRoot, folder, FONT_SPEC_FILE)))) return path.posix.dirname(folder);
  return folder;
}

/**
 * A GPOS table with one `kern` feature (DFLT and latn scripts) holding one
 * PairPos format 1 lookup: x-advance adjustments on the first glyph of each
 * pair. opentype.js writes no kerning, and Chrome ignores a legacy `kern`
 * table in CFF fonts, so the builder writes GPOS itself.
 */
export function gposKernTable(pairs: Array<[number, number, number]>): Buffer {
  const byFirst = new Map<number, Array<[number, number]>>();
  for (const [l, r, v] of pairs) {
    const list = byFirst.get(l) ?? [];
    const i = list.findIndex(([g]) => g === r);
    if (i >= 0) list[i] = [r, v];
    else list.push([r, v]);
    byFirst.set(l, list);
  }
  const firsts = [...byFirst.keys()].sort((a, b) => a - b);
  // PairPos format 1 subtable.
  const pairSets = firsts.map((g) => {
    const list = byFirst.get(g)!.sort((a, b) => a[0] - b[0]);
    const b = Buffer.alloc(2 + list.length * 4);
    b.writeUInt16BE(list.length, 0);
    list.forEach(([second, v], i) => {
      b.writeUInt16BE(second, 2 + i * 4);
      b.writeInt16BE(Math.max(-32768, Math.min(32767, v)), 4 + i * 4);
    });
    return b;
  });
  const coverage = Buffer.alloc(4 + firsts.length * 2);
  coverage.writeUInt16BE(1, 0);
  coverage.writeUInt16BE(firsts.length, 2);
  firsts.forEach((g, i) => coverage.writeUInt16BE(g, 4 + i * 2));
  const subHeader = 10 + firsts.length * 2;
  const sub = Buffer.alloc(subHeader);
  sub.writeUInt16BE(1, 0); // posFormat
  sub.writeUInt16BE(subHeader, 2); // coverage offset
  sub.writeUInt16BE(0x0004, 4); // valueFormat1: XAdvance
  sub.writeUInt16BE(0, 6); // valueFormat2
  sub.writeUInt16BE(firsts.length, 8);
  let off = subHeader + coverage.length;
  pairSets.forEach((ps, i) => {
    sub.writeUInt16BE(off, 10 + i * 2);
    off += ps.length;
  });
  const subtable = Buffer.concat([sub, coverage, ...pairSets]);
  // Lookup (type 2, one subtable) and LookupList.
  const lookup = Buffer.alloc(8);
  lookup.writeUInt16BE(2, 0);
  lookup.writeUInt16BE(0, 2);
  lookup.writeUInt16BE(1, 4);
  lookup.writeUInt16BE(8, 6);
  const lookupList = Buffer.alloc(4);
  lookupList.writeUInt16BE(1, 0);
  lookupList.writeUInt16BE(4, 2);
  const lookups = Buffer.concat([lookupList, lookup, subtable]);
  // FeatureList: one 'kern' feature -> lookup 0.
  const featureList = Buffer.alloc(2 + 6 + 6);
  featureList.writeUInt16BE(1, 0);
  featureList.write('kern', 2, 'latin1');
  featureList.writeUInt16BE(8, 6);
  featureList.writeUInt16BE(0, 8); // featureParams
  featureList.writeUInt16BE(1, 10); // lookupIndexCount
  featureList.writeUInt16BE(0, 12);
  // ScriptList: DFLT and latn, each a default LangSys with feature 0.
  const langSys = (): Buffer => {
    const b = Buffer.alloc(8);
    b.writeUInt16BE(0, 0); // lookupOrder
    b.writeUInt16BE(0xffff, 2); // no required feature
    b.writeUInt16BE(1, 4);
    b.writeUInt16BE(0, 6);
    return b;
  };
  const script = (): Buffer => {
    const b = Buffer.alloc(4);
    b.writeUInt16BE(4, 0); // defaultLangSys offset
    b.writeUInt16BE(0, 2);
    return Buffer.concat([b, langSys()]);
  };
  const scriptHeader = Buffer.alloc(2 + 2 * 6);
  scriptHeader.writeUInt16BE(2, 0);
  scriptHeader.write('DFLT', 2, 'latin1');
  scriptHeader.writeUInt16BE(14, 6);
  scriptHeader.write('latn', 8, 'latin1');
  scriptHeader.writeUInt16BE(14 + 12, 12);
  const scriptList = Buffer.concat([scriptHeader, script(), script()]);
  const header = Buffer.alloc(10);
  header.writeUInt32BE(0x00010000, 0);
  header.writeUInt16BE(10, 4);
  header.writeUInt16BE(10 + scriptList.length, 6);
  header.writeUInt16BE(10 + scriptList.length + featureList.length, 8);
  return Buffer.concat([header, scriptList, featureList, lookups]);
}

/** Adds (or replaces) one table in an sfnt font and fixes the table directory and checksums. */
export function addSfntTable(font: Buffer, tagName: string, data: Buffer): Buffer {
  const numTables = font.readUInt16BE(4);
  const tables: Array<{ tag: string; data: Buffer }> = [];
  for (let i = 0; i < numTables; i++) {
    const rec = 12 + i * 16;
    const tag = font.toString('latin1', rec, rec + 4);
    const off = font.readUInt32BE(rec + 8);
    const len = font.readUInt32BE(rec + 12);
    if (tag !== tagName) tables.push({ tag, data: Buffer.from(font.subarray(off, off + len)) });
  }
  tables.push({ tag: tagName, data });
  tables.sort((a, b) => (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0));
  const checksum = (b: Buffer): number => {
    let sum = 0;
    const padded = b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - (b.length % 4))]) : b;
    for (let i = 0; i < padded.length; i += 4) sum = (sum + padded.readUInt32BE(i)) >>> 0;
    return sum;
  };
  const head = tables.find((t) => t.tag === 'head');
  if (head) head.data.writeUInt32BE(0, 8); // checkSumAdjustment, set below
  const count = tables.length;
  let sp = 1;
  let es = 0;
  while (sp * 2 <= count) {
    sp *= 2;
    es += 1;
  }
  const header = Buffer.alloc(12 + count * 16);
  font.copy(header, 0, 0, 4); // sfnt version
  header.writeUInt16BE(count, 4);
  header.writeUInt16BE(sp * 16, 6);
  header.writeUInt16BE(es, 8);
  header.writeUInt16BE(count * 16 - sp * 16, 10);
  const bodies: Buffer[] = [];
  let offset = header.length;
  tables.forEach((t, i) => {
    const rec = 12 + i * 16;
    header.write(t.tag, rec, 'latin1');
    header.writeUInt32BE(checksum(t.data), rec + 4);
    header.writeUInt32BE(offset, rec + 8);
    header.writeUInt32BE(t.data.length, rec + 12);
    const pad = (4 - (t.data.length % 4)) % 4;
    bodies.push(t.data, Buffer.alloc(pad));
    offset += t.data.length + pad;
  });
  const out = Buffer.concat([header, ...bodies]);
  if (head) {
    const headIndex = tables.indexOf(head);
    const headOffset = header.readUInt32BE(12 + headIndex * 16 + 8);
    out.writeUInt32BE((0xb1b0afba - checksum(out)) >>> 0, headOffset + 8);
  }
  return out;
}

/** CSS unicode-range for a set of code points (runs merged). */
export function unicodeRange(codes: number[]): string {
  const sorted = [...new Set(codes)].sort((a, b) => a - b);
  const parts: string[] = [];
  const hex = (c: number): string => c.toString(16).toUpperCase().padStart(4, '0');
  for (let i = 0; i < sorted.length; i++) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j]! + 1) j++;
    parts.push(j > i ? `U+${hex(sorted[i]!)}-${hex(sorted[j]!)}` : `U+${hex(sorted[i]!)}`);
    i = j;
  }
  return parts.join(', ');
}

/** Code points listed in a font.css unicode-range (the design check reads kit fonts by it). */
export function parseUnicodeRange(range: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const part of range.split(',')) {
    const m = /U\+([0-9A-F?]+)(?:-([0-9A-F]+))?/i.exec(part.trim());
    if (!m) continue;
    if (m[1]!.includes('?')) out.push([parseInt(m[1]!.replace(/\?/g, '0'), 16), parseInt(m[1]!.replace(/\?/g, 'F'), 16)]);
    else out.push([parseInt(m[1]!, 16), parseInt(m[2] ?? m[1]!, 16)]);
  }
  return out;
}

const fileBase = (spec: FontSpec): string => `${spec.family.replace(/\s+/g, '')}-${spec.style.replace(/\s+/g, '')}`;

function fontCss(spec: FontSpec, codes: number[]): string {
  const base = fileBase(spec);
  return `${FONT_CSS_MARKER}\n/* ${spec.family} ${spec.style}: built by Feima Design from SVG glyphs. ${spec.licence === 'OFL-1.1' ? 'SIL Open Font License 1.1.' : `All rights reserved${spec.owner ? ` by ${spec.owner}` : ''}.`} */\n@font-face {\n  font-family: "${spec.family}";\n  src: url("${base}.woff2") format("woff2"), url("${base}.otf") format("opentype");\n  font-weight: ${spec.weight};\n  font-style: ${/italic|oblique/i.test(spec.style) ? 'italic' : 'normal'};\n  font-display: swap;\n  unicode-range: ${unicodeRange(codes)};\n}\n`;
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Default specimen lines: words made only of the font's characters. */
function sampleLines(chars: Set<string>, spec: FontSpec): string[] {
  if (spec.samples.length) return spec.samples;
  const upper = [...chars].some((c) => /[A-Z]/.test(c));
  const lower = [...chars].some((c) => /[a-z]/.test(c));
  const candidates = [
    'SPHINX OF BLACK QUARTZ, JUDGE MY VOW',
    'THE QUICK BROWN FOX JUMPS OVER THE LAZY DOG',
    'OPEN DAILY 8 TO 4',
    '2026 · NO. 1 · 50% OFF',
    'Sphinx of black quartz, judge my vow',
    'The quick brown fox jumps over the lazy dog',
    spec.family.toUpperCase(),
    spec.family,
  ];
  const fits = (s: string): boolean => [...s].every((c) => c === ' ' || chars.has(c));
  const out = candidates.filter((s) => (upper || !/[A-Z]/.test(s)) && (lower || !/[a-z]/.test(s)) && fits(s));
  if (out.length) return out.slice(0, 3);
  return [[...chars].filter((c) => c.trim()).join('')];
}

function specimenHtml(spec: FontSpec, outlines: GlyphOutline[], declared: string[], missing: Set<string>, findings: Finding[]): string {
  const have = new Set(outlines.filter((o) => o.unicode !== undefined).map((o) => String.fromCodePoint(o.unicode!)));
  const lines = sampleLines(have, spec);
  const grid = outlines
    .filter((o) => o.unicode !== undefined && o.unicode !== 32)
    .map((o) => `<figure><span class="g">${esc(String.fromCodePoint(o.unicode!))}</span><figcaption>${esc(o.name)}</figcaption></figure>`)
    .join('');
  const waterfall = [160, 96, 64, 40, 24, 16, 12].map((s) => `<div class="row"><span class="sz">${s}</span><span class="w" style="font-size:${s}px">${esc(lines[0] ?? '')}</span></div>`).join('');
  const set = declared
    .map((c) => `<span class="${missing.has(c) ? 'miss' : 'ok'}" title="${missing.has(c) ? 'missing: shows in the fallback font' : 'in the font'}">${esc(c === ' ' ? '␠' : c)}</span>`)
    .join('');
  const issues = findings.filter((f) => f.severity !== 'info').length;
  // The name in its own font: as written if every letter is there, in capitals for a caps-only font.
  const fits = (t: string): boolean => [...t].every((c) => have.has(c));
  const name = fits(spec.family) ? spec.family : fits(spec.family.toUpperCase()) ? spec.family.toUpperCase() : spec.family;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(spec.family)} ${esc(spec.style)}: specimen</title>
<link rel="stylesheet" href="${FONT_CSS_FILE}">
<style>
:root{--bg:#f6f4ef;--fg:#1d1b18;--muted:#5c5850;--line:#ddd8cc;--accent:#b4432a;--font-display:"${esc(spec.family)}",system-ui,sans-serif;--font-body:system-ui,-apple-system,"Segoe UI",sans-serif}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:400 15px/1.55 var(--font-body)}
main{max-width:1160px;margin:0 auto;padding:48px 28px 64px}
header{display:flex;justify-content:space-between;gap:24px;align-items:end;border-bottom:1px solid var(--line);padding-bottom:28px}
.name{font:120px/1 var(--font-display);margin:0;overflow-wrap:anywhere}
.meta{color:var(--muted);font-size:13px;text-align:right;min-width:0}
h2{font:600 14px/1.2 var(--font-body);letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:48px 0 16px}
.lines p{font:64px/1.1 var(--font-display);margin:0 0 18px;overflow-wrap:anywhere}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}
figure{margin:0;background:#fff;border:1px solid var(--line);border-radius:10px;padding:14px 6px 8px;text-align:center}
.g{display:block;font:56px/1.1 var(--font-display)}figcaption{font-size:11px;color:var(--muted)}
.row{display:flex;gap:16px;align-items:baseline;border-top:1px solid var(--line);padding:10px 0;overflow:hidden}
.sz{width:36px;flex:none;font-size:11px;color:var(--muted)}.w{font-family:var(--font-display);white-space:nowrap;line-height:1.15}
.set{display:flex;flex-wrap:wrap;gap:4px;font:28px/1 var(--font-display)}.set span{min-width:44px;padding:8px 6px;border-radius:8px;background:#fff;border:1px solid var(--line);text-align:center}
.set .miss{border-color:var(--accent);color:var(--accent);font-family:var(--font-body);font-size:20px}
table{border-collapse:collapse;font-size:14px}td{padding:6px 18px 6px 0;border-top:1px solid var(--line)}td:first-child{color:var(--muted)}
@media (max-width:640px){.name{font-size:64px}header{flex-direction:column;align-items:start}.meta{text-align:left}.lines p{font-size:40px}}
</style></head><body><main data-od-font-specimen>
<header><h1 class="name">${esc(name)}</h1><div class="meta">${esc(spec.style)} · ${outlines.filter((o) => o.unicode !== undefined).length} glyphs<br>${spec.licence === 'OFL-1.1' ? 'SIL Open Font License 1.1' : `All rights reserved${spec.owner ? ` · ${esc(spec.owner)}` : ''}`}<br>${issues ? `${issues} check finding${issues === 1 ? '' : 's'} to fix` : 'Checks passed'}</div></header>
<h2>In use</h2><div class="lines">${lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div>
<h2>Every glyph</h2><div class="grid">${grid}</div>
<h2>Sizes</h2>${waterfall}
<h2>Character set${missing.size ? ` (${missing.size} missing, shown in red)` : ''}</h2><div class="set">${set}</div>
<h2>Metrics</h2><table><tr><td>Units per em</td><td>${spec.unitsPerEm}</td></tr><tr><td>Cap height</td><td>${spec.capHeight}</td></tr><tr><td>x-height</td><td>${spec.xHeight}</td></tr><tr><td>Ascender / descender</td><td>${spec.ascender} / ${spec.descender}</td></tr><tr><td>Overshoot</td><td>${spec.overshoot}</td></tr><tr><td>Kerning pairs</td><td>${Object.keys(spec.kerning).length}</td></tr></table>
</main></body></html>
`;
}

function pairGlyphs(pair: string, byName: Map<string, number>, byChar: Map<string, number>): [number, number] | undefined {
  const tokens = pair.trim().split(/\s+/);
  const parts = tokens.length === 2 ? tokens : [...pair.trim()].length === 2 ? [...pair.trim()] : undefined;
  if (!parts) return undefined;
  const id = (t: string): number | undefined => byName.get(t) ?? byChar.get(t) ?? ([...t].length === 1 ? byName.get(glyphNameForCode(t.codePointAt(0)!)) : undefined);
  const l = id(parts[0]!);
  const r = id(parts[1]!);
  return l !== undefined && r !== undefined ? [l, r] : undefined;
}

/** Builds the font folder; writes build/ and, with installTo, the design system's fonts/. */
export async function buildFont(input: FontBuildInput): Promise<FontBuildResult> {
  const folder = await resolveFontFolder(input.workspaceRoot, input.folder);
  const absFolder = path.resolve(input.workspaceRoot, folder);
  const specText = await fs.readFile(path.join(absFolder, FONT_SPEC_FILE), 'utf8').catch(() => undefined);
  if (specText === undefined) throw new Error(`${folder}/${FONT_SPEC_FILE} is missing. Write it first: { "family": "…", "capHeight": 700, "xHeight": 500, "characters": "ABC…" }.`);
  let json: unknown;
  try {
    json = JSON.parse(specText);
  } catch (err) {
    throw new Error(`${folder}/${FONT_SPEC_FILE} isn't valid JSON: ${err instanceof Error ? err.message : String(err)}`);
  }
  const spec = readFontSpec(json);
  const glyphDir = path.join(absFolder, FONT_GLYPHS_DIR);
  const files = (await fs.readdir(glyphDir).catch(() => [] as string[])).filter((n) => /\.svg$/i.test(n)).sort();
  if (files.length === 0) throw new Error(`${folder}/${FONT_GLYPHS_DIR}/ has no SVG files. Draw one per character, named by glyph name (A.svg, zero.svg, period.svg).`);
  if (files.length > MAX_FONT_GLYPHS) throw new Error(`${files.length} glyphs is more than a display font holds here (${MAX_FONT_GLYPHS}).`);

  const notes: string[] = [];
  const findings: Finding[] = [];
  const outlines: GlyphOutline[] = [];
  const sources = [];
  for (const file of files) {
    const name = file.replace(/\.svg$/i, '');
    const source = readGlyphSvg(name, await fs.readFile(path.join(glyphDir, file), 'utf8'), spec);
    sources.push(source);
    for (const p of source.problems) findings.push({ check: 'font-glyph-file', severity: 'error', message: `${FONT_GLYPHS_DIR}/${file}: ${p}` });
    if (source.unicode === undefined) notes.push(`${FONT_GLYPHS_DIR}/${file} isn't a known glyph name, so no character types it. Rename it (A.svg, zero.svg, uni00E9.svg) or map it in font.json "unicodes".`);
    outlines.push(await outlineGlyph(source, spec));
  }

  // Glyph order: .notdef, then by code point (space first), then unmapped.
  const ordered = [...outlines].sort((a, b) => (a.unicode ?? 0x110000) - (b.unicode ?? 0x110000) || a.name.localeCompare(b.name));
  if (!ordered.some((o) => o.unicode === 32)) ordered.unshift({ name: 'space', unicode: 32, advance: Math.round(spec.unitsPerEm / 4), cmds: [], polys: [], svgPath: '', outlinedStroke: false });
  const notdefPath = new opentype.Path();
  const nw = Math.round(spec.unitsPerEm * 0.5);
  const inset = Math.round(spec.unitsPerEm * 0.05);
  notdefPath.moveTo(inset, 0);
  notdefPath.lineTo(nw - inset, 0);
  notdefPath.lineTo(nw - inset, spec.capHeight);
  notdefPath.lineTo(inset, spec.capHeight);
  notdefPath.close();
  const glyphs = [new opentype.Glyph({ name: '.notdef', unicode: 0, advanceWidth: nw, path: notdefPath })];
  for (const o of ordered) {
    const p = new opentype.Path();
    for (const c of o.cmds) {
      if (c.type === 'M') p.moveTo(c.x, c.y);
      else if (c.type === 'L') p.lineTo(c.x, c.y);
      else if (c.type === 'Q') p.quadraticCurveTo(c.x1, c.y1, c.x, c.y);
      else if (c.type === 'C') p.curveTo(c.x1, c.y1, c.x2, c.y2, c.x, c.y);
      else p.close();
    }
    glyphs.push(new opentype.Glyph({ name: o.name, ...(o.unicode !== undefined ? { unicode: o.unicode } : {}), advanceWidth: o.advance, path: p }));
  }
  const year = new Date().getUTCFullYear();
  const font = new opentype.Font({
    familyName: spec.family,
    styleName: spec.style,
    unitsPerEm: spec.unitsPerEm,
    ascender: spec.ascender,
    descender: spec.descender,
    designer: spec.designer ?? spec.owner ?? 'Feima Design',
    manufacturer: spec.owner ?? '',
    copyright: spec.licence === 'OFL-1.1' ? `Copyright ${year} ${spec.owner ?? 'the font\'s owner'}` : `Copyright ${year} ${spec.owner ?? 'the font\'s owner'}. All rights reserved.`,
    license: spec.licence === 'OFL-1.1' ? OFL_TEXT : `All rights reserved${spec.owner ? ` by ${spec.owner}` : ''}.`,
    licenseURL: spec.licence === 'OFL-1.1' ? OFL_URL : '',
    version: `Version ${spec.version}`,
    description: 'Display font built by Feima Design from SVG glyphs.',
    glyphs,
    weightClass: spec.weight,
  } as unknown as ConstructorParameters<typeof opentype.Font>[0]);
  // OS/2 cap and x heights from font.json, so layout matches the grid the glyphs were drawn on.
  let otf: Buffer = Buffer.from(font.toArrayBuffer());
  const parsed = opentype.parse(otf.buffer.slice(otf.byteOffset, otf.byteOffset + otf.byteLength));
  const os2 = parsed.tables.os2 as Record<string, number> | undefined;
  if (os2 && (os2.sCapHeight !== spec.capHeight || os2.sxHeight !== spec.xHeight)) {
    const off = sfntTableOffset(otf, 'OS/2');
    if (off !== undefined && os2.version >= 2) {
      otf.writeInt16BE(spec.xHeight, off + 86);
      otf.writeInt16BE(spec.capHeight, off + 88);
      otf = fixChecksums(otf);
    }
  }

  // Kerning from font.json.
  const byName = new Map(glyphs.map((g, i) => [g.name as string, i]));
  const byChar = new Map<string, number>();
  glyphs.forEach((g, i) => {
    if (g.unicode !== undefined && g.unicode > 0) byChar.set(String.fromCodePoint(g.unicode), i);
  });
  const kernPairs: Array<[number, number, number]> = [];
  for (const [pair, value] of Object.entries(spec.kerning)) {
    const ids = pairGlyphs(pair, byName, byChar);
    if (!ids) notes.push(`Kerning pair "${pair}" names a glyph the font doesn't have; it was left out.`);
    else if (value !== 0) kernPairs.push([ids[0], ids[1], value]);
  }
  if (kernPairs.length) otf = addSfntTable(otf, 'GPOS', gposKernTable(kernPairs));

  // Checks before writing, so the specimen can show them.
  const codes = ordered.filter((o) => o.unicode !== undefined).map((o) => o.unicode!);
  const have = new Set(codes.map((c) => String.fromCodePoint(c)));
  const declared = spec.characters !== undefined ? [...new Set([...spec.characters])] : [...have].sort();
  const missing = new Set(declared.filter((c) => !have.has(c)));
  findings.push(...fontFindings({ spec, outlines, sources, declared, kerning: kernPairs.length ? spec.kerning : {} }));
  const suggestedKerning = suggestKerning(spec, outlines);

  const buildDir = path.join(absFolder, FONT_BUILD_DIR);
  await fs.mkdir(buildDir, { recursive: true });
  const base = fileBase(spec);
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { compress } = require('wawoff2') as { compress: (b: Uint8Array) => Promise<Uint8Array> };
  const woff2 = Buffer.from(await compress(otf));
  const css = fontCss(spec, codes.filter((c) => c !== 32).concat([32]));
  await fs.writeFile(path.join(buildDir, `${base}.otf`), otf);
  await fs.writeFile(path.join(buildDir, `${base}.woff2`), woff2);
  await fs.writeFile(path.join(buildDir, FONT_CSS_FILE), css);
  await fs.writeFile(path.join(buildDir, FONT_SPECIMEN_FILE), specimenHtml(spec, ordered, declared, missing, findings));
  const rel = (name: string): string => path.posix.join(folder, FONT_BUILD_DIR, name);
  const specimen = rel(FONT_SPECIMEN_FILE);
  const prev = await readArtifact({ workspaceRoot: input.workspaceRoot, entryPath: specimen }).catch(() => null);
  const prevMeta = prev?.manifest?.metadata && typeof prev.manifest.metadata === 'object' ? (prev.manifest.metadata as JsonRecord) : {};
  await writeArtifactManifest({
    workspaceRoot: input.workspaceRoot,
    entryPath: specimen,
    artifactManifest: {
      kind: 'html',
      renderer: 'html',
      exports: ['html', 'pdf', 'png'],
      title: `${spec.family} ${spec.style} specimen`,
      sourceSkillId: FONT_SKILL_ID,
      supportingFiles: [`${base}.otf`, `${base}.woff2`, FONT_CSS_FILE],
      metadata: {
        ...prevMeta,
        font: { family: spec.family, style: spec.style, folder, glyphs: codes.length, characters: [...have].join(''), missing: [...missing].join(''), licence: spec.licence } as unknown as JsonRecord,
      },
    },
  });

  let installed: FontBuildResult['installed'];
  if (input.installTo) installed = await installFont(input.workspaceRoot, input.installTo, spec, buildDir, base);

  return {
    family: spec.family,
    style: spec.style,
    folder,
    files: { otf: rel(`${base}.otf`), woff2: rel(`${base}.woff2`), css: rel(FONT_CSS_FILE), specimen },
    glyphs: codes.length,
    characters: [...have].join(''),
    missing: [...missing],
    kerningPairs: kernPairs.length,
    findings,
    suggestedKerning,
    installed,
    notes,
  };
}

function sfntTableOffset(font: Buffer, tag: string): number | undefined {
  const n = font.readUInt16BE(4);
  for (let i = 0; i < n; i++) {
    const rec = 12 + i * 16;
    if (font.toString('latin1', rec, rec + 4) === tag) return font.readUInt32BE(rec + 8);
  }
  return undefined;
}

/** Recomputes table checksums and head.checkSumAdjustment after an in-place edit. */
function fixChecksums(font: Buffer): Buffer {
  const n = font.readUInt16BE(4);
  const sum = (b: Buffer): number => {
    let s = 0;
    const padded = b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - (b.length % 4))]) : b;
    for (let i = 0; i < padded.length; i += 4) s = (s + padded.readUInt32BE(i)) >>> 0;
    return s;
  };
  let headOff: number | undefined;
  for (let i = 0; i < n; i++) {
    const rec = 12 + i * 16;
    const tag = font.toString('latin1', rec, rec + 4);
    const off = font.readUInt32BE(rec + 8);
    const len = font.readUInt32BE(rec + 12);
    if (tag === 'head') {
      headOff = off;
      font.writeUInt32BE(0, off + 8);
    }
    font.writeUInt32BE(sum(font.subarray(off, off + len)), rec + 4);
  }
  if (headOff !== undefined) font.writeUInt32BE((0xb1b0afba - sum(font)) >>> 0, headOff + 8);
  return font;
}

/** Copies the built font into a design system's fonts/ and points --font-display at it. */
async function installFont(workspaceRoot: string, dsFolder: string, spec: FontSpec, buildDir: string, base: string): Promise<NonNullable<FontBuildResult['installed']>> {
  const dsRel = toPosix(dsFolder).replace(/\/+$/, '').replace(/\/(DESIGN\.md|tokens\.css)$/i, '');
  const dsAbs = path.resolve(workspaceRoot, dsRel);
  const check = path.relative(workspaceRoot, dsAbs);
  if (check.startsWith('..') || path.isAbsolute(check)) throw new Error(`installTo must be inside the workspace: ${dsFolder}`);
  if (!(await exists(path.join(dsAbs, 'DESIGN.md')))) throw new Error(`installTo: no DESIGN.md in ${dsRel}. Pass the design system's folder (where its DESIGN.md and tokens.css are).`);
  const fontsDir = path.join(dsAbs, 'fonts');
  await fs.mkdir(fontsDir, { recursive: true });
  const files: string[] = [];
  for (const name of [`${base}.woff2`, `${base}.otf`, FONT_CSS_FILE]) {
    await fs.copyFile(path.join(buildDir, name), path.join(fontsDir, name));
    files.push(path.posix.join(dsRel, 'fonts', name));
  }
  // --font-display: the font first, the old value as the fallback stack.
  const tokensPath = path.join(dsAbs, 'tokens.css');
  let tokens = await fs.readFile(tokensPath, 'utf8').catch(() => '');
  const family = `"${spec.family}"`;
  const m = /--font-display\s*:\s*([^;]+);/.exec(tokens);
  let value: string;
  if (m) {
    const rest = m[1]!.split(',').map((s) => s.trim()).filter((s) => s && s.replace(/["']/g, '') !== spec.family);
    value = [family, ...rest].join(', ');
    tokens = tokens.replace(m[0], `--font-display: ${value};`);
  } else {
    value = `${family}, system-ui, sans-serif`;
    tokens = /:root\s*{/.test(tokens) ? tokens.replace(/:root\s*{/, `:root {\n  --font-display: ${value};`) : `${tokens}\n:root {\n  --font-display: ${value};\n}\n`;
  }
  await fs.writeFile(tokensPath, tokens);
  const designMd = path.join(dsAbs, 'DESIGN.md');
  const md = await fs.readFile(designMd, 'utf8');
  const line = `- Display font: ${spec.family} ${spec.style}, the brand's own (in \`fonts/\`, ${spec.licence === 'OFL-1.1' ? 'SIL OFL 1.1' : 'all rights reserved'}). Designs copy \`${dsRel}/fonts/\` beside the page and link \`fonts/${FONT_CSS_FILE}\`; headlines use \`var(--font-display)\`. Characters outside the font fall back to the next family.`;
  if (!md.includes(`Display font: ${spec.family}`)) {
    const withLine = /^## Typography\s*$/m.test(md) ? md.replace(/^## Typography\s*$/m, (h) => `${h}\n\n${line}`) : `${md.trimEnd()}\n\n## Typography\n\n${line}\n`;
    await fs.writeFile(designMd, withLine);
  }
  return { dir: path.posix.join(dsRel, 'fonts'), files, tokens: `--font-display: ${value};` };
}

/** The reply for build_feima_design_font. */
export function formatFontBuildResult(r: FontBuildResult): string {
  const lines = [`Built ${r.family} ${r.style}: ${r.glyphs} glyphs (${r.characters.replace(/ /g, '␠')}).`, '', 'Files:', `- ${r.files.otf}`, `- ${r.files.woff2}`, `- ${r.files.css} (link it, or copy the three files beside a design)`, `- ${r.files.specimen} (registered; open it in the preview)`];
  if (r.kerningPairs) lines.push(`Kerning: ${r.kerningPairs} pair(s) written.`);
  if (r.missing.length) lines.push('', `Missing from the declared set (they show in the fallback font): ${r.missing.map((c) => (c === ' ' ? 'space' : c)).join(' ')}`);
  const real = r.findings.filter((f) => f.severity !== 'info');
  const info = r.findings.filter((f) => f.severity === 'info');
  lines.push('', real.length ? `Findings to fix (${real.length}):` : 'No errors or warnings.');
  for (const f of real) lines.push(`- [${f.severity}] ${f.check}: ${f.message}`);
  if (info.length) {
    lines.push('', 'Notes:');
    for (const f of info) lines.push(`- ${f.check}: ${f.message}`);
  }
  const sk = Object.entries(r.suggestedKerning);
  if (sk.length) lines.push('', `Suggested kerning (add to font.json "kerning" if the specimen agrees): ${JSON.stringify(Object.fromEntries(sk))}`);
  if (r.installed) lines.push('', `Installed in ${r.installed.dir}: ${r.installed.files.map((f) => path.posix.basename(f)).join(', ')}; tokens.css now has ${r.installed.tokens} and DESIGN.md says how designs link it.`);
  for (const n of r.notes) lines.push(`Note: ${n}`);
  lines.push('', 'Fix the glyph SVGs (never the built files) and build again until there are no errors or warnings. Look at the specimen yourself: even weight, even spacing, every letter on the baseline.');
  return lines.join('\n');
}
