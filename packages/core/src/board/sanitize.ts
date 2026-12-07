// Cleaning the HTML and SVG that boards carry (openspec add-board-format).
// Sketches are rough screens drawn in pen: markup only, no script, no links
// out. Drawings are shown as images, so their script can't run either way.
import * as cheerio from 'cheerio';

const SKETCH_TAGS = new Set([
  'main', 'section', 'header', 'footer', 'nav', 'aside', 'article', 'div', 'span', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li', 'button', 'input', 'label', 'img', 'a', 'strong', 'em', 'b', 'i', 'small', 'hr', 'br', 'form', 'select', 'option', 'textarea', 'table', 'tr', 'td', 'th', 'thead', 'tbody', 'figure', 'figcaption',
]);
const SKETCH_ATTRS = new Set(['class', 'title', 'aria-current', 'aria-label', 'placeholder', 'type', 'value', 'alt', 'style', 'role', 'checked', 'disabled']);

/** Keeps only layout markup in a sketch: no script, handlers, frames, links or outside images. */
export function sanitizeSketch(html: string): string {
  const $ = cheerio.load(`<div id="od-sketch-root">${html}</div>`, null, false);
  $('#od-sketch-root *').each((_, node) => {
    if (node.type !== 'tag') return;
    const el = $(node);
    const tag = node.tagName.toLowerCase();
    if (!SKETCH_TAGS.has(tag)) {
      if (['script', 'style', 'iframe', 'object', 'embed', 'link', 'meta', 'base', 'template', 'svg', 'math'].includes(tag)) el.remove();
      else el.replaceWith(el.contents());
      return;
    }
    for (const name of Object.keys(node.attribs)) {
      const value = node.attribs[name];
      if (!SKETCH_ATTRS.has(name.toLowerCase())) el.removeAttr(name);
      else if (name === 'style' && /url\s*\(|expression|@import|position\s*:\s*fixed/i.test(value)) el.removeAttr(name);
    }
    if (tag === 'a') el.removeAttr('href');
    if (tag === 'img') el.removeAttr('src');
  });
  return $('#od-sketch-root').html() ?? '';
}

const SVG_DROP = new Set(['script', 'foreignobject', 'iframe', 'object', 'embed', 'use', 'image', 'a', 'animate', 'set', 'animatemotion', 'animatetransform', 'style', 'text', 'tspan', 'textpath']);

/**
 * Cleans an SVG drawing: no script, handlers, outside references or words
 * (words go in blocks beside a drawing). Returns undefined when it isn't an SVG.
 */
export function sanitizeSvg(svg: string): string | undefined {
  const trimmed = svg.trim().replace(/^data:image\/svg\+xml[^,]*,/, '');
  let source = trimmed;
  if (/^%3Csvg/i.test(source)) {
    try {
      source = decodeURIComponent(source);
    } catch {
      return undefined;
    }
  }
  if (!/^<svg[\s>]/i.test(source)) return undefined;
  const $ = cheerio.load(source, { xml: true });
  $('*').each((_, node) => {
    if (node.type !== 'tag') return;
    const el = $(node);
    if (SVG_DROP.has(node.tagName.toLowerCase())) {
      el.remove();
      return;
    }
    for (const name of Object.keys(node.attribs)) {
      const v = node.attribs[name];
      if (/^on/i.test(name) || /href$/i.test(name) || /url\s*\(\s*['"]?(?!#)/i.test(v) || /javascript:/i.test(v)) el.removeAttr(name);
    }
  });
  const root = $('svg').first();
  if (!root.length) return undefined;
  if (!root.attr('xmlns')) root.attr('xmlns', 'http://www.w3.org/2000/svg');
  return $.xml(root);
}

/** A data URI for a cleaned SVG, for an <img> (script never runs in an image). */
export function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Image sources a board may show: a file in its folder or a data: image. Nothing from the network. */
export function safeImageSrc(src: unknown): string | undefined {
  if (typeof src !== 'string') return undefined;
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml)[;,]/i.test(src)) return src;
  if (/^[a-z][a-z0-9+.-]*:/i.test(src) || src.startsWith('//') || src.startsWith('/') || src.includes('..') || src.includes('\\')) return undefined;
  return src;
}
