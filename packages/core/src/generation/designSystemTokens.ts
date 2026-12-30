// Resolves one design system's tokens into the single token set every
// preview renderer consumes, so built-in and custom design systems differ
// only in where their tokens.css came from, never in how they render.
//
// Per-token precedence (see openspec design-system-preview, "Design System
// Token Resolution"):
//   1. overrideCss — the content overlay's additive tokens.override.css (built-in only)
//   2. tokensCss   — the design system's own tokens.css (upstream's canonical source)
//   3. DESIGN.md spec tokens — YAML front matter / ```yaml blocks in Google's
//                    DESIGN.md format, mapped by name (designMdSpec.ts; openspec
//                    read-design-md-spec). Normative per the spec, so they beat
//                    the prose heuristic but lose to a checked tokens.css.
//   4. DESIGN.md   — heuristic, A1-identity colours + fonts only, and only as a
//                    gap filler: measured against all 152 bundled systems these
//                    heuristics match the curated tokens.css only ~⅓ of the time
//   5. the token contract's A2 fallbacks
//   6. the token contract's B-slot aliases (`var(--sibling)`)
//   7. the derived motion vocabulary (motionVocabulary.ts), for names still unset
//   8. readable colour pairs (colourPairs.ts): -on and -text colours derived
//      where unset, replaced where a declared one fails 4.5:1
//   9. the derived chart colours (chartVocabulary.ts), for names still unset
//
// The other colour scheme (dark for a light system, light for a dark one) is
// the system's own block when it has one, else derived (colourPairs.ts).

import { TOKEN_SCHEMA } from '../vendored/designTokenSchema';
import { renderDesignSystemShowcase } from '../vendored/designSystemShowcase';
import { deriveMotionVocabulary } from './motionVocabulary';
import { deriveChartVocabulary } from './chartVocabulary';
import { designMdBody, readDesignMdSpec, type DesignMdComponentRecipe, type DesignMdProblem } from './designMdSpec';
import { completeOtherSchemeTokens, deriveColourPairs, deriveOtherSchemeTokens, schemeOf, textOn, type ColourScheme } from './colourPairs';

/** The kit's filled primary button colour and its text, outside the vendored contract. */
export const ACCENT_INK = '--accent-ink';
export const ACCENT_INK_ON = '--accent-ink-on';

export interface ResolveDesignSystemTokensInput {
  designMd: string;
  tokensCss?: string;
  overrideCss?: string;
}

export interface ResolvedDesignSystemTokens {
  /** Final `--name → CSS value` map; values may still contain `var(--…)` references (see resolveTokenValue). */
  tokens: Map<string, string>;
  /** True when the design system has no tokens.css and no DESIGN.md spec tokens, so identity tokens were guessed from DESIGN.md prose. */
  approximated: boolean;
  /** Names whose value came from DESIGN.md heuristics. */
  fromDesignMd: string[];
  /** Names whose value came from DESIGN.md spec tokens (YAML front matter or blocks). */
  fromSpec: string[];
  /** What the DESIGN.md spec reader found: whether the file is in the spec format, its component recipes, unmapped colour names and problems. */
  spec: { isSpec: boolean; components: DesignMdComponentRecipe[]; unmapped: string[]; problems: DesignMdProblem[] };
  /** Names whose value came from a contract A2 fallback or B-slot alias. */
  fromDefaults: string[];
  /** Contract names still without a value (A1 tokens have no contract default). */
  missing: string[];
  /** Motion vocabulary names derived from the motion tokens and dials (openspec add-motion-vocabulary). */
  derivedMotion: string[];
  /** Chart colour names derived from the system's colours (openspec add-chart-tokens). */
  derivedChart: string[];
  /** Readable pair names derived because the system has none (openspec add-readable-colour-pairs). */
  derivedPairs: string[];
  /** Declared colours replaced because they failed 4.5:1; the original is kept as `<name>-declared`. */
  adjusted: string[];
  /** The system's own scheme, from its background's lightness. */
  scheme: ColourScheme;
  /** The other scheme: the full token map with that scheme's colours, pairs and chart colours. `derived` is false when the system declares it. */
  otherScheme: { mode: ColourScheme; tokens: Map<string, string>; derived: boolean };
}

const TOKEN_NAME = /^--[a-zA-Z0-9_-]+$/;

/**
 * Whether a CSS value is safe to interpolate into a `<style>` block (and a
 * `style=""` attribute). tokens.css is user-authored for custom systems, so
 * anything that could close the declaration, the rule, or the element is
 * rejected rather than escaped — a token value never legitimately needs it.
 * So is anything that could make the (offline) preview fetch a resource.
 */
export function isSafeCssValue(value: string): boolean {
  if (value.length === 0 || value.length > 500 || /url\(|@import|expression\(/i.test(value)) return false;
  return !/[<>{};"\\]|\/\*|\*\//.test(value.replace(/"[^"<>{};\\]*"/g, ''));
}

/**
 * The declarations of a tokens.css's `scheme` blocks: `@media (prefers-color-scheme: <scheme>)`,
 * `[data-theme="<scheme>"]`, `[data-mode="<scheme>"]`, `[data-color-scheme="<scheme>"]` and
 * `.<scheme>`, later declarations winning. Empty when it has none.
 */
export function parseSchemeTokens(css: string, scheme: ColourScheme): Map<string, string> {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const bodies: string[] = [];
  const media = new RegExp(`@media[^{]*prefers-color-scheme\\s*:\\s*${scheme}[^{]*\\{\\s*[^{}]*\\{([^{}]*)\\}`, 'gi');
  for (const m of text.matchAll(media)) bodies.push(m[1]);
  const block = new RegExp(`(?:^|\\})\\s*([^{}@]*(?:\\.${scheme}\\b|data-(?:mode|theme|color-scheme)\\s*=\\s*["']?${scheme}\\b)[^{}]*)\\{([^{}]*)\\}`, 'gi');
  for (const m of text.matchAll(block)) bodies.push(m[2]);
  const out = new Map<string, string>();
  for (const body of bodies) {
    for (const d of body.matchAll(/(--[a-zA-Z0-9_-]+)\s*:\s*([^;{}]+);?/g)) {
      const value = d[2].trim().replace(/\s+/g, ' ');
      if (TOKEN_NAME.test(d[1]) && isSafeCssValue(value)) out.set(d[1], value);
    }
  }
  return out;
}

/**
 * The declarations of every top-level plain `:root { … }` block, in order,
 * later declarations winning. Declarations nested in other selectors or
 * at-rules (dark-mode `[data-mode="dark"]`, `:root[lang="zh"]`, `@media`)
 * are deliberately ignored: they are variants, not the base token set. A
 * file with no top-level `:root` block falls back to every declaration.
 */
export function parseTokensCss(css: string): Map<string, string> {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rootBodies: string[] = [];
  let depth = 0;
  let selectorStart = 0;
  let bodyStart = -1;
  let selector = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '{') {
      if (depth === 0) {
        selector = text.slice(selectorStart, i).trim();
        bodyStart = i + 1;
      }
      depth++;
    } else if (ch === '}') {
      depth = Math.max(0, depth - 1);
      if (depth === 0) {
        if (selector === ':root' && bodyStart >= 0) rootBodies.push(text.slice(bodyStart, i));
        selectorStart = i + 1;
        bodyStart = -1;
      }
    }
  }
  const source = rootBodies.length > 0 ? rootBodies.join('\n') : text;
  const out = new Map<string, string>();
  for (const match of source.matchAll(/(--[a-zA-Z0-9_-]+)\s*:\s*([^;{}]+);/g)) {
    const value = match[2].trim().replace(/\s+/g, ' ');
    if (TOKEN_NAME.test(match[1]) && isSafeCssValue(value)) out.set(match[1], value);
  }
  return out;
}

// DESIGN.md heuristics: reuse upstream's own tuned palette/font picks
// verbatim by rendering its showcase once and reading back the `:root`
// custom properties it chose, rather than restructuring vendored code to
// export them. Showcase variable → contract token.
const SHOWCASE_TO_CONTRACT: ReadonlyArray<[string, string]> = [
  ['--bg', '--bg'],
  ['--surface', '--surface'],
  ['--fg', '--fg'],
  ['--muted', '--muted'],
  ['--border', '--border'],
  ['--accent', '--accent'],
  ['--display', '--font-display'],
  ['--body', '--font-body'],
  ['--mono', '--font-mono'],
];

function designMdIdentityTokens(designMd: string): Map<string, string> {
  const html = renderDesignSystemShowcase('design-system', designMdBody(designMd));
  const rootBlock = /:root\s*\{([^}]*)\}/.exec(html)?.[1] ?? '';
  const picked = new Map<string, string>();
  for (const match of rootBlock.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) picked.set(match[1], match[2].trim());
  const out = new Map<string, string>();
  for (const [from, to] of SHOWCASE_TO_CONTRACT) {
    const value = picked.get(from);
    if (value && isSafeCssValue(value)) out.set(to, value);
  }
  return out;
}

export function resolveDesignSystemTokens(input: ResolveDesignSystemTokensInput): ResolvedDesignSystemTokens {
  const tokens = new Map<string, string>(input.tokensCss ? parseTokensCss(input.tokensCss) : []);
  if (input.overrideCss) for (const [name, value] of parseTokensCss(input.overrideCss)) tokens.set(name, value);

  // 3. DESIGN.md spec tokens, for names tokens.css and the overrides didn't set.
  const spec = readDesignMdSpec(input.designMd);
  const fromSpec: string[] = [];
  // Front matter the kit generated from this system's own tokens.css is derived from it, not a second source.
  const derivedSpec = spec.generated && input.tokensCss !== undefined;
  for (const [name, value] of derivedSpec ? [] : spec.tokens) {
    if (!tokens.has(name)) {
      tokens.set(name, value);
      fromSpec.push(name);
    }
  }

  const fromDesignMd: string[] = [];
  const identityNames = new Set(TOKEN_SCHEMA.filter((t) => t.layer === 'A1-identity').map((t) => t.name));
  identityNames.add('--font-mono');
  if ([...identityNames].some((name) => !tokens.has(name))) {
    for (const [name, value] of designMdIdentityTokens(input.designMd)) {
      if (identityNames.has(name) && !tokens.has(name)) {
        tokens.set(name, value);
        fromDesignMd.push(name);
      }
    }
  }

  const fromDefaults: string[] = [];
  for (const spec of TOKEN_SCHEMA) {
    if (spec.layer === 'A2' && spec.fallback && !tokens.has(spec.name)) {
      tokens.set(spec.name, spec.fallback);
      fromDefaults.push(spec.name);
    }
  }
  for (const spec of TOKEN_SCHEMA) {
    if (spec.layer === 'B-slot' && spec.aliasTo && !tokens.has(spec.name)) {
      tokens.set(spec.name, spec.aliasTo);
      fromDefaults.push(spec.name);
    }
  }

  // The kit's filled-button slot (openspec refresh-brands-from-awesome-design-md): many brands fill their
  // primary button with near-black ink and keep the brand colour for links and highlights. Unset, it is
  // the accent, so every system without a decision renders as before.
  if (!tokens.has(ACCENT_INK)) {
    tokens.set(ACCENT_INK, 'var(--accent)');
    fromDefaults.push(ACCENT_INK);
  }
  if (!tokens.has(ACCENT_INK_ON)) {
    const ink = resolveTokenValue(tokens, ACCENT_INK);
    const inkIsAccent = tokens.get(ACCENT_INK) === 'var(--accent)' || ink === resolveTokenValue(tokens, '--accent');
    tokens.set(ACCENT_INK_ON, inkIsAccent || !ink ? 'var(--accent-on)' : textOn(ink));
    fromDefaults.push(ACCENT_INK_ON);
  }

  // 7. the derived motion vocabulary, after the A2 fallbacks so it derives from the final motion tokens.
  const derivedMotion: string[] = [];
  for (const [name, value] of deriveMotionVocabulary(tokens)) {
    tokens.set(name, value);
    derivedMotion.push(name);
  }

  // 8. readable colour pairs, from the final fills and backgrounds; only the system's own names count as declared.
  const declared = new Set<string>([...(input.tokensCss ? parseTokensCss(input.tokensCss).keys() : []), ...(input.overrideCss ? parseTokensCss(input.overrideCss).keys() : []), ...fromSpec, ...fromDesignMd]);
  const pairs = deriveColourPairs(tokens, declared);
  for (const [name, value] of pairs.values) tokens.set(name, value);

  // 9. chart colours, last, so they derive from the final accent, background and status colours.
  const derivedChart: string[] = [];
  for (const [name, value] of deriveChartVocabulary(tokens)) {
    tokens.set(name, value);
    derivedChart.push(name);
  }

  // The other scheme: the system's own block when it has one, else derived.
  const scheme = schemeOf(tokens);
  const otherMode: ColourScheme = scheme === 'light' ? 'dark' : 'light';
  const ownCss = [input.tokensCss, input.overrideCss].filter(Boolean).join('\n');
  const own = ownCss ? parseSchemeTokens(ownCss, otherMode) : new Map<string, string>();
  // A spec file's `colors.light` / `colors.dark` group fills what the CSS blocks don't state.
  const specOther = derivedSpec ? undefined : spec.schemes[otherMode];
  if (specOther) for (const [name, value] of specOther) if (!own.has(name)) own.set(name, value);
  let otherTokens: Map<string, string>;
  if (own.size > 0) {
    // A block that states only some roles is completed by derivation (openspec add-stated-dark-values).
    otherTokens = completeOtherSchemeTokens(tokens, otherMode, own);
  } else {
    otherTokens = deriveOtherSchemeTokens(tokens, otherMode);
  }
  for (const name of derivedChart) if (!own.has(name)) otherTokens.delete(name);
  for (const [name, value] of deriveChartVocabulary(otherTokens)) otherTokens.set(name, value);

  return {
    tokens,
    derivedMotion,
    derivedChart,
    derivedPairs: pairs.derived,
    adjusted: pairs.adjusted,
    scheme,
    otherScheme: { mode: otherMode, tokens: otherTokens, derived: own.size === 0 },
    // Spec tokens are the file's own values, not guesses (openspec read-design-md-spec).
    approximated: input.tokensCss === undefined && fromSpec.length === 0,
    fromDesignMd,
    fromSpec,
    spec: { isSpec: spec.isSpec, components: spec.components, unmapped: spec.unmapped, problems: spec.problems },
    fromDefaults,
    missing: TOKEN_SCHEMA.filter((t) => !tokens.has(t.name)).map((t) => t.name),
  };
}

/**
 * A token's value with `var(--x)` / `var(--x, fallback)` references
 * substituted from the same token set (depth-limited, cycle-safe), for
 * renderers that emit it into a document that doesn't declare the rest of
 * the set. Unresolvable references keep their fallback, else stay as-is.
 */
export function resolveTokenValue(tokens: Map<string, string>, name: string, depth = 0): string | undefined {
  const value = tokens.get(name);
  if (value === undefined || depth > 8) return value;
  return value.replace(/var\(\s*(--[a-zA-Z0-9_-]+)\s*(?:,\s*([^()]*))?\)/g, (whole, ref: string, fallback?: string) => {
    if (ref === name) return fallback?.trim() ?? whole;
    return resolveTokenValue(tokens, ref, depth + 1) ?? fallback?.trim() ?? whole;
  });
}

/**
 * A system's tokens.css with its readable colour pairs appended as one more
 * `:root` block (openspec add-readable-colour-pairs), for exports that carry
 * tokens.css as written (Claude Design). Unchanged when nothing was derived.
 */
/**
 * A `:root` block of the tokens a DESIGN.md spec file states (openspec read-design-md-spec),
 * for a system with no tokens.css, so exports carry its real values; undefined for a prose file.
 */
export function specTokensCss(designMd: string): string | undefined {
  const r = resolveDesignSystemTokens({ designMd });
  if (!r.spec.isSpec || r.fromSpec.length === 0) return undefined;
  const lines = r.fromSpec.filter((n) => r.tokens.has(n)).map((n) => `  ${n}: ${r.tokens.get(n)};`);
  return `/* From DESIGN.md's front matter (Google DESIGN.md format), by Feima Design. */\n:root {\n${lines.join('\n')}\n}\n`;
}

export function tokensCssWithPairs(input: { designMd: string; tokensCss?: string }): string | undefined {
  if (input.tokensCss === undefined) return undefined;
  const r = resolveDesignSystemTokens({ designMd: input.designMd, tokensCss: input.tokensCss });
  const names = [...r.derivedPairs, ...r.adjusted, ...r.adjusted.map((n) => `${n}-declared`)];
  if (names.length === 0) return input.tokensCss;
  const lines = names.filter((n) => r.tokens.has(n)).map((n) => `  ${n}: ${r.tokens.get(n)};`);
  const adjusted = r.adjusted.length ? ` ${r.adjusted.join(', ')} adjusted for contrast; the declared value is kept as <name>-declared.` : '';
  return `${input.tokensCss.trimEnd()}\n\n/* Readable colour pairs (each at least 4.5:1), added by Feima Design.${adjusted} */\n:root {\n${lines.join('\n')}\n}\n`;
}
