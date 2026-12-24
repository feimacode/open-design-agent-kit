// Converts VoltAgent/awesome-design-md DESIGN.md files (Google's DESIGN.md
// spec, MIT) into proposals for the kit's bundled brand systems, and reviewed
// decisions into refresh files and new packages (openspec
// refresh-brands-from-awesome-design-md, add-awesome-design-md-brands).
// Pure functions; scripts/import-awesome-design-md.ts does the I/O.

import { readDesignMdSpec, designMdBody, type DesignMdComponentRecipe, type DesignMdProblem } from './designMdSpec';
import { isSafeCssValue, resolveDesignSystemTokens, resolveTokenValue } from './designSystemTokens';
import { toLch } from './colourPairs';
import { TOKEN_SCHEMA } from '../vendored/designTokenSchema';

/** Fields a person decides per brand. */
export const REFRESH_FIELDS = ['accent', 'accentInk', 'background', 'text', 'fontBody', 'fontDisplay', 'radius', 'components'] as const;
export type RefreshField = (typeof REFRESH_FIELDS)[number];

/** Contract tokens each field writes. */
const FIELD_TOKENS: Record<Exclude<RefreshField, 'components'>, readonly string[]> = {
  accent: ['--accent'],
  accentInk: ['--accent-ink'],
  background: ['--bg', '--surface'],
  text: ['--fg', '--muted'],
  fontBody: ['--font-body'],
  fontDisplay: ['--font-display'],
  radius: ['--radius-sm', '--radius-md', '--radius-lg', '--radius-pill'],
};

/** Brand names awesome-design-md misspells on purpose since 17 May 2026, and the real name. */
const MISSPELT_NAMES: Record<string, string> = {
  Stripi: 'Stripe',
  Sentri: 'Sentry',
  Shopifi: 'Shopify',
  Slacc: 'Slack',
  Supabaze: 'Supabase',
  Superhumon: 'Superhuman',
};

/** OKLCH chroma under which a colour counts as ink (near-neutral), and the least a brand colour has. */
const INK_CHROMA = 0.03;
const BRAND_CHROMA = 0.1;

export type Suggestion = 'ours' | 'theirs' | 'same' | 'check';

export interface FieldProposal {
  field: RefreshField;
  ours?: string;
  theirs?: string;
  suggestion: Suggestion;
  why: string;
}

export interface BrandProposal {
  folder: string;
  id: string;
  status: 'refresh' | 'import';
  /** The brand's real name (misspellings undone). */
  name: string;
  readable: boolean;
  problems: DesignMdProblem[];
  flags: string[];
  /** Their values as contract tokens (the converted file). */
  tokens: Record<string, string>;
  components: DesignMdComponentRecipe[];
  fields: FieldProposal[];
  description?: string;
}

/** A person's decision for one field: ours, theirs or a literal value. */
export interface FieldDecision {
  use: string;
  reason?: string;
}
export type BrandDecisions = Partial<Record<RefreshField | 'prose', FieldDecision>>;

/** awesome-design-md's `name` without its "Analysis" / "-design-analysis" / "Inspired" suffixes, misspellings undone. */
export function brandName(raw: string | undefined, fallback: string): string {
  let n = (raw ?? '').trim();
  n = n.replace(/[-\s]*(?:Inspired)?[-\s]*design[-\s]*analysis$/i, '').replace(/[-\s]+(?:Inspired|Analysis)$/i, '').replace(/[-\s]+(?:Inspired|Analysis)$/i, '').trim();
  n = n.replace(/-/g, ' ').trim();
  for (const [wrong, right] of Object.entries(MISSPELT_NAMES)) n = n.replace(new RegExp(`\\b${wrong}\\b`, 'g'), right);
  return n || fallback;
}

/** Their prose with the misspelt brand names put right. */
export function restoreBrandNames(text: string): string {
  let out = text;
  for (const [wrong, right] of Object.entries(MISSPELT_NAMES)) out = out.replace(new RegExp(`\\b${wrong}(?=\\b|['’])`, 'g'), right);
  return out;
}

function chroma(colour: string | undefined): number | undefined {
  if (!colour) return undefined;
  try {
    return toLch(colour)[1];
  } catch {
    return undefined;
  }
}

function lightness(colour: string | undefined): number | undefined {
  if (!colour) return undefined;
  try {
    return toLch(colour)[0];
  } catch {
    return undefined;
  }
}

function first(stack: string | undefined): string | undefined {
  return stack?.split(',')[0]?.trim().replace(/^["']|["']$/g, '').toLowerCase();
}

const GENERIC = /^(system-ui|-apple-system|sans-serif|serif|monospace|ui-sans-serif|blinkmacsystemfont|inter|helvetica|arial)$/i;

/**
 * Converts one awesome-design-md DESIGN.md into a proposal: their values as
 * contract tokens, compared field by field with ours when the brand is already
 * bundled, with a suggestion for each field.
 */
export function proposeBrand(input: {
  folder: string;
  id: string;
  status: 'refresh' | 'import';
  designMd: string;
  /** Our resolved tokens, for a brand we already ship. */
  ours?: ReadonlyMap<string, string>;
  name?: string;
}): BrandProposal {
  const spec = readDesignMdSpec(input.designMd);
  const readable = spec.isSpec && !spec.problems.some((p) => p.code === 'design-md-yaml-invalid');
  const proposal: BrandProposal = {
    folder: input.folder,
    id: input.id,
    status: input.status,
    name: input.name ?? brandName(spec.name, input.folder),
    readable,
    problems: spec.problems,
    flags: [],
    tokens: {},
    components: readable ? spec.components : [],
    fields: [],
    description: spec.description ? restoreBrandNames(spec.description) : undefined,
  };
  if (!readable) {
    proposal.flags.push(spec.isSpec ? 'unreadable' : 'not-spec-format');
    return proposal;
  }
  const resolved = resolveDesignSystemTokens({ designMd: input.designMd });
  const theirs = (n: string) => (spec.tokens.has(n) ? resolveTokenValue(resolved.tokens, n) : undefined);
  for (const name of [...TOKEN_SCHEMA.map((t) => t.name), '--accent-ink']) {
    const v = theirs(name);
    if (v !== undefined) proposal.tokens[name] = v;
  }

  // Their `primary` is often the filled-button ink; the brand colour is then another saturated colour.
  const primary = proposal.tokens['--accent'];
  const palette = [...spec.tokens].filter(([k]) => k.startsWith('--color-')).map(([, v]) => v);
  const brandColour = palette
    .map((v) => ({ v, c: chroma(v) ?? 0 }))
    .filter((x) => x.c >= BRAND_CHROMA)
    .sort((a, b) => b.c - a.c)[0]?.v;
  const primaryIsInk = (chroma(primary) ?? 1) < INK_CHROMA && !!brandColour;
  if (primaryIsInk) {
    proposal.flags.push('primary-is-ink');
    proposal.tokens['--accent-ink'] = primary!;
    delete proposal.tokens['--accent'];
    if (!input.ours) proposal.tokens['--accent'] = brandColour!;
  }

  const ours = input.ours;
  const o = (n: string) => (ours ? resolveTokenValue(ours as Map<string, string>, n) : undefined);
  const field = (f: FieldProposal) => proposal.fields.push(f);
  const sameColour = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

  // Accent.
  if (primaryIsInk) {
    field({ field: 'accent', ours: o('--accent'), theirs: ours ? undefined : brandColour, suggestion: ours ? 'ours' : 'theirs', why: ours ? 'their primary is the button ink; keep our brand accent' : 'their primary is the button ink; their most saturated colour is the accent' });
    field({ field: 'accentInk', ours: o('--accent-ink'), theirs: primary, suggestion: 'theirs', why: 'filled primary buttons are ink on their site' });
  } else if (primary) {
    const s: Suggestion = sameColour(primary, o('--accent')) ? 'same' : ours ? 'check' : 'theirs';
    field({ field: 'accent', ours: o('--accent'), theirs: primary, suggestion: s, why: s === 'check' ? 'a different brand colour; check the live site' : s === 'same' ? 'unchanged' : 'from their file' });
  }

  // Background and text: a light/dark flip is a big change, so it's always checked.
  for (const [f, token] of [
    ['background', '--bg'],
    ['text', '--fg'],
  ] as const) {
    const t = proposal.tokens[token];
    if (!t) continue;
    const flip = ours && Math.abs((lightness(t) ?? 0) - (lightness(o(token)) ?? 0)) > 0.5;
    const s: Suggestion = !ours ? 'theirs' : sameColour(t, o(token)) ? 'same' : flip ? 'check' : 'theirs';
    field({ field: f, ours: o(token), theirs: t, suggestion: s, why: s === 'check' ? 'light and dark are swapped; check the first screen of the live site' : s === 'same' ? 'unchanged' : 'from their file' });
  }

  // Fonts: theirs when they name a real family.
  for (const [f, token] of [
    ['fontBody', '--font-body'],
    ['fontDisplay', '--font-display'],
  ] as const) {
    const t = proposal.tokens[token];
    if (!t) continue;
    const named = !GENERIC.test(first(t) ?? '');
    const s: Suggestion = first(t) === first(o(token)) ? 'same' : named ? 'theirs' : 'ours';
    field({ field: f, ours: o(token), theirs: t, suggestion: ours ? s : 'theirs', why: s === 'theirs' ? 'they name the family' : s === 'same' ? 'unchanged' : 'theirs is a generic stack' });
  }

  // Radius.
  if (proposal.tokens['--radius-md']) {
    const t = proposal.tokens['--radius-md'];
    field({ field: 'radius', ours: o('--radius-md'), theirs: t, suggestion: t === o('--radius-md') ? 'same' : 'theirs', why: 'their radius scale' });
  }

  // Components: new information either way.
  if (proposal.components.length) {
    field({ field: 'components', theirs: `${proposal.components.length} recipes`, suggestion: 'theirs', why: 'button, card and input recipes we don\'t have' });
  }
  return proposal;
}

/** The suggestions as decisions, leaving out fields to check by hand and those that are the same. */
export function suggestedDecisions(p: BrandProposal): BrandDecisions {
  const out: BrandDecisions = {};
  for (const f of p.fields) {
    if (f.suggestion === 'ours' || f.suggestion === 'theirs') out[f.field] = { use: f.suggestion, reason: `suggested: ${f.why}` };
  }
  return out;
}

export interface RefreshFile {
  source: 'awesome-design-md';
  commit: string;
  tokens: Record<string, string>;
  components: DesignMdComponentRecipe[];
}

/** The refresh.json a brand's decisions produce, or undefined when they change nothing. Throws on a decision it can't apply. */
export function refreshFileFor(p: BrandProposal, decisions: BrandDecisions, commit: string): RefreshFile | undefined {
  const tokens: Record<string, string> = {};
  let components: DesignMdComponentRecipe[] = [];
  for (const [field, d] of Object.entries(decisions) as Array<[RefreshField | 'prose', FieldDecision]>) {
    if (!d || d.use === 'ours') continue;
    if (field === 'prose') {
      if (p.status === 'refresh' && d.use === 'theirs') throw new Error(`${p.id}: prose "theirs" for a bundled brand isn't supported yet; keep "ours".`);
      continue;
    }
    if (field === 'components') {
      if (d.use !== 'theirs') throw new Error(`${p.id}: components takes "ours" or "theirs", not ${JSON.stringify(d.use)}.`);
      components = p.components;
      continue;
    }
    const names = FIELD_TOKENS[field];
    if (!names) throw new Error(`${p.id}: unknown field ${field}.`);
    if (d.use === 'theirs') {
      for (const name of names) if (p.tokens[name] !== undefined) tokens[name] = p.tokens[name];
    } else {
      // A literal value sets the field's main token only.
      if (!isSafeCssValue(d.use)) throw new Error(`${p.id}: ${field} value ${JSON.stringify(d.use)} isn't a CSS value the kit can use.`);
      tokens[names[0]] = d.use;
    }
  }
  if (Object.keys(tokens).length === 0 && components.length === 0) return undefined;
  return { source: 'awesome-design-md', commit, tokens, components };
}

/** A new kit package (DESIGN.md, tokens.css, manifest.json) for an imported brand, from its proposal and decisions. */
export function importedPackage(input: {
  proposal: BrandProposal;
  designMd: string;
  decisions: BrandDecisions;
  category: string;
  repo: string;
  commit: string;
}): Record<'DESIGN.md' | 'tokens.css' | 'manifest.json', string> {
  const { proposal: p } = input;
  if (!p.readable) throw new Error(`${p.id}: their file can't be read, so it can't be imported.`);
  const resolved = resolveDesignSystemTokens({ designMd: input.designMd });
  const tokens = new Map<string, string>();
  for (const spec of TOKEN_SCHEMA) {
    const v = resolveTokenValue(resolved.tokens, spec.name);
    if (v !== undefined && !/var\(/.test(v)) tokens.set(spec.name, v);
  }
  for (const [name, value] of Object.entries(p.tokens)) tokens.set(name, value);
  // Literal decisions win over their values.
  for (const [field, d] of Object.entries(input.decisions) as Array<[RefreshField | 'prose', FieldDecision]>) {
    if (!d || field === 'prose' || field === 'components' || d.use === 'theirs' || d.use === 'ours') continue;
    const names = FIELD_TOKENS[field as Exclude<RefreshField, 'components'>];
    if (names?.[0]) tokens.set(names[0], d.use);
  }
  const declarations = [...tokens].map(([k, v]) => `  ${k}: ${v};`).join('\n');
  const tokensCss = `/* ${p.name}, converted from ${input.repo} (${p.folder}, commit ${input.commit.slice(0, 7)}, MIT) by Feima Design. */\n:root {\n${declarations}\n}\n`;
  const description = p.description?.replace(/\s+/g, ' ').trim() || `${p.name}'s product design language.`;
  const summary = description.split(/(?<=\.)\s/)[0];
  const prose = restoreBrandNames(designMdBody(input.designMd)).replace(/^#\s+.*\n+/, '').trim();
  const designMd = `# Design System Inspired by ${p.name}\n\n> Category: ${input.category}\n> ${summary}\n\n<!-- Converted from ${input.repo} (design-md/${p.folder}/DESIGN.md, commit ${input.commit.slice(0, 7)}), MIT licence, by scripts/import-awesome-design-md.ts. -->\n\n${prose}\n`;
  const manifest = {
    schemaVersion: 'od-design-system-project/v1',
    id: p.id,
    name: p.name,
    category: input.category,
    description,
    source: { type: 'inspired', origin: `Converted from VoltAgent/awesome-design-md (MIT), commit ${input.commit}`, url: `${input.repo}/tree/${input.commit}/design-md/${p.folder}` },
    files: { design: 'DESIGN.md', tokens: 'tokens.css' },
    craft: { applies: [], suggested: ['color', 'accessibility-baseline'], exemptions: [] },
  };
  return { 'DESIGN.md': designMd, 'tokens.css': tokensCss, 'manifest.json': `${JSON.stringify(manifest, null, 2)}\n` };
}

/** The review table for a person: one section per brand, a row per field. */
export function reviewTable(proposals: readonly BrandProposal[], commit: string, decided: Record<string, BrandDecisions>): string {
  const cell = (v?: string) => (v ? `\`${v.replace(/\|/g, '\\|').slice(0, 60)}\`` : '');
  const out = [
    '# Design system refresh from awesome-design-md',
    '',
    `Generated by \`npx tsx scripts/import-awesome-design-md.ts\` from VoltAgent/awesome-design-md at \`${commit.slice(0, 7)}\`. Not shipped.`,
    '',
    'Decide in `packages/content/local/design-system-refresh.json` (`ours`, `theirs` or a literal value per field), or accept the suggestions with `--accept <id,…|all>`, then run `--apply`. Rows marked **check** need a look at the live site.',
    '',
  ];
  const bySection = (status: 'refresh' | 'import') => proposals.filter((p) => p.status === status);
  for (const [title, list] of [
    ['Bundled brands', bySection('refresh')],
    ['New brands', bySection('import')],
  ] as const) {
    out.push(`## ${title} (${list.length})`, '');
    for (const p of list) {
      const d = decided[p.id];
      out.push(`### ${p.name} (\`${p.id}\`)${d ? ' — decided' : ''}`, '');
      if (!p.readable) {
        out.push(`Not converted: ${p.flags.join(', ')}${p.problems[0] ? ` (${p.problems[0].message})` : ''}.`, '');
        continue;
      }
      if (p.flags.length) out.push(`Flags: ${p.flags.join(', ')}.`, '');
      out.push('| Field | Ours | Theirs | Suggestion | Why |', '|---|---|---|---|---|');
      for (const f of p.fields) out.push(`| ${f.field} | ${cell(f.ours)} | ${cell(f.theirs)} | ${f.suggestion === 'check' ? '**check**' : f.suggestion} | ${f.why} |`);
      out.push('');
    }
  }
  return out.join('\n');
}
