# Quality rules

<!-- Generated from packages/core/src/content/qualityRules.ts by `npm run generate:quality-rules`. Do not edit by hand. -->

Every design-quality rule Feima Design follows, once: what it asks, where it comes from, and who enforces it. **Checked** rules are measured by `check_feima_design_artifact` (and many by `audit_feima_design_site`); the id is the finding's check code. **Critic** rules are judged by the design critic. **Guidance only** rules are in the craft docs the agent reads before building, and nothing measures them yet. See [How Feima Design keeps designs good](../guides/design-quality.md).

112 rules: 103 checked, 7 judged by the critic, 2 guidance only.

## Accessibility

| Rule | Asks | Source | Enforced | Craft doc |
|---|---|---|---|---|
| `contrast` Text contrast | Body text reaches 4.5:1 and large text 3:1 against what is behind it. | WCAG 2.2 SC 1.4.3 | Checked (error) | accessibility-baseline: Color contrast |
| `state-contrast` Contrast on hover and focus | Text stays readable in every interactive state, not only at rest. | WCAG 2.2 SC 1.4.3 | Checked (warning) | accessibility-baseline: Color contrast |
| `non-text-contrast` Field outlines and focus rings | The boundary of a form field and a focus ring stand out 3:1 against the background. | WCAG 2.2 SC 1.4.11 | Checked (warning) | accessibility-baseline: Focus visibility |
| `focus-visible` Visible keyboard focus | Every interactive element shows where keyboard focus is. | WCAG 2.2 SC 2.4.7 | Checked (error) | accessibility-baseline: Focus visibility |
| `tap-target` Tap target size | Targets are at least 24 × 24 px, or have that much room around them. | WCAG 2.2 SC 2.5.8 | Checked (warning) | accessibility-baseline: Touch targets |
| `reflow` Reflow at 320 px | Content works at 320 CSS px wide without sideways scrolling or clipping. | WCAG 2.2 SC 1.4.10 | Checked (error) | accessibility-baseline: Keyboard operability and semantic structure |
| `large-text-overflow` Layout with larger text | The layout holds when the reader sets a larger text size. | WCAG 2.2 SC 1.4.4 | Checked (warning) | accessibility-baseline: Keyboard operability and semantic structure |
| `zoom-disabled` Zoom allowed | People can pinch to zoom on phones. | WCAG 2.2 SC 1.4.4 | Checked (error) | accessibility-baseline: Keyboard operability and semantic structure |
| `text-spacing` Wider text spacing | Text still fits when readers widen line, letter, word and paragraph spacing. | WCAG 2.2 SC 1.4.12 | Checked (error) | accessibility-baseline: Keyboard operability and semantic structure |
| `reduced-motion` Reduced motion honoured | Long or looping motion stops when the reader asks for reduced motion. | WCAG 2.2 SC 2.3.3 | Checked (warning) | accessibility-baseline: Reduced motion and flashing |
| `missing-alt` Alt text | Meaningful images have a text alternative; decorative ones have alt="". | WCAG 2.2 SC 1.1.1 | Checked (error) | accessibility-baseline: Keyboard operability and semantic structure |
| `a11y-*` Built for screen readers and keyboards | Page language, title, headings, landmarks, form labels, names for buttons and links, and ARIA are correct, as axe-core checks them. | WCAG 2.2 A and AA (axe-core) | Checked (error) | accessibility-baseline: Keyboard operability and semantic structure |
| `horizontal-scroll` No sideways scrolling on phones | Nothing is wider than a phone screen. | Kit craft rule (WCAG 1.4.10 at phone width) | Checked (error) | accessibility-baseline: Keyboard operability and semantic structure |
| `missing-viewport` Phone layout switched on | The page has a viewport meta tag so phones lay it out at their own width. | Kit craft rule (WCAG 1.4.10 on phones) | Checked (error) | accessibility-baseline: Keyboard operability and semantic structure |
| `guide:keyboard-order` Keyboard order | Tab order follows the reading order and nothing traps focus. | WCAG 2.2 SC 2.1.1, 2.1.2, 2.4.3 | Guidance only | accessibility-baseline: Keyboard operability and semantic structure |

## Colour

| Rule | Asks | Source | Enforced | Craft doc |
|---|---|---|---|---|
| `accent-count` Accent discipline | The accent marks the one or two things that matter on a screen, not decoration; more than three accented elements in one screen is a clear miss. | Kit craft rule | Checked (warning) | color: Accent discipline |
| `dark-hardcoded-surface` Surfaces follow the scheme | In dark mode, large panels turn dark with the page instead of keeping a hard-coded light background. | Kit craft rule | Checked (warning) | color: Dark themes |
| `dark-invisible-asset` Logos and icons visible in dark mode | Images and icons stay visible against the dark background (the check reports under 1.5:1). | Kit craft rule (WCAG 2.2 SC 1.4.11 in spirit) | Checked (warning) | color: Dark themes |
| `dark-mode-missing` Dark mode when asked | A design whose brief asks for dark mode or a theme switch declares a dark scheme. | Kit craft rule | Checked (info) | color: Dark themes |

## Typography and layout

| Rule | Asks | Source | Enforced | Craft doc |
|---|---|---|---|---|
| `type-scale` Type scale | Headings use the design system's type scale and its display and body fonts. | Kit craft rule | Checked (warning) | typography: Type scale |
| `min-type` Minimum text size | Text is large enough to read at the design's size and distance. | Kit craft rule | Checked (warning) | typography: Type scale |
| `line-length` Line length | Running text stays around 45 to 75 characters per line; the check reports paragraphs over 90 at desktop width. | Kit craft rule (Bringhurst) | Checked (warning) | typography: Line length |
| `leading` Line height | Body text has comfortable leading (the check reports below 1.3 or above 1.9); headings over 32 px are set tighter (above 1.4 is reported). | Kit craft rule | Checked (warning) | typography: Line height (leading) |
| `spacing-scale` Spacing on the scale | Padding, margins and gaps use the design system's spacing steps (more than 2 px off every --space-* step is reported). | Kit craft rule | Checked (warning) | typography-hierarchy: Spacing as hierarchy |
| `overflow` Text fits its box | No text is clipped or runs out of its container. | Kit craft rule | Checked (error) |  |
| `overlap` Nothing covers text | No element sits on top of text. | Kit craft rule | Checked (error) |  |
| `safe-area` Safe area | Important content stays inside the format's safe area. | Kit craft rule (print and platform specs) | Checked (warning) |  |
| `corner-clearance` Corner clearance | Rounded corners don't clip content. | Kit craft rule | Checked (warning) |  |
| `broken-asset` Everything loads | Images, styles, fonts and scripts the page asks for all load. | Kit craft rule | Checked (warning) |  |
| `page-weight` Page weight on a phone | A phone load stays within the download and request budget. | Web performance practice | Checked (warning) |  |
| `hairline` No hairlines in print | Printed lines are at least 0.25 pt thick, so they don't vanish or break up. | Print practice | Checked (warning) |  |
| `rich-black-text` Small text in plain black | Small printed text uses 100% black ink, not four-colour black, so it stays sharp. | Print practice | Checked (info) |  |
| `printed-transparency` Paper shows where nothing is painted | Unpainted areas of a print piece show the paper; that is a choice, not an accident. | Print practice | Checked (info) |  |
| `side-order` Fronts and backs in order | A double-sided piece lists each front followed by its back, so the printer pairs them right. | Print practice | Checked (warning) |  |
| `proofread` Facts to confirm | Names, dates, emails, phone numbers, links and handles are checked by a person before printing. | Print practice | Checked (info) |  |
| `template-lock` Locked parts stay as the template | A design made from a brand template changes only its slots; layout, logo, colours and type come from the template. | Kit brand rule | Checked (error) |  |
| `slot-empty` Required slots filled | Every required slot of a template has a value. | Kit brand rule | Checked (error) |  |
| `slot-too-long` Slot values within their limits | A slot holds no more words than the template was designed for. | Kit brand rule | Checked (error) |  |
| `slot-too-short` Slot values long enough | A slot holds at least as many words as the template expects. | Kit brand rule | Checked (warning) |  |
| `template-outdated` On the template's current version | Designs made from a template follow its latest version. | Kit brand rule | Checked (info) |  |
| `image-ppi` Image resolution | Printed images have enough pixels for their printed size. | Print practice (300 ppi) | Checked (warning) |  |
| `font-fallback-text` Text the font can set | Text set in a kit-built display font uses only characters the font has; the rest show in the fallback font. | Kit craft rule | Checked (warning) |  |

## Motion

| Rule | Asks | Source | Enforced | Craft doc |
|---|---|---|---|---|
| `motion-slow-ui` UI transitions fast enough | Interface transitions finish quickly so the UI feels responsive. | Kit craft rule | Checked (warning) | animation-discipline: Duration thresholds |
| `motion-linear-ui` Eased UI transitions | Interface motion eases rather than moving linearly. | Kit craft rule | Checked (warning) | animation-discipline: Curve vs spring |
| `motion-layout-property` Animate transform and opacity | Animations move transform and opacity, not layout properties. | Kit craft rule (browser rendering) | Checked (warning) | animation-discipline: Common mistakes (lint these) |
| `motion-crowded` Not too much moving | Few things move at once, so motion directs attention. | Kit craft rule | Checked (warning) | animation-discipline: When motion earns its place |
| `motion-off-vocabulary` Motion on the scale | Durations and easings come from the design system's motion vocabulary. | Kit craft rule | Checked (warning) | animation-discipline: Duration thresholds |
| `motion-no-reduced-path` Reduced-motion path | Every animation has a reduced-motion alternative. | WCAG 2.2 SC 2.3.3 | Checked (warning) | animation-discipline: Reduced motion |

## The generic "AI" look

| Rule | Asks | Source | Enforced | Craft doc |
|---|---|---|---|---|
| `slop-glow` Stock indigo glows and gradients | Accents and backgrounds come from the brand, not the default indigo and purple-blue glow. | Kit taste rule | Checked (warning) | anti-ai-slop: The seven cardinal sins |
| `card-row` Rows of identical cards | A section leads with one point rather than three equal icon cards. | Kit taste rule | Checked (warning) | anti-ai-slop: Soft tells (P1 — should fix) |
| `uniform-surface` Every card the same | Surfaces differ by importance; not every box has one radius and one shadow. | Kit taste rule | Checked (warning) | anti-ai-slop: Soft tells (P1 — should fix) |
| `intent` Actions look like what they do | The main action stands out and destructive actions look destructive. | Kit taste rule (Von Restorff) | Checked (warning) | ux-writing: Destructive actions |
| `template-look` Template look | A page doesn't combine several stock template patterns. | Kit taste rule | Checked (warning) | anti-ai-slop: The seven cardinal sins |
| `gradient-text` Solid headings | Heading text is a solid colour, not a gradient clipped to the text. | Kit taste rule (Impeccable study) | Checked (warning) | anti-ai-slop: The seven cardinal sins |
| `nested-cards` No cards in cards | A card-like box does not sit inside another card. | Kit taste rule (Impeccable study) | Checked (warning) | anti-ai-slop: Soft tells (P1 — should fix) |
| `icon-tile-stack` No icon tiles over every heading | Feature sections don’t stack an icon in a tinted tile above each heading. | Kit taste rule (Impeccable study) | Checked (warning) | anti-ai-slop: Soft tells (P1 — should fix) |
| `hero-eyebrow-chip` No eyebrow chip | The hero heading has no pill label stacked above it. | Kit taste rule (Impeccable study) | Checked (warning) | anti-ai-slop: Soft tells (P1 — should fix) |
| `kicker-above-heading` Kickers used sparingly | Small upper-case labels above headings appear once, not on every section. | Kit taste rule (Impeccable study) | Checked (warning) | anti-ai-slop: Polish tells (P2 — nice to fix) |
| `gray-on-color` No grey on colour | Text on a saturated background is a tint or shade of it, white or near-black, not neutral grey. | Kit taste rule (Impeccable study) | Checked (warning) | color: Contrast minimums |
| `hard-offset-shadow` No stock hard shadows | Zero-blur offset shadows are a signature, not on every element. | Kit taste rule (Impeccable study) | Checked (warning) | anti-ai-slop: Polish tells (P2 — nice to fix) |
| `italic-serif-display` No default italic serif hero | The hero heading is not an italic serif unless the brand asks for it. | Kit taste rule (Impeccable study) | Checked (warning) | anti-ai-slop: Polish tells (P2 — nice to fix) |
| `overused-font` No default font | Body and hero fonts are chosen as tokens, not Inter, Roboto, Arial, Open Sans or the system stack by default. | Kit taste rule (Impeccable study) | Checked (warning) | anti-ai-slop: The seven cardinal sins |
| `cream-palette` No stock cream background | The page background is not the warm cream of AI editorial pages unless a token chose it. | Kit taste rule (Impeccable study) | Checked (warning) | anti-ai-slop: Soft tells (P1 — should fix) |
| `em-dash-overuse` Em dashes in moderation | English body copy has at most one em dash per 100 words. | Kit taste rule (Impeccable study) | Checked (warning) | anti-ai-slop: Soft tells (P1 — should fix) |
| `marketing-buzzword` No stock buzzwords | English headings and buttons avoid stock marketing words (seamless, unlock, supercharge). | Kit taste rule (Impeccable study) | Checked (warning) | anti-ai-slop: Soft tells (P1 — should fix) |
| `monotonous-spacing` Varied section rhythm | Sections do not all share one vertical padding. | Kit taste rule (Impeccable study) | Checked (warning) | typography-hierarchy: Spacing as hierarchy |
| `emoji` No emoji as icons | Icons are drawn, not emoji, which render differently on every machine. | Kit taste rule | Checked (warning) | anti-ai-slop: The seven cardinal sins |
| `value-range` A clear light and a clear dark | The first screen or card spans at least 45 points of lightness between its 2nd and 98th percentile, so it is neither muddy nor washed out. | Kit taste rule (gallery-grade bar) | Checked (warning) | color: Contrast minimums |
| `palette-harmony` One palette | Colours covering 2% or more of the design sit within 20° of hue of the design system's colours, or are neutrals. | Kit taste rule (gallery-grade bar) | Checked (warning) | color: Palette structure |
| `missing-imagery` A picture that carries it | Posters, social posts, landing pages and menus give at least 15% of the first screen or card to a photo or illustration. | Kit taste rule (gallery-grade bar) | Checked (warning) |  |
| `critic:visual-appeal` Visual appeal | Picture, light, palette, depth and finish make a designer stop on it; gallery candidates score 4 or more of 5. | Kit critic rubric (gallery-grade bar) | Critic |  |

## States, flows and copy

| Rule | Asks | Source | Enforced | Craft doc |
|---|---|---|---|---|
| `state-missing` Loading, empty and error states | Every list, form and data view has its loading, empty and error states. | Kit craft rule | Checked (warning) | state-coverage: The five required states |
| `stress-overflow` Long content holds | Long names, numbers and translations don't break the layout. | Kit craft rule | Checked (warning) | product-ui: Records |
| `stress-truncation` Truncation shows the full value | Truncated text can still be read in full. | Kit craft rule | Checked (warning) | product-ui: Tables and lists |
| `dead-control` Controls that do something | Every button and link on a prototype leads somewhere or changes something. | Kit craft rule | Checked (warning) |  |
| `screen-economy` Something to do on the first screen | The first phone screen has an action. | Kit craft rule (Fitts's law) | Checked (warning) |  |
| `guide:clear-buttons` Buttons say what they do | Button labels name the action ("Save changes", not "Submit"). | Kit craft rule | Guidance only | ux-writing: Buttons and links |

## Brand and tokens

| Rule | Asks | Source | Enforced | Craft doc |
|---|---|---|---|---|
| `brand-off-palette` Colours from the brand | Large fills use the brand's own colours. | Kit brand rule | Checked (warning) |  |
| `brand-font` Fonts from the brand | Text uses the brand's fonts. | Kit brand rule | Checked (warning) |  |
| `brand-mark-missing` Logo shown | A design on a brand with a logo shows it. | Kit brand rule | Checked (warning) |  |
| `token-hardcoded` Tokens, not hard-coded values | Colours and sizes that have a token use it. | Kit craft rule | Checked (warning) |  |
| `token-undefined` Tokens that exist | Every var(--token) used is defined. | Kit craft rule | Checked (error) |  |

## Usability

| Rule | Asks | Source | Enforced | Craft doc |
|---|---|---|---|---|
| `critic:purpose-hierarchy` Purpose and hierarchy | In five seconds you can tell what this is and what to do; one thing leads. | Nielsen: aesthetic and minimalist design; Hick's law; Von Restorff | Critic | laws-of-ux: Decision-making |
| `critic:grouping` Grouping | Related things sit together and look like a group. | Laws of UX: proximity, common region | Critic | laws-of-ux: Perception and visual grouping |
| `critic:real-world-words` The reader's words | Copy uses the reader's words, not internal terms. | Nielsen: match between the system and the real world | Critic | ux-writing: Mechanics |
| `critic:system-status` System status and recovery | People can see where they are and what is happening, and errors say how to recover. | Nielsen: visibility of system status; recognise, diagnose and recover from errors | Critic | state-coverage: Error state composition |
| `critic:user-control` Control, error prevention and reach | Every step has a way back, destructive actions can be undone or confirmed, and the main action is easy to reach. | Nielsen: user control and freedom, error prevention; Fitts's law | Critic | laws-of-ux: Interaction and motor |
| `critic:consistency` Consistency and standards | The same kind of action looks the same everywhere, and app screens follow their platform. | Nielsen: consistency and standards; Jakob's law | Critic | laws-of-ux: Behavior and expectation |

## SVG files, logos and icons

| Rule | Asks | Source | Enforced | Craft doc |
|---|---|---|---|---|
| `svg-unsafe` Safe, self-contained SVG | An SVG holds no scripts, event handlers, outside links or stylesheets, so every app opens it the same way and it can run no code. | Kit craft rule (OWASP SVG guidance) | Checked (error) |  |
| `svg-no-viewbox` SVG scales | An SVG has a viewBox, so it scales to any size without clipping. | SVG 1.1 / SVG 2 | Checked (error) |  |
| `svg-no-title` SVG has a name | A meaningful SVG has a <title> first, so screen readers and file browsers can name it (decorative icons are exempt). | WCAG 2.2 SC 1.1.1 | Checked (warning) |  |
| `svg-raster-embedded` Vectors, not pictures | An SVG design is drawn with shapes; embedded pictures don't scale and add weight. | Kit craft rule | Checked (warning) |  |
| `svg-size` SVG file size | Web SVGs stay under 200 KB (logos usually under 20 KB), and Canva uploads under 3 MB. | Kit craft rule (Canva upload limits) | Checked (warning) |  |
| `svg-nodes` SVG element count | An SVG keeps under 5,000 elements so it opens and edits quickly. | Kit craft rule | Checked (warning) |  |
| `svg-precision` Coordinate precision | Coordinates need no more than 2 or 3 decimals; more adds weight and nothing you can see. | Kit craft rule (SVGO defaults) | Checked (info) |  |
| `svg-profile-*` Fits the target app | An SVG export avoids what its target drops or changes: live text for Canva and print, CSS for Office, gradients, filters and masks where they flatten. | Kit craft rule (Canva, Office, Figma import notes) | Checked (warning) |  |
| `svg-small-detail` Legible at small sizes | Favicons, marks and icons keep strokes and gaps of at least 1 px at 16 px (logos at 32 px), so details don't vanish or merge. | Kit craft rule (favicon and app icon guidelines) | Checked (warning) |  |
| `logo-one-colour` One-colour logo | The one-colour version uses one colour, so it works for stamps, embroidery and single-ink print. | Kit craft rule (brand identity practice) | Checked (error) |  |
| `logo-reversed-contrast` Reversed logo contrast | The reversed version reads on its dark ground at 4.5:1 or more. | WCAG 2.2 SC 1.4.11 (raised to text contrast for logos) | Checked (error) |  |
| `logo-mark-shape` Square mark | Marks and favicons are square within 10%, since app icons, favicons and avatars crop to a square. | Kit craft rule (platform icon guidelines) | Checked (warning) |  |
| `icon-stroke-mismatch` One stroke per icon set | Every icon in a set uses the same stroke width and cap. | Kit craft rule (Lucide and Material icon guidelines) | Checked (warning) |  |
| `icon-off-grid` Icons on the grid | Horizontal and vertical edges sit on the half-unit grid of a 24 grid, so they stay crisp at 24 px. | Kit craft rule (Lucide icon guidelines) | Checked (warning) |  |
| `icon-optical-size` Icons look the same size | No icon carries much more ink than the set or reaches into the 1-unit padding. | Kit craft rule (keyline shapes) | Checked (info) |  |
| `font-glyph-file` Glyph files on the font grid | Each glyph SVG has viewBox="0 0 <advance> <units per em>", so its width is its advance and its height the em. | Kit craft rule | Checked (error) |  |
| `font-missing-glyph` Every promised character | A font has a glyph for every character it declares, so text never drops into the fallback font. | Kit craft rule | Checked (error) |  |
| `font-open-contour` Glyphs draw something | Every glyph is filled shapes or lines with a stroke; elements with no fill and no stroke draw nothing. | Kit craft rule | Checked (error) |  |
| `font-name-clash` An original font name | A home-made font never takes the name of a well-known font, so apps don't load the other one and no trademark is borrowed. | Kit craft rule | Checked (error) |  |
| `font-off-metrics` Letters on the lines | Capitals and digits sit on the baseline and reach the cap height (lowercase the x-height), passing them only by the overshoot. | Type design practice | Checked (warning) |  |
| `font-stem-mismatch` Even weight | Vertical stems in a font are within 10% of each other, so no letter looks bolder. | Type design practice | Checked (warning) |  |
| `font-small-size` Counters stay open | Gaps and counters are at least a pixel at 16 px, or the font is kept to headline sizes. | Type design practice | Checked (info) |  |
| `font-spacing` Even spacing | Straight sides share one side bearing and round sides another, so words look evenly spaced. | Type design practice | Checked (warning) |  |
| `font-kerning-pair` Kerned awkward pairs | Pairs such as AV, LT and TA, which leave a hole, are kerned. | Type design practice | Checked (info) |  |
