// The quality rule catalogue (openspec add-quality-rule-catalogue): every
// design-quality rule once, with the principle it enforces, where it comes
// from, the craft doc that tells the agent about it, the critic area that
// judges it, and who enforces it. Check codes are the ids of checked rules;
// `critic:` and `guide:` ids are rules nothing measures. Kept as data in core
// because findings are joined here and core is bundled into every host.
// docs/reference/quality-rules.md is generated from it (npm run generate:quality-rules).

import type { CritiqueArea } from '../workspace/critiqueTypes';

export type RuleEnforcement = 'check' | 'critic' | 'guidance';
export type RuleGroup = 'accessibility' | 'colour' | 'typography-layout' | 'motion' | 'taste' | 'states-copy' | 'brand-tokens' | 'usability' | 'svg';

export interface QualityRule {
  /** The check code, or `critic:<name>` / `guide:<name>`. A trailing `*` matches a family (`a11y-*`). */
  id: string;
  title: string;
  /** The principle, in one sentence. */
  principle: string;
  /** Where it comes from: a WCAG criterion, a law, a platform guideline, or "Kit craft rule". */
  source: string;
  enforcement: RuleEnforcement;
  group: RuleGroup;
  /** Default severity of the check's findings; critic and guidance rules have none. */
  severity?: 'error' | 'warning' | 'info';
  /** The standard fix. */
  fix: string;
  /** The craft doc that tells the agent about it, and the heading. */
  craft?: { doc: string; heading: string };
  /** The critic's rubric area that judges it. */
  critic?: CritiqueArea;
}

export const RULE_GROUPS: ReadonlyArray<{ id: RuleGroup; title: string }> = [
  { id: 'accessibility', title: 'Accessibility' },
  { id: 'colour', title: 'Colour' },
  { id: 'typography-layout', title: 'Typography and layout' },
  { id: 'motion', title: 'Motion' },
  { id: 'taste', title: 'The generic "AI" look' },
  { id: 'states-copy', title: 'States, flows and copy' },
  { id: 'brand-tokens', title: 'Brand and tokens' },
  { id: 'usability', title: 'Usability' },
  { id: 'svg', title: 'SVG files, logos and icons' },
];

const A11Y = { doc: 'accessibility-baseline', heading: 'Keyboard operability and semantic structure' };
const SLOP = (heading = 'The seven cardinal sins') => ({ doc: 'anti-ai-slop', heading });

export const QUALITY_RULES: readonly QualityRule[] = [
  // Accessibility
  { id: 'contrast', title: 'Text contrast', principle: 'Body text reaches 4.5:1 and large text 3:1 against what is behind it.', source: 'WCAG 2.2 SC 1.4.3', enforcement: 'check', group: 'accessibility', severity: 'error', fix: 'Darken the text or lighten its background.', craft: { doc: 'accessibility-baseline', heading: 'Color contrast' }, critic: 'colour-contrast' },
  { id: 'state-contrast', title: 'Contrast on hover and focus', principle: 'Text stays readable in every interactive state, not only at rest.', source: 'WCAG 2.2 SC 1.4.3', enforcement: 'check', group: 'accessibility', severity: 'warning', fix: 'Keep hover and focus colours at the same contrast as the default.', craft: { doc: 'accessibility-baseline', heading: 'Color contrast' }, critic: 'colour-contrast' },
  { id: 'non-text-contrast', title: 'Field outlines and focus rings', principle: 'The boundary of a form field and a focus ring stand out 3:1 against the background.', source: 'WCAG 2.2 SC 1.4.11', enforcement: 'check', group: 'accessibility', severity: 'warning', fix: 'Darken the border or ring, or give the field a contrasting fill.', craft: { doc: 'accessibility-baseline', heading: 'Focus visibility' }, critic: 'colour-contrast' },
  { id: 'focus-visible', title: 'Visible keyboard focus', principle: 'Every interactive element shows where keyboard focus is.', source: 'WCAG 2.2 SC 2.4.7', enforcement: 'check', group: 'accessibility', severity: 'error', fix: 'Keep the browser outline or style :focus-visible with --focus-ring.', craft: { doc: 'accessibility-baseline', heading: 'Focus visibility' } },
  { id: 'tap-target', title: 'Tap target size', principle: 'Targets are at least 24 × 24 px, or have that much room around them.', source: 'WCAG 2.2 SC 2.5.8', enforcement: 'check', group: 'accessibility', severity: 'warning', fix: 'Grow the target with padding or min-width and min-height, or space targets apart.', craft: { doc: 'accessibility-baseline', heading: 'Touch targets' } },
  { id: 'reflow', title: 'Reflow at 320 px', principle: 'Content works at 320 CSS px wide without sideways scrolling or clipping.', source: 'WCAG 2.2 SC 1.4.10', enforcement: 'check', group: 'accessibility', severity: 'error', fix: 'Let rows wrap and remove fixed widths.', craft: A11Y },
  { id: 'large-text-overflow', title: 'Layout with larger text', principle: 'The layout holds when the reader sets a larger text size.', source: 'WCAG 2.2 SC 1.4.4', enforcement: 'check', group: 'accessibility', severity: 'warning', fix: 'No fixed heights on text, no fixed widths on labels.', craft: A11Y },
  { id: 'zoom-disabled', title: 'Zoom allowed', principle: 'People can pinch to zoom on phones.', source: 'WCAG 2.2 SC 1.4.4', enforcement: 'check', group: 'accessibility', severity: 'error', fix: 'Remove user-scalable=no and maximum-scale from the viewport tag.', craft: A11Y },
  { id: 'text-spacing', title: 'Wider text spacing', principle: 'Text still fits when readers widen line, letter, word and paragraph spacing.', source: 'WCAG 2.2 SC 1.4.12', enforcement: 'check', group: 'accessibility', severity: 'error', fix: 'Let boxes grow with their text: min-height instead of height.', craft: A11Y },
  { id: 'reduced-motion', title: 'Reduced motion honoured', principle: 'Long or looping motion stops when the reader asks for reduced motion.', source: 'WCAG 2.2 SC 2.3.3', enforcement: 'check', group: 'accessibility', severity: 'warning', fix: 'Wrap the animation in @media (prefers-reduced-motion: no-preference).', craft: { doc: 'accessibility-baseline', heading: 'Reduced motion and flashing' } },
  { id: 'missing-alt', title: 'Alt text', principle: 'Meaningful images have a text alternative; decorative ones have alt="".', source: 'WCAG 2.2 SC 1.1.1', enforcement: 'check', group: 'accessibility', severity: 'error', fix: 'Describe the image in alt, or alt="" if it is decoration.', craft: A11Y },
  { id: 'a11y-*', title: 'Built for screen readers and keyboards', principle: 'Page language, title, headings, landmarks, form labels, names for buttons and links, and ARIA are correct, as axe-core checks them.', source: 'WCAG 2.2 A and AA (axe-core)', enforcement: 'check', group: 'accessibility', severity: 'error', fix: 'Fix the markup the finding names; it gives the WCAG criterion.', craft: A11Y },
  { id: 'horizontal-scroll', title: 'No sideways scrolling on phones', principle: 'Nothing is wider than a phone screen.', source: 'Kit craft rule (WCAG 1.4.10 at phone width)', enforcement: 'check', group: 'accessibility', severity: 'error', fix: 'Constrain the wide element or put it in an overflow-x: auto container.', craft: A11Y },
  { id: 'missing-viewport', title: 'Phone layout switched on', principle: 'The page has a viewport meta tag so phones lay it out at their own width.', source: 'Kit craft rule (WCAG 1.4.10 on phones)', enforcement: 'check', group: 'accessibility', severity: 'error', fix: 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.', craft: A11Y },
  { id: 'guide:keyboard-order', title: 'Keyboard order', principle: 'Tab order follows the reading order and nothing traps focus.', source: 'WCAG 2.2 SC 2.1.1, 2.1.2, 2.4.3', enforcement: 'guidance', group: 'accessibility', fix: 'Fix the DOM order rather than using positive tabindex.', craft: A11Y },

  // Colour
  { id: 'accent-count', title: 'Accent discipline', principle: 'The accent marks the one or two things that matter on a screen, not decoration; more than three accented elements in one screen is a clear miss.', source: 'Kit craft rule', enforcement: 'check', group: 'colour', severity: 'warning', fix: 'Keep the accent for the next action and make the rest neutral.', craft: { doc: 'color', heading: 'Accent discipline' }, critic: 'colour-contrast' },

  { id: 'dark-hardcoded-surface', title: 'Surfaces follow the scheme', principle: 'In dark mode, large panels turn dark with the page instead of keeping a hard-coded light background.', source: 'Kit craft rule', enforcement: 'check', group: 'colour', severity: 'warning', fix: 'Set the background from --surface or --bg so it follows the scheme.', craft: { doc: 'color', heading: 'Dark themes' }, critic: 'colour-contrast' },
  { id: 'dark-invisible-asset', title: 'Logos and icons visible in dark mode', principle: 'Images and icons stay visible against the dark background (the check reports under 1.5:1).', source: 'Kit craft rule (WCAG 2.2 SC 1.4.11 in spirit)', enforcement: 'check', group: 'colour', severity: 'warning', fix: 'Use a light version in dark mode: a <picture> source for prefers-color-scheme: dark, or fill="currentColor".', craft: { doc: 'color', heading: 'Dark themes' }, critic: 'colour-contrast' },
  { id: 'dark-mode-missing', title: 'Dark mode when asked', principle: 'A design whose brief asks for dark mode or a theme switch declares a dark scheme.', source: 'Kit craft rule', enforcement: 'check', group: 'colour', severity: 'info', fix: 'Add the design system\'s dark block under @media (prefers-color-scheme: dark) and [data-theme="dark"].', craft: { doc: 'color', heading: 'Dark themes' } },
  // Typography and layout
  { id: 'type-scale', title: 'Type scale', principle: 'Headings use the design system\'s type scale and its display and body fonts.', source: 'Kit craft rule', enforcement: 'check', group: 'typography-layout', severity: 'warning', fix: 'Use a --text-* step and var(--font-display) or var(--font-body).', craft: { doc: 'typography', heading: 'Type scale' }, critic: 'typography' },
  { id: 'min-type', title: 'Minimum text size', principle: 'Text is large enough to read at the design\'s size and distance.', source: 'Kit craft rule', enforcement: 'check', group: 'typography-layout', severity: 'warning', fix: 'Raise the size to the format\'s minimum.', craft: { doc: 'typography', heading: 'Type scale' }, critic: 'typography' },
  { id: 'line-length', title: 'Line length', principle: 'Running text stays around 45 to 75 characters per line; the check reports paragraphs over 90 at desktop width.', source: 'Kit craft rule (Bringhurst)', enforcement: 'check', group: 'typography-layout', severity: 'warning', fix: 'Set max-width in ch on text columns.', craft: { doc: 'typography', heading: 'Line length' }, critic: 'typography' },
  { id: 'leading', title: 'Line height', principle: 'Body text has comfortable leading (the check reports below 1.3 or above 1.9); headings over 32 px are set tighter (above 1.4 is reported).', source: 'Kit craft rule', enforcement: 'check', group: 'typography-layout', severity: 'warning', fix: 'Use --leading-body for text and --leading-tight for headings.', craft: { doc: 'typography', heading: 'Line height (leading)' }, critic: 'typography' },
  { id: 'spacing-scale', title: 'Spacing on the scale', principle: 'Padding, margins and gaps use the design system\'s spacing steps (more than 2 px off every --space-* step is reported).', source: 'Kit craft rule', enforcement: 'check', group: 'typography-layout', severity: 'warning', fix: 'Use var(--space-*) steps.', craft: { doc: 'typography-hierarchy', heading: 'Spacing as hierarchy' }, critic: 'layout-rhythm' },
  { id: 'overflow', title: 'Text fits its box', principle: 'No text is clipped or runs out of its container.', source: 'Kit craft rule', enforcement: 'check', group: 'typography-layout', severity: 'error', fix: 'Let the box grow or the text wrap.', critic: 'layout-rhythm' },
  { id: 'overlap', title: 'Nothing covers text', principle: 'No element sits on top of text.', source: 'Kit craft rule', enforcement: 'check', group: 'typography-layout', severity: 'error', fix: 'Give the overlapping elements their own space.', critic: 'layout-rhythm' },
  { id: 'safe-area', title: 'Safe area', principle: 'Important content stays inside the format\'s safe area.', source: 'Kit craft rule (print and platform specs)', enforcement: 'check', group: 'typography-layout', severity: 'warning', fix: 'Move the content inside the safe inset.' },
  { id: 'corner-clearance', title: 'Corner clearance', principle: 'Rounded corners don\'t clip content.', source: 'Kit craft rule', enforcement: 'check', group: 'typography-layout', severity: 'warning', fix: 'Add padding so content clears the corner radius.' },
  { id: 'broken-asset', title: 'Everything loads', principle: 'Images, styles, fonts and scripts the page asks for all load.', source: 'Kit craft rule', enforcement: 'check', group: 'typography-layout', severity: 'warning', fix: 'Fix the path or remove the reference.' },
  { id: 'page-weight', title: 'Page weight on a phone', principle: 'A phone load stays within the download and request budget.', source: 'Web performance practice', enforcement: 'check', group: 'typography-layout', severity: 'warning', fix: 'Compress and size images for the screen, lazy-load below the fold and drop unused scripts.' },
  { id: 'hairline', title: 'No hairlines in print', principle: 'Printed lines are at least 0.25 pt thick, so they don\'t vanish or break up.', source: 'Print practice', enforcement: 'check', group: 'typography-layout', severity: 'warning', fix: 'Make the line at least 0.25 pt, or remove it.' },
  { id: 'rich-black-text', title: 'Small text in plain black', principle: 'Small printed text uses 100% black ink, not four-colour black, so it stays sharp.', source: 'Print practice', enforcement: 'check', group: 'typography-layout', severity: 'info', fix: 'Ask the print house for K-only black text, then mark the area data-od-black="k".' },
  { id: 'printed-transparency', title: 'Paper shows where nothing is painted', principle: 'Unpainted areas of a print piece show the paper; that is a choice, not an accident.', source: 'Print practice', enforcement: 'check', group: 'typography-layout', severity: 'info', fix: 'Give the card a background, or confirm the paper colour is wanted.' },
  { id: 'side-order', title: 'Fronts and backs in order', principle: 'A double-sided piece lists each front followed by its back, so the printer pairs them right.', source: 'Print practice', enforcement: 'check', group: 'typography-layout', severity: 'warning', fix: 'Put each back straight after its front.' },
  { id: 'proofread', title: 'Facts to confirm', principle: 'Names, dates, emails, phone numbers, links and handles are checked by a person before printing.', source: 'Print practice', enforcement: 'check', group: 'typography-layout', severity: 'info', fix: 'Confirm the fact, or correct it.' },
  { id: 'template-lock', title: 'Locked parts stay as the template', principle: 'A design made from a brand template changes only its slots; layout, logo, colours and type come from the template.', source: 'Kit brand rule', enforcement: 'check', group: 'typography-layout', severity: 'error', fix: 'Undo the change, change the template itself, or detach the design.' },
  { id: 'slot-empty', title: 'Required slots filled', principle: 'Every required slot of a template has a value.', source: 'Kit brand rule', enforcement: 'check', group: 'typography-layout', severity: 'error', fix: 'Give the slot a value.' },
  { id: 'slot-too-long', title: 'Slot values within their limits', principle: 'A slot holds no more words than the template was designed for.', source: 'Kit brand rule', enforcement: 'check', group: 'typography-layout', severity: 'error', fix: 'Shorten the value.' },
  { id: 'slot-too-short', title: 'Slot values long enough', principle: 'A slot holds at least as many words as the template expects.', source: 'Kit brand rule', enforcement: 'check', group: 'typography-layout', severity: 'warning', fix: 'Give the slot a fuller value.' },
  { id: 'template-outdated', title: 'On the template\'s current version', principle: 'Designs made from a template follow its latest version.', source: 'Kit brand rule', enforcement: 'check', group: 'typography-layout', severity: 'info', fix: 'Refill the design from the template.' },
  { id: 'image-ppi', title: 'Image resolution', principle: 'Printed images have enough pixels for their printed size.', source: 'Print practice (300 ppi)', enforcement: 'check', group: 'typography-layout', severity: 'warning', fix: 'Use a larger image or print it smaller.' },

  // Motion
  { id: 'motion-slow-ui', title: 'UI transitions fast enough', principle: 'Interface transitions finish quickly so the UI feels responsive.', source: 'Kit craft rule', enforcement: 'check', group: 'motion', severity: 'warning', fix: 'Use --motion-fast or --motion-base.', craft: { doc: 'animation-discipline', heading: 'Duration thresholds' } },
  { id: 'motion-linear-ui', title: 'Eased UI transitions', principle: 'Interface motion eases rather than moving linearly.', source: 'Kit craft rule', enforcement: 'check', group: 'motion', severity: 'warning', fix: 'Use --ease-standard.', craft: { doc: 'animation-discipline', heading: 'Curve vs spring' } },
  { id: 'motion-layout-property', title: 'Animate transform and opacity', principle: 'Animations move transform and opacity, not layout properties.', source: 'Kit craft rule (browser rendering)', enforcement: 'check', group: 'motion', severity: 'warning', fix: 'Animate transform and opacity instead of width, height, top or left.', craft: { doc: 'animation-discipline', heading: 'Common mistakes (lint these)' } },
  { id: 'motion-crowded', title: 'Not too much moving', principle: 'Few things move at once, so motion directs attention.', source: 'Kit craft rule', enforcement: 'check', group: 'motion', severity: 'warning', fix: 'Stagger or remove some of the motion.', craft: { doc: 'animation-discipline', heading: 'When motion earns its place' } },
  { id: 'motion-off-vocabulary', title: 'Motion on the scale', principle: 'Durations and easings come from the design system\'s motion vocabulary.', source: 'Kit craft rule', enforcement: 'check', group: 'motion', severity: 'warning', fix: 'Use the --motion-* and --ease-* tokens.', craft: { doc: 'animation-discipline', heading: 'Duration thresholds' } },
  { id: 'motion-no-reduced-path', title: 'Reduced-motion path', principle: 'Every animation has a reduced-motion alternative.', source: 'WCAG 2.2 SC 2.3.3', enforcement: 'check', group: 'motion', severity: 'warning', fix: 'Add a prefers-reduced-motion rule.', craft: { doc: 'animation-discipline', heading: 'Reduced motion' } },

  // The generic "AI" look
  { id: 'slop-glow', title: 'Stock indigo glows and gradients', principle: 'Accents and backgrounds come from the brand, not the default indigo and purple-blue glow.', source: 'Kit taste rule', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Use the design system\'s accent and surfaces.', craft: SLOP(), critic: 'fit' },
  { id: 'card-row', title: 'Rows of identical cards', principle: 'A section leads with one point rather than three equal icon cards.', source: 'Kit taste rule', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Lead with one message, then vary or cut the cards.', craft: SLOP('Soft tells (P1 — should fix)'), critic: 'layout-rhythm' },
  { id: 'uniform-surface', title: 'Every card the same', principle: 'Surfaces differ by importance; not every box has one radius and one shadow.', source: 'Kit taste rule', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Give the main block a different weight from the rest.', craft: SLOP('Soft tells (P1 — should fix)'), critic: 'layout-rhythm' },
  { id: 'intent', title: 'Actions look like what they do', principle: 'The main action stands out and destructive actions look destructive.', source: 'Kit taste rule (Von Restorff)', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'One filled primary button; style destructive actions with --danger.', craft: { doc: 'ux-writing', heading: 'Destructive actions' }, critic: 'purpose-hierarchy' },
  { id: 'template-look', title: 'Template look', principle: 'A page doesn\'t combine several stock template patterns.', source: 'Kit taste rule', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Keep one pattern at most and build the rest from the brand.', craft: SLOP(), critic: 'fit' },
  { id: 'gradient-text', title: 'Solid headings', principle: 'Heading text is a solid colour, not a gradient clipped to the text.', source: 'Kit taste rule (Impeccable study)', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Use a solid colour from the design system.', craft: SLOP() },
  { id: 'nested-cards', title: 'No cards in cards', principle: 'A card-like box does not sit inside another card.', source: 'Kit taste rule (Impeccable study)', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Drop the inner border and shadow; separate with space.', craft: SLOP('Soft tells (P1 — should fix)') },
  { id: 'icon-tile-stack', title: 'No icon tiles over every heading', principle: 'Feature sections don’t stack an icon in a tinted tile above each heading.', source: 'Kit taste rule (Impeccable study)', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Drop the tiles or show one real example.', craft: SLOP('Soft tells (P1 — should fix)') },
  { id: 'hero-eyebrow-chip', title: 'No eyebrow chip', principle: 'The hero heading has no pill label stacked above it.', source: 'Kit taste rule (Impeccable study)', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Cut the chip or fold it into the heading.', craft: SLOP('Soft tells (P1 — should fix)') },
  { id: 'kicker-above-heading', title: 'Kickers used sparingly', principle: 'Small upper-case labels above headings appear once, not on every section.', source: 'Kit taste rule (Impeccable study)', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Keep one kicker at most.', craft: SLOP('Polish tells (P2 — nice to fix)') },
  { id: 'gray-on-color', title: 'No grey on colour', principle: 'Text on a saturated background is a tint or shade of it, white or near-black, not neutral grey.', source: 'Kit taste rule (Impeccable study)', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Use a tint of the background colour.', craft: { doc: 'color', heading: 'Contrast minimums' } },
  { id: 'hard-offset-shadow', title: 'No stock hard shadows', principle: 'Zero-blur offset shadows are a signature, not on every element.', source: 'Kit taste rule (Impeccable study)', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Use the design system’s elevation.', craft: SLOP('Polish tells (P2 — nice to fix)') },
  { id: 'italic-serif-display', title: 'No default italic serif hero', principle: 'The hero heading is not an italic serif unless the brand asks for it.', source: 'Kit taste rule (Impeccable study)', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Use the display font upright.', craft: SLOP('Polish tells (P2 — nice to fix)') },
  { id: 'overused-font', title: 'No default font', principle: 'Body and hero fonts are chosen as tokens, not Inter, Roboto, Arial, Open Sans or the system stack by default.', source: 'Kit taste rule (Impeccable study)', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Use the design system’s fonts.', craft: SLOP() },
  { id: 'cream-palette', title: 'No stock cream background', principle: 'The page background is not the warm cream of AI editorial pages unless a token chose it.', source: 'Kit taste rule (Impeccable study)', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Use the design system’s --bg.', craft: SLOP('Soft tells (P1 — should fix)') },
  { id: 'em-dash-overuse', title: 'Em dashes in moderation', principle: 'English body copy has at most one em dash per 100 words.', source: 'Kit taste rule (Impeccable study)', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Use full stops, commas and colons.', craft: SLOP('Soft tells (P1 — should fix)') },
  { id: 'marketing-buzzword', title: 'No stock buzzwords', principle: 'English headings and buttons avoid stock marketing words (seamless, unlock, supercharge).', source: 'Kit taste rule (Impeccable study)', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Say what the product does.', craft: SLOP('Soft tells (P1 — should fix)') },
  { id: 'monotonous-spacing', title: 'Varied section rhythm', principle: 'Sections do not all share one vertical padding.', source: 'Kit taste rule (Impeccable study)', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Give key sections more room and related ones less.', craft: { doc: 'typography-hierarchy', heading: 'Spacing as hierarchy' } },
  { id: 'emoji', title: 'No emoji as icons', principle: 'Icons are drawn, not emoji, which render differently on every machine.', source: 'Kit taste rule', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Use inline SVG icons from get_feima_design_icons (the design system\'s own, else Lucide).', craft: SLOP() },
  { id: 'value-range', title: 'A clear light and a clear dark', principle: 'The first screen or card spans at least 45 points of lightness between its 2nd and 98th percentile, so it is neither muddy nor washed out.', source: 'Kit taste rule (gallery-grade bar)', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Add a deeper dark or a brighter highlight: a darker ground, heavier type or more contrast in the photo.', craft: { doc: 'color', heading: 'Contrast minimums' }, critic: 'visual-appeal' },
  { id: 'palette-harmony', title: 'One palette', principle: 'Colours covering 2% or more of the design sit within 20° of hue of the design system\'s colours, or are neutrals.', source: 'Kit taste rule (gallery-grade bar)', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Use the lead colour, its tints and shades, or a neutral.', craft: { doc: 'color', heading: 'Palette structure' }, critic: 'visual-appeal' },
  { id: 'missing-imagery', title: 'A picture that carries it', principle: 'Posters, social posts, landing pages and menus give at least 15% of the first screen or card to a photo or illustration.', source: 'Kit taste rule (gallery-grade bar)', enforcement: 'check', group: 'taste', severity: 'warning', fix: 'Add a photo or illustration from the brief\'s images, or generate one, under the design system\'s image treatment.', critic: 'visual-appeal' },
  { id: 'critic:visual-appeal', title: 'Visual appeal', principle: 'Picture, light, palette, depth and finish make a designer stop on it; gallery candidates score 4 or more of 5.', source: 'Kit critic rubric (gallery-grade bar)', enforcement: 'critic', group: 'taste', severity: 'warning', fix: 'Do the critic\'s visual-appeal fix: usually a stronger picture, a clearer light and dark, or one lead colour.', critic: 'visual-appeal' },

  // States, flows and copy
  { id: 'state-missing', title: 'Loading, empty and error states', principle: 'Every list, form and data view has its loading, empty and error states.', source: 'Kit craft rule', enforcement: 'check', group: 'states-copy', severity: 'warning', fix: 'Add the missing state frames.', craft: { doc: 'state-coverage', heading: 'The five required states' }, critic: 'states' },
  { id: 'stress-overflow', title: 'Long content holds', principle: 'Long names, numbers and translations don\'t break the layout.', source: 'Kit craft rule', enforcement: 'check', group: 'states-copy', severity: 'warning', fix: 'Wrap, truncate with a full value on hover, or let the box grow.', craft: { doc: 'product-ui', heading: 'Records' } },
  { id: 'stress-truncation', title: 'Truncation shows the full value', principle: 'Truncated text can still be read in full.', source: 'Kit craft rule', enforcement: 'check', group: 'states-copy', severity: 'warning', fix: 'Add a title or tooltip with the full value.', craft: { doc: 'product-ui', heading: 'Tables and lists' } },
  { id: 'dead-control', title: 'Controls that do something', principle: 'Every button and link on a prototype leads somewhere or changes something.', source: 'Kit craft rule', enforcement: 'check', group: 'states-copy', severity: 'warning', fix: 'Link it to its screen or state, or remove it.', critic: 'task' },
  { id: 'screen-economy', title: 'Something to do on the first screen', principle: 'The first phone screen has an action.', source: 'Kit craft rule (Fitts\'s law)', enforcement: 'check', group: 'states-copy', severity: 'warning', fix: 'Put the main action on the first phone screen.', critic: 'task' },
  { id: 'guide:clear-buttons', title: 'Buttons say what they do', principle: 'Button labels name the action ("Save changes", not "Submit").', source: 'Kit craft rule', enforcement: 'guidance', group: 'states-copy', fix: 'Verb plus object.', craft: { doc: 'ux-writing', heading: 'Buttons and links' }, critic: 'copy' },

  // Brand and tokens
  { id: 'brand-off-palette', title: 'Colours from the brand', principle: 'Large fills use the brand\'s own colours.', source: 'Kit brand rule', enforcement: 'check', group: 'brand-tokens', severity: 'warning', fix: 'Use a brand token.', critic: 'fit' },
  { id: 'brand-font', title: 'Fonts from the brand', principle: 'Text uses the brand\'s fonts.', source: 'Kit brand rule', enforcement: 'check', group: 'brand-tokens', severity: 'warning', fix: 'Use var(--font-display) and var(--font-body).', critic: 'fit' },
  { id: 'brand-mark-missing', title: 'Logo shown', principle: 'A design on a brand with a logo shows it.', source: 'Kit brand rule', enforcement: 'check', group: 'brand-tokens', severity: 'warning', fix: 'Add the logo from the design system\'s assets.', critic: 'fit' },
  { id: 'token-hardcoded', title: 'Tokens, not hard-coded values', principle: 'Colours and sizes that have a token use it.', source: 'Kit craft rule', enforcement: 'check', group: 'brand-tokens', severity: 'warning', fix: 'Replace the value with its var(--token).', critic: 'fit' },
  { id: 'token-undefined', title: 'Tokens that exist', principle: 'Every var(--token) used is defined.', source: 'Kit craft rule', enforcement: 'check', group: 'brand-tokens', severity: 'error', fix: 'Use a token the design system defines.' },

  // SVG files, logos and icons (openspec add-svg-checks)
  { id: 'svg-unsafe', title: 'Safe, self-contained SVG', principle: 'An SVG holds no scripts, event handlers, outside links or stylesheets, so every app opens it the same way and it can run no code.', source: 'Kit craft rule (OWASP SVG guidance)', enforcement: 'check', group: 'svg', severity: 'error', fix: 'Remove scripts, on* attributes, outside href and @import; outline text or embed the font.' },
  { id: 'svg-no-viewbox', title: 'SVG scales', principle: 'An SVG has a viewBox, so it scales to any size without clipping.', source: 'SVG 1.1 / SVG 2', enforcement: 'check', group: 'svg', severity: 'error', fix: 'Add viewBox="0 0 <width> <height>" to the root.' },
  { id: 'svg-no-title', title: 'SVG has a name', principle: 'A meaningful SVG has a <title> first, so screen readers and file browsers can name it (decorative icons are exempt).', source: 'WCAG 2.2 SC 1.1.1', enforcement: 'check', group: 'svg', severity: 'warning', fix: 'Add <title> as the first child of the root.' },
  { id: 'svg-raster-embedded', title: 'Vectors, not pictures', principle: 'An SVG design is drawn with shapes; embedded pictures don\'t scale and add weight.', source: 'Kit craft rule', enforcement: 'check', group: 'svg', severity: 'warning', fix: 'Redraw the picture as shapes, or ship a PNG for photographic art.' },
  { id: 'svg-size', title: 'SVG file size', principle: 'Web SVGs stay under 200 KB (logos usually under 20 KB), and Canva uploads under 3 MB.', source: 'Kit craft rule (Canva upload limits)', enforcement: 'check', group: 'svg', severity: 'warning', fix: 'Simplify paths, merge shapes and drop hidden detail.' },
  { id: 'svg-nodes', title: 'SVG element count', principle: 'An SVG keeps under 5,000 elements so it opens and edits quickly.', source: 'Kit craft rule', enforcement: 'check', group: 'svg', severity: 'warning', fix: 'Merge shapes and simplify.' },
  { id: 'svg-precision', title: 'Coordinate precision', principle: 'Coordinates need no more than 2 or 3 decimals; more adds weight and nothing you can see.', source: 'Kit craft rule (SVGO defaults)', enforcement: 'check', group: 'svg', severity: 'info', fix: 'Export as SVG, which rounds to 2 decimals.' },
  { id: 'svg-profile-*', title: 'Fits the target app', principle: 'An SVG export avoids what its target drops or changes: live text for Canva and print, CSS for Office, gradients, filters and masks where they flatten.', source: 'Kit craft rule (Canva, Office, Figma import notes)', enforcement: 'check', group: 'svg', severity: 'warning', fix: 'Use flat colours and outlined text for that target, or export PNG.' },
  { id: 'svg-small-detail', title: 'Legible at small sizes', principle: 'Favicons, marks and icons keep strokes and gaps of at least 1 px at 16 px (logos at 32 px), so details don\'t vanish or merge.', source: 'Kit craft rule (favicon and app icon guidelines)', enforcement: 'check', group: 'svg', severity: 'warning', fix: 'Use the symbol-only mark, thicken strokes and widen gaps, or drop small detail.' },
  { id: 'logo-one-colour', title: 'One-colour logo', principle: 'The one-colour version uses one colour, so it works for stamps, embroidery and single-ink print.', source: 'Kit craft rule (brand identity practice)', enforcement: 'check', group: 'svg', severity: 'error', fix: 'Use one colour, or currentColor, everywhere.' },
  { id: 'logo-reversed-contrast', title: 'Reversed logo contrast', principle: 'The reversed version reads on its dark ground at 4.5:1 or more.', source: 'WCAG 2.2 SC 1.4.11 (raised to text contrast for logos)', enforcement: 'check', group: 'svg', severity: 'error', fix: 'Use white or the lightest brand colour on dark grounds.' },
  { id: 'logo-mark-shape', title: 'Square mark', principle: 'Marks and favicons are square within 10%, since app icons, favicons and avatars crop to a square.', source: 'Kit craft rule (platform icon guidelines)', enforcement: 'check', group: 'svg', severity: 'warning', fix: 'Draw the mark on a square viewBox.' },
  { id: 'icon-stroke-mismatch', title: 'One stroke per icon set', principle: 'Every icon in a set uses the same stroke width and cap.', source: 'Kit craft rule (Lucide and Material icon guidelines)', enforcement: 'check', group: 'svg', severity: 'warning', fix: 'Set the set\'s stroke-width and stroke-linecap on every icon.' },
  { id: 'icon-off-grid', title: 'Icons on the grid', principle: 'Horizontal and vertical edges sit on the half-unit grid of a 24 grid, so they stay crisp at 24 px.', source: 'Kit craft rule (Lucide icon guidelines)', enforcement: 'check', group: 'svg', severity: 'warning', fix: 'Snap straight edges to 0.5 steps.' },
  { id: 'icon-optical-size', title: 'Icons look the same size', principle: 'No icon carries much more ink than the set or reaches into the 1-unit padding.', source: 'Kit craft rule (keyline shapes)', enforcement: 'check', group: 'svg', severity: 'info', fix: 'Draw it inside the keylines and the 22-unit live area, or lighten it.' },
  // Display fonts (openspec add-display-fonts), from build_feima_design_font and the design check.
  { id: 'font-glyph-file', title: 'Glyph files on the font grid', principle: 'Each glyph SVG has viewBox="0 0 <advance> <units per em>", so its width is its advance and its height the em.', source: 'Kit craft rule', enforcement: 'check', group: 'svg', severity: 'error', fix: 'Set the viewBox to 0 0 <advance width> <units per em> and draw in font units.' },
  { id: 'font-missing-glyph', title: 'Every promised character', principle: 'A font has a glyph for every character it declares, so text never drops into the fallback font.', source: 'Kit craft rule', enforcement: 'check', group: 'svg', severity: 'error', fix: 'Draw the missing glyphs, or take them out of "characters" in font.json.' },
  { id: 'font-open-contour', title: 'Glyphs draw something', principle: 'Every glyph is filled shapes or lines with a stroke; elements with no fill and no stroke draw nothing.', source: 'Kit craft rule', enforcement: 'check', group: 'svg', severity: 'error', fix: 'Give the element a stroke (lines are outlined at build) or a fill.' },
  { id: 'font-name-clash', title: 'An original font name', principle: 'A home-made font never takes the name of a well-known font, so apps don\'t load the other one and no trademark is borrowed.', source: 'Kit craft rule', enforcement: 'check', group: 'svg', severity: 'error', fix: 'Pick an original family name in font.json.' },
  { id: 'font-off-metrics', title: 'Letters on the lines', principle: 'Capitals and digits sit on the baseline and reach the cap height (lowercase the x-height), passing them only by the overshoot.', source: 'Type design practice', enforcement: 'check', group: 'svg', severity: 'warning', fix: 'Move or resize the drawing to the baseline and cap height; only round shapes overshoot.' },
  { id: 'font-stem-mismatch', title: 'Even weight', principle: 'Vertical stems in a font are within 10% of each other, so no letter looks bolder.', source: 'Type design practice', enforcement: 'check', group: 'svg', severity: 'warning', fix: 'Set the stem to the set\'s typical width.' },
  { id: 'font-small-size', title: 'Counters stay open', principle: 'Gaps and counters are at least a pixel at 16 px, or the font is kept to headline sizes.', source: 'Type design practice', enforcement: 'check', group: 'svg', severity: 'info', fix: 'Open up the gap, or use the font only large.' },
  { id: 'font-spacing', title: 'Even spacing', principle: 'Straight sides share one side bearing and round sides another, so words look evenly spaced.', source: 'Type design practice', enforcement: 'check', group: 'svg', severity: 'warning', fix: 'Set the side bearing to the group\'s typical value (move the drawing or change the viewBox width).' },
  { id: 'font-kerning-pair', title: 'Kerned awkward pairs', principle: 'Pairs such as AV, LT and TA, which leave a hole, are kerned.', source: 'Type design practice', enforcement: 'check', group: 'svg', severity: 'info', fix: 'Add the suggested value to "kerning" in font.json if the specimen agrees.' },
  { id: 'font-fallback-text', title: 'Text the font can set', principle: 'Text set in a kit-built display font uses only characters the font has; the rest show in the fallback font.', source: 'Kit craft rule', enforcement: 'check', group: 'typography-layout', severity: 'warning', fix: 'Use characters the font has (uppercase for a capitals-only font), or add the glyphs and build again.' },
  // Usability (judged by the critic)
  { id: 'critic:purpose-hierarchy', title: 'Purpose and hierarchy', principle: 'In five seconds you can tell what this is and what to do; one thing leads.', source: 'Nielsen: aesthetic and minimalist design; Hick\'s law; Von Restorff', enforcement: 'critic', group: 'usability', fix: 'Cut what competes with the point; make one action the clear first.', craft: { doc: 'laws-of-ux', heading: 'Decision-making' }, critic: 'purpose-hierarchy' },
  { id: 'critic:grouping', title: 'Grouping', principle: 'Related things sit together and look like a group.', source: 'Laws of UX: proximity, common region', enforcement: 'critic', group: 'usability', fix: 'Move labels next to their fields and group related controls.', craft: { doc: 'laws-of-ux', heading: 'Perception and visual grouping' }, critic: 'layout-rhythm' },
  { id: 'critic:real-world-words', title: 'The reader\'s words', principle: 'Copy uses the reader\'s words, not internal terms.', source: 'Nielsen: match between the system and the real world', enforcement: 'critic', group: 'usability', fix: 'Rename internal terms to what the reader calls them.', craft: { doc: 'ux-writing', heading: 'Mechanics' }, critic: 'copy' },
  { id: 'critic:system-status', title: 'System status and recovery', principle: 'People can see where they are and what is happening, and errors say how to recover.', source: 'Nielsen: visibility of system status; recognise, diagnose and recover from errors', enforcement: 'critic', group: 'usability', fix: 'Show the current page, selection and progress; make errors say what to do.', craft: { doc: 'state-coverage', heading: 'Error state composition' }, critic: 'states' },
  { id: 'critic:user-control', title: 'Control, error prevention and reach', principle: 'Every step has a way back, destructive actions can be undone or confirmed, and the main action is easy to reach.', source: 'Nielsen: user control and freedom, error prevention; Fitts\'s law', enforcement: 'critic', group: 'usability', fix: 'Add back and cancel, confirm or undo destructive actions, and put the main action in thumb reach.', craft: { doc: 'laws-of-ux', heading: 'Interaction and motor' }, critic: 'task' },
  { id: 'critic:consistency', title: 'Consistency and standards', principle: 'The same kind of action looks the same everywhere, and app screens follow their platform.', source: 'Nielsen: consistency and standards; Jakob\'s law', enforcement: 'critic', group: 'usability', fix: 'Use one style per kind of action and the platform\'s conventions.', craft: { doc: 'laws-of-ux', heading: 'Behavior and expectation' }, critic: 'fit' },
];

/** The catalogue entry for a check code: an exact id, or a family (`a11y-*`). */
export function ruleFor(code: string): QualityRule | undefined {
  const exact = QUALITY_RULES.find((r) => r.id === code);
  if (exact) return exact;
  return QUALITY_RULES.find((r) => r.id.endsWith('*') && code.startsWith(r.id.slice(0, -1)));
}

/** The short source shown next to a code in check output: "WCAG 1.4.3", "taste", "craft". */
export function ruleTag(code: string): string | undefined {
  const rule = ruleFor(code);
  if (!rule) return undefined;
  const wcag = /WCAG 2\.2 SC ([\d.]+)/.exec(rule.source);
  if (wcag) return `WCAG ${wcag[1]}`;
  if (rule.id === 'a11y-*') return 'WCAG';
  if (rule.source.startsWith('Kit taste')) return 'taste';
  if (rule.source.startsWith('Kit brand')) return 'brand';
  return 'craft';
}

/** The catalogue rules a craft doc carries that a check enforces, for the brief's "checked after the build" lines. */
export function checkedRulesForCraft(doc: string): QualityRule[] {
  return QUALITY_RULES.filter((r) => r.enforcement === 'check' && r.craft?.doc === doc);
}

/** docs/reference/quality-rules.md, generated from the catalogue. */
export function renderQualityRulesDoc(): string {
  const enforcement: Record<RuleEnforcement, string> = { check: 'Checked', critic: 'Critic', guidance: 'Guidance only' };
  const lines = [
    '# Quality rules',
    '',
    '<!-- Generated from packages/core/src/content/qualityRules.ts by `npm run generate:quality-rules`. Do not edit by hand. -->',
    '',
    'Every design-quality rule Feima Design follows, once: what it asks, where it comes from, and who enforces it. **Checked** rules are measured by `check_feima_design_artifact` (and many by `audit_feima_design_site`); the id is the finding\'s check code. **Critic** rules are judged by the design critic. **Guidance only** rules are in the craft docs the agent reads before building, and nothing measures them yet. See [How Feima Design keeps designs good](../guides/design-quality.md).',
    '',
  ];
  const counts = { check: 0, critic: 0, guidance: 0 };
  for (const r of QUALITY_RULES) counts[r.enforcement]++;
  lines.push(`${QUALITY_RULES.length} rules: ${counts.check} checked, ${counts.critic} judged by the critic, ${counts.guidance} guidance only.`, '');
  const cell = (s: string) => s.replace(/\|/g, '\\|');
  for (const g of RULE_GROUPS) {
    const rules = QUALITY_RULES.filter((r) => r.group === g.id);
    if (rules.length === 0) continue;
    lines.push(`## ${g.title}`, '', '| Rule | Asks | Source | Enforced | Craft doc |', '|---|---|---|---|---|');
    for (const r of rules) {
      const craft = r.craft ? `${r.craft.doc}: ${r.craft.heading}` : '';
      const enforced = r.enforcement === 'check' ? `${enforcement.check}${r.severity ? ` (${r.severity})` : ''}` : enforcement[r.enforcement];
      lines.push(`| \`${r.id}\` ${cell(r.title)} | ${cell(r.principle)} | ${cell(r.source)} | ${enforced} | ${cell(craft)} |`);
    }
    lines.push('');
  }
  return lines.join('\n');
}
