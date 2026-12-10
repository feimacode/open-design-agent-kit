// The SVG cleaner shared by the file import, SVG designs and SVG export
// (openspec add-design-file-import, add-logo-and-icon-designs,
// add-svg-export): no scripts, event handlers, foreignObject, embedded pages,
// outside references or javascript: links. Embedded pictures either move to
// assets/ (import) or stay in the file.
import * as cheerio from 'cheerio';

const DROP = new Set(['script', 'foreignobject', 'iframe', 'embed', 'object', 'audio', 'video', 'handler', 'listener', 'sodipodi:namedview', 'metadata']);
const PICTURE_TYPES: Record<string, string> = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/jpg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' };

export function cleanCss(css: string, removed: Set<string>): string {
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

export interface SvgCleanOptions {
  /** Move embedded data: pictures to assets/svg-picture-N.<ext> (the import); otherwise they stay in the file. */
  extractPictures: boolean;
}

/** Clean every element of a cheerio document in place; returns what was removed (plain words) and pictures to write. */
export function cleanSvgTree($: cheerio.CheerioAPI, opts: SvgCleanOptions): { removed: Set<string>; files: Array<{ file: string; data: Buffer }> } {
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
        if (m && PICTURE_TYPES[m[1]!.toLowerCase()] && !opts.extractPictures) continue;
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
  return { removed, files };
}

/** Clean an SVG source string; the cleaned markup of its first <svg>, and what was removed. */
export function cleanSvgSource(source: string): { svg: string; removed: string[] } {
  const $ = cheerio.load(source.replace(/^\uFEFF/, ''), { xml: true });
  const root = $('svg').first();
  if (!root.length) throw new Error('the file has no <svg> element');
  const { removed } = cleanSvgTree($, { extractPictures: false });
  if (!root.attr('xmlns')) root.attr('xmlns', 'http://www.w3.org/2000/svg');
  if (/xlink:href/.test($.xml(root)) && !root.attr('xmlns:xlink')) root.attr('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  return { svg: $.xml(root), removed: [...removed] };
}

export const SVG_ROLES = ['logo', 'logo-one-colour', 'logo-reversed', 'mark', 'favicon', 'icon', 'drawing'] as const;
export type SvgDesignRole = (typeof SVG_ROLES)[number];

export interface PreparedSvgDesign {
  svg: string;
  changed: boolean;
  /** What was removed for safety, in plain words. */
  removed: string[];
  /** data-od-id values added. */
  named: string[];
  width: number;
  height: number;
  notes: string[];
}

const partSlug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);

/**
 * An SVG design as registered (openspec add-logo-and-icon-designs): cleaned with the import's rules, a namespace and
 * viewBox ensured, and data-od-id on top-level groups and named shapes so comments and steering can point at them.
 */
export function prepareSvgDesign(source: string): PreparedSvgDesign {
  const $ = cheerio.load(source.replace(/^\uFEFF/, ''), { xml: true });
  const root = $('svg').first();
  if (!root.length) throw new Error('the file has no <svg> element');
  const { removed } = cleanSvgTree($, { extractPictures: false });
  const notes: string[] = [];
  if (!root.attr('xmlns')) root.attr('xmlns', 'http://www.w3.org/2000/svg');
  if (/xlink:href/.test($.xml(root)) && !root.attr('xmlns:xlink')) root.attr('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  const num = (v: string | undefined) => {
    const m = /^\s*([\d.]+)\s*(px)?\s*$/.exec(v ?? '');
    return m ? Number(m[1]) : undefined;
  };
  const vb = (root.attr('viewBox') ?? '').trim().split(/[\s,]+/).map(Number);
  const hasVb = vb.length === 4 && vb.every(Number.isFinite) && vb[2]! > 0 && vb[3]! > 0;
  let width = num(root.attr('width'));
  let height = num(root.attr('height'));
  if (!hasVb && width && height) {
    root.attr('viewBox', `0 0 ${width} ${height}`);
    notes.push(`Added viewBox="0 0 ${width} ${height}" so it scales.`);
  }
  if (hasVb) {
    width ??= height !== undefined ? (height * vb[2]!) / vb[3]! : vb[2]!;
    height ??= (width * vb[3]!) / vb[2]!;
  }
  const used = new Set<string>();
  $('[data-od-id]').each((_, el) => {
    used.add($(el).attr('data-od-id')!);
  });
  const named: string[] = [];
  const name = (el: ReturnType<typeof $>, fallback: string) => {
    if (el.attr('data-od-id')) return;
    const label = el.attr('inkscape:label') ?? el.attr('data-name') ?? el.attr('aria-label') ?? el.attr('id');
    let id = partSlug(label ?? '') || fallback;
    for (let n = 2; used.has(id); n++) id = `${partSlug(label ?? '') || fallback}-${n}`;
    used.add(id);
    el.attr('data-od-id', id);
    named.push(id);
  };
  root.children('g').each((i, node) => name($(node), `part-${i + 1}`));
  root.find('[id], [inkscape\\:label], [data-name]').each((i, node) => {
    const el = $(node);
    if (node.type !== 'tag' || el.closest('defs, clipPath, mask, pattern, marker, symbol, linearGradient, radialGradient').length) return;
    if (['title', 'desc', 'style', 'defs', 'stop'].includes(node.tagName.toLowerCase())) return;
    name(el, `shape-${i + 1}`);
  });
  const svg = $.xml(root);
  return { svg, changed: svg !== source, removed: [...removed], named, width: width ?? 300, height: height ?? 150, notes };
}
