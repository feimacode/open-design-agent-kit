// Structural accessibility checks (openspec add-structural-accessibility-checks):
// axe-core for how a page is built (language, headings, landmarks, labels,
// names, ARIA), and three kit checks it lacks or the kit words differently:
// zoom-disabled (WCAG 1.4.4), text-spacing (1.4.12) and non-text-contrast
// (1.4.11). Findings use the kit's own shape and words; rules the kit already
// measures its own way stay off in axe, so one problem is reported once.

import type { Page } from 'puppeteer-core';
import type { Finding } from '../poster/preflight';

/** WCAG 2.0, 2.1 and 2.2 Level A and AA. */
export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] as const;

/**
 * axe rules left off because a kit check covers the same criterion its own way:
 * contrast in every state and against painted backgrounds, tap targets with the
 * kit's spacing rule, and zoom.
 */
export const AXE_DISABLED: Readonly<Record<string, string>> = {
  'color-contrast': 'contrast',
  'target-size': 'tap-target',
  'meta-viewport': 'zoom-disabled',
};

/** axe rules reported under the kit's existing code, so a check and the site audit name a problem alike. */
export const AXE_RENAMED: Readonly<Record<string, string>> = {
  'image-alt': 'missing-alt',
};

/** Best-practice rules (not WCAG-tagged) turned on for headings and landmarks; reported as warnings at most. */
export const AXE_BEST_PRACTICE = ['heading-order', 'page-has-heading-one', 'landmark-one-main'] as const;

/** HTML email runs only these: the rest assume a browser page, not a mail client. */
export const AXE_EMAIL_RULES = ['html-has-lang', 'html-lang-valid', 'td-headers-attr', 'th-has-data-cells', 'td-has-header', 'table-fake-caption'] as const;

/** A finding lists this many selectors; the count says how many there were. */
const MAX_SELECTORS = 3;

/** WCAG 1.4.12 text-spacing overrides, as the Understanding document's bookmarklet applies them. */
export const TEXT_SPACING_CSS =
  '*:not(svg):not(svg *) { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p, li, dd, blockquote { margin-bottom: 2em !important; }';

/** axe-core's own source, for injection; required lazily so loading the kit doesn't parse it. Bundles inline it. */
function axeSource(): string {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require('axe-core') as { source: string }).source;
}

export interface AxeNode {
  target: string;
  allowed: boolean;
}

export interface AxeViolation {
  id: string;
  impact: string | null;
  help: string;
  tags: string[];
  nodes: AxeNode[];
}

/** WCAG criterion from axe's tags (`wcag412` → "4.1.2"), or undefined for best-practice rules. */
export function wcagCriterion(tags: readonly string[]): string | undefined {
  for (const t of tags) {
    const m = /^wcag(\d)(\d)(\d+)$/.exec(t);
    if (m) return `${m[1]}.${m[2]}.${m[3]}`;
  }
  return undefined;
}

/** Plain-words lead for the rules people hit most; others use axe's own help text. */
const PLAIN: Readonly<Record<string, string>> = {
  'html-has-lang': "The page doesn't say what language it is in (<html lang>), so screen readers may read it with the wrong voice.",
  'html-lang-valid': "The page's lang attribute isn't a valid language code.",
  'document-title': 'The page has no <title>, so it has no name in tabs, history and screen readers.',
  label: 'Form fields have no label a screen reader can announce.',
  'button-name': 'Buttons have no text or aria-label, so a screen reader announces just "button".',
  'link-name': 'Links have no text or aria-label, so a screen reader can\'t say where they go.',
  'input-button-name': 'Input buttons have no value or aria-label.',
  'select-name': 'Select menus have no label.',
  'heading-order': 'Heading levels skip (for example h1 then h3), which breaks the outline screen-reader users navigate by.',
  'page-has-heading-one': 'The page has no h1, so it has no main heading to jump to.',
  'landmark-one-main': 'The page has no <main> landmark, so keyboard and screen-reader users can\'t skip to the content.',
  'duplicate-id-aria': 'Two elements share an id that a label or ARIA attribute points to, so the wrong one gets announced.',
  list: 'Lists contain elements other than <li>, so screen readers miscount them.',
  listitem: '<li> elements sit outside a list.',
  'nested-interactive': 'Interactive controls are nested inside each other, so some can\'t be reached by keyboard or screen reader.',
  'aria-allowed-attr': 'ARIA attributes are used where the role doesn\'t allow them.',
  'aria-required-attr': 'ARIA roles are missing attributes they need.',
  'aria-valid-attr-value': 'ARIA attributes have invalid values.',
  'aria-hidden-focus': 'Elements hidden with aria-hidden can still take keyboard focus.',
  'scrollable-region-focusable': 'A scrolling region can\'t be reached by keyboard.',
  'image-alt': 'Images have no alt text, so screen readers skip them or read out the file name. Describe meaningful images; give decorative ones alt="".',
  'svg-img-alt': 'SVG images with role="img" have no text alternative.',
  'role-img-alt': 'Elements with role="img" have no text alternative.',
  'link-in-text-block': 'Links in running text are told apart by colour alone.',
};

/**
 * Turns axe violations into kit findings: one per rule, `a11y-<rule>`, with
 * the WCAG criterion, the element count and up to three selectors. serious and
 * critical are errors; moderate and minor, and every best-practice rule, are
 * warnings. Nodes allowed by data-od-allow are dropped; a rule with none left
 * reports nothing.
 */
export function axeFindings(violations: readonly AxeViolation[]): Finding[] {
  const findings: Finding[] = [];
  for (const v of violations) {
    const nodes = v.nodes.filter((n) => !n.allowed);
    if (nodes.length === 0) continue;
    const criterion = wcagCriterion(v.tags);
    const bestPractice = criterion === undefined;
    const severe = v.impact === 'serious' || v.impact === 'critical';
    const lead = PLAIN[v.id] ?? `${v.help}.`;
    const where = nodes.slice(0, MAX_SELECTORS).map((n) => n.target).join(', ');
    const more = nodes.length > MAX_SELECTORS ? ` and ${nodes.length - MAX_SELECTORS} more` : '';
    const source = criterion ? `WCAG ${criterion}` : 'accessibility best practice';
    findings.push({
      check: AXE_RENAMED[v.id] ?? `a11y-${v.id}`,
      severity: severe && !bestPractice ? 'error' : 'warning',
      message: `${lead.replace(/\.\.$/, '.')} ${nodes.length} element${nodes.length === 1 ? '' : 's'}: ${where}${more} (${source}).`,
      selector: nodes[0].target,
    });
  }
  return findings;
}

/**
 * In the page: runs the injected axe and returns its violations, each node
 * marked allowed when it or an ancestor lists `a11y-<rule>` in data-od-allow.
 * Self-contained: runs inside the page.
 */
export async function runAxeInPage(config: { tags?: string[]; rules?: string[]; disabled: string[]; bestPractice: string[] }): Promise<AxeViolation[]> {
  const g: any = window as any;
  const axe = g.axe;
  if (!axe) throw new Error('axe-core did not load');
  const rules: Record<string, { enabled: boolean }> = {};
  for (const id of config.disabled) rules[id] = { enabled: false };
  const options: any = { resultTypes: ['violations'], rules };
  if (config.rules) options.runOnly = { type: 'rule', values: config.rules };
  else {
    options.runOnly = { type: 'tag', values: config.tags };
    for (const id of config.bestPractice) rules[id] = { enabled: true };
  }
  const result = await axe.run(document, options);
  const allowedFor = (selector: string, code: string): boolean => {
    let el: any = null;
    try {
      el = document.querySelector(selector);
    } catch {
      return false;
    }
    for (let a = el; a && a.getAttribute; a = a.parentElement) {
      const v = a.getAttribute('data-od-allow');
      if (v && String(v).split(/\s+/).indexOf(code) >= 0) return true;
    }
    return false;
  };
  return result.violations.map((v: any) => ({
    id: v.id,
    impact: v.impact ?? null,
    help: String(v.help || v.description || v.id),
    tags: v.tags || [],
    nodes: (v.nodes || []).map((n: any) => {
      const target = Array.isArray(n.target) ? String(n.target[n.target.length - 1]) : String(n.target);
      return { target, allowed: allowedFor(target, 'a11y-' + v.id) || (v.id === 'image-alt' && allowedFor(target, 'missing-alt')) };
    }),
  }));
}

/** Runs axe-core on the page as loaded. `email` limits it to the rules that apply to a mail client. */
export async function structuralFindings(page: Page, mode: 'page' | 'email' = 'page', alsoDisabled: readonly string[] = []): Promise<Finding[]> {
  // page.evaluate runs through the DevTools protocol, so a Content Security Policy that blocks inline scripts doesn't block it.
  await page.evaluate(axeSource());
  const enabledBestPractice = mode === 'page' ? [...AXE_BEST_PRACTICE] : [];
  const violations = (await page.evaluate(runAxeInPage, {
    tags: mode === 'page' ? [...AXE_TAGS] : undefined,
    rules: mode === 'email' ? [...AXE_EMAIL_RULES] : undefined,
    disabled: [...Object.keys(AXE_DISABLED), ...alsoDisabled],
    bestPractice: enabledBestPractice,
  })) as AxeViolation[];
  return axeFindings(violations);
}

/**
 * zoom-disabled (WCAG 1.4.4): a viewport meta with user-scalable=no (or 0) or a
 * maximum-scale below 2 stops people zooming on phones. Self-contained.
 */
export function collectZoomDisabled(): Array<{ check: string; severity: 'error'; message: string; selector?: string }> {
  const metas = Array.prototype.slice.call(document.querySelectorAll('meta[name="viewport" i]'));
  for (const m of metas) {
    const content = String(m.getAttribute('content') || '').toLowerCase();
    const parts: Record<string, string> = {};
    for (const p of content.split(/[,;]/)) {
      const [k, v] = p.split('=').map((s: string) => s.trim());
      if (k) parts[k] = v ?? '';
    }
    const noScale = parts['user-scalable'] === 'no' || parts['user-scalable'] === '0';
    const max = parts['maximum-scale'] !== undefined ? parseFloat(parts['maximum-scale']) : NaN;
    if (noScale || (!Number.isNaN(max) && max < 2)) {
      let allowed = false;
      const root: any = document.documentElement;
      const v = root && root.getAttribute ? root.getAttribute('data-od-allow') : null;
      if (v && String(v).split(/\s+/).indexOf('zoom-disabled') >= 0) allowed = true;
      if (allowed) return [];
      return [
        {
          check: 'zoom-disabled',
          severity: 'error',
          message: `The viewport tag (${content}) stops people zooming in on phones (WCAG 1.4.4). Remove ${noScale ? 'user-scalable=no' : 'maximum-scale'}; use "width=device-width, initial-scale=1".`,
          selector: 'meta[name=viewport]',
        },
      ];
    }
  }
  return [];
}

/**
 * non-text-contrast (WCAG 1.4.11), the part not covered by the focus pass:
 * visible text inputs, selects and textareas whose only boundary is a border
 * below 3:1 against the colour behind them (a field with its own contrasting
 * fill is fine). Self-contained.
 */
export function collectInputBoundaries(): Array<{ check: string; severity: 'warning'; message: string; selector: string }> {
  const MIN = 3;
  const MAX_FIELDS = 120;
  const describe = (el: any): string => {
    let s = String(el.tagName || '').toLowerCase();
    if (el.id) s += '#' + el.id;
    else if (el.getAttribute('name')) s += '[name="' + el.getAttribute('name') + '"]';
    else if (el.classList && el.classList.length > 0) s += '.' + el.classList[0];
    return s;
  };
  const parse = (value: string): any => {
    const m = /rgba?\(([^)]+)\)/.exec(String(value || ''));
    if (m) {
      const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    }
    const modern = /(?:oklch|oklab|lab|lch|hwb|color)\([^()]*\)/i.exec(String(value || ''));
    if (!modern) return null;
    const g: any = window;
    if (!g.__odColorCtx) {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      g.__odColorCtx = canvas.getContext('2d', { willReadFrequently: true });
    }
    const ctx = g.__odColorCtx;
    if (!ctx) return null;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#010203';
    ctx.fillStyle = modern[0];
    if (String(ctx.fillStyle) === '#010203') return null;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
  };
  const lum = (c: any): number => {
    const ch = [c.r, c.g, c.b].map((v: number) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  };
  const ratio = (a: any, b: any): number => {
    const l1 = lum(a);
    const l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const over = (c: any, bg: any): any => ({ r: c.r * c.a + bg.r * (1 - c.a), g: c.g * c.a + bg.g * (1 - c.a), b: c.b * c.a + bg.b * (1 - c.a), a: 1 });
  const behind = (el: any): any => {
    for (let a = el.parentElement; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
      const c = parse(cs.backgroundColor);
      if (c && c.a >= 0.99) return c;
      if (c && c.a > 0.01) return null;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  };
  const allowed = (el: any): boolean => {
    for (let a = el; a && a.getAttribute; a = a.parentElement) {
      const v = a.getAttribute('data-od-allow');
      if (v && String(v).split(/\s+/).indexOf('non-text-contrast') >= 0) return true;
    }
    return false;
  };
  const fields = Array.prototype.slice
    .call(document.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="image"]):not([type="file"]), select, textarea'))
    .slice(0, MAX_FIELDS);
  const weak: string[] = [];
  let worst = Infinity;
  for (const el of fields) {
    if (allowed(el)) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    const bg = behind(el);
    if (!bg) continue;
    const fill0 = parse(cs.backgroundColor);
    const fill = fill0 && fill0.a > 0.01 ? over(fill0, bg) : bg;
    // A fill that stands out by 3:1 is a boundary of its own.
    if (ratio(fill, bg) >= MIN) continue;
    const sides = [
      [cs.borderTopWidth, cs.borderTopStyle, cs.borderTopColor],
      [cs.borderRightWidth, cs.borderRightStyle, cs.borderRightColor],
      [cs.borderBottomWidth, cs.borderBottomStyle, cs.borderBottomColor],
      [cs.borderLeftWidth, cs.borderLeftStyle, cs.borderLeftColor],
    ];
    let best = 1;
    for (const [w, style, color] of sides) {
      if (parseFloat(w) < 1 || style === 'none' || style === 'hidden') continue;
      const c = parse(color);
      if (!c || c.a < 0.01) continue;
      best = Math.max(best, Math.min(ratio(over(c, bg), bg), ratio(over(c, fill), fill)));
    }
    // A box-shadow ring counts as a border when it has no blur.
    const ring = /(rgba?\([^)]*\)|#[0-9a-f]{3,8})\s+0(px)?\s+0(px)?\s+0(px)?\s+([1-9]\d*(\.\d+)?)px/i.exec(String(cs.boxShadow || ''));
    if (ring) {
      const c = parse(ring[1]);
      if (c) best = Math.max(best, ratio(over(c, bg), bg));
    }
    if (best < MIN) {
      weak.push(describe(el));
      worst = Math.min(worst, best);
    }
  }
  if (weak.length === 0) return [];
  return [
    {
      check: 'non-text-contrast',
      severity: 'warning',
      message: `${weak.length} form field${weak.length === 1 ? '' : 's'} (${weak.slice(0, 3).join(', ')}${weak.length > 3 ? ' and more' : ''}) ${weak.length === 1 ? 'has' : 'have'} an outline only ${Math.floor(worst * 100) / 100}:1 against the background, so people with low vision can't see where to type (WCAG 1.4.11 needs 3:1). Darken the border, e.g. var(--border), or give the field a contrasting fill.`,
      selector: weak[0],
    },
  ];
}
