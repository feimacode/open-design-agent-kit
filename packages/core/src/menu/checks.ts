// Menu checks (openspec add-menu-format, "menu checks"): what a menu goes
// wrong on that a poster check can't see. Static checks read menu.json; the
// page checks (MENU_PAGE_PROBE) run in a browser on the rendered menu.
import { getMark, markLabel, suggestedAllergens } from './marks';
import { readMenuFit, MENU_MIN_PT, MENU_MARK_MIN_PT, type MenuFit } from './render';
import type { MenuPlan } from './plan';

export type MenuSeverity = 'error' | 'warning' | 'info';

export interface MenuFinding {
  id: 'menu-fit' | 'menu-type-size' | 'menu-fold' | 'menu-contrast' | 'menu-leaders' | 'menu-qr' | 'menu-price' | 'menu-repeats' | 'menu-marks' | 'menu-consistency' | 'broken-image';
  severity: MenuSeverity;
  where?: string;
  message: string;
  item?: string;
  section?: string;
  panel?: string;
}

/** Allergen prompts stop after this many, with a count of the rest. */
export const MAX_MARK_PROMPTS = 12;

/** Checks that need only the menu file. */
export function staticMenuFindings(plan: MenuPlan): MenuFinding[] {
  const out: MenuFinding[] = [];
  if (plan.priceSigns.length > 1) out.push({ id: 'menu-price', severity: 'warning', message: `The source prices use ${plan.priceSigns.join(' and ')}; the menu prints every price in one style (${plan.currency}). Check none were in another currency.` });
  const all = plan.sections.flatMap((s) => s.items.flatMap((i) => i.prices));
  if (plan.priceStyle === 'plain' && all.some((p) => Number.isInteger(p)) && all.some((p) => !Number.isInteger(p)))
    out.push({ id: 'menu-price', severity: 'warning', message: 'Some prices have cents and some don\'t (24 beside 16.50). Set priceStyle to "decimal" so they line up, or round them.' });
  for (const s of plan.sections) {
    if (!s.items.length) out.push({ id: 'menu-repeats', severity: 'error', where: `section "${s.title}"`, section: s.id, message: 'The section has no items: remove it or add some.' });
    const seen = new Map<string, number>();
    for (const it of s.items) seen.set(it.name.toLowerCase(), (seen.get(it.name.toLowerCase()) ?? 0) + 1);
    for (const [name, n] of seen) if (n > 1) out.push({ id: 'menu-repeats', severity: 'warning', where: `section "${s.title}"`, section: s.id, message: `"${name}" is listed ${n} times. If they differ (sizes), give one item several prices.` });
  }
  const sectionTitles = new Map<string, number>();
  for (const s of plan.sections) sectionTitles.set(s.title.toLowerCase(), (sectionTitles.get(s.title.toLowerCase()) ?? 0) + 1);
  for (const [t, n] of sectionTitles) if (n > 1) out.push({ id: 'menu-repeats', severity: 'warning', message: `Two sections are called "${t}". Merge them or rename one.` });
  // Allergen prompts only when the menu marks allergens at all: then a missing one matters.
  const marksAllergens = plan.sections.some((s) => s.items.some((i) => i.marks.some((m) => getMark(m)?.kind === 'allergen')));
  if (marksAllergens) {
    const prompts: MenuFinding[] = [];
    for (const s of plan.sections)
      for (const it of s.items) {
        const hint = suggestedAllergens(`${it.name} ${it.description ?? ''}`, it.marks);
        if (hint.length) prompts.push({ id: 'menu-marks', severity: 'warning', where: `"${it.name}"`, item: it.id, section: s.id, message: `The words suggest ${hint.map((h) => markLabel(h)).join(', ')}, which the item doesn't mark. Ask the restaurant; never add a mark on a guess.` });
      }
    out.push(...prompts.slice(0, MAX_MARK_PROMPTS));
    if (prompts.length > MAX_MARK_PROMPTS) out.push({ id: 'menu-marks', severity: 'info', message: `${prompts.length - MAX_MARK_PROMPTS} more items have words that suggest an unmarked allergen.` });
  } else if (!plan.footer.allergens) {
    out.push({ id: 'menu-marks', severity: 'warning', message: 'The menu marks no allergens and has no allergen note. Keep footer.allergens (the default asks guests to tell staff).' });
  }
  return out;
}

/** Findings from the fit the page recorded. */
export function menuFitFindings(fit: MenuFit | undefined, floor: number, unit: 'pt' | 'px'): MenuFinding[] {
  if (!fit) return [{ id: 'menu-fit', severity: 'warning', message: 'The menu has no fit result: render it again where a browser is available, or open it once.' }];
  const out: MenuFinding[] = [];
  if (!fit.ok) {
    const items = fit.overflow.reduce((a, o) => a + o.items.length, 0);
    const lines = fit.overflow.reduce((a, o) => a + o.lines, 0);
    const sections = [...new Set(fit.overflow.map((o) => o.section))];
    out.push({
      id: 'menu-fit',
      severity: 'error',
      where: sections.map((s) => `section ${s}`).join(', '),
      section: sections[0],
      message: `${items} item${items === 1 ? '' : 's'} (about ${lines} lines) don't fit, even at ${fit.size} ${unit}, the floor is ${floor} ${unit}. Cut items or descriptions, use a bigger or folded format, add pages, or split drinks into their own menu.`,
    });
  } else if (fit.size <= floor + 0.01) {
    out.push({ id: 'menu-fit', severity: 'info', message: `It fits at the smallest size (${fit.size} ${unit}). Shorter descriptions would let the type grow.` });
  }
  for (const p of fit.panels) if (p.items === 0) out.push({ id: 'menu-fit', severity: 'info', where: `panel ${p.panel}`, panel: p.panel, message: 'This panel is empty: use a smaller format or let it carry a photo.' });
  return out;
}

/** In-page probe for the rendered menu: small text, items across a fold, faint text, short leaders, the QR code. Returns JSON. */
export const MENU_PAGE_PROBE = `(() => {
  const pt = (px) => px * 0.75;
  const out = { small: [], folds: [], faint: [], leaders: [], qr: [], broken: [] };
  const lum = (c) => { const m = c.match(/[\\d.]+/g); if (!m) return null; const [r,g,b,a] = m.map(Number); if (a === 0) return null; const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const l = lum(getComputedStyle(e).backgroundColor); if (l !== null) return l; } return 1; };
  const screen = document.body.getAttribute('data-od-size-unit') === 'px';
  const floor = +document.body.getAttribute('data-od-floor');
  for (const el of document.querySelectorAll('.od-side .od-name, .od-side .od-desc, .od-side .od-price, .od-side .od-mark, .od-side .od-foot p, .od-side .od-info p')) {
    const r = el.getBoundingClientRect(); if (!r.width) continue;
    const px = parseFloat(getComputedStyle(el).fontSize);
    const isMark = el.classList.contains('od-mark') || el.classList.contains('od-qr-label') || !!el.closest('.od-foot');
    const min = screen ? (isMark ? floor * 0.7 : floor * 0.9) : (isMark ? ${MENU_MARK_MIN_PT} : ${MENU_MIN_PT});
    const size = screen ? px : pt(px);
    const item = el.closest('[data-od-menu-item]');
    if (size < min - 0.05) out.small.push({ item: item && item.getAttribute('data-od-menu-item'), size: Math.round(size * 10) / 10, min });
    const fg = lum(getComputedStyle(el).color); const bg = bgOf(el);
    if (fg !== null) { const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05); if (ratio < 4.5) out.faint.push({ item: item && item.getAttribute('data-od-menu-item'), ratio: Math.round(ratio * 100) / 100 }); }
  }
  for (const side of document.querySelectorAll('.od-side')) {
    const guides = [...side.querySelectorAll('[data-od-guide=fold]')].map((g) => g.getBoundingClientRect());
    for (const it of side.querySelectorAll('[data-od-menu-item]')) {
      const r = it.getBoundingClientRect();
      for (const g of guides) { const v = g.height > g.width; if (v ? (r.left < g.left - 1 && r.right > g.left + 1) : (r.top < g.top - 1 && r.bottom > g.top + 1)) out.folds.push(it.getAttribute('data-od-menu-item')); }
    }
  }
  for (const l of document.querySelectorAll('.od-side .od-dots')) { const em = parseFloat(getComputedStyle(l).fontSize); if (l.getBoundingClientRect().width < em * 1.5) out.leaders.push(l.closest('[data-od-menu-item]').getAttribute('data-od-menu-item')); }
  for (const q of document.querySelectorAll('.od-side [data-od-qr]')) { const r = q.getBoundingClientRect(); out.qr.push({ text: q.getAttribute('data-od-qr'), x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }); }
  for (const i of document.querySelectorAll('.od-side img')) if (!i.naturalWidth) out.broken.push(i.getAttribute('src'));
  return JSON.stringify(out);
})()`;

export interface MenuProbe {
  small: Array<{ item: string | null; size: number; min: number }>;
  folds: string[];
  faint: Array<{ item: string | null; ratio: number }>;
  leaders: string[];
  qr: Array<{ text: string; x: number; y: number; w: number; h: number }>;
  broken: string[];
}

export function probeFindings(p: MenuProbe, unit: 'pt' | 'px'): MenuFinding[] {
  const out: MenuFinding[] = [];
  const first = <T>(xs: T[], n = 5): T[] => xs.slice(0, n);
  if (p.small.length) out.push({ id: 'menu-type-size', severity: 'error', item: p.small[0].item ?? undefined, message: `${p.small.length} text runs are below the floor (smallest ${Math.min(...p.small.map((s) => s.size))} ${unit}, floor ${p.small[0].min} ${unit}).` });
  for (const id of first([...new Set(p.folds)])) out.push({ id: 'menu-fold', severity: 'error', where: `item ${id}`, item: id, message: 'This item runs across a fold. Render again; if it stays, shorten it.' });
  if (p.faint.length) out.push({ id: 'menu-contrast', severity: 'warning', item: p.faint[0].item ?? undefined, message: `${p.faint.length} text runs are fainter than 4.5:1 (lowest ${Math.min(...p.faint.map((f) => f.ratio))}:1). Menus are read in dim rooms: darken the muted colour.` });
  if (p.leaders.length) out.push({ id: 'menu-leaders', severity: 'info', item: p.leaders[0], message: `${p.leaders.length} dot leaders are very short (the names nearly reach the price). Right-aligned prices may read better (pricePlacement "right").` });
  for (const b of first(p.broken)) out.push({ id: 'broken-image', severity: 'error', message: `An image didn't load: ${b}.` });
  return out;
}

export function readFitFromHtml(html: string): MenuFit | undefined {
  return readMenuFit(html);
}

export function formatMenuFindings(findings: readonly MenuFinding[]): string {
  if (!findings.length) return 'No menu findings.';
  return findings.map((f) => `- [${f.severity}] ${f.id}${f.where ? ` (${f.where})` : ''}: ${f.message}`).join('\n');
}
