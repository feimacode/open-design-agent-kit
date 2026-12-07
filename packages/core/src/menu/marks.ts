// Menu marks (openspec add-menu-format): dietary marks and the 14 allergens
// UK and EU rules name, each with a short printed code and labels per
// language. The menu prints only the marks its file gives; nothing here is
// inferred about a dish. Kept in code beside the renderer (like the photo
// book layouts) so the key and the checks read the same table.
// Free of node: imports: the web menu and preview read it too.

export type MarkKind = 'diet' | 'allergen' | 'other';

export interface MenuMark {
  code: string;
  kind: MarkKind;
  /** The printed badge (letters, never an image, so it prints at any size). */
  badge: string;
  /** Labels by language; `en` is always there. */
  labels: Record<string, string>;
  /** schema.org RestrictedDiet for the web menu, when there is one. */
  schemaDiet?: string;
  /** Words in a dish name or description that suggest this allergen (for a prompt to check, never a claim). */
  hints?: string[];
}

const L = (en: string, es: string, fr: string, de: string, it: string, zh: string): Record<string, string> => ({ en, es, fr, de, it, zh });

export const MENU_MARKS: readonly MenuMark[] = [
  { code: 'v', kind: 'diet', badge: 'V', labels: L('Vegetarian', 'Vegetariano', 'Végétarien', 'Vegetarisch', 'Vegetariano', '素食'), schemaDiet: 'https://schema.org/VegetarianDiet' },
  { code: 'vg', kind: 'diet', badge: 'VG', labels: L('Vegan', 'Vegano', 'Végan', 'Vegan', 'Vegano', '纯素'), schemaDiet: 'https://schema.org/VeganDiet' },
  { code: 'gf', kind: 'diet', badge: 'GF', labels: L('Gluten-free', 'Sin gluten', 'Sans gluten', 'Glutenfrei', 'Senza glutine', '无麸质'), schemaDiet: 'https://schema.org/GlutenFreeDiet' },
  { code: 'df', kind: 'diet', badge: 'DF', labels: L('Dairy-free', 'Sin lácteos', 'Sans lactose', 'Milchfrei', 'Senza latticini', '无乳制品'), schemaDiet: 'https://schema.org/LowLactoseDiet' },
  { code: 'halal', kind: 'diet', badge: 'H', labels: L('Halal', 'Halal', 'Halal', 'Halal', 'Halal', '清真'), schemaDiet: 'https://schema.org/HalalDiet' },
  { code: 'kosher', kind: 'diet', badge: 'K', labels: L('Kosher', 'Kosher', 'Casher', 'Koscher', 'Kosher', '犹太洁食'), schemaDiet: 'https://schema.org/KosherDiet' },
  { code: 'spicy', kind: 'other', badge: '🌶', labels: L('Spicy', 'Picante', 'Épicé', 'Scharf', 'Piccante', '辣') },
  // The 14 allergens (UK Food Information Regulations 2014, EU Regulation 1169/2011 Annex II).
  { code: 'celery', kind: 'allergen', badge: 'Ce', labels: L('Contains celery', 'Contiene apio', 'Contient du céleri', 'Enthält Sellerie', 'Contiene sedano', '含芹菜'), hints: ['celery', 'celeriac'] },
  { code: 'gluten', kind: 'allergen', badge: 'Gl', labels: L('Contains gluten', 'Contiene gluten', 'Contient du gluten', 'Enthält Gluten', 'Contiene glutine', '含麸质'), hints: ['bread', 'pasta', 'flour', 'wheat', 'barley', 'rye', 'crouton', 'brioche', 'focaccia', 'pizza', 'noodle', 'spaghetti', 'gnocchi'] },
  { code: 'crustaceans', kind: 'allergen', badge: 'Cr', labels: L('Contains crustaceans', 'Contiene crustáceos', 'Contient des crustacés', 'Enthält Krebstiere', 'Contiene crostacei', '含甲壳类'), hints: ['prawn', 'shrimp', 'crab', 'lobster', 'crayfish', 'langoustine', 'scampi'] },
  { code: 'eggs', kind: 'allergen', badge: 'E', labels: L('Contains eggs', 'Contiene huevo', 'Contient des œufs', 'Enthält Eier', 'Contiene uova', '含蛋'), hints: ['egg', 'aioli', 'mayonnaise', 'mayo', 'meringue', 'carbonara', 'custard'] },
  { code: 'fish', kind: 'allergen', badge: 'Fi', labels: L('Contains fish', 'Contiene pescado', 'Contient du poisson', 'Enthält Fisch', 'Contiene pesce', '含鱼'), hints: ['fish', 'salmon', 'tuna', 'anchov', 'cod', 'sardine', 'mackerel', 'snapper', 'barramundi', 'bream', 'trout'] },
  { code: 'lupin', kind: 'allergen', badge: 'Lu', labels: L('Contains lupin', 'Contiene altramuz', 'Contient du lupin', 'Enthält Lupinen', 'Contiene lupini', '含羽扇豆'), hints: ['lupin'] },
  { code: 'milk', kind: 'allergen', badge: 'Mi', labels: L('Contains milk', 'Contiene leche', 'Contient du lait', 'Enthält Milch', 'Contiene latte', '含乳'), hints: ['cheese', 'cream', 'butter', 'milk', 'burrata', 'mozzarella', 'parmesan', 'ricotta', 'yoghurt', 'yogurt', 'feta', 'gelato', 'panna cotta'] },
  { code: 'molluscs', kind: 'allergen', badge: 'Mo', labels: L('Contains molluscs', 'Contiene moluscos', 'Contient des mollusques', 'Enthält Weichtiere', 'Contiene molluschi', '含软体动物'), hints: ['mussel', 'clam', 'oyster', 'squid', 'calamari', 'octopus', 'scallop', 'vongole'] },
  { code: 'mustard', kind: 'allergen', badge: 'Mu', labels: L('Contains mustard', 'Contiene mostaza', 'Contient de la moutarde', 'Enthält Senf', 'Contiene senape', '含芥末'), hints: ['mustard', 'dijon'] },
  { code: 'nuts', kind: 'allergen', badge: 'N', labels: L('Contains tree nuts', 'Contiene frutos de cáscara', 'Contient des fruits à coque', 'Enthält Schalenfrüchte', 'Contiene frutta a guscio', '含坚果'), hints: ['almond', 'walnut', 'hazelnut', 'pistachio', 'cashew', 'pecan', 'macadamia', 'pesto', 'praline', 'nut'] },
  { code: 'peanuts', kind: 'allergen', badge: 'P', labels: L('Contains peanuts', 'Contiene cacahuetes', 'Contient des arachides', 'Enthält Erdnüsse', 'Contiene arachidi', '含花生'), hints: ['peanut', 'satay', 'groundnut'] },
  { code: 'sesame', kind: 'allergen', badge: 'Se', labels: L('Contains sesame', 'Contiene sésamo', 'Contient du sésame', 'Enthält Sesam', 'Contiene sesamo', '含芝麻'), hints: ['sesame', 'tahini', 'hummus', 'halva'] },
  { code: 'soya', kind: 'allergen', badge: 'So', labels: L('Contains soya', 'Contiene soja', 'Contient du soja', 'Enthält Soja', 'Contiene soia', '含大豆'), hints: ['soy', 'soya', 'tofu', 'miso', 'edamame', 'tempeh'] },
  { code: 'sulphites', kind: 'allergen', badge: 'Su', labels: L('Contains sulphites', 'Contiene sulfitos', 'Contient des sulfites', 'Enthält Sulfite', 'Contiene solfiti', '含亚硫酸盐'), hints: ['wine', 'vinegar'] },
];

const BY_CODE = new Map(MENU_MARKS.map((m) => [m.code, m]));
/** Common spellings people use in spreadsheets, mapped to codes. */
const ALIASES: Record<string, string> = {
  vegetarian: 'v', veg: 'v', vegan: 'vg', 'gluten-free': 'gf', 'gluten free': 'gf', glutenfree: 'gf', 'dairy-free': 'df', 'dairy free': 'df',
  nut: 'nuts', 'tree nuts': 'nuts', 'tree nut': 'nuts', peanut: 'peanuts', egg: 'eggs', shellfish: 'crustaceans', crustacean: 'crustaceans', mollusc: 'molluscs', mollusk: 'molluscs', molluscs: 'molluscs',
  dairy: 'milk', lactose: 'milk', soy: 'soya', sulfites: 'sulphites', sulphite: 'sulphites', sulfite: 'sulphites', hot: 'spicy', chilli: 'spicy', chili: 'spicy',
};

export function getMark(code: string): MenuMark | undefined {
  return BY_CODE.get(code);
}

/** A mark code from a code, an alias or a label ("Vegan", "GF", "contains peanuts"), or undefined. */
export function resolveMark(value: string): string | undefined {
  const v = value.trim().toLowerCase().replace(/^contains\s+/, '');
  if (!v) return undefined;
  if (BY_CODE.has(v)) return v;
  if (ALIASES[v]) return ALIASES[v];
  for (const m of MENU_MARKS) if (m.badge.toLowerCase() === v || Object.values(m.labels).some((l) => l.toLowerCase() === v)) return m.code;
  return undefined;
}

export function markLabel(code: string, lang = 'en'): string {
  const m = BY_CODE.get(code);
  return m ? m.labels[lang] ?? m.labels.en : code;
}

/** Allergen codes a dish's words suggest and its marks don't list (a prompt to check, never a claim). */
export function suggestedAllergens(text: string, marks: readonly string[]): string[] {
  const words = ` ${text.toLowerCase()} `;
  const out: string[] = [];
  for (const m of MENU_MARKS) {
    if (m.kind !== 'allergen' || !m.hints || marks.includes(m.code)) continue;
    // A vegan or dairy-free mark already answers the milk question.
    if (m.code === 'milk' && (marks.includes('vg') || marks.includes('df'))) continue;
    if (m.hints.some((h) => new RegExp(`[^a-z]${h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(words))) out.push(m.code);
  }
  return out;
}
