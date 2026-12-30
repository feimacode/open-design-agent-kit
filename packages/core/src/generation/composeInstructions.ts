// New, minimal instruction composer for this project — NOT a port of
// open-design's composeSystemPrompt(). See ../vendored/SOURCE.md for why.
import { checkedRulesForCraft } from '../content/qualityRules';
import type { CraftSection, SkillMode } from '../content/contentIndex';
import type { PlannedDirection } from './explorationPlan';
import { composeCanvasSection, composeFluidCanvasSection, type CanvasFormat } from '../poster/formats';
import { composeSourceMaterialSection, composeSourceWorkflowSection, type SourceContext } from './sourceInstructions';
import { composeDecisionsSection, composeRegisterBriefNote, type BriefDecisions } from './briefDecisions';
import { composeRecentDesignsSection, type RecentDesignsContext } from '../workspace/designHistory';
import { composeScreenSpecSection } from './screenDecisions';
import { composeFlowSection, type FlowPlan } from './flowPlan';
import { composeBaseScreenSection } from './baseScreen';
import { parseTokensCss } from './designSystemTokens';
import { composeRedesignSection, type RedesignContext } from './contentInventory';

const CRAFT_SLUG = /^[a-z0-9][a-z0-9-]*$/;

function normalizeCraftSlugs(values: readonly string[] | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values ?? []) {
    if (typeof value !== 'string') continue;
    const slug = value.trim().toLowerCase();
    if (!CRAFT_SLUG.test(slug) || seen.has(slug)) continue;
    seen.add(slug);
    out.push(slug);
  }
  return out;
}

export interface CraftRequirements {
  /** The skill's `od.craft.requires`. */
  skillRequires?: readonly string[];
  /** The skill's mode: decks always get `typography`. */
  skillMode?: SkillMode;
  /** The active design system's manifest `craft.applies`. */
  designSystemApplies?: readonly string[];
  /** The active design system's manifest `craft.exemptions`. */
  designSystemExemptions?: readonly string[];
}

/**
 * The craft docs for one brief, resolved as upstream Open Design does
 * (`resolveCraftRequirements` + `loadCraftSections` in apps/daemon/src/craft.ts,
 * open-design 7abd6fc2b1; openspec match-upstream-craft-selection): the
 * skill's requires, the design system's applies and `typography` for decks,
 * minus the design system's exemptions, deduplicated in that order. Slugs
 * with no craft doc are skipped, so skills can name docs not written yet.
 * A design system's `craft.suggested` list is metadata and isn't used.
 */
/** The craft requirements of a skill and the design system applied with it. */
export function craftRequirementsFor(
  skill: { craftRequires?: readonly string[]; mode?: SkillMode },
  designSystem?: { craftApplies?: readonly string[]; craftExemptions?: readonly string[] },
): CraftRequirements {
  return { skillRequires: skill.craftRequires, skillMode: skill.mode, designSystemApplies: designSystem?.craftApplies, designSystemExemptions: designSystem?.craftExemptions };
}

export function resolveCraftSections(all: CraftSection[], req: CraftRequirements): CraftSection[] {
  const requested = normalizeCraftSlugs([...(req.skillRequires ?? []), ...(req.designSystemApplies ?? []), ...(req.skillMode === 'deck' ? ['typography'] : [])]);
  const excluded = new Set(normalizeCraftSlugs(req.designSystemExemptions));
  const byId = new Map(all.map((section) => [section.id, section]));
  return requested.filter((slug) => !excluded.has(slug)).flatMap((slug) => byId.get(slug) ?? []);
}

export interface CollectionSiblingScreen {
  role: string;
  title: string;
}

export interface CollectionContext {
  collectionName: string;
  index: number;
  total: number;
  role: string;
  siblingScreens: CollectionSiblingScreen[];
}

export interface ExplorationDirectionContext {
  explorationId: string;
  explorationTitle: string;
  direction: PlannedDirection;
  /** The other directions in this exploration, in plan order. */
  siblings: Array<{ id: string; label: string }>;
  index: number;
  total: number;
  /** `sketch` while exploring; `full` when building out the chosen direction. */
  fidelity: 'sketch' | 'full';
  skillMode: SkillMode;
  /** True when an active design system was deliberately left out for a visual exploration. */
  designSystemSetAside?: boolean;
  /** Build-out only: the registered sketch to extend. */
  startingPointPath?: string;
}

/** What "sketch" means for each kind of output. See design.md decision 4. */
export function sketchFidelityText(mode: SkillMode): string {
  if (mode === 'deck') {
    return 'Produce a **cover slide plus two content slides** only, not the whole deck. Make them representative of how the rest would look.';
  }
  if (mode === 'prototype' || mode === 'template' || mode === 'other') {
    return 'Produce **one screen**: what sits above the fold plus one key section below it, not the whole page. Make that one screen fully designed rather than a wireframe.';
  }
  return 'Produce **one representative view** of the output, not the full set.';
}

function bindingGuidance(direction: PlannedDirection): string {
  if (direction.axis === 'visual') {
    return "Bind this direction's `:root` palette and font stacks **verbatim**; do not improvise palette values. Honour its posture cues in layout, border, radius and accent choices.";
  }
  if (direction.axis === 'structure') {
    return "Keep the active design system's tokens exactly (if any). This direction changes **structure only**: layout, order and density. Apply its cues literally.";
  }
  return 'Follow this direction literally; it is what makes this version different from the others.';
}

function explorationSection(ctx: ExplorationDirectionContext): string {
  const { direction } = ctx;
  const parts: string[] = [];
  if (ctx.fidelity === 'sketch') {
    parts.push(
      `\n\n## Exploration — direction ${ctx.index} of ${ctx.total}: ${direction.label}\n\nThis is one of ${ctx.total} deliberately different directions for the same brief, in the exploration "${ctx.explorationTitle}". The user will compare them side by side and pick one, so **divergence matters more than polish**. ${bindingGuidance(direction)}\n\n${direction.spec.trim()}`,
    );
    if (ctx.siblings.length > 0) {
      parts.push(
        `\n\n### Differ from the other directions\n\nThe other directions in this exploration are:\n\n${ctx.siblings
          .map((s) => `- ${s.label} (\`${s.id}\`)`)
          .join('\n')}\n\nDo **not** resemble them. A person looking at all ${ctx.total} thumbnails side by side should see a different idea, not the same layout recoloured: vary the hero pattern, grid rhythm and type scale, not only the colours. Don't read their files.`,
      );
    }
    parts.push(`\n\n### Fidelity: sketch\n\n${sketchFidelityText(ctx.skillMode)} Use real copy where the brief gives it, and honest labelled placeholders otherwise.`);
  } else {
    parts.push(
      `\n\n## Build out the chosen direction: ${direction.label}\n\nThe user compared ${ctx.total} directions in the exploration "${ctx.explorationTitle}" and chose this one. Build it out at **full fidelity** (the complete page, deck or view the skill calls for). ${bindingGuidance(direction)}\n\n${direction.spec.trim()}`,
    );
    if (ctx.startingPointPath) {
      parts.push(
        `\n\n### Starting point\n\nRead the chosen sketch at \`${ctx.startingPointPath}\` with your own file tools and extend it, keeping its look, structure and copy. Leave the sketch file itself unchanged; write the full version to the output path below.`,
      );
    }
  }
  if (ctx.designSystemSetAside) {
    parts.push('\n\n### Design system set aside\n\nThe workspace has an active design system, but this is a **visual** exploration, so it is deliberately not applied here. Use this direction\'s tokens instead.');
  }
  return parts.join('');
}

/** The direction-specific part of an exploration brief: direction spec, divergence, fidelity, and Output. */
export function composeExplorationDirectionInstructions(ctx: ExplorationDirectionContext, suggestedEntryPath: string): string {
  const registerIds =
    ctx.fidelity === 'sketch'
      ? `**explorationId \`${ctx.explorationId}\` and directionId \`${ctx.direction.id}\`** so it joins the exploration's comparison page`
      : `**explorationId \`${ctx.explorationId}\` but no directionId** (this is the built-out version, not a sketch), so the comparison page links to it`;
  return (
    explorationSection(ctx) +
    `\n\n## Output\n\nWrite the entry file at exactly \`${suggestedEntryPath}\` (don't rename it). Write any supporting files as siblings in that directory. After writing all files, call register_feima_design_artifact with that entry path, a kind, a title, the supporting file paths (relative to the entry file's own directory), and ${registerIds}.`
  );
}

export interface ComposeInstructionsInput {
  skillName: string;
  skillBody: string;
  designSystemTitle?: string;
  designSystemBody?: string;
  /** The active design system's tokens.css (and any local override after it), for its image treatment (openspec add-gallery-grade-bar). */
  designSystemTokensCss?: string;
  craftSections?: CraftSection[];
  brief: string;
  suggestedEntryPath: string;
  /** Framework names detected in the workspace's own package.json (see appDetection.ts), if any. */
  existingAppFrameworks?: string[];
  /** Set when this artifact is one screen of a multi-screen design collection — see workspace/collectionScan.ts. */
  collectionContext?: CollectionContext;
  /** Daemon-free replacement/notice for the skill's daemon-backed steps — see hostOverrides.ts. */
  hostOverride?: string;
  /** Set for one direction of a design exploration — see explorationPlan.ts. */
  explorationContext?: ExplorationDirectionContext;
  /**
   * Leave out the file-naming and Output sections. Used for an exploration's
   * shared instructions, where each direction gets its own output section
   * from composeExplorationDirectionInstructions().
   */
  omitOutput?: boolean;
  /** Set when generating from source documents — see sourceInstructions.ts. */
  sourceContext?: SourceContext;
  /** Set when the brief targets a named canvas format — see ../poster/formats.ts. */
  canvasFormat?: CanvasFormat;
  /** With canvasFormat: the fluid (reflowing) contract instead of the fixed one — see ../poster/formats.ts. */
  fluid?: boolean;
  /** The user's answers and the agent's assumptions — see briefDecisions.ts. */
  decisions?: BriefDecisions;
  /** Recent designs in the workspace to differ from or match — see ../workspace/designHistory.ts. */
  recentDesigns?: RecentDesignsContext;
  /** The project's PRODUCT.md, already capped (openspec add-impeccable-interop). */
  productContext?: { path: string; text: string };
  /** A project DESIGN.md found while no design system is active (openspec add-impeccable-interop). */
  projectDesignMdPath?: string;
  /** The collection's flow plan and this screen's place in it (openspec add-linked-flows). */
  flowContext?: { plan: FlowPlan; screenId: string; collectionDir: string };
  /** The app's component vocabulary, already composed (openspec add-design-from-app). */
  componentVocabulary?: string;
  /** A redesign's base screen, stored under .bases/ (openspec add-design-from-app). */
  baseScreen?: { path: string; from: string };
  /** A redesign of a live site: its content inventory and audit findings (openspec add-redesign-from-url). */
  redesign?: RedesignContext;
  /** The Motion section for skills that animate, already composed (openspec add-motion-vocabulary). */
  motionSection?: string;
}

/**
 * "Checked in this kit" (openspec add-taste-checks, add-state-accessibility-checks): the craft docs are upstream's,
 * unedited, and anti-ai-slop.md says the daemon's lint-artifact enforces some rules. That linter doesn't run here;
 * check_feima_design_artifact does, so say which rules it reports and under which code.
 */
export function checkedInThisKitNote(craftIds: readonly string[]): string | undefined {
  const lines: string[] = [];
  if (craftIds.includes('anti-ai-slop')) {
    lines.push(
      '- **anti-ai-slop.** The daemon `lint-artifact` linter that section mentions does not run in this kit; nothing blocks on these rules. `check_feima_design_artifact` reports, as warnings: default Tailwind indigo as the accent and purple-blue "trust" gradients or glows (`slop-glow`), emoji in text (`emoji`), h1/h2 off the `--text-*` scale or not in `--font-display`/`--font-body` (`type-scale`), a row of three or four identical icon-heading-text cards (`card-row`), every card with one radius and one shadow (`uniform-surface`), and destructive buttons (delete, remove, discard, erase, revoke, reset, cancel subscription, close account, or `data-intent="destructive"`) not coloured as danger, or a primary action styled like the secondary ones (`intent`); and, once per page, gradient headings (`gradient-text`), cards in cards (`nested-cards`), icons in tinted tiles over headings (`icon-tile-stack`), a pill above the hero heading (`hero-eyebrow-chip`), kickers above three or more headings (`kicker-above-heading`), grey text on colour (`gray-on-color`), hard offset shadows (`hard-offset-shadow`), an italic serif hero (`italic-serif-display`), Inter, Roboto, Arial or the system stack not set by a font token (`overused-font`), a cream background not set by a token (`cream-palette`), more than one em dash per 100 words (`em-dash-overuse`), stock words such as seamless or unlock (`marketing-buzzword`) and five sections with one padding (`monotonous-spacing`). The other rules (left-border cards, invented metrics, filler copy, the section sequence) are not checked: follow them yourself. Fix taste warnings unless the brief or design system asks for that look; `data-od-allow="<code> …"` on an element marks a deliberate exception, never a way to pass. For icons, call `get_feima_design_icons` (the design system\'s icons, else Lucide, in its stroke and size) instead of emoji or icons drawn by hand.',
    );
  }
  if (craftIds.includes('accessibility-baseline')) {
    lines.push(
      '- **accessibility-baseline.** On pages, `check_feima_design_artifact` also forces hover and keyboard focus on up to 60 interactive elements (`state-contrast` for text below 4.5:1 in those states, `focus-visible` as an error when focus shows no visible change), measures tap targets on the phone viewport (`tap-target`, WCAG 2.2 target size: under 24×24 px with no room around them), renders at 320 px wide (`reflow`, an error when the page scrolls sideways or clips text) and with reduced motion (`reduced-motion`, animations still running). Default-state `contrast` is checked too. How the page is built is checked with axe-core (WCAG 2.2 A and AA): page language and title, heading order, a `<main>` landmark, form labels, names for buttons and links, ARIA (`a11y-<rule>`, errors for serious problems), and images without alt text (`missing-alt`). Also `zoom-disabled` (a viewport tag that blocks zoom), `text-spacing` (text that clips with WCAG 1.4.12 spacing; don\'t fix heights on text boxes) and `non-text-contrast` (field borders and focus rings below 3:1). Keyboard order and traps are not checked: follow the rules yourself.',
    );
  }
  if (craftIds.includes('product-ui') || craftIds.includes('state-coverage')) {
    lines.push(
      '- **product-ui and state-coverage.** On app screens, `check_feima_design_artifact` renders each `data-od-state` frame on its own (findings name the state), reports a table, list, fetched panel or form designed only populated (`state-missing`), a toggle, tab or sort control that changes nothing when clicked (`dead-control`), and, with long names and large numbers swapped in, text pushed out of its box (`stress-overflow`) or cut with no way to read it (`stress-truncation`). `data-od-stress="off"` on an element skips it in the stress pass. On a collection, it also reports links to missing screens (`flow-broken-link`), screens with no way forward (`flow-dead-end`, unless `data-od-end`), planned links not built (`flow-unfilled`), a navigation that differs from the shared one (`flow-nav-drift`) and screens nothing links to (`flow-unlinked`).',
    );
  }
  // Every other craft doc with checked rules in the catalogue (openspec add-quality-rule-catalogue): one line naming the codes.
  const handWritten = new Set(['anti-ai-slop', 'accessibility-baseline', 'product-ui', 'state-coverage']);
  for (const id of craftIds) {
    if (handWritten.has(id)) continue;
    const rules = checkedRulesForCraft(id);
    if (rules.length > 0) lines.push(`- **${id}.** Checked after the build: ${rules.map((r) => `${r.title.toLowerCase()} (\`${r.id}\`)`).join(', ')}.`);
  }
  return lines.length > 0 ? `### Checked in this kit\n\n${lines.join('\n')}` : undefined;
}

/**
 * The design system's photo treatment (openspec add-gallery-grade-bar): `--image-treatment`, a CSS
 * filter, or the duotone pair `--image-duotone-dark` / `--image-duotone-light`. Undefined when it has neither.
 */
export function composeImageTreatmentSection(tokensCss: string | undefined): string | undefined {
  if (!tokensCss) return undefined;
  const tokens = parseTokensCss(tokensCss);
  const filter = tokens.get('--image-treatment');
  const dark = tokens.get('--image-duotone-dark');
  const light = tokens.get('--image-duotone-light');
  if (!filter && !(dark && light)) return undefined;
  const lines = ['## Image treatment', '', 'The design system gives every photo one treatment, so pictures from different sources read as one set. Apply it to every photo and illustration in the design, through the token, never by editing the image:'];
  if (filter) lines.push('', `- \`filter: var(--image-treatment)\` on each \`img\` (and on any element with a background photo). It is \`${filter}\`.`);
  if (dark && light) lines.push('', `- Duotone: map the photo's shadows to \`var(--image-duotone-dark)\` (${dark}) and its highlights to \`var(--image-duotone-light)\` (${light}), for example a grayscale photo under a \`mix-blend-mode: multiply\` layer of the light colour on a ground of the dark one, or an SVG \`feComponentTransfer\` filter built from the two.`);
  lines.push('', 'A photo the user swaps in later then takes the same treatment with no further edits.');
  return lines.join('\n');
}

export function composeInstructions(input: ComposeInstructionsInput): string {
  const parts: string[] = [];

  parts.push(
    `# Feima Design generation brief\n\nYou are authoring a new design artifact using the Feima Design skill "${input.skillName}". Follow the skill's workflow below, treat the active design system's tokens (if any) as authoritative, and author the files yourself with your own file-editing tools — do not look for any tool that writes design content on your behalf.\n\n**Everything below is delivered to you as plain text; none of it is a file path you can open.** The skill text, craft rules, and design system notes below are copied verbatim from Open Design's upstream catalog and may mention file names or source paths (e.g. "example.html", "apps/daemon/src/...", a "Resource map" of sibling files) that describe upstream Open Design's own separate codebase or runtime — none of those exist in this workspace or are readable by you. Never search for, open, or navigate to any file path mentioned anywhere below; if you want reference examples, call remix_feima_design_example or list_feima_design_skills instead of searching the filesystem. Treat every path-looking string below as descriptive prose only.`,
  );

  parts.push(`\n\n## User's brief\n\n${input.brief.trim()}`);

  const decisions = composeDecisionsSection(input.decisions);
  if (decisions) parts.push(`\n\n${decisions}`);
  const screenSpec = composeScreenSpecSection(input.decisions?.answers);
  if (screenSpec) parts.push(`\n\n${screenSpec}`);
  const task = input.decisions?.answers?.task?.trim();
  if (task && (input.flowContext || input.craftSections?.some((c) => c.id === 'product-ui'))) {
    parts.push(
      `\n\n## The main task\n\n"${task}" is what someone comes to these screens to do. Make each step of it the most prominent action on its screen, label it with where it leads, and show clearly when it is done.${input.flowContext ? ' In the flow plan, add it to `tasks` as { name, start, end, maxSteps } (the screen it starts on, the screen that shows it is done, and the fewest steps it can take), so the check follows it over the real links and the critic walks it.' : ' The critic walks it on the screenshots.'}`,
    );
  }
  if (input.baseScreen) parts.push(`\n\n${composeBaseScreenSection(input.baseScreen)}`);
  if (input.redesign) parts.push(`\n\n${composeRedesignSection(input.redesign)}`);

  if (input.sourceContext && input.sourceContext.sources.length > 0) {
    parts.push(`\n\n${composeSourceMaterialSection(input.sourceContext)}`);
  }

  if (input.designSystemBody && input.designSystemBody.trim().length > 0) {
    parts.push(
      `\n\n## Active design system${input.designSystemTitle ? ` — ${input.designSystemTitle}` : ''}\n\nTreat the following as authoritative for color, typography, spacing, and component rules. Do not invent tokens outside this palette.\n\n${input.designSystemBody.trim()}`,
    );
  }

  const treatment = composeImageTreatmentSection(input.designSystemTokensCss);
  if (treatment) parts.push(`\n\n${treatment}`);

  if (input.motionSection) parts.push(`\n\n${input.motionSection.trim()}`);

  parts.push(`\n\n## Active skill — ${input.skillName}\n\nFollow this skill's workflow exactly (see the disclaimer above about path-looking text).\n\n${input.skillBody.trim()}`);

  if (input.hostOverride) {
    parts.push(`\n\n## Host override — takes precedence over the skill text above\n\n${input.hostOverride.trim()}`);
  }

  if (input.canvasFormat) {
    const canvas = input.fluid ? composeFluidCanvasSection(input.canvasFormat) : composeCanvasSection(input.canvasFormat);
    parts.push(`\n\n${canvas}\n\nThis canvas takes precedence over any size or fixed layout the skill text above names.`);
  }

  if (input.craftSections && input.craftSections.length > 0) {
    parts.push(
      `\n\n## Craft rules\n\nThis skill applies these craft rules.\n\n${input.craftSections
        .map((s) => `### ${s.id}\n\n${s.body.trim()}`)
        .join('\n\n')}`,
    );
    const checked = checkedInThisKitNote(input.craftSections.map((s) => s.id));
    if (checked) parts.push(`\n\n${checked}`);
  }

  if (input.existingAppFrameworks && input.existingAppFrameworks.length > 0) {
    parts.push(
      `\n\n## This workspace already contains an application\n\nDetected: ${input.existingAppFrameworks.join(', ')}. Before generating, consider looking at a few of its real existing components/pages for actual conventions (styling approach, layout patterns, component structure) with your own file-reading tools, so the artifact you produce is closer to how this app already looks. This does NOT change where or how you write the artifact — it's still a standalone prototype at the output path below, not a real app file; it's purely a nudge toward visual consistency, not a requirement to integrate with the app's code.`,
    );
  }

  if (input.collectionContext) {
    const { collectionName, index, total, role, siblingScreens } = input.collectionContext;
    const siblingsText =
      siblingScreens.length > 0
        ? siblingScreens.map((s) => `- **${s.role}** — "${s.title}"`).join('\n')
        : '(none yet — this is the first screen)';
    parts.push(
      `\n\n## Part of a design collection\n\nThis artifact is screen ${index} of ${total} in the design collection "${collectionName}" — this screen's role: **${role}**. The other screens in this collection so far:\n\n${siblingsText}\n\nKeep this screen visually and stylistically consistent with the others (same design system, same header/nav treatment, same component style) without re-reading their HTML — you already have their role and title above as context. Do not duplicate content that belongs on a different screen.`,
    );
  }

  if (input.flowContext) {
    parts.push(`\n\n${composeFlowSection(input.flowContext.plan, input.flowContext.screenId, input.flowContext.collectionDir)}`);
  }
  // Sample data rules for app screens and flows (openspec add-sample-data).
  if (input.flowContext || input.craftSections?.some((c) => c.id === 'product-ui')) {
    parts.push(`\n\n${composeSampleDataSection(input.flowContext?.collectionDir)}`);
  }
  if (input.componentVocabulary) parts.push(`\n\n${input.componentVocabulary}`);

  const recent = composeRecentDesignsSection(input.recentDesigns, Boolean(input.designSystemBody?.trim()));
  if (recent) parts.push(`\n\n${recent}`);

  if (input.productContext) {
    parts.push(
      `\n\n## Product context\n\nFrom the project's \`${input.productContext.path}\` (who the product is for and why). Use it for audience, tone and constraints; the brief above wins where they differ.\n\n${input.productContext.text}`,
    );
  }
  if (input.projectDesignMdPath && !input.designSystemBody?.trim()) {
    parts.push(
      `\n\n## Project DESIGN.md found\n\nThis project has \`${input.projectDesignMdPath}\` describing its visual system, and no Feima Design design system is active. Before building, offer once to make it the active design system: call create_feima_design_design_system with name and brief taken from that file (read it yourself), write the DESIGN.md and tokens.css it asks for, then set_active_design_system. Never edit \`${input.projectDesignMdPath}\` itself.`,
    );
  }

  if (input.sourceContext && input.sourceContext.sources.length > 0) {
    parts.push(`\n\n${composeSourceWorkflowSection(input.sourceContext)}`);
  }

  if (input.explorationContext) {
    parts.push(composeExplorationDirectionInstructions(input.explorationContext, input.suggestedEntryPath));
    return parts.join('');
  }
  if (input.omitOutput) return parts.join('');

  parts.push(
    `\n\n## Semantic output file names\n\nChoose a short semantic filename derived from the brief, product, or artifact type rather than always writing \`index.html\`. Good examples: \`coffee-shop-landing.html\`, \`investor-pitch-deck.html\`, \`refund-dashboard.html\`. Use \`index.html\` only when the skill's own convention requires a fixed entry name.`,
  );

  parts.push(
    `\n\n## Output\n\nAuthor the artifact's entry file at \`${input.suggestedEntryPath}\` (adjust the filename to follow the semantic-naming guidance above, or the skill's own fixed-name convention, but keep it under the same directory). Write any supporting files (stylesheets, scripts, imported assets) as siblings under that directory. After writing all files, call register_feima_design_artifact with the entry path, a kind, a title, and the supporting file paths (relative to the entry file's own directory)${input.canvasFormat ? `, and \`format: "${input.canvasFormat.id}"\`` : ''} so it is recognized as a Feima Design artifact. ${composeRegisterBriefNote(input.decisions)}`,
  );

  return parts.join('');
}

/** The "Sample data" section: one data file, binds and repeats, and the rules that make the data realistic. */
export function composeSampleDataSection(collectionDir: string | undefined): string {
  const where = collectionDir
    ? `\`${collectionDir}/_shared/data.json\`, once for the whole flow, before the first screen (if it already exists, read it and add to it; don't start again)`
    : '`<name>.data.json` beside the screen (`orders.html` → `orders.data.json`)';
  return [
    '## Sample data',
    '',
    `Write the data this screen shows to one JSON file, ${where}, and bind the screen to it, so every screen shows the same records and a developer gets them as mocks.`,
    '',
    '- **The file:** `{ "locale": "de-DE", "currency": "EUR", "invoices": [ … ], "customers": [ … ] }`. Named lists of records, with ids, so screens can point at the same one.',
    '- **Binds:** `data-od-bind="invoices[2].total"` fills an element\'s text; `data-od-bind-src`, `data-od-bind-href` and so on fill an attribute. `data-od-format="currency"` (or `date`, `datetime`, `time`, `number`, `percent`) formats the value with the file\'s locale and currency; `data-od-empty="—"` is shown for a missing value.',
    '- **Repeats:** write one row or card with `data-od-repeat="invoices"` and the kit renders one copy per record. Inside it, paths starting with `.` are the current record\'s fields (`data-od-bind=".customer"`); a nested `data-od-repeat=".lines"` works the same way. Keep the template\'s own text realistic: it is what a raw file shows.',
    '- **Realistic, not tidy:** at least 12 rows in any table or list; names from very short to very long (at least one over 30 characters, written for this product and locale, not copied from an example); a zero, a negative where the field allows, and a number at least a hundred times the typical one; one record with an optional field left `null`; dates spread over weeks, in ISO form (`2026-03-04`), formatted by the kit. Use names, currency and addresses from the user\'s locale.',
    '- **No invented facts:** never make up real companies\' prices, real people\'s details, or figures the brief didn\'t give; use plausible, clearly fictional values instead.',
    '- **Counts the brief names are promises:** "6 products" means six records render.',
    '',
    'The check reports binds to data that isn\'t in the file (`sample-data-missing`), lists with fewer than 12 records or no long value (`sample-data-thin`), and fewer items than the brief named (`items-promised`).',
  ].join('\n');
}
