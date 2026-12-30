#!/usr/bin/env node
// Process safeguard: fails if the pinned release in
// sync-open-design-content.mjs (DEFAULT_OPEN_DESIGN_REF) doesn't match what
// was actually last synced into assets/open-design/ (MANIFEST.json's
// sourceRef). Catches the case someone bumps the pin without re-running
// `npm run sync-content` and committing the refreshed content — the two
// would otherwise silently drift apart with nothing to notice it. Wired
// into `npm run lint`, which this project already runs every round.
import { existsSync, promises as fs, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_OPEN_DESIGN_REF } from './sync-open-design-content.mjs';
import { LOCAL_ROOT, findRedundantOverrides, listOverlayFiles } from './apply-local-overlay.mjs';
import { COMPONENT_SHEET_FILE, prepareComponentSheet } from './component-sheet.mjs';
import { checkSurfaces, plainQuestionWarnings } from './surfaces.mjs';
import { checkPrintHouses } from './printHouses.mjs';
import { checkIntegrations } from './integrations.mjs';
import { checkPorts } from './ports.mjs';
import { checkCraftRequires, checkSupersededQuotes } from './craftRequires.mjs';
import { checkAppShellBlocks } from './appShell.mjs';
import { checkDescriptors } from './designSystemDescriptors.mjs';
import { checkNoticeSources } from './noticeSources.mjs';
import { checkGallerySite } from './gallerySite.mjs';
import { checkExampleTitles, loadExampleTitles } from './exampleTitles.mjs';
import { EXAMPLE_SCORECARD_FILE, checkExampleTiers, loadExampleTiers } from './exampleTiers.mjs';
import { checkGalleryGrade } from './galleryGrade.mjs';
import matter from 'gray-matter';
import { SCAFFOLD_MARKERS, findUnreviewedScaffolds } from './scaffoldGuard.mjs';
import { checkConsistency } from './audit-design-system-consistency.mjs';
import { checkSchemes } from './designSystemSchemes.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetsRoot = path.join(__dirname, '..', 'assets', 'open-design');
const manifestPath = path.join(assetsRoot, 'MANIFEST.json');

// The DESIGN.md spec front matter scripts/build-design-md-front-matter.ts puts on
// shipped files (openspec add-catalogue-design-md-tokens) is generated after the
// overlay; the overlay comparison and drift checks read the file without it.
const GENERATED_FRONT_MATTER_MARK = 'x-generated-by: "Feima Design, from tokens.css';
export function withoutGeneratedFrontMatter(text) {
  const m = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
  if (!m || !m[1].includes(GENERATED_FRONT_MATTER_MARK)) return text;
  return text.slice(m[0].length).replace(/^\s*\n/, '');
}

// Every file under local/ must be present, byte-identical, in the assets tree
// — catches an overlay edit that wasn't followed by `npm run apply-overlay`.
async function checkLocalOverlay() {
  const problems = [];
  for (const rel of await listOverlayFiles()) {
    const expected = await fs.readFile(path.join(LOCAL_ROOT, rel));
    let actual;
    try {
      actual = await fs.readFile(path.join(assetsRoot, rel));
    } catch {
      problems.push(`missing ${rel}`);
      continue;
    }
    if (!expected.equals(actual) && !(rel.endsWith('/DESIGN.md') && withoutGeneratedFrontMatter(actual.toString('utf8')) === expected.toString('utf8'))) problems.push(`stale ${rel}`);
  }
  if (problems.length > 0) {
    console.error(
      `Local overlay drift in assets/open-design/: ${problems.join(', ')}.\nRun \`npm run apply-overlay --workspace=@feimacode/open-design-agent-kit-content\` (then \`npm run sync-content\`'s mirror/generate steps) and commit the result.`,
    );
    process.exit(1);
  }
}

// A token override whose value upstream's tokens.css now has is dead weight
// that would silently mask a later upstream change to that token.
async function checkRedundantOverrides() {
  const redundant = await findRedundantOverrides(assetsRoot);
  if (redundant.length > 0) {
    console.error(
      `Redundant design-system token overrides (upstream tokens.css now has the same value): ${redundant.join(', ')}.\n` +
        `Remove those declarations (or the whole file) from packages/content/local/design-systems/ and run \`npm run apply-overlay\`.`,
    );
    process.exit(1);
  }
}

// Every bundled template design system whose DESIGN.md and tokens.css
// disagree must have a confirmed decision in local/design-system-sources.json,
// with its generated overlays current (openspec reconcile-design-system-sources).
// Catches an upstream update that introduces a new disagreement, too.
// Stated other schemes for upstream systems (openspec add-stated-dark-values): entries well formed,
// generated scheme parts current, none made redundant by an upstream block. Drafts are listed, not failed.
async function checkDesignSystemSchemes() {
  const { failures, removable, drafts } = await checkSchemes(assetsRoot, LOCAL_ROOT);
  const problems = [...failures, ...removable.map((r) => `${r}: remove its entry from local/design-system-schemes.json, then run \`npm run draft-design-system-schemes -- --write\` and \`npm run apply-overlay\``)];
  if (drafts.length > 0) console.log(`Design system schemes waiting for review (not applied): ${drafts.join(', ')}.`);
  if (problems.length > 0) {
    console.error(`Design system schemes (${problems.length}):\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
}

async function checkDesignSystemConsistency() {
  const { failures, removable } = await checkConsistency(assetsRoot, LOCAL_ROOT);
  const problems = [...failures, ...removable.map((r) => `${r}: remove its decision and overlays, then run \`npm run apply-overlay\``)];
  if (problems.length > 0) {
    console.error(`Design system DESIGN.md/tokens.css consistency (${problems.length}):\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
}

// Every vendored design system that upstream shipped a tokens.css for must
// still have it — the preview renders from it. MANIFEST records the count
// the sync copied; the local overlay's own new-package count (each ships its
// own tokens.css — see NEW_DESIGN_SYSTEM_FILES) is recorded separately by
// applyLocalOverlay and added on top, since it isn't part of what upstream shipped.
async function checkDesignSystemTokens(manifest) {
  const upstreamExpected = manifest.counts?.designSystemTokens;
  if (upstreamExpected == null) return;
  const expected = upstreamExpected + (manifest.localOverlay?.designSystemPackages ?? 0);
  const dsRoot = path.join(assetsRoot, 'design-systems');
  let actual = 0;
  for (const entry of await fs.readdir(dsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    try {
      await fs.access(path.join(dsRoot, entry.name, 'tokens.css'));
      actual++;
    } catch {
      // DESIGN.md-only legacy entry
    }
  }
  if (actual !== expected) {
    console.error(`Design-system tokens drift: MANIFEST.json records ${expected} vendored tokens.css files but ${actual} are present. Run \`npm run sync-content\`.`);
    process.exit(1);
  }
}

// Component sheets (openspec vendor-upstream-component-sheets): as many as the
// sync vendored, and every one still safe to show.
async function checkComponentSheets(manifest) {
  const expected = manifest.counts?.componentSheets;
  if (expected == null) return;
  const dsRoot = path.join(assetsRoot, 'design-systems');
  const problems = [];
  let actual = 0;
  for (const entry of await fs.readdir(dsRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    let html;
    try {
      html = await fs.readFile(path.join(dsRoot, entry.name, COMPONENT_SHEET_FILE), 'utf8');
    } catch {
      continue;
    }
    actual++;
    const prepared = prepareComponentSheet(html);
    if (!('html' in prepared)) problems.push(`${entry.name}: ${prepared.reason}`);
  }
  if (actual !== expected) problems.push(`MANIFEST.json records ${expected} component sheets but ${actual} are present; run \`npm run sync-content\``);
  if (problems.length > 0) {
    console.error(`Design-system component sheets (${problems.length}):\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
}

// Surfaces must point at real, non-stub entries and existing prompts (openspec add-surface-picker).
async function checkSurfaceCatalog() {
  const problems = await checkSurfaces(assetsRoot);
  try {
    const catalog = JSON.parse(await fs.readFile(path.join(assetsRoot, 'surfaces.json'), 'utf8'));
    for (const warning of plainQuestionWarnings(catalog)) console.warn(`Surface question: ${warning}`);
  } catch {
    // A missing or broken catalog is reported by checkSurfaces.
  }
  if (problems.length > 0) {
    console.error(`Surface catalog problems (packages/content/local/surfaces.json):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
}

// Card and sticker printers: sourced, dated, sane sizes (openspec add-print-house-images).
async function checkPrintHouseCatalog() {
  const problems = await checkPrintHouses(assetsRoot);
  if (problems.length > 0) {
    console.error(`Print-house problems (packages/content/local/print-houses.json):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
}

// Trusted MCP servers: valid entries, https URLs, no literal secrets (openspec add-integration-registry).
async function checkIntegrationRegistry() {
  const { errors, warnings } = await checkIntegrations(assetsRoot);
  for (const w of warnings) console.warn(`Integration registry: ${w}`);
  if (errors.length > 0) {
    console.error(`Integration registry problems (packages/content/local/integrations.json):\n- ${errors.join('\n- ')}`);
    process.exit(1);
  }
}

// Every bundled design system has curated descriptors in vocabulary (openspec add-design-system-matching).
async function checkDesignSystemDescriptors() {
  const problems = await checkDescriptors(assetsRoot);
  if (problems.length > 0) {
    console.error(`Design-system descriptor problems (packages/content/local/design-system-descriptors.json):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
}

// The public gallery's address and switch (openspec link-public-gallery).
async function checkGallerySiteConfig() {
  const problems = await checkGallerySite(assetsRoot);
  if (problems.length > 0) {
    console.error(`Gallery site problems (packages/content/local/gallery-site.json):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
}

// Gallery tiers name real examples, and featured ones are free of check
// errors in the committed scorecard (openspec add-example-gallery-tiers).
async function checkExampleTierConfig() {
  const problems = await checkExampleTiers(assetsRoot, path.join(LOCAL_ROOT, EXAMPLE_SCORECARD_FILE));
  if (problems.length > 0) {
    console.error(`Example tier problems (packages/content/local/example-tiers.json, example-scorecard.json):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
}

// Every example a list shows has a name of its own, not its folder's.
async function checkExampleTitleConfig() {
  const tiers = await loadExampleTiers(assetsRoot);
  const examples = new Map();
  for (const entry of readdirSync(path.join(assetsRoot, 'examples'), { withFileTypes: true })) {
    const at = (file) => path.join(assetsRoot, 'examples', entry.name, file);
    if (!entry.isDirectory() || !existsSync(at('SKILL.md')) || !existsSync(at('example.html'))) continue;
    const { data } = matter(readFileSync(at('SKILL.md'), 'utf8'));
    examples.set(entry.name, { name: String(data.en_name || data.name || entry.name).trim(), hidden: tiers.get(entry.name)?.tier === 'hidden' });
  }
  const problems = checkExampleTitles(await loadExampleTitles(assetsRoot), examples);
  if (problems.length > 0) {
    console.error(`Example name problems (packages/content/local/example-titles.json):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
}

// The gallery-grade bar (openspec add-gallery-grade-bar): records, images and content lint
// for new overlay examples; featured examples without a record are listed.
async function checkGalleryGradeExamples() {
  const modeOf = (id) => {
    for (const root of [path.join(LOCAL_ROOT, 'examples'), path.join(assetsRoot, 'examples')]) {
      try {
        return String(matter(readFileSync(path.join(root, id, 'SKILL.md'), 'utf8')).data?.od?.mode ?? '').toLowerCase();
      } catch {
        // Try the next root.
      }
    }
    return '';
  };
  const { problems, notes } = await checkGalleryGrade({ localRoot: LOCAL_ROOT, assetsRoot, tiers: await loadExampleTiers(assetsRoot), modeOf });
  for (const n of notes) console.warn(`Gallery grade: ${n}`);
  if (problems.length > 0) {
    console.error(`Gallery-grade problems (packages/content/local/examples/, docs/contributing/examples.md):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
}

async function checkUnreviewedScaffolds() {
  const found = await findUnreviewedScaffolds(LOCAL_ROOT);
  if (found.length > 0) {
    console.error(
      `Unreviewed design-system scaffolds in packages/content/local/design-systems/: ${found.join(', ')}.\n` +
        `Their tokens.css still contains ${SCAFFOLD_MARKERS.map((m) => `"${m}"`).join(' or ')}. Resolve the scaffold's NOTES.md and remove the markers.`,
    );
    process.exit(1);
  }
}

// Ported content keeps its provenance (openspec add-dev-doc-templates).
async function checkPortProvenance() {
  const problems = await checkPorts(LOCAL_ROOT, path.join(__dirname, '..', '..', '..', 'docs', 'contributing', 'upstream-ports.md'));
  if (problems.length > 0) {
    console.error(`Port provenance problems (packages/content/local/ports.json):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
}

// Other people's licences ship with their work (openspec open-public-gallery).
async function checkNotices() {
  const problems = await checkNoticeSources(assetsRoot);
  if (problems.length > 0) {
    console.error(`Licence notice problems (packages/content/local/notices/):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
}

// Kit craft: the requirements map names real skills and craft docs, and an
// addendum still quotes the upstream line it supersedes (openspec add-states-and-microcopy-craft).
async function checkLocalCraft() {
  const problems = [...(await checkCraftRequires(assetsRoot)), ...(await checkSupersededQuotes(LOCAL_ROOT, assetsRoot)), ...(await checkAppShellBlocks(LOCAL_ROOT))];
  if (problems.length > 0) {
    console.error(`Local craft problems (packages/content/local/craft-requires.json, local/craft/):\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
}

// The kit's motion-film craft doc is adapted from upstream's motion-design skill (openspec
// add-motion-vocabulary). Once the sync pin brings that skill in, say so: drop or keep the doc on purpose.
async function checkMotionFilmOverlap() {
  try {
    await fs.access(path.join(assetsRoot, 'skills', 'motion-design', 'SKILL.md'));
    console.warn(
      'Upstream now ships skills/motion-design. packages/content/local/craft/motion-film.md is adapted from it: compare the two and drop the craft doc (and its craft-requires.json entries) or keep it on purpose.',
    );
  } catch {
    // Not vendored yet: the craft doc is the only film craft.
  }
}

async function main() {
  await checkLocalOverlay();
  await checkMotionFilmOverlap();
  await checkUnreviewedScaffolds();
  await checkSurfaceCatalog();
  await checkPrintHouseCatalog();
  await checkIntegrationRegistry();
  await checkDesignSystemDescriptors();
  await checkGallerySiteConfig();
  await checkExampleTierConfig();
  await checkExampleTitleConfig();
  await checkGalleryGradeExamples();
  await checkPortProvenance();
  await checkNotices();
  await checkLocalCraft();
  await checkRedundantOverrides();
  await checkDesignSystemConsistency();
  await checkDesignSystemSchemes();

  let manifest;
  try {
    manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  } catch {
    console.error(
      `Could not read ${manifestPath} — assets/open-design/ has never been synced. Run \`npm run sync-content\`.`,
    );
    process.exit(1);
  }

  await checkDesignSystemTokens(manifest);
  await checkComponentSheets(manifest);

  if (manifest.sourceRef == null) {
    // Synced from a local OPEN_DESIGN_SRC override rather than a real
    // tagged clone (e.g. testing against a fork) — nothing to compare the
    // pin against, so this isn't drift. Flagged, not failed: this state
    // shouldn't reach a real commit, but detecting THAT is a separate,
    // harder problem (whether a git-ignored local path was used) this
    // check doesn't attempt to solve.
    console.warn(
      `Note: assets/open-design/MANIFEST.json has no sourceRef (last synced from a local OPEN_DESIGN_SRC override) — skipping the pinned-ref drift check.`,
    );
    return;
  }

  if (manifest.sourceRef !== DEFAULT_OPEN_DESIGN_REF) {
    console.error(
      `Content drift detected: sync-open-design-content.mjs is pinned to "${DEFAULT_OPEN_DESIGN_REF}", ` +
        `but assets/open-design/ was last synced from "${manifest.sourceRef}".\n` +
        `Run \`npm run sync-content\` and commit the refreshed assets/open-design/ (and prompts/featured/).`,
    );
    process.exit(1);
  }

  console.log(`assets/open-design/ is in sync with the pinned release (${DEFAULT_OPEN_DESIGN_REF}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
