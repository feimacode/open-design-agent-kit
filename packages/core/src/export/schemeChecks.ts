// The other colour scheme's pass (openspec add-dark-mode-check): a design that
// declares a dark (or, for a dark-first design, a light) scheme is measured in
// it too. Detection reads the light render's stylesheets, so designs with one
// scheme pay nothing. The render switches every common trigger at once, the
// same ones site extraction toggles: prefers-color-scheme, data-theme,
// data-mode and the .dark class. Findings keep their usual codes, carry
// `scheme`, and say "In dark mode"; dark-hardcoded-surface and
// dark-invisible-asset exist only here.

import type { Page } from 'puppeteer-core';
import { runPreflight, type Finding } from '../poster/preflight';

export type SchemeName = 'light' | 'dark';

/** Which schemes the page's stylesheets declare: a media rule or a theme selector that sets a colour or custom property. */
export function collectDeclaredSchemes(): { dark: boolean; light: boolean } {
  const out = { dark: false, light: false };
  const setsColour = (style: any): boolean => {
    if (!style) return false;
    for (let i = 0; i < style.length; i++) {
      const p = String(style[i]);
      if (p.startsWith('--') || /color|background|fill|stroke|border|shadow/.test(p)) return true;
    }
    return false;
  };
  const selectorScheme = (sel: string): 'dark' | 'light' | undefined => {
    if (/\.dark\b|data-(?:theme|mode|color-scheme)\s*[~|^$*]?=\s*["']?dark\b/i.test(sel)) return 'dark';
    if (/\.light\b|data-(?:theme|mode|color-scheme)\s*[~|^$*]?=\s*["']?light\b/i.test(sel)) return 'light';
    return undefined;
  };
  const walk = (rules: any, media: 'dark' | 'light' | undefined): void => {
    for (let i = 0; i < rules.length; i++) {
      const rule = rules[i];
      if (rule.media && rule.cssRules) {
        const text = String(rule.media.mediaText || rule.conditionText || '');
        const m = /prefers-color-scheme\s*:\s*(dark|light)/i.exec(text);
        walk(rule.cssRules, m ? (m[1].toLowerCase() as 'dark' | 'light') : media);
      } else if (rule.cssRules && !rule.selectorText) {
        walk(rule.cssRules, media);
      } else if (rule.selectorText !== undefined) {
        const s = media ?? selectorScheme(String(rule.selectorText));
        if (s && setsColour(rule.style)) out[s] = true;
        if (rule.cssRules && rule.cssRules.length) walk(rule.cssRules, media ?? selectorScheme(String(rule.selectorText)));
      }
    }
  };
  for (const sheet of Array.prototype.slice.call(document.styleSheets)) {
    try {
      walk((sheet as any).cssRules, undefined);
    } catch {
      // A cross-origin stylesheet can't be read.
    }
  }
  return out;
}

/** The page's effective background and text colour, normalised to rgba, plus its scheme. */
export function collectSchemeSignature(): { signature: string; scheme: 'dark' | 'light' } {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true } as any) as CanvasRenderingContext2D;
  const rgba = (c: string): number[] => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    return Array.prototype.slice.call(ctx.getImageData(0, 0, 1, 1).data);
  };
  const lum = (c: number[]): number => {
    const f = (v: number): number => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  let bg = [255, 255, 255, 255];
  for (const el of [document.body, document.documentElement]) {
    if (!el) continue;
    const c = getComputedStyle(el).backgroundColor;
    if (c && !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(c)) {
      bg = rgba(c);
      break;
    }
  }
  const fg = rgba(getComputedStyle(document.body || document.documentElement).color);
  return { signature: bg.slice(0, 3).join(',') + '|' + fg.slice(0, 3).join(','), scheme: lum(bg) < 0.2 ? 'dark' : 'light' };
}

/**
 * Dark-only problems: large surfaces that stay light on a dark page, and images or inline SVGs whose
 * main colour nearly matches what's behind them (the black logo on a now-dark header).
 */
export async function collectDarkOnly(opts: { minAreaShare: number; minAssetPx: number; maxAssetContrast: number }): Promise<Array<{ check: string; severity: 'warning'; message: string; selector: string }>> {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true } as any) as CanvasRenderingContext2D;
  const rgba = (c: string): number[] => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    return Array.prototype.slice.call(ctx.getImageData(0, 0, 1, 1).data);
  };
  const lum = (c: number[]): number => {
    const f = (v: number): number => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const ratio = (a: number[], b: number[]): number => {
    const x = lum(a);
    const y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const describe = (el: any): string => {
    let s = String(el.tagName || '').toLowerCase();
    if (el.id) s += '#' + el.id;
    else if (el.classList && el.classList.length > 0) s += '.' + el.classList[0];
    const label = el.getAttribute && (el.getAttribute('alt') || el.getAttribute('aria-label'));
    const text = String(label || el.innerText || '').replace(/\s+/g, ' ').trim();
    if (text) s += ' "' + (text.length > 40 ? text.slice(0, 39) + '…' : text) + '"';
    return s;
  };
  const opaqueBg = (el: any): number[] | undefined => {
    const c = rgba(getComputedStyle(el).backgroundColor);
    return c[3] >= 242 ? c : undefined;
  };
  const behind = (el: any): number[] => {
    for (let a = el.parentElement; a; a = a.parentElement) {
      const c = opaqueBg(a);
      if (c) return c;
    }
    return [255, 255, 255, 255];
  };
  const visible = (el: any): boolean => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.1;
  };
  const out: Array<{ check: string; severity: 'warning'; message: string; selector: string }> = [];
  const pageBg = document.body ? opaqueBg(document.body) ?? opaqueBg(document.documentElement) ?? [255, 255, 255, 255] : [255, 255, 255, 255];
  if (lum(pageBg) >= 0.2) return out;

  // Light surfaces left over from the light scheme.
  const viewportArea = window.innerWidth * window.innerHeight;
  const flagged: any[] = [];
  for (const el of Array.prototype.slice.call(document.body.querySelectorAll('*'), 0, 4000)) {
    const tag = String(el.tagName).toLowerCase();
    if (/^(script|style|img|video|canvas|svg|picture|iframe|input|select|textarea|option)$/.test(tag)) continue;
    if (flagged.some((f) => f.contains(el))) continue;
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width * r.height < opts.minAreaShare * viewportArea) continue;
    const c = opaqueBg(el);
    if (!c || lum(c) <= 0.6) continue;
    flagged.push(el);
    out.push({
      check: 'dark-hardcoded-surface',
      severity: 'warning',
      message: `In dark mode: ${describe(el)} keeps a light background (${getComputedStyle(el).backgroundColor}) on a dark page. Set its background from a token (--surface or --bg) so it follows the scheme, unless the light panel is deliberate.`,
      selector: describe(el),
    });
    if (flagged.length >= 5) break;
  }

  // Images and inline SVGs that disappear into their background.
  const dominant = (pixels: Uint8ClampedArray): number[] | undefined => {
    const counts = new Map<string, { n: number; c: number[] }>();
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 128) continue;
      const key = (pixels[i] >> 4) + ',' + (pixels[i + 1] >> 4) + ',' + (pixels[i + 2] >> 4);
      const e = counts.get(key);
      if (e) e.n++;
      else counts.set(key, { n: 1, c: [pixels[i], pixels[i + 1], pixels[i + 2], 255] });
    }
    let best: { n: number; c: number[] } | undefined;
    for (const e of counts.values()) if (!best || e.n > best.n) best = e;
    return best?.c;
  };
  const assets = Array.prototype.slice.call(document.querySelectorAll('img, svg')).filter((el: any) => {
    if (String(el.tagName).toLowerCase() === 'svg' && el.parentElement && el.parentElement.closest('svg')) return false;
    const r = el.getBoundingClientRect();
    return r.width >= opts.minAssetPx && r.height >= opts.minAssetPx && visible(el);
  });
  let reported = 0;
  for (const el of assets.slice(0, 80)) {
    if (reported >= 5) break;
    let colour: number[] | undefined;
    if (String(el.tagName).toLowerCase() === 'img') {
      if (!el.complete || !el.naturalWidth) continue;
      const canvas = document.createElement('canvas');
      canvas.width = 32;
      canvas.height = 32;
      const c2 = canvas.getContext('2d', { willReadFrequently: true } as any) as CanvasRenderingContext2D;
      try {
        c2.drawImage(el, 0, 0, 32, 32);
        colour = dominant(c2.getImageData(0, 0, 32, 32).data);
      } catch {
        continue; // A cross-origin image taints the canvas.
      }
    } else {
      // An inline SVG: the computed fill (or stroke) of its shapes, weighted by area.
      const weights = new Map<string, { w: number; c: number[] }>();
      for (const shape of Array.prototype.slice.call(el.querySelectorAll('path, rect, circle, ellipse, polygon, polyline, line, text, use'))) {
        const cs = getComputedStyle(shape);
        const paint = cs.fill && cs.fill !== 'none' && !/^url\(/.test(cs.fill) ? cs.fill : cs.stroke && cs.stroke !== 'none' && !/^url\(/.test(cs.stroke) ? cs.stroke : '';
        if (!paint) continue;
        const c = rgba(paint);
        if (c[3] < 128) continue;
        const r = shape.getBoundingClientRect();
        const key = c.slice(0, 3).join(',');
        const e = weights.get(key);
        const w = Math.max(1, r.width * r.height);
        if (e) e.w += w;
        else weights.set(key, { w, c });
      }
      let best: { w: number; c: number[] } | undefined;
      for (const e of weights.values()) if (!best || e.w > best.w) best = e;
      colour = best?.c;
    }
    if (!colour) continue;
    const ground = behind(el);
    const r = ratio(colour, ground);
    if (r >= opts.maxAssetContrast) continue;
    reported++;
    out.push({
      check: 'dark-invisible-asset',
      severity: 'warning',
      message: `In dark mode: ${describe(el)} is mostly rgb(${colour.slice(0, 3).join(', ')}) on rgb(${ground.slice(0, 3).join(', ')}) behind it (${Math.floor(r * 100) / 100}:1), so it nearly disappears. Use a light version in dark mode (a <picture> with a prefers-color-scheme source, or fill="currentColor" on an SVG).`,
      selector: describe(el),
    });
  }
  return out;
}

const MIN_AREA_SHARE = 0.1;
const MIN_ASSET_PX = 24;
const MAX_ASSET_CONTRAST = 1.5;
/** Codes the pass keeps from the preflight: colour checks only. */
const COLOUR_CHECKS = new Set(['contrast']);

/** Switches the page into `scheme` (every common trigger), or back to how it loaded with `undefined`. */
export async function applyScheme(page: Page, scheme: SchemeName | undefined): Promise<void> {
  if (scheme === undefined) {
    await page.emulateMediaFeatures();
    await page.evaluate(`(() => {
      const r = document.documentElement;
      const saved = r.getAttribute('data-od-scheme-saved');
      if (saved === null) return;
      const s = JSON.parse(saved);
      for (const a of ['data-theme', 'data-mode', 'data-color-scheme']) { if (s[a] === null) r.removeAttribute(a); else r.setAttribute(a, s[a]); }
      r.className = s.className;
      r.removeAttribute('data-od-scheme-saved');
    })()`);
    return;
  }
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
  const other = scheme === 'dark' ? 'light' : 'dark';
  await page.evaluate(`(() => {
    const r = document.documentElement;
    if (r.getAttribute('data-od-scheme-saved') === null) {
      r.setAttribute('data-od-scheme-saved', JSON.stringify({ 'data-theme': r.getAttribute('data-theme'), 'data-mode': r.getAttribute('data-mode'), 'data-color-scheme': r.getAttribute('data-color-scheme'), className: r.className }));
    }
    for (const a of ['data-theme', 'data-mode', 'data-color-scheme']) r.setAttribute(a, '${scheme}');
    r.classList.remove('${other}');
    r.classList.add('${scheme}');
  })()`);
}

export interface SchemePassViewport {
  name: string;
  width: number;
  height: number;
}

export interface SchemePassResult {
  /** The scheme the page renders in by default. */
  rendered: SchemeName;
  /** The schemes its stylesheets declare. */
  declared: { dark: boolean; light: boolean };
  /** The scheme measured in this pass, when it ran. */
  checked?: SchemeName;
  findings: Finding[];
  /** The first viewport's first screen in the checked scheme. */
  shot?: Buffer;
}

async function settle(page: Page, ms = 200): Promise<void> {
  await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))').catch(() => undefined);
  await new Promise((r) => setTimeout(r, ms));
}

/**
 * The other scheme's pass on a loaded page, at each viewport (desktop first): colour checks from the
 * preflight, `extra` checks the caller runs in the same state (state contrast), and for dark the
 * dark-only checks. Leaves the page in its own scheme at the last viewport.
 */
export async function otherSchemePass(
  page: Page,
  viewports: SchemePassViewport[],
  options: { cardSelector: string; extra?: (page: Page, viewport: SchemePassViewport) => Promise<Finding[]>; screenshot?: boolean } = { cardSelector: '[data-od-card]' },
): Promise<SchemePassResult> {
  const declared = (await page.evaluate(collectDeclaredSchemes)) as { dark: boolean; light: boolean };
  const light = (await page.evaluate(collectSchemeSignature)) as { signature: string; scheme: SchemeName };
  const target: SchemeName = light.scheme === 'light' ? 'dark' : 'light';
  const result: SchemePassResult = { rendered: light.scheme, declared, findings: [] };
  if (!declared[target]) return result;
  const label = target === 'dark' ? 'In dark mode' : 'In light mode';
  try {
    for (const [i, v] of viewports.entries()) {
      await page.setViewport({ width: v.width, height: v.height, deviceScaleFactor: 1 });
      await page.evaluate('window.scrollTo(0, 0)');
      await applyScheme(page, target);
      await settle(page);
      if (i === 0) {
        const now = (await page.evaluate(collectSchemeSignature)) as { signature: string };
        if (now.signature === light.signature) return result;
        result.checked = target;
        if (options.screenshot) result.shot = Buffer.from(await page.screenshot({ type: 'png' }));
      }
      const preflight = (await runPreflight(page, { cardSelector: options.cardSelector })).filter((f) => COLOUR_CHECKS.has(f.check) && f.severity !== 'info');
      const extra = options.extra ? await options.extra(page, v) : [];
      const own = target === 'dark' ? ((await page.evaluate(collectDarkOnly, { minAreaShare: MIN_AREA_SHARE, minAssetPx: MIN_ASSET_PX, maxAssetContrast: MAX_ASSET_CONTRAST })) as Finding[]) : [];
      for (const f of [...preflight, ...extra]) result.findings.push({ ...f, message: `${label}: ${f.message}`, viewport: v.name, scheme: target });
      for (const f of own) result.findings.push({ ...f, viewport: v.name, scheme: target });
    }
  } finally {
    await applyScheme(page, undefined).catch(() => undefined);
    await settle(page, 50).catch(() => undefined);
  }
  return result;
}

/** The info finding for a brief that asked for dark mode on a design that declares none. */
export function darkModeMissing(brief: string | undefined, pass: Pick<SchemePassResult, 'rendered' | 'declared'>, wantsDark: (brief: string) => boolean): Finding | undefined {
  if (!brief || pass.rendered === 'dark' || pass.declared.dark || !wantsDark(brief)) return undefined;
  return {
    check: 'dark-mode-missing',
    severity: 'info',
    message: 'The brief asks for dark mode or a theme switch, but the page declares no dark scheme. Add the design system\'s dark block (the brief\'s Colour pairs section gives it) under @media (prefers-color-scheme: dark) and [data-theme="dark"].',
  };
}
