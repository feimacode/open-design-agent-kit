// SVG reader for the file import (openspec add-design-file-import). An SVG is
// already a layout, so it is kept as it is, cleaned: no scripts, event
// handlers, foreignObject, embedded pages or outside references. Embedded
// pictures move to assets/, <text> stays text (with Google stand-ins for
// fonts it can't link to), and top-level groups become named parts. Text
// turned into outlines stays a drawing and is reported.
import * as cheerio from 'cheerio';
import type { Finding } from '../poster/preflight';
import { chooseFont, GOOGLE_FONT_FAMILIES } from './importFonts';
import type { LayoutPage } from './layoutModel';

const DROP = new Set(['script', 'foreignobject', 'iframe', 'embed', 'object', 'audio', 'video', 'handler', 'listener', 'sodipodi:namedview', 'metadata']);
const PICTURE_TYPES: Record<string, string> = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/jpg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' };

/** A length in px: px, pt, pc, mm, cm, in or a bare number. Percentages are left to the viewBox. */
export function svgLength(v: string | undefined): number | undefined {
  const m = /^\s*([\d.]+(?:e[-+]?\d+)?)\s*(px|pt|pc|mm|cm|in)?\s*$/i.exec(v ?? '');
  if (!m) return undefined;
  const n = Number(m[1]);
  const unit = (m[2] ?? 'px').toLowerCase();
  const factor: Record<string, number> = { px: 1, pt: 4 / 3, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 };
  return n * factor[unit]!;
}

function cleanCss(css: string, removed: Set<string>): string {
  let out = css.replace(/@import[^;]*;?/gi, () => {
    removed.add('a stylesheet @import');
    return '';
  });
  out = out.replace(/url\(\s*(['"]?)(?!#|data:image\/)([^)'"]*)\1\s*\)/gi, () => {
    removed.add('a link to an outside file in a style');
    return 'none';
  });
  return out.replace(/expression\s*\(/gi, '(');
}

/** A font-family value with each family it can't link to swapped for a stand-in. */
function swapFamilies(value: string, subs: Map<string, string>, google: Set<string>): string {
  const families = value.split(',').map((f) => f.trim().replace(/^['"]|['"]$/g, ''));
  const first = families[0];
  if (!first || /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|inherit)$/i.test(first)) return value;
  if (GOOGLE_FONT_FAMILIES.has(first.toLowerCase())) {
    google.add(first);
    return value;
  }
  const choice = chooseFont(first);
  if (choice.original) subs.set(choice.original, choice.family);
  google.add(choice.family);
  return [`'${choice.family}'`, ...families.slice(1).map((f) => (/\s/.test(f) ? `'${f}'` : f)), choice.generic].filter((f, i, all) => all.indexOf(f) === i).join(', ');
}

export interface SvgLayoutRead {
  width: number;
  height: number;
  page: LayoutPage;
  /** The cleaned SVG, standalone, with its original fonts: the reference is rendered from it. */
  cleaned: string;
  files: Array<{ file: string; data: Buffer }>;
  findings: Finding[];
  /** Fonts the SVG named: original → stand-in. */
  substitutions: Map<string, string>;
  /** Google families the page links to. */
  families: string[];
  textCount: number;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

export function readSvgLayout(source: string): SvgLayoutRead {
  const findings: Finding[] = [];
  const $ = cheerio.load(source.replace(/^\uFEFF/, ''), { xml: true });
  const root = $('svg').first();
  if (!root.length) throw new Error('the file has no <svg> element');
  const removed = new Set<string>();
  const files: Array<{ file: string; data: Buffer }> = [];
  let pictures = 0;
  $('*').each((_, node) => {
    if (node.type !== 'tag') return;
    const el = $(node);
    const tag = node.tagName.toLowerCase();
    if (DROP.has(tag)) {
      if (tag !== 'metadata' && tag !== 'sodipodi:namedview') removed.add(tag === 'script' ? 'a script' : `a <${node.tagName}> element`);
      el.remove();
      return;
    }
    if (tag === 'style') {
      el.text(cleanCss(el.text(), removed));
      return;
    }
    for (const name of Object.keys(node.attribs)) {
      const v = node.attribs[name] ?? '';
      const lname = name.toLowerCase();
      if (/^on/.test(lname)) {
        removed.add('event handlers');
        el.removeAttr(name);
      } else if (/(^|:)href$/.test(lname)) {
        const m = /^data:(image\/[a-z+]+);base64,([\s\S]*)$/i.exec(v.trim());
        if (v.startsWith('#')) continue;
        if (m && PICTURE_TYPES[m[1]!.toLowerCase()]) {
          pictures += 1;
          const file = `assets/svg-picture-${pictures}${PICTURE_TYPES[m[1]!.toLowerCase()]}`;
          files.push({ file, data: Buffer.from(m[2]!.replace(/\s+/g, ''), 'base64') });
          el.attr(name, file);
        } else {
          removed.add(/^javascript:/i.test(v.trim()) ? 'a javascript: link' : 'links to outside files');
          el.removeAttr(name);
        }
      } else if (lname === 'style') el.attr(name, cleanCss(v, removed));
      else if (/^(sodipodi|inkscape):/.test(lname) && lname !== 'inkscape:label') el.removeAttr(name);
      else if (/url\(\s*['"]?(?!#)/i.test(v)) {
        removed.add('links to outside files');
        el.removeAttr(name);
      }
    }
  });
  if (!root.attr('xmlns')) root.attr('xmlns', 'http://www.w3.org/2000/svg');
  if (/xlink:href/.test($.xml(root)) && !root.attr('xmlns:xlink')) root.attr('xmlns:xlink', 'http://www.w3.org/1999/xlink');

  // Size: width and height, else the viewBox, else a default.
  const vb = (root.attr('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
  const hasVb = vb.length === 4 && vb.every(Number.isFinite) && vb[2]! > 0 && vb[3]! > 0;
  let width = svgLength(root.attr('width'));
  let height = svgLength(root.attr('height'));
  if (hasVb) {
    width ??= height !== undefined ? (height * vb[2]!) / vb[3]! : vb[2]!;
    height ??= (width * vb[3]!) / vb[2]!;
  }
  if (!width || !height) {
    width ??= 800;
    height ??= 600;
    findings.push({ check: 'import-svg-size', severity: 'warning', message: `The SVG gives no size or viewBox, so it was placed on a ${width}×${height} px page. Set the size you want and import again.` });
  }
  if (!hasVb) root.attr('viewBox', `0 0 ${width} ${height}`);
  const cleaned = $.xml(root);

  // Named parts: top-level groups.
  root.children('g').each((i, node) => {
    const el = $(node);
    const label = el.attr('inkscape:label') ?? el.attr('data-name') ?? el.attr('id');
    el.attr('data-od-id', `svg-${slug(label ?? '') || `part-${i + 1}`}`);
    if (label) el.attr('data-od-name', label);
  });
  root.find('[inkscape\\:label]').removeAttr('inkscape:label');

  // Fonts: Google families link; others get stand-ins.
  const subs = new Map<string, string>();
  const google = new Set<string>();
  root.find('[font-family]').each((_, node) => {
    const el = $(node);
    el.attr('font-family', swapFamilies(el.attr('font-family') ?? '', subs, google));
  });
  root.find('[style*="font-family"]').each((_, node) => {
    const el = $(node);
    el.attr('style', (el.attr('style') ?? '').replace(/font-family\s*:\s*([^;]+)/gi, (_m, v: string) => `font-family:${swapFamilies(v, subs, google)}`));
  });
  root.find('style').each((_, node) => {
    const el = $(node);
    el.text(el.text().replace(/font-family\s*:\s*([^;}]+)/gi, (_m, v: string) => `font-family:${swapFamilies(v, subs, google)}`));
  });

  const textCount = root.find('text').length;
  const pathCount = root.find('path').length;
  if (!textCount && pathCount >= 20) findings.push({ check: 'import-outlined-text', severity: 'info', message: `The SVG has no live text (${pathCount} paths): any words in it were turned into outlines, so they can't be edited as text. Retype them as text, or export the SVG with text kept as text.` });
  if (removed.size) findings.push({ check: 'import-svg-cleaned', severity: 'info', message: `Removed from the SVG for safety: ${[...removed].join(', ')}.` });

  const markup = root.html() ?? '';
  const viewBox = hasVb ? { w: vb[2]!, h: vb[3]! } : { w: width, h: height };
  const vbx = hasVb ? vb[0]! : 0;
  const vby = hasVb ? vb[1]! : 0;
  // A viewBox that doesn't start at 0,0 shifts the content inside a group.
  const inner = vbx || vby ? `<g transform="translate(${-vbx} ${-vby})">${markup}</g>` : markup;
  const page: LayoutPage = {
    number: 1,
    width,
    height,
    background: { color: '#ffffff' },
    elements: [{ type: 'svg', id: 'svg', name: root.attr('id') ?? 'drawing', x: 0, y: 0, w: width, h: height, viewBox, markup: inner, preserveAspectRatio: root.attr('preserveAspectRatio') ?? 'xMidYMid meet', accessible: textCount > 0 }],
  };
  return { width, height, page, cleaned, files, findings, substitutions: subs, families: [...google], textCount };
}
