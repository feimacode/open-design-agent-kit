// Values a visitor tried in the gallery's Try it panel (openspec add-gallery-try-it),
// carried into a remix. Words go into the design's text slots (`data-od-field`,
// as templates mark them); colours replace the page's own `--name` custom
// properties. Photos never travel: they are the visitor's own files.
import { load } from 'cheerio';

/** Longest value a slot takes from a link or a prompt. */
export const TRY_VALUE_MAX = 300;

/** A colour a visitor can set: one of the page's own custom properties. */
export const TRY_COLOUR = /^#[0-9a-f]{6}$/i;

export interface TryResult {
  html: string;
  /** Slot names and custom properties that took a value. */
  applied: string[];
  /** Keys that don't name a text slot or a colour the page declares, or whose value was refused. */
  ignored: string[];
}

/** The custom properties a page declares with a hex colour, first value each, in order. */
export function declaredColours(html: string): Array<{ name: string; value: string }> {
  const out = new Map<string, string>();
  for (const style of html.match(/<style[^>]*>[\s\S]*?<\/style>/gi) ?? []) {
    for (const m of style.matchAll(/(--[a-z][a-z0-9-]*)\s*:\s*(#[0-9a-f]{6}|#[0-9a-f]{3})\b/gi)) {
      const name = m[1].toLowerCase();
      if (out.has(name)) continue;
      const v = m[2].toLowerCase();
      out.set(name, v.length === 4 ? `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}` : v);
    }
  }
  return [...out].map(([name, value]) => ({ name, value }));
}

/**
 * The page with the tried values in place. A text slot takes plain text, line breaks kept;
 * an image, link or QR slot takes nothing from here.
 */
export function applyTryValues(html: string, values: Record<string, unknown>): TryResult {
  const $ = load(html);
  const colours = new Set(declaredColours(html).map((c) => c.name));
  const applied: string[] = [];
  const ignored: string[] = [];
  const css: string[] = [];
  for (const [key, raw] of Object.entries(values)) {
    if (typeof raw !== 'string' || raw.length > TRY_VALUE_MAX) {
      ignored.push(key);
      continue;
    }
    if (key.startsWith('--')) {
      const name = key.toLowerCase();
      if (colours.has(name) && TRY_COLOUR.test(raw)) {
        css.push(`${name}: ${raw.toLowerCase()} !important;`);
        applied.push(name);
      } else ignored.push(key);
      continue;
    }
    const els = $('[data-od-field]').filter((_, el) => $(el).attr('data-od-field') === key && !['img', 'a'].includes(((el as { tagName?: string }).tagName ?? '').toLowerCase()));
    if (!els.length) {
      ignored.push(key);
      continue;
    }
    els.each((_, el) => {
      $(el).empty();
      raw.split(/\r?\n/).forEach((line, i) => {
        if (i > 0) $(el).append('<br>');
        $(el).append($('<i></i>').text(line).html() ?? '');
      });
    });
    applied.push(key);
  }
  if (css.length) {
    const style = `<style data-od-try="gallery">:root { ${css.join(' ')} }</style>`;
    if ($('head').length) $('head').append(style);
    else $.root().prepend(style);
  }
  return { html: applied.length ? $.html() : html, applied, ignored };
}
