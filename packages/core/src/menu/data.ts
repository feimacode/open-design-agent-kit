// Menus from a data file (openspec add-menu-format, "data import"): a CSV,
// spreadsheet or JSON with one row per item (or per price variation, as a
// Square item library export has) becomes menu.json sections and items. The
// column map is guessed from the headers, can be given, and is kept in the
// menu's `source` so a later refresh reads the file the same way.
import { loadDataTable, type DataTable } from '../poster/data';
import { resolveMark } from './marks';
import { menuSlug, parsePrice } from './plan';

export const MENU_FIELDS = ['section', 'name', 'description', 'price', 'variation', 'marks', 'id', 'soldOut', 'kcal'] as const;
export type MenuField = (typeof MENU_FIELDS)[number];
export type MenuColumnMap = Partial<Record<MenuField, string>>;

/** Header names per field, lower case, most specific first. Square's item library export uses the first of several. */
const SYNONYMS: Record<MenuField, string[]> = {
  section: ['categories', 'category', 'section', 'menu section', 'course', 'group', 'reporting category'],
  name: ['item name', 'name', 'dish', 'item', 'product', 'title'],
  description: ['description', 'desc', 'details', 'notes'],
  price: ['price', 'cost', 'amount', 'unit price'],
  variation: ['variation name', 'variation', 'size', 'option', 'portion'],
  marks: ['marks', 'dietary', 'diet', 'allergens', 'tags', 'labels'],
  id: ['token', 'sku', 'id', 'item id', 'item token'],
  soldOut: ['sold out', 'soldout', 'available', 'archived'],
  kcal: ['kcal', 'calories', 'cal', 'energy (kcal)'],
};

/** The column for each field, from the headers (case and spaces ignored). */
export function guessColumnMap(columns: readonly string[]): MenuColumnMap {
  const norm = (s: string): string => s.toLowerCase().replace(/[_\s]+/g, ' ').trim();
  const map: MenuColumnMap = {};
  const used = new Set<string>();
  for (const field of MENU_FIELDS) {
    for (const syn of SYNONYMS[field]) {
      const col = columns.find((c) => !used.has(c) && norm(c) === syn);
      if (col) {
        map[field] = col;
        used.add(col);
        break;
      }
    }
  }
  // Square writes "Price" per location ("Price Main St"); take the first.
  if (!map.price) {
    const col = columns.find((c) => /^price\b/i.test(c.trim()) && !used.has(c));
    if (col) map.price = col;
  }
  return map;
}

export interface MenuImport {
  sections: Array<{ id: string; title: string; priceHeads?: string[]; items: Array<Record<string, unknown>> }>;
  map: MenuColumnMap;
  rows: number;
  warnings: string[];
}

const truthy = (v: string | undefined): boolean => !!v && /^(y|yes|true|1|x|sold ?out)$/i.test(v.trim());

/** Turns a table into menu sections; rows of the same item (same name and section) become one item with several prices. */
export function menuFromTable(table: DataTable, given?: MenuColumnMap): MenuImport {
  const map = { ...guessColumnMap(table.columns), ...(given ?? {}) };
  const warnings: string[] = [];
  for (const [f, col] of Object.entries(map)) if (col && !table.columns.includes(col)) warnings.push(`The column map names "${col}" for ${f}, but the file has no such column.`);
  if (!map.name || !table.columns.includes(map.name)) return { sections: [], map, rows: table.rows.length, warnings: [...warnings, `No item name column was found. Columns: ${table.columns.join(', ')}. Pass columns: { name: "<column>" }.`] };
  const get = (row: Record<string, string>, f: MenuField): string | undefined => {
    const col = map[f];
    const v = col ? row[col] : undefined;
    return v !== undefined && v.trim() !== '' ? v.trim() : undefined;
  };
  const sections = new Map<string, MenuImport['sections'][number]>();
  const items = new Map<string, { item: Record<string, unknown>; heads: string[]; prices: number[] }>();
  for (const [ri, row] of table.rows.entries()) {
    const name = get(row, 'name');
    if (!name) continue;
    // Square: several categories split by commas; the first is the section.
    const sectionTitle = (get(row, 'section') ?? 'Menu').split(/\s*[,;|]\s*/)[0];
    const sid = menuSlug(sectionTitle);
    if (!sections.has(sid)) sections.set(sid, { id: sid, title: sectionTitle, items: [] });
    const key = `${sid}\u0000${name.toLowerCase()}`;
    const priceText = get(row, 'price');
    const price = priceText === undefined ? undefined : parsePrice(priceText);
    if (priceText !== undefined && price === undefined && !/^\s*(mp|market( price)?)\s*$/i.test(priceText)) warnings.push(`Row ${ri + 2} ("${name}"): "${priceText}" isn't a price.`);
    const variation = get(row, 'variation');
    let entry = items.get(key);
    if (!entry) {
      const marks: string[] = [];
      for (const m of (get(row, 'marks') ?? '').split(/\s*[,;|/]\s*/).filter(Boolean)) {
        const code = resolveMark(m);
        if (code) marks.push(code);
        else warnings.push(`Row ${ri + 2} ("${name}"): "${m}" isn't a known mark; left out.`);
      }
      const item: Record<string, unknown> = { name };
      const id = get(row, 'id');
      if (id) item.id = menuSlug(id);
      const d = get(row, 'description');
      if (d) item.description = d;
      if (marks.length) item.marks = [...new Set(marks)];
      const so = get(row, 'soldOut');
      // "Available: no" and "Archived: Y" both mean not on sale.
      if (so !== undefined && (map.soldOut && /available/i.test(map.soldOut) ? /^(n|no|false|0)$/i.test(so) : truthy(so))) item.soldOut = true;
      const kcal = get(row, 'kcal');
      if (kcal !== undefined && Number.isFinite(Number(kcal))) item.kcal = Number(kcal);
      if (priceText !== undefined && price === undefined && /market/i.test(priceText)) item.marketPrice = true;
      entry = { item, heads: [], prices: [] };
      items.set(key, entry);
      sections.get(sid)!.items.push(item);
    }
    if (price !== undefined) {
      entry.prices.push(price);
      entry.heads.push(variation && !/^regular$/i.test(variation) ? variation : '');
    }
  }
  for (const s of sections.values()) {
    const heads = new Set<string>();
    for (const it of s.items) {
      const e = [...items.values()].find((x) => x.item === it)!;
      if (e.prices.length === 1) it.price = e.prices[0];
      else if (e.prices.length > 1) {
        it.prices = e.prices;
        heads.add(e.heads.join('\u0000'));
      }
    }
    // One shared set of heads (Glass, Bottle) becomes the section's price heads.
    if (heads.size === 1) {
      const h = [...heads][0].split('\u0000');
      if (h.every(Boolean)) s.priceHeads = h;
    } else if (heads.size > 1) {
      for (const it of s.items) {
        const e = [...items.values()].find((x) => x.item === it)!;
        if (e.prices.length > 1) {
          // Different sizes per item: print them in the description ("Small 4.5 / Large 6").
          it.price = e.prices[0];
          delete it.prices;
          const sizes = e.heads.map((hd, i) => `${hd || 'Regular'} ${e.prices[i]}`).join(' / ');
          it.description = it.description ? `${it.description} (${sizes})` : sizes;
        }
      }
      warnings.push(`Items in "${s.title}" have different sizes, so their prices are listed in each description.`);
    }
  }
  return { sections: [...sections.values()], map, rows: table.rows.length, warnings };
}

export async function importMenuData(workspaceRoot: string, dataPath: string, columns?: MenuColumnMap, sheet?: string): Promise<MenuImport> {
  return menuFromTable(await loadDataTable(workspaceRoot, dataPath, sheet), columns);
}

export interface MenuDiff {
  added: string[];
  removed: string[];
  repriced: Array<{ id: string; name: string; from: number[]; to: number[] }>;
}

/** What a refresh changes: items by id (or name) added, removed and re-priced. */
export function diffMenus(before: Record<string, unknown>, after: Record<string, unknown>): MenuDiff {
  const flat = (m: Record<string, unknown>): Map<string, { name: string; prices: number[] }> => {
    const out = new Map<string, { name: string; prices: number[] }>();
    for (const s of (Array.isArray(m.sections) ? m.sections : []) as Array<Record<string, unknown>>)
      for (const it of (Array.isArray(s.items) ? s.items : []) as Array<Record<string, unknown>>) {
        const name = String(it.name ?? '');
        const prices = Array.isArray(it.prices) ? (it.prices as unknown[]).map((p) => parsePrice(p) ?? NaN) : it.price !== undefined ? [parsePrice(it.price) ?? NaN] : [];
        out.set(String(it.id ?? menuSlug(name)), { name, prices });
      }
    return out;
  };
  const a = flat(before);
  const b = flat(after);
  const diff: MenuDiff = { added: [], removed: [], repriced: [] };
  for (const [id, v] of b) if (!a.has(id)) diff.added.push(v.name);
  for (const [id, v] of a) {
    const n = b.get(id);
    if (!n) diff.removed.push(v.name);
    else if (JSON.stringify(n.prices) !== JSON.stringify(v.prices)) diff.repriced.push({ id, name: v.name, from: v.prices, to: n.prices });
  }
  return diff;
}

/** Merges imported sections into a menu: items keep their ids, marks, photos and translations from the old file; prices and descriptions come from the data. */
export function mergeImport(menu: Record<string, unknown>, imported: MenuImport): Record<string, unknown> {
  const old = new Map<string, Record<string, unknown>>();
  const oldByName = new Map<string, Record<string, unknown>>();
  for (const s of (Array.isArray(menu.sections) ? menu.sections : []) as Array<Record<string, unknown>>)
    for (const it of (Array.isArray(s.items) ? s.items : []) as Array<Record<string, unknown>>) {
      if (typeof it.id === 'string') old.set(it.id, it);
      oldByName.set(String(it.name ?? '').toLowerCase(), it);
    }
  const oldSections = new Map(((Array.isArray(menu.sections) ? menu.sections : []) as Array<Record<string, unknown>>).map((s) => [String(s.id ?? menuSlug(String(s.title ?? ''))), s]));
  const sections = imported.sections.map((s) => {
    const prev = oldSections.get(s.id);
    return {
      ...(prev ?? {}),
      id: s.id,
      title: (prev?.title as string) ?? s.title,
      ...(s.priceHeads ? { priceHeads: s.priceHeads } : {}),
      items: s.items.map((it) => {
        const p = (typeof it.id === 'string' ? old.get(it.id) : undefined) ?? oldByName.get(String(it.name).toLowerCase());
        if (!p) return it;
        const keep: Record<string, unknown> = {};
        for (const k of ['id', 'marks', 'photo', 'image', 'signature', 'new', 'translations', 'kcal']) if (p[k] !== undefined && it[k] === undefined) keep[k] = p[k];
        return { ...keep, ...it };
      }),
    };
  });
  return { ...menu, sections };
}
