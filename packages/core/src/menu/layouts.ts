// Menu layouts as data (openspec add-menu-format): a layout names how many
// columns a panel's body has, where prices sit and whether items show photos.
// The fitting engine reads these; nothing here draws.

export type PricePlacement = 'leaders' | 'right' | 'inline';

export interface MenuLayout {
  id: string;
  label: string;
  /** Columns in a flow panel at least `wideMm` wide; narrower panels get one. */
  columns: number;
  /** Panels narrower than this (mm, print) get a single column. */
  wideMm: number;
  pricePlacement: PricePlacement;
  /** Items with a photo show it beside (row) or above (grid) the name. */
  photo?: 'row' | 'grid';
  /** Signature items get a boxed feature. */
  featured?: boolean;
  /** Drinks: price heads (glass, bottle) as columns. */
  priceColumns?: boolean;
  use: string;
}

export const MENU_LAYOUTS: readonly MenuLayout[] = [
  { id: 'single-column', label: 'Single column', columns: 1, wideMm: 0, pricePlacement: 'leaders', use: 'Short menus, narrow panels, inserts and table tents.' },
  { id: 'two-column', label: 'Two columns', columns: 2, wideMm: 150, pricePlacement: 'right', use: 'The everyday menu on an A4 or Letter page.' },
  { id: 'three-column', label: 'Three columns', columns: 3, wideMm: 260, pricePlacement: 'right', use: 'Long menus on A3 or tabloid sheets and landscape boards.' },
  { id: 'photo-grid', label: 'Photo grid', columns: 2, wideMm: 150, pricePlacement: 'inline', photo: 'grid', use: 'Cafés and counters where the food sells itself; boards.' },
  { id: 'featured', label: 'Featured dishes', columns: 2, wideMm: 150, pricePlacement: 'right', photo: 'row', featured: true, use: 'A few signature dishes boxed, the rest listed.' },
  { id: 'drinks', label: 'Drinks list', columns: 1, wideMm: 0, pricePlacement: 'right', priceColumns: true, use: 'Wine and drinks with glass and bottle prices in columns.' },
];

export const MENU_LAYOUT_IDS: readonly string[] = MENU_LAYOUTS.map((l) => l.id);

export function getMenuLayout(id: string | undefined): MenuLayout | undefined {
  return id === undefined ? undefined : MENU_LAYOUTS.find((l) => l.id === id);
}

/** Columns a layout gets in a panel this wide (mm for print; boards pass px / 4). */
export function columnsFor(layout: MenuLayout, panelMm: number): number {
  if (layout.columns <= 1 || panelMm < layout.wideMm) return layout.columns > 2 && panelMm >= 150 ? 2 : 1;
  return layout.columns;
}
