// The brief's Motion section for skills that animate (openspec add-motion-vocabulary).

import type { DesignSystemDetail } from '../content/contentIndex';
import { TOKEN_SCHEMA } from '../vendored/designTokenSchema';
import { resolveDesignSystemDetailTokens } from './designSystemPreview';
import { composeMotionSection, skillAnimates } from './motionVocabulary';
import { CHART_VOCABULARY_NAMES, composeChartSection, skillCharts } from './chartVocabulary';
import { COLOUR_PAIR_NAMES, FILL_ROLES, literalColour, NEUTRAL_ROLES } from './colourPairs';

const COLOUR_ROLE_NAMES = [...NEUTRAL_ROLES, ...FILL_ROLES, '--accent-hover', '--accent-active'];

/** The schema's motion fallbacks, for a brief made with no design system. */
function defaultMotionTokens(): Map<string, string> {
  const out = new Map<string, string>();
  for (const spec of TOKEN_SCHEMA) if (/^--(motion|ease)-/.test(spec.name) && spec.fallback) out.set(spec.name, spec.fallback);
  return out;
}

/** The Motion section for this skill and design system, or undefined when the skill makes something still. */
export function motionSectionForBrief(
  skill: { id: string; name?: string; mode?: string; category?: string; body?: string },
  designSystem?: DesignSystemDetail,
): string | undefined {
  if (!skillAnimates(skill)) return undefined;
  const tokens = designSystem ? resolveDesignSystemDetailTokens(designSystem).tokens : defaultMotionTokens();
  return composeMotionSection({ tokens, brandMotion: designSystem?.brand?.motion, designSystemName: designSystem?.name });
}

/** The Charts section for skills that draw charts, or undefined (openspec add-data-bound-charts, add-chart-tokens). */
export function chartSectionForBrief(skill: { id: string; name?: string; category?: string }, designSystem?: DesignSystemDetail): string | undefined {
  if (!skillCharts(skill)) return undefined;
  const tokens = designSystem ? resolveDesignSystemDetailTokens(designSystem).tokens : new Map<string, string>();
  return composeChartSection({ tokens, designSystemName: designSystem?.name });
}

const DARK_ASK = /\b(dark (mode|theme|version|scheme)|light and dark|dark and light|theme (switch|toggle|switcher)|night mode|both themes|colour scheme|color scheme)\b/i;
const LIGHT_ASK = /\b(light (mode|theme|version|scheme)|light and dark|dark and light|theme (switch|toggle|switcher)|both themes|colour scheme|color scheme)\b/i;

/** Whether the brief or the system asks for the other scheme (openspec add-readable-colour-pairs, "Dark Mode Only When Asked"). */
export function wantsOtherScheme(brief: string, designSystem: DesignSystemDetail | undefined, mode: 'light' | 'dark'): boolean {
  if ((mode === 'dark' ? DARK_ASK : LIGHT_ASK).test(brief)) return true;
  return mode === 'dark' && !!designSystem && /\bdark (mode|theme)\b/i.test(designSystem.body);
}

/**
 * The brief's Colour pairs section: the readable partner for text on the accent and
 * status fills, the colours for status text and links, and, only when asked, the
 * other scheme's colours as a block to add (openspec add-readable-colour-pairs).
 */
export function colourSectionForBrief(input: { designSystem?: DesignSystemDetail; brief: string; charts?: boolean }): string | undefined {
  if (!input.designSystem) return undefined;
  const resolved = resolveDesignSystemDetailTokens(input.designSystem);
  const v = (tokens: ReadonlyMap<string, string>, n: string) => literalColour(tokens, n) ?? tokens.get(n) ?? '';
  const t = resolved.tokens;
  const lines = [
    '## Colour pairs',
    '',
    `Use these pairs so text always reads on its fill (each at least 4.5:1). Text on the accent: \`--accent-on\` ${v(t, '--accent-on')} on \`--accent\` ${v(t, '--accent')}. On status fills: \`--success-on\` ${v(t, '--success-on')}, \`--warn-on\` ${v(t, '--warn-on')}, \`--danger-on\` ${v(t, '--danger-on')}. As text on the page (links, status words, inline errors): \`--accent-text\` ${v(t, '--accent-text')}, \`--success-text\` ${v(t, '--success-text')}, \`--warn-text\` ${v(t, '--warn-text')}, \`--danger-text\` ${v(t, '--danger-text')}. Declare them in \`:root\` with the other tokens; don't put \`--fg\` or white on a fill without checking.`,
  ];
  const ink = v(t, '--accent-ink');
  if (ink && ink.toLowerCase() !== v(t, '--accent').toLowerCase()) {
    lines.push('', `Filled primary buttons use \`--accent-ink\` ${ink} with \`--accent-ink-on\` ${v(t, '--accent-ink-on')} text, as ${input.designSystem.name} does; keep \`--accent\` for links, focus rings and highlights.`);
  }
  if (resolved.adjusted.length > 0) {
    lines.push('', `Adjusted for contrast: ${resolved.adjusted.map((n) => `\`${n}\` (declared ${t.get(`${n}-declared`) ?? '?'})`).join(', ')}. The declared value fails 4.5:1, so use the adjusted one.`);
  }
  const other = resolved.otherScheme;
  if (wantsOtherScheme(input.brief, input.designSystem, other.mode)) {
    const names = [...COLOUR_ROLE_NAMES, ...COLOUR_PAIR_NAMES, ...(input.charts ? CHART_VOCABULARY_NAMES : [])];
    const changed = names.filter((n) => other.tokens.has(n) && v(other.tokens, n) !== v(t, n));
    const decls = changed.map((n) => `    ${n}: ${v(other.tokens, n)};`).join('\n');
    lines.push(
      '',
      `**${other.mode === 'dark' ? 'Dark' : 'Light'} scheme.** ${other.derived ? `${input.designSystem.name} has no ${other.mode} values, so these are derived (neutrals mirrored, colours kept readable): a starting point, say so in your summary.` : `From ${input.designSystem.name}'s own ${other.mode} block.`} Add them after \`:root\`, for the system setting and a toggle:`,
      '',
      '```css',
      `@media (prefers-color-scheme: ${other.mode}) {\n  :root:not([data-theme="${resolved.scheme}"]) {\n${decls}\n  }\n}`,
      `:root[data-theme="${other.mode}"] {\n${decls.replace(/^ {4}/gm, '  ')}\n}`,
      '```',
    );
  }
  return lines.join('\n');
}

/** How many component recipes the brief lists before pointing at DESIGN.md for the rest. */
const MAX_BRIEF_COMPONENTS = 16;

/**
 * The brief's Component recipes section: the resolved `components` of the active
 * system's DESIGN.md spec front matter (openspec read-design-md-spec), or
 * undefined when it has none.
 */
export function componentSectionForBrief(designSystem?: DesignSystemDetail, brief?: string): string | undefined {
  if (!designSystem) return undefined;
  const { components } = resolveDesignSystemDetailTokens(designSystem).spec;
  const sheet = componentSheetPointer(designSystem, brief);
  if (components.length === 0) return sheet ? ['## Component recipes', '', sheet].join('\n') : undefined;
  const shown = components.slice(0, MAX_BRIEF_COMPONENTS);
  const lines = [
    '## Component recipes',
    '',
    `From ${designSystem.name}'s DESIGN.md. Build these components with these values, using the matching token where a value equals one:`,
    '',
    ...shown.map((c) => `- \`${c.name}\`: ${Object.entries(c.props).map(([k, v]) => `${k} ${v}`).join(', ')}`),
  ];
  if (components.length > shown.length) lines.push('', `${components.length - shown.length} more in DESIGN.md's \`components\` front matter.`);
  if (sheet) lines.push('', sheet);
  return lines.join('\n');
}

/** Parts a brief names that the component sheet shows (hero, metrics, features, pricing, code, form). */
const SHEET_PARTS = /\b(cards?|pricing|plans?|tiers?|forms?|sign[ -]?up|inputs?|metrics?|stats?|kpis?|numbers|code|snippets?|api|features?)\b/i;

/**
 * Points at upstream's component sheet (openspec vendor-upstream-component-sheets)
 * when the system has one and the brief names a part it shows; without a brief, whenever it has one.
 */
function componentSheetPointer(designSystem: DesignSystemDetail, brief?: string): string | undefined {
  if (!designSystem.componentSheetPath) return undefined;
  if (brief !== undefined && !SHEET_PARTS.test(brief)) return undefined;
  return `${designSystem.name} has a reference component sheet, components.html (get_feima_design_design_system_files with include ["components"] returns it): its hero, metrics, features, pricing, code and form blocks show how this brand builds them from its tokens. Match its components; don't copy its copy.`;
}
