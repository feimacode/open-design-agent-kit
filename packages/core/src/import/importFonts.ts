// Fonts for imported designs (openspec add-canva-design-import, shared with
// add-design-file-import): a typeface name split into family and weight, the
// Google Fonts families the kit links to, and stand-ins for families it can't
// (Canva-licensed, commercial or system fonts named by a PPTX or PDF).

// ── Fonts ────────────────────────────────────────────────────────────────

/** Weight and style words a PPTX typeface name can carry ("Aileron Bold"). */
const WEIGHT_WORDS: Array<[RegExp, number]> = [
  [/\b(thin|hairline)\b/i, 100],
  [/\b(extra[- ]?light|ultra[- ]?light)\b/i, 200],
  [/\blight\b/i, 300],
  [/\b(regular|book|normal|roman)\b/i, 400],
  [/\bmedium\b/i, 500],
  [/\b(semi[- ]?bold|demi[- ]?bold)\b/i, 600],
  [/\b(extra[- ]?bold|ultra[- ]?bold)\b/i, 800],
  [/\b(black|heavy)\b/i, 900],
  [/\bbold\b/i, 700],
];

/** A typeface name split into family and weight: "Aileron Bold" → Aileron, 700. */
export function splitTypeface(name: string): { family: string; weight?: number; italic: boolean } {
  let rest = name.trim();
  let weight: number | undefined;
  for (const [re, w] of WEIGHT_WORDS) {
    if (re.test(rest)) {
      weight ??= w;
      rest = rest.replace(re, ' ');
    }
  }
  const italic = /\b(italic|oblique)\b/i.test(rest);
  rest = rest.replace(/\b(italic|oblique)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  return { family: rest || name.trim(), weight, italic };
}

/**
 * Families served by Google Fonts that Canva designs use often (checked against
 * fonts.google.com, December 2026). A family not listed here is treated as not
 * on Google Fonts and gets a listed stand-in, so a miss costs a substitution
 * note, never a broken link.
 */
export const GOOGLE_FONT_FAMILIES: ReadonlySet<string> = new Set(
  [
    'Abril Fatface', 'Alegreya', 'Alfa Slab One', 'Amatic SC', 'Anton', 'Archivo', 'Archivo Black', 'Archivo Narrow', 'Arimo', 'Arvo', 'Asap', 'Barlow',
    'Barlow Condensed', 'Bebas Neue', 'Big Shoulders Display', 'Bitter', 'Bodoni Moda', 'Bungee', 'Cabin', 'Caveat', 'Cinzel', 'Comfortaa', 'Cormorant',
    'Cormorant Garamond', 'Crimson Text', 'DM Sans', 'DM Serif Display', 'Dancing Script', 'EB Garamond', 'Exo 2', 'Fira Sans', 'Fjalla One', 'Fraunces',
    'Gloria Hallelujah', 'Great Vibes', 'Heebo', 'IBM Plex Sans', 'IBM Plex Serif', 'IBM Plex Mono', 'Inconsolata', 'Inter', 'Josefin Sans', 'Kanit', 'Karla',
    'Lato', 'League Gothic', 'League Spartan', 'Libre Baskerville', 'Libre Franklin', 'Lilita One', 'Lobster', 'Lora', 'Manrope', 'Merriweather',
    'Montserrat', 'Mulish', 'Noto Sans', 'Noto Serif', 'Nunito', 'Nunito Sans', 'Open Sans', 'Oswald', 'Outfit', 'Pacifico', 'Permanent Marker',
    'Playfair Display', 'Plus Jakarta Sans', 'Poppins', 'Prata', 'PT Sans', 'PT Serif', 'Quicksand', 'Raleway', 'Roboto', 'Roboto Condensed', 'Roboto Mono',
    'Roboto Slab', 'Rubik', 'Sacramento', 'Satisfy', 'Shadows Into Light', 'Sora', 'Source Sans 3', 'Source Serif 4', 'Space Grotesk', 'Space Mono',
    'Spectral', 'Syne', 'Tenor Sans', 'Titillium Web', 'Ubuntu', 'Work Sans', 'Yeseva One', 'Zilla Slab',
  ].map((f) => f.toLowerCase()),
);

/** Stand-ins for families Canva offers that Google Fonts doesn't (Canva-licensed or commercial). */
const KNOWN_STAND_INS: Record<string, string> = {
  'canva sans': 'Inter',
  'canva student font': 'Patrick Hand',
  'extenda': 'Big Shoulders Display',
  'aileron': 'Inter',
  'glacial indifference': 'Questrial',
  'league spartan': 'League Spartan',
  'horizon': 'Michroma',
  'now': 'Montserrat',
  'more sugar': 'Fredoka',
  'brittany signature': 'Great Vibes',
  'the seasons': 'Playfair Display',
  'garet': 'Poppins',
  'agrandir': 'Syne',
  'codec pro': 'Manrope',
  'tt norms': 'Manrope',
  'tt commons': 'Plus Jakarta Sans',
  'helvetica': 'Inter',
  'helvetica neue': 'Inter',
  'arial': 'Arimo',
  'futura': 'Jost',
  'avenir': 'Nunito Sans',
  'gotham': 'Montserrat',
  'proxima nova': 'Montserrat',
  'garamond': 'EB Garamond',
  'didot': 'Bodoni Moda',
  'bodoni': 'Bodoni Moda',
  // Office and system fonts a PowerPoint or PDF names: metric-compatible families where Google has one.
  'calibri': 'Carlito',
  'cambria': 'Caladea',
  'times new roman': 'Tinos',
  'times': 'Tinos',
  'courier new': 'Cousine',
  'courier': 'Cousine',
  'georgia': 'Gelasio',
  'segoe ui': 'Noto Sans',
  'aptos': 'Inter',
  'verdana': 'PT Sans',
  'tahoma': 'PT Sans',
  'trebuchet ms': 'Fira Sans',
  'century gothic': 'Questrial',
  'gill sans': 'Lato',
  'myriad pro': 'PT Sans',
  'minion pro': 'Crimson Text',
  'liberation sans': 'Arimo',
  'liberation serif': 'Tinos',
  'liberation mono': 'Cousine',
  'dejavu sans': 'Noto Sans',
  'dejavu serif': 'Noto Serif',
};

export interface FontChoice {
  /** The family the design uses in CSS. */
  family: string;
  /** The family Canva's PPTX named, when it differs. */
  original?: string;
  google: boolean;
  generic: 'sans-serif' | 'serif' | 'monospace' | 'cursive';
}

const genericOf = (name: string): FontChoice['generic'] =>
  /mono|code|courier/i.test(name) ? 'monospace' : /script|hand|signature|brush|vibes|marker|caveat|pacifico/i.test(name) ? 'cursive' : /serif|garamond|baskerville|bodoni|didot|times|playfair|lora|merriweather|prata|cormorant|spectral|fraunces|seasons|cambria|caladea|georgia|gelasio|tinos|minion|crimson/i.test(name) && !/sans/i.test(name) ? 'serif' : 'sans-serif';

/**
 * Google Fonts links, one pair per family: the full weight range (variable
 * families) and the plain family (static ones, where a range request fails).
 * A failing link is ignored by the browser, so one family can't break another.
 */
export function googleFontLinks(families: Iterable<string>): string {
  const list = [...new Set(families)].sort();
  if (!list.length) return '';
  const fam = (f: string) => encodeURIComponent(f).replace(/%20/g, '+');
  return [
    '<link rel="preconnect" href="https://fonts.googleapis.com">',
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
    ...list.flatMap((f) => [
      `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${fam(f)}:ital,wght@0,100..900;1,100..900&amp;display=swap">`,
      `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${fam(f)}&amp;display=swap">`,
    ]),
  ].join('\n') + '\n';
}

/** A family as the design uses it: Google Fonts when served there, else a listed stand-in. */
export function chooseFont(family: string): FontChoice {
  const key = family.trim().toLowerCase();
  if (GOOGLE_FONT_FAMILIES.has(key)) return { family: family.trim(), google: true, generic: genericOf(family) };
  const stem = Object.keys(KNOWN_STAND_INS).find((k) => key === k || key.startsWith(`${k} `));
  const generic = genericOf(family);
  const standIn =
    stem !== undefined
      ? KNOWN_STAND_INS[stem]!
      : /condensed|compressed|narrow|deca|gothic/i.test(family)
        ? 'Big Shoulders Display'
        : generic === 'serif'
          ? 'Playfair Display'
          : generic === 'cursive'
            ? 'Caveat'
            : generic === 'monospace'
              ? 'IBM Plex Mono'
              : 'Inter';
  return { family: standIn, original: family.trim(), google: true, generic: genericOf(standIn) === 'sans-serif' ? generic : genericOf(standIn) };
}

