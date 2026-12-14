// The menu file (openspec add-menu-format): `menu.json` is the only thing the
// agent writes for a menu. This module reads and validates it, gives every
// section and item a stable id, and formats prices in one style. Free of
// node: imports so the web menu and preview can share it.
import { getFormat, type CanvasFormat } from '../poster/formats';
import { getMark } from './marks';
import { getMenuLayout, MENU_LAYOUT_IDS, type PricePlacement } from './layouts';

export const MENU_FILE = 'menu.json';
export const PRICE_STYLES = ['plain', 'decimal', 'symbol'] as const;
export type PriceStyle = (typeof PRICE_STYLES)[number];

export interface MenuText {
  name?: string;
  description?: string;
  title?: string;
  note?: string;
}

export interface MenuItem {
  id: string;
  name: string;
  description?: string;
  /** One price, or several (glass and bottle) with the section's priceHeads. */
  prices: number[];
  marketPrice?: boolean;
  marks: string[];
  /** A photo from the menu's photo set, or an image path relative to menu.json. */
  photo?: number;
  image?: string;
  signature?: boolean;
  new?: boolean;
  soldOut?: boolean;
  /** Printed as given; the kit never computes it. */
  kcal?: number;
  translations?: Record<string, MenuText>;
}

export interface MenuSection {
  id: string;
  title: string;
  note?: string;
  layout?: string;
  priceHeads?: string[];
  items: MenuItem[];
  translations?: Record<string, MenuText>;
}

export interface MenuVariant {
  id: string;
  name: string;
  /** Section ids to include, in order; default all. */
  sections?: string[];
  /** Price overrides by item id. */
  prices?: Record<string, number | number[]>;
  /** Extra items: { section, item }. */
  items?: Array<{ section: string; item: Record<string, unknown> }>;
  language?: string;
  format?: string;
}

export type MenuOutputKind = 'print' | 'web' | 'board';

export interface MenuOutput {
  kind: MenuOutputKind;
  entryPath: string;
  format?: string;
  url?: string;
  variant?: string;
  screens?: number;
}

export interface MenuInfo {
  hours?: string;
  address?: string;
  phone?: string;
  website?: string;
}

export interface MenuPlan {
  format: CanvasFormat;
  designSystem?: string;
  restaurant: string;
  tagline?: string;
  currency: string;
  priceStyle: PriceStyle;
  languages: string[];
  layout: string;
  pricePlacement: PricePlacement;
  sections: MenuSection[];
  footer: { allergens?: string; kcal?: string; note?: string };
  info: MenuInfo;
  /** Pages a single-page format may use (1 to 4). */
  pages: number;
  /** A link the printed menu carries as a QR code (the web menu's, once published). */
  qr?: string;
  photoSet?: string;
  /** Body text size to start fitting from, in pt (print). */
  bodyPt: number;
  variants: MenuVariant[];
  outputs: MenuOutput[];
  board?: { format?: string; rotateSeconds?: number; viewingDistanceM?: number };
  /** Price notes the checks read: currency signs seen in the source, prices with and without cents. */
  priceSigns: string[];
}

export type MenuPlanResult = { ok: true; plan: MenuPlan; raw: Record<string, unknown>; warnings: string[] } | { ok: false; errors: string[] };

const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

export function menuSlug(s: string): string {
  return (
    s
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40)
      .replace(/-+$/g, '') || 'item'
  );
}

const SIGN_RE = /(A\$|NZ\$|US\$|C\$|HK\$|S\$|R\$|[$€£¥₹₩฿₫]|\b(?:AUD|USD|EUR|GBP|NZD|CAD|JPY|CNY|CHF|SGD|HKD|INR)\b)/gi;

/** A price from a number or text ("$24", "16,50 €", "24.5"); undefined when there is none. */
export function parsePrice(v: unknown, signs?: Set<string>): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return v;
  if (typeof v !== 'string') return undefined;
  for (const m of v.matchAll(SIGN_RE)) signs?.add(m[1].toUpperCase());
  const t = v.replace(SIGN_RE, '').replace(/\s/g, '');
  if (!t) return undefined;
  // "16,50" (comma decimals) and "1.234,50"; "1,234.50" (comma thousands).
  const norm = /,\d{1,2}$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  const n = Number(norm);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function readPrices(raw: Record<string, unknown>, signs: Set<string>): number[] | undefined {
  if (Array.isArray(raw.prices)) {
    const ps = raw.prices.map((p) => parsePrice(p, signs));
    return ps.every((p): p is number => p !== undefined) ? ps : undefined;
  }
  const p = parsePrice(raw.price, signs);
  return p === undefined ? [] : [p];
}

function readTranslations(v: unknown): Record<string, MenuText> | undefined {
  if (!isObj(v)) return undefined;
  const out: Record<string, MenuText> = {};
  for (const [lang, t] of Object.entries(v)) if (isObj(t)) out[lang] = Object.fromEntries(Object.entries(t).filter(([, x]) => typeof x === 'string')) as MenuText;
  return Object.keys(out).length ? out : undefined;
}

/**
 * Validates a menu file. Missing ids are filled in (from names, unique in the
 * menu) on the returned `raw`, which is what gets saved, so ids stay stable.
 */
export function validateMenuPlan(input: unknown): MenuPlanResult {
  if (!isObj(input)) return { ok: false, errors: ['The menu must be a JSON object: { format, restaurant, currency, sections: [{ title, items: [{ name, price }] }] }.'] };
  const raw = JSON.parse(JSON.stringify(input)) as Record<string, unknown>;
  const errors: string[] = [];
  const warnings: string[] = [];
  const formatId = str(raw.format) ?? 'menu-a4';
  const format = getFormat(formatId);
  if (!format?.menu) errors.push(`format: "${formatId}" isn't a menu format. Use one of: ${menuFormatIds().join(', ')}.`);
  const restaurant = str(raw.restaurant);
  if (!restaurant) errors.push('restaurant: the restaurant\'s name is required.');
  const currency = (str(raw.currency) ?? 'USD').toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) errors.push(`currency: "${currency}" isn't a three-letter currency code like AUD, USD or EUR.`);
  const priceStyle = (str(raw.priceStyle) ?? 'plain') as PriceStyle;
  if (!PRICE_STYLES.includes(priceStyle)) errors.push(`priceStyle: use one of ${PRICE_STYLES.join(', ')}.`);
  const layoutId = str(raw.layout) ?? 'two-column';
  const layout = getMenuLayout(layoutId);
  if (!layout) errors.push(`layout: unknown layout "${layoutId}". Use one of: ${MENU_LAYOUT_IDS.join(', ')}.`);
  const placement = (str(raw.pricePlacement) ?? layout?.pricePlacement ?? 'leaders') as PricePlacement;
  if (!['leaders', 'right', 'inline'].includes(placement)) errors.push('pricePlacement: use leaders, right or inline.');
  const languages = Array.isArray(raw.languages) && raw.languages.every((l) => typeof l === 'string') && raw.languages.length ? (raw.languages as string[]) : ['en'];
  const pages = typeof raw.pages === 'number' ? Math.floor(raw.pages) : 1;
  if (pages < 1 || pages > 4) errors.push('pages: 1 to 4.');
  const bodyPt = typeof raw.bodyPt === 'number' ? raw.bodyPt : 10.5;
  if (bodyPt < 9 || bodyPt > 16) errors.push('bodyPt: between 9 and 16.');

  const signs = new Set<string>();
  const usedIds = new Set<string>();
  const uniqueId = (wanted: string): string => {
    let id = menuSlug(wanted);
    for (let n = 2; usedIds.has(id); n++) id = `${menuSlug(wanted)}-${n}`;
    usedIds.add(id);
    return id;
  };
  const sections: MenuSection[] = [];
  const hiddenIds = new Set<string>();
  if (!Array.isArray(raw.sections) || raw.sections.length === 0) errors.push('sections: at least one section, { title, items: [...] }.');
  for (const [si, s] of (Array.isArray(raw.sections) ? raw.sections : []).entries()) {
    if (!isObj(s)) {
      errors.push(`section ${si + 1}: must be an object { title, items }.`);
      continue;
    }
    const title = str(s.title);
    if (!title) errors.push(`section ${si + 1}: needs a title.`);
    const sid = str(s.id) && !usedIds.has(menuSlug(s.id as string)) ? (usedIds.add(menuSlug(s.id as string)), menuSlug(s.id as string)) : uniqueId(title ?? `section-${si + 1}`);
    s.id = sid;
    const where = `section "${title ?? sid}"`;
    const sLayout = str(s.layout);
    if (sLayout && !getMenuLayout(sLayout)) errors.push(`${where}: unknown layout "${sLayout}".`);
    const priceHeads = Array.isArray(s.priceHeads) ? (s.priceHeads as unknown[]).filter((h): h is string => typeof h === 'string') : undefined;
    const items: MenuItem[] = [];
    if (!Array.isArray(s.items)) errors.push(`${where}: needs items (a list).`);
    for (const [ii, it] of (Array.isArray(s.items) ? s.items : []).entries()) {
      if (!isObj(it)) {
        errors.push(`${where}, item ${ii + 1}: must be an object { name, price }.`);
        continue;
      }
      const name = str(it.name);
      if (!name) {
        errors.push(`${where}, item ${ii + 1}: needs a name.`);
        continue;
      }
      const id = str(it.id) && !usedIds.has(menuSlug(it.id as string)) ? (usedIds.add(menuSlug(it.id as string)), menuSlug(it.id as string)) : uniqueId(name);
      it.id = id;
      const at = `${where}, item "${name}"`;
      const prices = readPrices(it, signs);
      const marketPrice = it.marketPrice === true || (typeof it.price === 'string' && /^\s*(mp|market( price)?|a\.?q\.?|p\.?o\.?a\.?)\s*$/i.test(it.price));
      if (prices === undefined) errors.push(`${at}: a price that isn't a number.`);
      else if (prices.length === 0 && !marketPrice) errors.push(`${at}: no price. Give price (or prices), or marketPrice: true.`);
      if (prices && priceHeads?.length && prices.length > 1 && prices.length !== priceHeads.length) errors.push(`${at}: ${prices.length} prices but the section has ${priceHeads.length} price heads (${priceHeads.join(', ')}).`);
      const marks = Array.isArray(it.marks) ? (it.marks as unknown[]).filter((m): m is string => typeof m === 'string') : [];
      for (const m of marks) if (!getMark(m)) errors.push(`${at}: unknown mark "${m}". Marks are codes like v, vg, gf, df, spicy, or an allergen (celery, gluten, crustaceans, eggs, fish, lupin, milk, molluscs, mustard, nuts, peanuts, sesame, soya, sulphites).`);
      if (it.photo !== undefined && (typeof it.photo !== 'number' || !raw.photoSet)) errors.push(`${at}: photo is a number from the menu's photoSet.`);
      items.push({
        id,
        name,
        description: str(it.description),
        prices: prices ?? [],
        ...(marketPrice ? { marketPrice: true } : {}),
        marks,
        ...(typeof it.photo === 'number' ? { photo: it.photo } : {}),
        ...(str(it.image) ? { image: str(it.image) } : {}),
        ...(it.signature === true ? { signature: true } : {}),
        ...(it.new === true ? { new: true } : {}),
        ...(it.soldOut === true ? { soldOut: true } : {}),
        ...(typeof it.kcal === 'number' ? { kcal: it.kcal } : {}),
        ...(readTranslations(it.translations) ? { translations: readTranslations(it.translations) } : {}),
      });
    }
    // A hidden section (daily specials) shows only in the variants that name it.
    if (s.hidden === true) {
      hiddenIds.add(sid);
      continue;
    }
    sections.push({ id: sid, title: title ?? sid, note: str(s.note), layout: sLayout, priceHeads, items, ...(readTranslations(s.translations) ? { translations: readTranslations(s.translations) } : {}) });
  }

  const footer = isObj(raw.footer) ? { allergens: str(raw.footer.allergens), kcal: str(raw.footer.kcal), note: str(raw.footer.note) } : {};
  if (footer.allergens === undefined && !(isObj(raw.footer) && raw.footer.allergens === false)) footer.allergens = 'Please tell our team about any allergies before you order.';
  const info = isObj(raw.info) ? { hours: str(raw.info.hours), address: str(raw.info.address), phone: str(raw.info.phone), website: str(raw.info.website) } : {};
  const variants: MenuVariant[] = [];
  for (const [vi, v] of (Array.isArray(raw.variants) ? raw.variants : []).entries()) {
    if (!isObj(v) || !str(v.name)) {
      errors.push(`variant ${vi + 1}: needs a name.`);
      continue;
    }
    const id = str(v.id) ? menuSlug(v.id as string) : menuSlug(v.name as string);
    v.id = id;
    const sectionIds = Array.isArray(v.sections) ? (v.sections as unknown[]).filter((x): x is string => typeof x === 'string') : undefined;
    for (const sid of sectionIds ?? []) if (!sections.some((s) => s.id === sid) && !hiddenIds.has(sid)) errors.push(`variant "${v.name}": no section "${sid}".`);
    if (str(v.format) && !getFormat(v.format as string)?.menu) errors.push(`variant "${v.name}": "${v.format}" isn't a menu format.`);
    variants.push({ id, name: v.name as string, sections: sectionIds, prices: isObj(v.prices) ? (v.prices as Record<string, number | number[]>) : undefined, items: Array.isArray(v.items) ? (v.items as MenuVariant['items']) : undefined, language: str(v.language), format: str(v.format) });
  }
  const outputs = (Array.isArray(raw.outputs) ? raw.outputs : []).filter((o): o is Record<string, unknown> => isObj(o) && typeof o.kind === 'string' && typeof o.entryPath === 'string') as unknown as MenuOutput[];
  if (!sections.length && !errors.length) errors.push('sections: every section is hidden; at least one must show.');
  if (errors.length) return { ok: false, errors };
  if (signs.size > 1) warnings.push(`The prices use more than one currency sign (${[...signs].join(', ')}); the menu prints ${currency} in one style.`);
  return {
    ok: true,
    raw,
    warnings,
    plan: {
      format: format!,
      designSystem: str(raw.designSystem),
      restaurant: restaurant!,
      tagline: str(raw.tagline),
      currency,
      priceStyle,
      languages,
      layout: layoutId,
      pricePlacement: placement,
      sections,
      footer,
      info,
      pages,
      qr: str(raw.qr),
      photoSet: str(raw.photoSet),
      bodyPt,
      variants,
      outputs,
      board: isObj(raw.board) ? (raw.board as MenuPlan['board']) : undefined,
      priceSigns: [...signs],
    },
  };
}

export function menuFormatIds(kind: 'print' | 'board' | 'all' = 'print'): string[] {
  const ids = ['menu-a4', 'menu-letter', 'menu-a3', 'menu-tabloid', 'menu-dl', 'menu-4x9', 'menu-a4-trifold', 'menu-letter-trifold', 'menu-a3-bifold', 'menu-tabloid-bifold', 'menu-a6-tent', 'menu-4x6-tent'];
  const boards = ['menu-board-1080p', 'menu-board-1080p-portrait', 'menu-board-4k', 'menu-board-4k-portrait'];
  return kind === 'print' ? ids : kind === 'board' ? boards : [...ids, ...boards];
}

/** The currency's short symbol ("$", "€", "£"). */
export function currencySymbol(currency: string): string {
  try {
    const parts = new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).formatToParts(1);
    return parts.find((p) => p.type === 'currency')?.value ?? currency;
  } catch {
    return currency;
  }
}

/** A price as the menu prints it. */
export function formatPrice(n: number, plan: Pick<MenuPlan, 'priceStyle' | 'currency'>): string {
  const whole = Number.isInteger(n);
  const num = plan.priceStyle === 'decimal' || !whole ? n.toFixed(2) : String(n);
  return plan.priceStyle === 'symbol' ? `${currencySymbol(plan.currency)}${num}` : num;
}

/** Items in reading order with their section. */
export function menuItems(plan: Pick<MenuPlan, 'sections'>): Array<{ section: MenuSection; item: MenuItem }> {
  return plan.sections.flatMap((section) => section.items.map((item) => ({ section, item })));
}

/** A variant's menu file: its sections, price overrides, extra items and language. */
export function applyVariant(raw: Record<string, unknown>, variantId: string): Record<string, unknown> | undefined {
  const v = (Array.isArray(raw.variants) ? raw.variants : []).find((x) => isObj(x) && (x.id === variantId || menuSlug(String(x.name ?? '')) === variantId)) as Record<string, unknown> | undefined;
  if (!v) return undefined;
  const out = JSON.parse(JSON.stringify(raw)) as Record<string, unknown>;
  delete out.variants;
  delete out.outputs;
  let sections = (out.sections as Array<Record<string, unknown>>) ?? [];
  if (Array.isArray(v.sections)) {
    const keep = v.sections as string[];
    sections = keep.map((id) => sections.find((s) => s.id === id)).filter((s): s is Record<string, unknown> => !!s);
    for (const s of sections) delete s.hidden;
  }
  const prices = isObj(v.prices) ? v.prices : {};
  for (const s of sections) for (const it of (s.items as Array<Record<string, unknown>>) ?? []) {
    const p = prices[it.id as string];
    if (p === undefined) continue;
    if (Array.isArray(p)) {
      it.prices = p;
      delete it.price;
    } else {
      it.price = p;
      delete it.prices;
    }
  }
  for (const extra of Array.isArray(v.items) ? (v.items as Array<{ section?: string; item?: Record<string, unknown> }>) : []) {
    const s = sections.find((x) => x.id === extra.section);
    if (s && extra.item) (s.items as unknown[]).push(extra.item);
  }
  out.sections = sections;
  if (typeof v.language === 'string') out.languages = [v.language, ...((out.languages as string[]) ?? []).filter((l) => l !== v.language)];
  if (typeof v.format === 'string') out.format = v.format;
  out.variantOf = v.id;
  return out;
}

/** Text in the menu's first language, falling back to the base text. */
export function tr<T extends { translations?: Record<string, MenuText> }>(o: T, lang: string, key: keyof MenuText, base: string | undefined): string | undefined {
  return o.translations?.[lang]?.[key] ?? base;
}
