// The visual check (openspec add-visual-check, "artifact-visual-check"):
// renders a registered artifact in the export browser and returns what the
// agent needs to judge it — size-capped JPEG screenshots plus preflight
// findings — without writing any file or touching the manifest. Pages are
// checked at several viewports, card designs at their format size, and decks
// slide by slide. Host-agnostic: the VS Code tool, the MCP tool and the CLI
// all call checkArtifact().
import { appealPass, isVisualKind } from './appealChecks';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import type { Browser, Page } from 'puppeteer-core';
import { readArtifact } from '../vendored/artifactCreate';
import type { JsonRecord } from '../vendored/artifactManifest';
import { openArtifactPage, type ArtifactPageSession } from './artifactPage';
import { checkMoments } from './momentReplay';
import { VIRTUAL_CLOCK_SCRIPT } from './motion/virtualClock';
import { COLLECT_CAPTIONS_SCRIPT, captionSafeArea, cuesFromPage, installCaptionOverlay, type RawCaptionCue } from './motion/captions';
import { filmSoundFindings } from './motion/filmChecks';
import { clipFindings } from './motion/clips';
import { motionDocFindings, readMotionDoc } from '../generation/motionDoc';
import { filmstripBeats, hasMotionSource, isFilm, motionFindings, playMotionInventory, type MotionInventory } from './motionAudit';
import { readReferenceFacts, referenceBeats, timingDrift, type ReferenceFacts } from '../media/referenceVideo';
import { extractRootTokens, isStyleTileSkill, missingTileTokens } from '../generation/styleTiles';
import { findBrowser } from './browserDiscovery';
import { formatSavedCheckRun, saveCheckRun, type SavedCheckRun } from './checkHistory';
import { captureDeckSlides, countSlides, validateSlideNumbers } from './deck/captureDeck';
import { collectDiagramFindings, waitForDiagrams } from './diagramPageScripts';
import { EMAIL_MAX_WIDTH } from './inlineExport';
import { collectEmailFindings } from './inlinePageScripts';
import { findStaleSources, recordedSources } from '../generation/sourceNumberCheck';
import { indexCheckSlides, markCheckSlide } from './deck/pageScripts';
import { PRESENTER_CLONE_SELECTOR, SLIDE_SELECTOR } from './deck/selectors';
import { fitFindings, loadPage, type ExportErrorCode } from './exportArtifact';
import { usesWebgl, webglFindings } from './webgl';
import { captureReviewViews, composeReviewSheet, formatSceneEvidence, measureHero, probeScene, REVIEW_VIEWS, reviewUnavailableNote, sceneSpecFindings, type ReviewView, type SceneEvidence } from './sceneReview';
import { ELEMENT_LAYOUT_VIEWPORT, isValidDimension, resolveExportSize } from './exportSize';
import { getFormat, isFluidHtml } from '../poster/formats';
import { platformLimitFindings } from '../poster/sharePlatforms';
import { applyShape, collectHorizontalScroll, collectRunningMotion, collectStateTargets, collectTapTargets, compareStateStyles, fitBoundText, type ShapeCss, type StateLook } from '../poster/pageScripts';
import { formatPreflight, oncePerPage, runPreflight, withRule, type Finding } from '../poster/preflight';
import { renderShapeSheetHtml, type ShapeThumbnail } from '../poster/shapeSheet';
import { isAppScreen, runScreenChecks } from './screenChecks';
import { collectInputBoundaries, collectZoomDisabled, structuralFindings, TEXT_SPACING_CSS } from './structuralChecks';
import { deviceViewports, drawsOwnFrame, parseDevice } from '../preview/deviceShell';
import { hasDataBinds, resolveSampleData, sampleDataFindings, thinStaticTables } from './sampleData';
import { chartFindings } from './chartChecks';
import { darkModeMissing, otherSchemePass } from './schemeChecks';
import { wantsOtherScheme } from '../generation/motionBrief';
import { skillCharts } from '../generation/chartVocabulary';
import { findBaseScreen } from '../generation/baseScreen';
import { redesignFindings } from './redesignChecks';
import { portfolioRecordOf } from '../portfolio/portfolioBrief';
import { collectFirstScreen, deckTimingFindings, targetFindings, firstScreenFinding, liveLinkFindings, liveLinksOf, portfolioPageFindings } from '../portfolio/portfolioChecks';
import { readLibrary, readProject, type Project } from '../portfolio/library';
import { applyBrandChecks, loadOwnBrandContext } from './brandChecks';
import { BRAND_REVIEW_ATTR, brandReviewFindings } from './brandReview';
import { appDesignSystemStaleness, parseAppComponentsFile, tokenFindings } from '../generation/appDesignSystem';
import { BEFORE_DATA_FILE, editLogOf, hashHtml, readEditRecord, screenDataFile, updateEditLog, type EditGuardResult } from '../generation/steeringEdits';
import { writeArtifactManifest } from '../vendored/artifactCreate';
import {
  captureForGuard,
  compareMotionOutsideScope,
  comparePixelsOutsideScope,
  compareMarkupOutsideScope,
  composeEditSheet,
  countedFindings,
  GUARD_VIEWPORTS,
  hardeningSignals,
  leakCrop,
  newFindings,
  rhythmCounts,
  verbEffect,
  writeWorkspaceFile,
  type Capture,
  type GuardViewportName,
} from './editGuard';
import { templateFindings } from '../templates/template';
import { checkSvgDesign } from './svgRenderChecks';
import { FONT_FALLBACK_SCRIPT, fontFallbackFindings } from './fontChecks';
import { svgRoleOf } from './svgChecks';

export interface CheckViewport {
  name: string;
  width: number;
  height: number;
  /** Checked always, but its screenshot is attached only when it has findings (the tablet widths of app screens). */
  captureOnFindings?: boolean;
}

export const DEFAULT_CHECK_VIEWPORTS: readonly CheckViewport[] = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

/** App screens with no device are also checked at tablet widths. */
export const TABLET_CHECK_VIEWPORTS: readonly CheckViewport[] = [
  { name: 'tablet-1024', width: 1024, height: 768, captureOnFindings: true },
  { name: 'tablet-768', width: 768, height: 1024, captureOnFindings: true },
];

export interface CheckArtifactOptions {
  workspaceRoot: string;
  /** Workspace-relative path to the artifact's entry file. */
  entryPath: string;
  /** Pages without a card: the viewports to check (default desktop 1440×900 and mobile 390×844). */
  viewports?: CheckViewport[];
  /** Decks: 1-based slide numbers to check (default every slide). */
  slides?: number[];
  /** Screenshots to return, 0–6 (default 3). 0 returns findings only. */
  maxImages?: number;
  /** Explicit browser executable (setting/flag); falls back to discovery. */
  browserPath?: string;
  /** Resolves a manifest's sourceSkillId to that skill's aspect_hint (card designs). */
  lookupAspectHint?: (sourceSkillId: string) => Promise<string | undefined>;
  /** Upper bound for page load + font readiness, ms. Default 15000. */
  readyTimeoutMs?: number;
  /** Extra settle time after load for entrance animations, ms. Default 500. */
  settleMs?: number;
  /** The workspace's Feima Design output directory, for resolving recorded sources. Default ".open-design". */
  outputDir?: string;
  /** Up to 6 times in seconds: also capture the artifact at those moments on a virtual clock (animations). */
  at?: number[];
  /** Animated designs: one image of up to 12 key frames at the beats (data-duration frames, or animation starts and ends), labelled with times (openspec add-motion-checks-and-steering). */
  filmstrip?: boolean;
  /** false skips playing the design for the motion checks (default: on when the source has motion). */
  motion?: boolean;
  /** A reference video inspected with inspect_feima_design_reference_video: pairs the design with it at each cut and reports reference-timing-drift (openspec add-reference-video-replication). */
  referenceId?: string;
  /** 3D pages exposing odScene handles: the review views on the sheet (default all four), or false for none. */
  views?: ReviewView[] | false;
  /** Save the run's images and findings under <outputDir>/.checks/ for the user (default true; openspec add-browser-preview). */
  saveRun?: boolean;
  /** Pages: also run the states pass (hover, focus), tap targets, reflow at 320 px and reduced motion (default true; openspec add-state-accessibility-checks). */
  states?: boolean;
  /** App screens: also fill a copy with long and extreme content (stress-overflow, stress-truncation). Default true (openspec add-states-board). */
  stress?: boolean;
  /** A steering edit to prove: compare with its snapshot outside the scope, its effect and new findings (openspec add-steering-edits). */
  editId?: string;
  /** Portfolio designs: fetch live product links to see they resolve (default true; the hosted server turns it off). */
  portfolioLinks?: boolean;
}

export interface CheckImage {
  /** What the image shows, e.g. "mobile", "desktop 2/3", "slides 1–12". */
  label: string;
  mime: 'image/jpeg';
  data: Buffer;
  width: number;
  height: number;
}

export type CheckMode = 'page' | 'cards' | 'deck';

export type CheckArtifactResult =
  | {
      ok: true;
      mode: CheckMode;
      findings: Finding[];
      images: CheckImage[];
      /** Views that were rendered or could have been, but weren't returned because of maxImages. */
      omitted: string[];
      /** Slides in the deck (deck mode only). */
      slideCount?: number;
      /** The slides checked (deck mode only). */
      slidesChecked?: number[];
      /** The viewports checked (page mode only). */
      viewports?: CheckViewport[];
      /** 3D pages: the review views rendered, pixel metrics and renderer statistics, or why there are none. */
      scene3d?: SceneEvidence;
      warnings: string[];
      browserPath: string;
      /** Where the run's images and findings were saved, and the run before it. */
      savedRun?: SavedCheckRun;
      /** A steering edit's outcome, with editId (openspec add-steering-edits). */
      editSummary?: string;
    }
  | { ok: false; code: ExportErrorCode; error: string };

const CHECKABLE_RENDERERS = new Set(['html', 'deck-html', 'mini-app', 'svg', 'diagram']);
const CARD_SELECTOR = '[data-od-card]';
const SLIDE_CARD_SELECTOR = '[data-od-check-slide]';
/** Longer edges are downsampled by vision models anyway. */
export const MAX_IMAGE_EDGE = 1568;
const JPEG_QUALITY = 80;
const DEFAULT_MAX_IMAGES = 3;
/** Diagrams are wide by nature: checked at desktop width only unless viewports are given. */
const DIAGRAM_VIEWPORTS: readonly CheckViewport[] = [{ name: 'desktop', width: 1440, height: 900 }];
const DIAGRAM_READY_MS = 3000;
const MAX_IMAGES_CAP = 6;
const MAX_VIEWPORTS = 4;
/** Screens considered below the first one, per viewport. */
const MAX_TILES_PER_VIEWPORT = 8;
const SHEET_SLIDES = 12;
/** Viewports up to this wide get horizontal-scroll as an error, wider ones as a warning. */
const PHONE_MAX_WIDTH = 480;
/** States pass: at most this many interactive elements get :hover and :focus-visible forced. */
const MAX_STATE_TARGETS = 60;
/** WCAG 1.4.10 Reflow: content must work at 320 CSS px wide. */
const REFLOW_WIDTH = 320;
const REFLOW_HEIGHT = 800;
/** Reduced motion: wait this long after load, then report motion longer than REDUCED_MOTION_MIN_MS still running. */
const REDUCED_MOTION_WAIT_MS = 500;
const REDUCED_MOTION_MIN_MS = 200;
/** State-check findings are grouped per code, listing this many selectors. */
const GROUP_SELECTORS = 5;
const STATE_CODES = new Set(['state-contrast', 'focus-visible', 'tap-target', 'reflow', 'reduced-motion', 'non-text-contrast']);

function fail(code: ExportErrorCode, error: string): CheckArtifactResult {
  return { ok: false, code, error };
}

function validateOptions(o: CheckArtifactOptions): string | undefined {
  if (o.maxImages !== undefined && !(Number.isInteger(o.maxImages) && o.maxImages >= 0 && o.maxImages <= MAX_IMAGES_CAP)) {
    return `maxImages must be an integer between 0 and ${MAX_IMAGES_CAP}.`;
  }
  if (o.states !== undefined && typeof o.states !== 'boolean') return 'states must be true or false.';
  if (o.filmstrip !== undefined && typeof o.filmstrip !== 'boolean') return 'filmstrip must be true or false.';
  if (o.slides !== undefined && (!Array.isArray(o.slides) || o.slides.length === 0 || !o.slides.every((n) => Number.isInteger(n) && n >= 1))) {
    return 'slides must be a non-empty list of 1-based slide numbers.';
  }
  if (o.at !== undefined && (!Array.isArray(o.at) || o.at.length === 0 || o.at.length > 6 || !o.at.every((t) => typeof t === 'number' && t >= 0 && t <= 60))) {
    return 'at must list 1–6 times in seconds, each between 0 and 60.';
  }
  if (o.views !== undefined && o.views !== false) {
    if (!Array.isArray(o.views) || o.views.length === 0 || o.views.length > REVIEW_VIEWS.length) return `views must list 1–${REVIEW_VIEWS.length} of ${REVIEW_VIEWS.join(', ')}, or be false.`;
    const unknown = o.views.filter((v) => !(REVIEW_VIEWS as readonly string[]).includes(v));
    if (unknown.length > 0) return `Unknown view(s): ${unknown.join(', ')}. Use ${REVIEW_VIEWS.join(', ')}.`;
    if (new Set(o.views).size !== o.views.length) return 'views must not repeat a view.';
  }
  if (o.viewports !== undefined) {
    if (!Array.isArray(o.viewports) || o.viewports.length === 0 || o.viewports.length > MAX_VIEWPORTS) return `viewports must list 1–${MAX_VIEWPORTS} viewports.`;
    const names = new Set<string>();
    for (const v of o.viewports) {
      if (!v || typeof v.name !== 'string' || v.name.trim() === '') return 'Each viewport needs a name.';
      if (!isValidDimension(v.width) || !isValidDimension(v.height)) return `Viewport "${v.name}": width and height must be integers between 16 and 8192.`;
      if (names.has(v.name)) return `Viewport name "${v.name}" is used twice.`;
      names.add(v.name);
    }
  }
  return undefined;
}

/** Width and height from a PNG's IHDR chunk. */
function pngSize(png: Buffer): { width: number; height: number } {
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

/** Downscales (never upscales) a PNG to a long edge of at most MAX_IMAGE_EDGE and re-encodes it as JPEG, in the same browser. */
async function toCheckImage(browser: Browser, label: string, png: Buffer): Promise<CheckImage> {
  const src = pngSize(png);
  const k = Math.min(1, MAX_IMAGE_EDGE / Math.max(src.width, src.height));
  const width = Math.max(1, Math.round(src.width * k));
  const height = Math.max(1, Math.round(src.height * k));
  const page = await browser.newPage();
  try {
    await page.setViewport({ width, height, deviceScaleFactor: 1 });
    await page.setContent(
      `<!doctype html><html><body style="margin:0;background:#fff"><img src="data:image/png;base64,${png.toString('base64')}" style="display:block;width:${width}px;height:${height}px"></body></html>`,
      { waitUntil: 'load' },
    );
    const data = Buffer.from(await page.screenshot({ type: 'jpeg', quality: JPEG_QUALITY, clip: { x: 0, y: 0, width, height } }));
    return { label, mime: 'image/jpeg', data, width, height };
  } finally {
    await page.close();
  }
}

/** The shape sheet's layout (labels, red dots for errors), cropped to its content so thumbnails stay as large as possible. */
async function composeSheet(browser: Browser, thumbnails: ShapeThumbnail[]): Promise<Buffer> {
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: 2448, height: 600, deviceScaleFactor: 1 });
    await page.setContent(renderShapeSheetHtml(thumbnails), { waitUntil: 'load' });
    const body = await page.$('body');
    return Buffer.from(await body!.screenshot({ type: 'png' }));
  } finally {
    await page.close();
  }
}

async function checkSvgEntry(options: CheckArtifactOptions, svg: string, manifest: JsonRecord, maxImages: number): Promise<CheckArtifactResult> {
  const browser = await findBrowser({ explicitPath: options.browserPath });
  if (!browser.ok) return fail('no-browser', browser.message);
  const warnings: string[] = [];
  const relEntry = path.relative(options.workspaceRoot, path.resolve(options.workspaceRoot, options.entryPath)).split(path.sep).join('/');
  const meta = manifest.metadata && typeof manifest.metadata === 'object' ? (manifest.metadata as Record<string, unknown>) : {};
  const svgMeta = meta.svg && typeof meta.svg === 'object' ? (meta.svg as Record<string, unknown>) : {};
  let session: ArtifactPageSession | undefined;
  try {
    session = await openArtifactPage({ workspaceRoot: options.workspaceRoot, relEntry, executablePath: browser.executablePath });
    const { browser: instance, page } = session;
    const out = await checkSvgDesign(page, {
      workspaceRoot: options.workspaceRoot,
      entryPath: relEntry,
      svg,
      role: svgRoleOf(manifest.metadata),
      title: typeof manifest.title === 'string' ? manifest.title : undefined,
      ground: typeof svgMeta.ground === 'string' ? svgMeta.ground : undefined,
      screenshot: maxImages > 0,
    });
    const images = out.stage ? [await toCheckImage(instance, 'stage: light, dark, 16/32/128 px', out.stage)] : [];
    return { ok: true, mode: 'page', findings: out.findings.map(withRule), images, omitted: [], warnings, browserPath: browser.browserURL ?? browser.executablePath };
  } finally {
    await session?.close();
  }
}

async function settle(page: Page, ms = 150): Promise<void> {
  await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  if (ms > 0) await new Promise((r) => setTimeout(r, ms));
}

/** Failed loads, as findings, so the agent sees them with everything else to fix. */
function brokenAssetFindings(warnings: string[]): Finding[] {
  return warnings.filter((w) => w.startsWith('Failed to load: ')).map((w) => ({ check: 'broken-asset', severity: 'warning' as const, message: w.slice('Failed to load: '.length) }));
}

export async function checkArtifact(options: CheckArtifactOptions): Promise<CheckArtifactResult> {
  const result = await runCheck(options);
  if (result.ok && result.mode !== 'deck') {
    // Interaction moments (openspec add-interaction-moments): each one replayed, in its own browser session.
    try {
      const moments = await checkMoments({ workspaceRoot: options.workspaceRoot, outputDir: options.outputDir, entryPath: options.entryPath, browserPath: options.browserPath });
      result.findings.push(...moments.findings);
      result.warnings.push(...moments.warnings);
    } catch (err) {
      result.warnings.push(`The moments weren't played: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  if (result.ok) {
    try {
      if (options.editId) await guardEdit(options, result);
      else await noteUncheckedEdit(options, result);
    } catch (err) {
      result.warnings.push(`The edit check didn't run: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  if (result.ok) {
    // Brand templates (openspec add-brand-template-slots): locks and slot values for a design filled from a template.
    try {
      result.findings.push(...(await templateFindings(options.workspaceRoot, options.entryPath)));
    } catch (err) {
      result.warnings.push(`The template locks weren't checked: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  if (!result.ok || options.saveRun === false) return result;
  try {
    const entryPath = path.relative(options.workspaceRoot, path.resolve(options.workspaceRoot, options.entryPath)).split(path.sep).join('/');
    result.savedRun = await saveCheckRun(options.workspaceRoot, options.outputDir ?? '.open-design', entryPath, result);
  } catch (err) {
    result.warnings.push(`The check's screenshots couldn't be saved for the user: ${err instanceof Error ? err.message : String(err)}`);
  }
  return result;
}

async function runCheck(options: CheckArtifactOptions): Promise<CheckArtifactResult> {
  const invalid = validateOptions(options);
  if (invalid) return fail('invalid-args', invalid);

  let artifact;
  try {
    artifact = await readArtifact({ workspaceRoot: options.workspaceRoot, entryPath: options.entryPath });
  } catch (err) {
    return fail('invalid-args', err instanceof Error ? err.message : String(err));
  }
  if (!artifact) return fail('not-found', `No artifact entry file found at ${options.entryPath}.`);
  if (!artifact.manifest) {
    return fail('not-registered', `${options.entryPath} exists but isn't registered (no .artifact.json sidecar). Call register_feima_design_artifact first.`);
  }
  const manifest = artifact.manifest;
  const renderer = typeof manifest.renderer === 'string' ? manifest.renderer : 'html';
  if (!CHECKABLE_RENDERERS.has(renderer)) {
    return fail('unsupported-kind', `Artifacts rendered as "${renderer}" can't be checked visually — only HTML-based artifacts (html, deck-html, mini-app, svg, diagram).`);
  }
  const kind = typeof manifest.kind === 'string' ? manifest.kind : undefined;
  const sourceSkillId = typeof manifest.sourceSkillId === 'string' ? manifest.sourceSkillId : undefined;
  const maxImages = options.maxImages ?? DEFAULT_MAX_IMAGES;
  // SVG designs (openspec add-svg-checks): file, small-size, logo and icon checks, and the stage as the screenshot.
  if (/\.svg$/i.test(options.entryPath)) return checkSvgEntry(options, artifact.entryContent, manifest, maxImages);
  const isDiagram = renderer === 'diagram' || /\bdata-od-diagram\b/.test(artifact.entryContent);
  // A device screen is checked at its device's size; other app screens at tablet widths too (openspec add-platform-shells).
  const device = isDiagram ? undefined : parseDevice(artifact.entryContent);
  const viewports =
    options.viewports ??
    (isDiagram
      ? [...DIAGRAM_VIEWPORTS]
      : device
        ? deviceViewports(device)
        : isAppScreen(sourceSkillId, artifact.entryContent)
          ? [...DEFAULT_CHECK_VIEWPORTS, ...TABLET_CHECK_VIEWPORTS]
          : [...DEFAULT_CHECK_VIEWPORTS]);
  const deviceFindings: Finding[] = drawsOwnFrame(artifact.entryContent)
    ? [
        {
          check: 'device-double-frame',
          severity: 'warning',
          message: `The page sets data-od-device="${device?.device}", so the kit draws the frame, status bar and home indicator around it; the page draws its own too. Remove the page's frame, status bar, notch or title bar and keep only the app.`,
        },
      ]
    : [];
  // Sample data (openspec add-sample-data): binds that miss, thin lists, fewer items than the brief promised.
  const appForData = isAppScreen(sourceSkillId, artifact.entryContent);
  const dataFindings: Finding[] = [];
  let filledHtml = artifact.entryContent;
  if (hasDataBinds(artifact.entryContent)) {
    const absRoot = path.resolve(options.workspaceRoot);
    const applied = await resolveSampleData(artifact.entryContent, path.resolve(absRoot, options.entryPath), absRoot);
    dataFindings.push(...sampleDataFindings(applied, promisedTexts(manifest)));
    filledHtml = applied.html;
  }
  // Chart checks (openspec add-dashboard-recipe), on pages with kit charts or made by a chart skill.
  const chartSkill = sourceSkillId ? skillCharts({ id: sourceSkillId.replace(/^od:[a-z-]+:/, '') }) : false;
  if (chartSkill || /\bdata-od-chart\s*=/i.test(artifact.entryContent)) dataFindings.push(...chartFindings(filledHtml));
  if (appForData && !isDiagram) dataFindings.push(...thinStaticTables(artifact.entryContent));
  dataFindings.push(...redesignFindings(artifact.entryContent));
  // The portfolio group, only on designs registered with portfolio inputs (openspec add-portfolio-site-and-deck).
  const portfolio = portfolioRecordOf(manifest.metadata);
  const outputDirForChecks = options.outputDir ?? '.open-design';
  if (portfolio) {
    dataFindings.push(...(await portfolioPageFindings({ workspaceRoot: options.workspaceRoot, outputDir: outputDirForChecks, entryPath: options.entryPath, html: artifact.entryContent, record: portfolio })));
    if (portfolio.kind === 'deck') dataFindings.push(...deckTimingFindings(artifact.entryContent, portfolio.length));
    dataFindings.push(...(await targetFindings({ workspaceRoot: options.workspaceRoot, outputDir: outputDirForChecks, html: artifact.entryContent, record: portfolio })));
    if (options.portfolioLinks !== false) {
      const projects = (await Promise.all(portfolio.projects.map((slug) => readProject(options.workspaceRoot, outputDirForChecks, slug).catch(() => undefined)))).filter((p): p is Project => !!p);
      const links = liveLinksOf(artifact.entryContent, projects);
      if (links.length > 0) dataFindings.push(...(await liveLinkFindings(links)));
    }
  }
  // Exports of a share format against their platforms' limits (openspec add-portfolio-share-and-review).
  dataFindings.push(...(await recordedExportLimitFindings(options.workspaceRoot, manifest.metadata)));
  const portfolioHome =
    portfolio?.kind === 'site' && (manifest.screenRole === 'index' || path.posix.basename(options.entryPath) === 'index.html' || /\bdata-od-home\b/.test(artifact.entryContent));
  const recorded = recordedSources(manifest);
  const stale = recorded.length > 0 ? await findStaleSources(options.workspaceRoot, options.outputDir ?? '.open-design', recorded) : [];
  // Style tiles must declare the design-token contract, so a chosen tile saves as a design system with no loss.
  const tileFindings: Finding[] =
    isStyleTileSkill(sourceSkillId) || /\bdata-od-style-tile\b/.test(artifact.entryContent)
      ? missingTileTokens(extractRootTokens(artifact.entryContent)).map((name) => ({
          check: 'token-missing',
          severity: 'error' as const,
          message: `The tile's :root doesn't declare ${name}, which the design-token contract requires. Add it, and style the tile through it.`,
          selector: name,
        }))
      : [];
  const staleFindings: Finding[] =
    stale.length > 0
      ? [
          {
            check: 'stale-sources',
            severity: 'info',
            message: `Sources changed since this was made: ${stale.map((s) => `${s.path} (${s.reason})`).join(', ')}. Offer to update it.`,
          },
        ]
      : [];

  // Designs on the person's own brand: palette, font and logo checks (openspec connect-brand-design-systems).
  const ownBrand = await loadOwnBrandContext(options.workspaceRoot, options.outputDir ?? '.open-design', typeof manifest.designSystemId === 'string' ? manifest.designSystemId : undefined);

  const browser = await findBrowser({ explicitPath: options.browserPath });
  if (!browser.ok) return fail('no-browser', browser.message);

  const warnings: string[] = [];
  const relEntry = path.relative(options.workspaceRoot, path.resolve(options.workspaceRoot, options.entryPath));
  let session: ArtifactPageSession | undefined;
  let timed: CheckImage[] = [];
  let motion: { findings: Finding[]; filmstrip?: CheckImage; reference?: CheckImage } = { findings: [] };
  try {
    if (options.at && maxImages > 0) timed = await captureAtTimes(options, browser.executablePath, viewports[0], warnings);
    // Motion checks and the filmstrip (openspec add-motion-checks-and-steering): pages, films and mini-apps, not decks.
    const playable = kind !== 'deck' && renderer !== 'deck-html' && !isDiagram;
    let reference: ReferenceFacts | undefined;
    if (options.referenceId) {
      reference = await readReferenceFacts(options.workspaceRoot, options.outputDir ?? '.open-design', options.referenceId);
      if (!reference) return fail('invalid-args', `No reference video "${options.referenceId}". Inspect the video with inspect_feima_design_reference_video and pass the referenceId it returns.`);
    }
    if (playable && (options.filmstrip || reference || (options.motion !== false && hasMotionSource(artifact.entryContent)))) {
      try {
        motion = await motionPass(options, browser.executablePath, viewports[0], artifact.entryContent, sourceSkillId, maxImages > 0 && options.filmstrip === true, reference, maxImages > 0);
      } catch (err) {
        warnings.push(`The motion checks didn't run: ${err instanceof Error ? err.message : String(err)}`);
      }
      if (motion.filmstrip) timed = [motion.filmstrip, ...timed];
      if (motion.reference) timed = [motion.reference, ...timed];
    }
    session = await openArtifactPage({ workspaceRoot: options.workspaceRoot, relEntry, executablePath: browser.executablePath });
    const { browser: instance, page } = session;
    await page.setViewport({ width: viewports[0].width, height: viewports[0].height, deviceScaleFactor: 1 });
    await loadPage(page, session.url, options.readyTimeoutMs ?? 15000, options.settleMs ?? 500, warnings);
    // A 3D scene that couldn't get a WebGL context, or rendered nothing.
    const webgl = usesWebgl(artifact.entryContent) ? await webglFindings(page, warnings) : [];
    // A 3D scene with odScene handles also gets review views (add-3d-critic-loop).
    const probe = usesWebgl(artifact.entryContent) && options.views !== false ? await probeScene(page) : undefined;
    const reviewable = probe !== undefined && reviewUnavailableNote(probe) === undefined;

    const slideCount = await countSlides(page);
    const isDeck = kind === 'deck' || renderer === 'deck-html' || (slideCount >= 2 && (sourceSkillId ?? '').startsWith('od:deck:'));
    if (options.slides !== undefined && !isDeck) return fail('invalid-args', "slides applies to decks, and this artifact isn't one.");
    const branded = async <T extends { findings: Finding[] }>(mode: CheckMode, out: T): Promise<T> => {
      if (!ownBrand) return out;
      try {
        if (mode === 'page') {
          await page.setViewport({ width: viewports[0].width, height: viewports[0].height, deviceScaleFactor: 1 });
          await page.evaluate('window.scrollTo(0, 0)');
        }
        out.findings = await applyBrandChecks(page, ownBrand, out.findings, mode);
      } catch (err) {
        warnings.push(`The brand checks didn't run: ${err instanceof Error ? err.message : String(err)}`);
      }
      return out;
    };
    const done = (mode: CheckMode, out: { findings: Finding[]; images: CheckImage[]; omitted: string[]; slidesChecked?: number[]; scene3d?: SceneEvidence }): CheckArtifactResult => {
      // Timestamped captures (`at`) come first and share the image budget with the regular ones.
      const images = timed.length > 0 ? [...timed, ...out.images].slice(0, maxImages) : out.images;
      const dropped = timed.length > 0 ? [...timed, ...out.images].slice(maxImages).map((i) => i.label) : [];
      return {
      viewports: mode === 'page' ? viewports : undefined,
      ok: true,
      mode,
      findings: [...tileFindings, ...deviceFindings, ...dataFindings, ...webgl, ...sceneSpecFindings(artifact.entryContent, sourceSkillId), ...oncePerPage(out.findings), ...motion.findings, ...brokenAssetFindings(warnings), ...staleFindings].map(withRule),
      images,
      omitted: [...out.omitted, ...dropped],
      slideCount: mode === 'deck' ? slideCount : undefined,
      slidesChecked: out.slidesChecked,
      scene3d: out.scene3d,
      warnings,
      browserPath: browser.browserURL ?? browser.executablePath,
      };
    };

    if (isDeck && slideCount > 0) {
      const slideError = validateSlideNumbers(options.slides, slideCount);
      if (slideError) return fail('invalid-args', slideError);
      return done('deck', await branded('deck', await checkDeck(instance, page, slideCount, options.slides, maxImages, warnings)));
    }
    if (isDeck) warnings.push(`No slide elements (${SLIDE_SELECTOR}) were found, so the deck was checked as a single page.`);

    const cardCount = (await page.$$(CARD_SELECTOR)).length;
    if (cardCount > 0) {
      if (options.viewports !== undefined) warnings.push('viewports apply to pages without a [data-od-card]; this design was checked at its card size instead.');
      const aspectHint = sourceSkillId && options.lookupAspectHint ? await options.lookupAspectHint(sourceSkillId) : undefined;
      const cards = await checkCards(instance, page, artifact.entryContent, manifest, aspectHint, sourceSkillId, maxImages);
      // Visual appeal (openspec add-gallery-grade-bar): light range, palette and imagery on the first card.
      try {
        cards.findings.push(...(await appealPass(page, { cardSelector: CARD_SELECTOR, visual: isVisualKind(kind, sourceSkillId) })));
      } catch (err) {
        warnings.push(`The visual appeal checks didn't run: ${err instanceof Error ? err.message : String(err)}`);
      }
      cards.findings.push(...(await fontFallbackPass(page, warnings)));
      return done('cards', await branded('cards', cards));
    }
    // The review sheet goes second, after the first viewport's first screen; other screens fill the rest of the budget.
    const sheetSlot = reviewable && maxImages > 0 ? 1 : 0;
    // App screens with state frames get a states board, placed second (openspec add-states-board).
    const appScreen = !isDiagram && isAppScreen(sourceSkillId, artifact.entryContent);
    const stateFrameCount = (artifact.entryContent.match(/\bdata-od-state\s*=/g) ?? []).length;
    const boardSlot = appScreen && stateFrameCount > 1 && maxImages - sheetSlot > 1 ? 1 : 0;
    const stateChecks = options.states !== false && !isDiagram ? { url: session.url, readyTimeoutMs: options.readyTimeoutMs ?? 15000, scripted: /requestAnimationFrame/.test(artifact.entryContent) } : undefined;
    const result: { findings: Finding[]; images: CheckImage[]; omitted: string[]; scene3d?: SceneEvidence } = await checkPage(instance, page, viewports, maxImages - sheetSlot - boardSlot, isDiagram, stateChecks, warnings);
    if (appScreen) {
      await page.setViewport({ width: viewports[0].width, height: viewports[0].height, deviceScaleFactor: 1 });
      await page.evaluate('window.scrollTo(0, 0)');
      await settle(page);
      const screen = await runScreenChecks(
        instance,
        page,
        viewports,
        {
          preflight: async (p, viewport) =>
            (await runPreflight(p, { cardSelector: CARD_SELECTOR, viewport })).filter((f) => !(f.check === 'overflow' && / (extends outside|runs past the edge of) the card/.test(f.message))),
          horizontalScroll: async (p) => (await p.evaluate(collectHorizontalScroll, PHONE_MAX_WIDTH)) as Finding[],
          settle,
        },
        { appScreen, stress: options.stress !== false, baseline: result.findings },
      );
      result.findings.push(...mergeAcrossViewports(screen.findings));
      if (screen.shots.length > 1) {
        const label = `states: ${screen.states.join(', ')}`;
        if (boardSlot > 0) result.images.splice(Math.min(1, result.images.length), 0, await toCheckImage(instance, label, await composeReviewSheet(instance, screen.shots)));
        else result.omitted.push(label);
      }
    }
    if (!isDiagram) {
      // How the page is built (openspec add-structural-accessibility-checks): axe-core, zoom, text spacing, field outlines.
      await page.setViewport({ width: viewports[0].width, height: viewports[0].height, deviceScaleFactor: 1 });
      await page.evaluate('window.scrollTo(0, 0)');
      await settle(page);
      result.findings.push(...(await structuralPass(page, viewports[0], result.findings, /\bdata-od-email\b/.test(artifact.entryContent), warnings)));
      // Visual appeal (openspec add-gallery-grade-bar): light range, palette and imagery on the first screen.
      try {
        await page.setViewport({ width: viewports[0].width, height: viewports[0].height, deviceScaleFactor: 1 });
        await page.evaluate('window.scrollTo(0, 0)');
        await settle(page);
        result.findings.push(...(await appealPass(page, { cardSelector: CARD_SELECTOR, visual: isVisualKind(kind, sourceSkillId) })));
      } catch (err) {
        warnings.push(`The visual appeal checks didn't run: ${err instanceof Error ? err.message : String(err)}`);
      }
      result.findings.push(...(await fontFallbackPass(page, warnings)));
    }
    if (!isDiagram) {
      // The other colour scheme (openspec add-dark-mode-check): only when the page declares one.
      const desktop = viewports.find((v) => v.width > PHONE_MAX_WIDTH) ?? viewports[0];
      const phone = viewports.filter((v) => v.width <= PHONE_MAX_WIDTH).sort((a, b) => a.width - b.width)[0];
      try {
        const pass = await otherSchemePass(page, phone && phone !== desktop ? [desktop, phone] : [desktop], {
          cardSelector: CARD_SELECTOR,
          screenshot: maxImages > 0,
          extra: stateChecks
            ? async (p, v) => (v === desktop ? (await statesPass(p, desktop, async () => undefined, warnings)).filter((f) => f.check === 'state-contrast' || f.check === 'non-text-contrast') : [])
            : undefined,
        });
        result.findings.push(...mergeAcrossViewports(pass.findings));
        const missing = darkModeMissing(briefTextOf(manifest), pass, (b) => wantsOtherScheme(b, undefined, 'dark'));
        if (missing) result.findings.push(missing);
        if (pass.shot && pass.checked) {
          result.images.splice(Math.min(1, result.images.length), 0, await toCheckImage(instance, `${desktop.name} (${pass.checked})`, pass.shot));
          while (result.images.length > maxImages) result.omitted.push(result.images.pop()!.label);
        }
      } catch (err) {
        warnings.push(`The other colour scheme's checks didn't run: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    if (probe && reviewable) {
      await page.setViewport({ width: viewports[0].width, height: viewports[0].height, deviceScaleFactor: 1 });
      await page.evaluate('window.scrollTo(0, 0)');
      await settle(page);
      const review = await captureReviewViews(page, probe, options.views || REVIEW_VIEWS);
      result.findings.push(...review.findings);
      result.scene3d = review.evidence;
      // The hero still as the page frames it, per viewport (improve-3d-light-and-framing).
      const hero = await measureHero(page, viewports);
      result.findings.push(...hero.findings);
      if (hero.lines.length > 0) result.scene3d = { ...result.scene3d, hero: hero.lines };
      if (review.shots.length > 0 && sheetSlot > 0) {
        const label = `3d views: ${review.shots.map((s) => s.label).join(', ')}`;
        result.images.splice(Math.min(1, result.images.length), 0, await toCheckImage(instance, label, await composeReviewSheet(instance, review.shots)));
      }
    } else if (probe) {
      result.scene3d = { views: [], note: reviewUnavailableNote(probe), tier: probe.tier };
    }
    // A film's sound and captions (openspec add-video-sound-and-captions).
    result.findings.push(...(await filmSoundFindings(options.workspaceRoot, options.entryPath, artifact.entryContent)));
    // Clips in the film (openspec add-video-clips).
    result.findings.push(...(await clipFindings(options.workspaceRoot, options.entryPath, artifact.entryContent)));
    // The film's MOTION.md against its frames (openspec add-film-motion-doc).
    result.findings.push(...motionDocFindings(artifact.entryContent, (await readMotionDoc(options.workspaceRoot, options.entryPath))?.text));
    // Designs on a design system saved from an app: token findings (openspec add-design-from-app).
    result.findings.push(...(await appTokenFindings(options.workspaceRoot, options.outputDir ?? '.open-design', manifest, artifact.entryContent)));
    // A redesign's base screen, beside the new design, second (openspec add-design-from-app).
    const basePath = maxImages > 0 ? await findBaseScreen(options.workspaceRoot, options.outputDir ?? '.open-design', options.entryPath) : undefined;
    if (basePath) {
      await page.setViewport({ width: viewports[0].width, height: viewports[0].height, deviceScaleFactor: 1 });
      await page.evaluate('window.scrollTo(0, 0)');
      await settle(page);
      const now = Buffer.from(await page.screenshot({ type: 'png' }));
      const before = await fs.readFile(path.join(options.workspaceRoot, basePath));
      const label = `base vs new (${basePath})`;
      result.images.splice(Math.min(1, result.images.length), 0, await toCheckImage(instance, label, await composeReviewSheet(instance, [{ label: 'base (now)', png: before }, { label: 'new', png: now }])));
      while (result.images.length > maxImages) result.omitted.push(result.images.pop()!.label);
    }
    if (/\bdata-od-email\b/.test(artifact.entryContent)) {
      // Email artifacts (a [data-od-email] column root): the email rules too, measured at a wide client width (local images are a note here; export enforces baseUrl).
      await page.setViewport({ width: 1200, height: 900, deviceScaleFactor: 1 });
      result.findings.push(...((await page.evaluate(collectEmailFindings, { maxWidth: EMAIL_MAX_WIDTH, hasBaseUrl: false, checkOnly: true })) as Finding[]));
    }
    if (portfolioHome) {
      // A portfolio's home page: name, role, contact and the first project on the first screen, on a phone and a desktop.
      const owner = (await readLibrary(options.workspaceRoot, outputDirForChecks).catch(() => undefined))?.owner;
      for (const vp of [{ name: 'phone', width: 390, height: 844 }, { name: 'desktop', width: 1440, height: 900 }]) {
        await page.setViewport({ width: vp.width, height: vp.height, deviceScaleFactor: 1 });
        await page.evaluate('window.scrollTo(0, 0)');
        await settle(page);
        const missing = (await page.evaluate(collectFirstScreen, { name: owner?.name, role: owner?.role })) as string[];
        const finding = firstScreenFinding(vp, missing);
        if (finding) result.findings.push(finding);
      }
    }
    if (artifact.entryContent.includes(BRAND_REVIEW_ATTR)) {
      // A design system review: the sample against the site's measurements (openspec connect-brand-design-systems).
      await page.setViewport({ width: viewports[0].width, height: viewports[0].height, deviceScaleFactor: 1 });
      result.findings.push(...(await brandReviewFindings(page, options.workspaceRoot, options.entryPath, artifact.entryContent, warnings)));
    }
    return done('page', await branded('page', result));
  } catch (err) {
    return fail('capture-failed', `Check failed using ${browser.browserURL ?? browser.executablePath}: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    await session?.close();
  }
}

function relEntryOf(options: CheckArtifactOptions): string {
  return path.relative(options.workspaceRoot, path.resolve(options.workspaceRoot, options.entryPath)).split(path.sep).join('/');
}

/** A prepared steering edit that nobody checked yet gets a one-line note, so the guard isn't skipped silently. */
async function noteUncheckedEdit(options: CheckArtifactOptions, result: Extract<CheckArtifactResult, { ok: true }>): Promise<void> {
  const artifact = await readArtifact({ workspaceRoot: options.workspaceRoot, entryPath: relEntryOf(options) });
  const pending = editLogOf(artifact?.manifest ?? null).filter((e) => e.status === 'prepared').at(-1);
  if (!pending) return;
  result.findings.push({
    check: 'edit-unchecked',
    severity: 'info',
    message: `The ${pending.verb} edit on ${pending.scope} (${pending.id}) hasn't been checked. Run the check again with editId "${pending.id}" to prove it changed only that part.`,
  });
}

type GuardCaptures = Map<GuardViewportName, Capture>;

/**
 * The edit guard (openspec add-steering-edits): the design against its
 * snapshot. Markup and pixels outside the scope, the verb's effect inside it,
 * and findings the snapshot didn't have. The snapshot is checked from a
 * temporary copy beside the entry, so its relative assets resolve.
 */
async function guardEdit(options: CheckArtifactOptions, result: Extract<CheckArtifactResult, { ok: true }>): Promise<void> {
  const outputDir = options.outputDir ?? '.open-design';
  const entryPath = relEntryOf(options);
  const editId = options.editId!.trim();
  const saved = await readEditRecord(options.workspaceRoot, outputDir, entryPath, editId);
  if (!saved) {
    result.findings.push({ check: 'edit-unknown', severity: 'error', message: `No steering edit "${editId}" for ${entryPath}. Use the editId prepare_feima_design_edit returned for this design.` });
    return;
  }
  const { record } = saved;
  const artifact = await readArtifact({ workspaceRoot: options.workspaceRoot, entryPath });
  if (!artifact?.manifest) return;
  const afterHtml = artifact.entryContent;
  const scopeId = record.scope.page ? undefined : record.scope.id;
  const findings: Finding[] = [];

  const markup = compareMarkupOutsideScope(saved.before, afterHtml, scopeId);
  for (const change of markup.changes) findings.push({ check: 'edit-out-of-scope', severity: 'error', message: change });

  const browser = await findBrowser({ explicitPath: options.browserPath });
  if (!browser.ok) {
    result.warnings.push(`The edit was compared in the markup only: ${browser.message}`);
    result.findings.push(...findings);
    return;
  }
  const tempRel = path.posix.join(path.posix.dirname(entryPath), `.od-edit-before-${editId}.html`);
  const absTemp = path.join(options.workspaceRoot, tempRel);
  const tempData = absTemp.replace(/\.html$/, '.data.json');
  const ready = options.readyTimeoutMs ?? 15000;
  const loader = async (page: Page, url: string): Promise<void> => loadPage(page, url, ready, 300, []);
  let before: GuardCaptures | string | undefined;
  let after: GuardCaptures | string | undefined;
  let beforeFindings: Finding[] = [];
  let sheet: Buffer | undefined;
  let sheetImage: CheckImage | undefined;
  try {
    await fs.writeFile(absTemp, saved.before);
    // The snapshot binds to the same sample data the screen had: the copy taken at prepare time, else today's file.
    const beforeData = path.join(options.workspaceRoot, saved.dir, BEFORE_DATA_FILE);
    const screenData = screenDataFile(options.workspaceRoot, entryPath);
    await fs.copyFile(beforeData, tempData).catch(() => fs.copyFile(screenData, tempData).catch(() => undefined));
    await writeArtifactManifest({ workspaceRoot: options.workspaceRoot, entryPath: tempRel, artifactManifest: artifact.manifest });
    // The snapshot's own findings, checked once per edit.
    const cache = path.join(options.workspaceRoot, saved.dir, 'before-findings.json');
    try {
      beforeFindings = JSON.parse(await fs.readFile(cache, 'utf8')) as Finding[];
    } catch {
      const snapshotCheck = await runCheck({ ...options, entryPath: tempRel, maxImages: 0, saveRun: false, editId: undefined, at: undefined });
      beforeFindings = snapshotCheck.ok ? snapshotCheck.findings : [];
      await fs.writeFile(cache, JSON.stringify(beforeFindings));
    }
    for (const [rel, assign] of [
      [tempRel, (c: GuardCaptures | string) => (before = c)],
      [entryPath, (c: GuardCaptures | string) => (after = c)],
    ] as const) {
      const session = await openArtifactPage({ workspaceRoot: options.workspaceRoot, relEntry: rel, executablePath: browser.executablePath });
      try {
        assign(await captureForGuard(session.page, session.url, scopeId, loader));
        if (rel === entryPath && before && typeof before !== 'string' && after && typeof after !== 'string') {
          sheet = await composeEditSheet(session.browser, composeReviewSheet, before, after);
          if ((options.maxImages ?? DEFAULT_MAX_IMAGES) > 0) sheetImage = await toCheckImage(session.browser, `edit ${record.verb}: ${record.scope.label}, before and after`, sheet);
        }
      } finally {
        await session.close();
      }
    }
  } finally {
    await fs.rm(absTemp, { force: true });
    await fs.rm(`${absTemp}.artifact.json`, { force: true });
    await fs.rm(tempData, { force: true });
  }

  if (typeof after === 'string') findings.push({ check: 'edit-out-of-scope', severity: 'error', message: after });
  else if (before && typeof before !== 'string' && after && scopeId && !markup.scopeMissing) {
    for (const v of GUARD_VIEWPORTS) {
      const b = before.get(v.name);
      const a = after.get(v.name);
      if (!b || !a) continue;
      // Shown on one side only: the rows don't line up, so a pixel diff would blame the whole page.
      if ((b.scope.height > 0) !== (a.scope.height > 0)) {
        result.warnings.push(`At ${v.name} width the edited part is ${a.scope.height > 0 ? 'hidden before the edit and shown after it' : 'shown before the edit and hidden after it'}, so the rest of the page wasn't compared pixel by pixel there.`);
        continue;
      }
      for (const leak of comparePixelsOutsideScope(b, a)) {
        const crop = `${saved.dir}/leak-${v.name}-${leak.where}.png`;
        await writeWorkspaceFile(options.workspaceRoot, crop, leakCrop(a.png, leak));
        findings.push({
          check: 'edit-out-of-scope',
          severity: 'error',
          viewport: v.name,
          message: `${leak.where === 'above' ? 'Above' : 'Below'} the edited part, the page looks different at ${v.name} width (${leak.pixels} pixels changed, around y=${leak.box.y}, outlined in ${crop}). Something outside the edit moved or restyled; scope the change to [data-od-id="${scopeId}"].`,
        });
      }
    }
  }

  // Motion outside the scope: a shared transition or animation rule that now moves other parts differently.
  if (before && typeof before !== 'string' && after && typeof after !== 'string' && scopeId) {
    for (const change of compareMotionOutsideScope(before.get('desktop')?.outsideMotion, after.get('desktop')?.outsideMotion)) findings.push({ check: 'edit-out-of-scope', severity: 'error', message: change });
  }
  // The verb's direction, measured at desktop width.
  const afterCounted = countedFindings(result.findings);
  const beforeCounted = countedFindings(beforeFindings);
  let moved: string[] = [];
  if (before && typeof before !== 'string' && after && typeof after !== 'string') {
    const b = before.get('desktop');
    const a = after.get('desktop');
    if (b && a) {
      moved = verbEffect(record.verb, {
        before: b.measurements,
        after: a.measurements,
        findingsBefore: beforeCounted,
        findingsAfter: afterCounted,
        signalsBefore: hardeningSignals(saved.before),
        signalsAfter: hardeningSignals(afterHtml),
        rhythmBefore: rhythmCounts(beforeFindings),
        rhythmAfter: rhythmCounts(result.findings),
      });
      if (moved.length === 0) {
        findings.push({
          check: 'edit-no-effect',
          severity: 'warning',
          message: `Nothing measurable moved in the "${record.verb}" direction inside ${record.scope.label}. Look at the before and after image; if it really looks the same, go one step further.`,
        });
      }
    }
  }
  for (const f of newFindings(beforeFindings, result.findings)) {
    findings.push({ ...f, check: 'edit-regression', severity: 'error', message: `New since the edit (${f.check}): ${f.message}` });
  }

  let image: string | undefined;
  if (sheet) {
    image = `${saved.dir}/compare.png`;
    await writeWorkspaceFile(options.workspaceRoot, image, sheet);
    if (sheetImage) {
      // Before and after first: it's what the user asked about.
      result.images.unshift(sheetImage);
      while (result.images.length > (options.maxImages ?? DEFAULT_MAX_IMAGES)) result.omitted.push(result.images.pop()!.label);
    }
  }
  result.findings.push(...findings);
  const outOfScope = findings.filter((f) => f.check === 'edit-out-of-scope').length;
  const regressions = findings.filter((f) => f.check === 'edit-regression').length;
  const guard: EditGuardResult = { checkedAt: new Date().toISOString(), outOfScope, noEffect: findings.some((f) => f.check === 'edit-no-effect'), regressions, hash: hashHtml(afterHtml), ...(image ? { image } : {}) };
  result.editSummary = (
    outOfScope + regressions === 0
      ? `Edit ${editId} (${record.verb} on ${record.scope.label}): only that part changed${moved.length ? `; ${moved.join(', ')}` : ''}.${image ? ` Before and after: ${image}.` : ''}`
      : `Edit ${editId} (${record.verb} on ${record.scope.label}): ${outOfScope} change(s) outside it, ${regressions} new finding(s); fix them and check again with the same editId.${image ? ` Before and after: ${image}.` : ''}`
  );
  await updateEditLog(options.workspaceRoot, outputDir, entryPath, editId, { status: 'checked', result: guard });
}

/** token-undefined, token-hardcoded and app-design-system-stale for a design on a user design system saved from an app. */
async function appTokenFindings(workspaceRoot: string, outputDir: string, manifest: JsonRecord, html: string): Promise<Finding[]> {
  const id = typeof manifest.designSystemId === 'string' ? manifest.designSystemId : undefined;
  if (!id?.startsWith('user:')) return [];
  const dir = path.join(workspaceRoot, outputDir, 'design-systems', id.slice('user:'.length));
  const file = parseAppComponentsFile(await fs.readFile(path.join(dir, 'components.json'), 'utf8').catch(() => undefined));
  if (!file) return [];
  const tokensCss = await fs.readFile(path.join(dir, 'tokens.css'), 'utf8').catch(() => '');
  return [...tokenFindings(html, file.tokens, tokensCss), ...(await appDesignSystemStaleness(workspaceRoot, id, file))];
}

/**
 * Plays the design on the virtual clock for the motion findings, then (with `filmstrip`) captures the beats in a
 * second pass and puts them on one labelled sheet.
 */
async function motionPass(
  options: CheckArtifactOptions,
  executablePath: string,
  viewport: CheckViewport,
  html: string,
  sourceSkillId: string | undefined,
  filmstrip: boolean,
  reference?: ReferenceFacts,
  referenceImage = false,
): Promise<{ findings: Finding[]; filmstrip?: CheckImage; reference?: CheckImage }> {
  const relEntry = path.relative(options.workspaceRoot, path.resolve(options.workspaceRoot, options.entryPath));
  const film = isFilm(html, sourceSkillId);
  let inventory: MotionInventory;
  let frames: number[];
  const session = await openArtifactPage({ workspaceRoot: options.workspaceRoot, relEntry, executablePath });
  try {
    const { page } = session;
    await page.evaluateOnNewDocument(VIRTUAL_CLOCK_SCRIPT);
    await page.setViewport({ width: viewport.width, height: viewport.height, deviceScaleFactor: 1 });
    await loadPage(page, session.url, options.readyTimeoutMs ?? 15000, 0, [], { still: false });
    await page.evaluate('window.__odClock.advanceTo(0)');
    frames = (await page.evaluate(`Array.prototype.map.call(document.querySelectorAll('[data-duration]:not(audio):not(video):not([data-od-caption])'), (el) => Number(el.getAttribute('data-duration')) || 0)`)) as number[];
    inventory = await playMotionInventory(page, viewport.height);
  } finally {
    await session.close();
  }
  const findings = options.motion === false || (options.referenceId && !hasMotionSource(html)) ? [] : motionFindings(inventory, { film });
  let referenceSheet: Array<{ label: string; png: Buffer }> | undefined;
  if (reference) {
    // The design's beats: its data-duration frames, else where its animations start.
    const starts: number[] = [];
    if (frames.some((d) => d > 0)) {
      let t = 0;
      for (const d of frames.filter((x) => x > 0)) {
        starts.push(Math.round(t) / 1000);
        t += d;
      }
    } else for (const a of inventory.animations.filter((x) => !x.infinite)) starts.push(Math.round(a.startMs / 10) / 100);
    const designBeats = [...new Set(starts)].sort((a, b) => a - b);
    for (const d of timingDrift(designBeats, referenceBeats(reference))) {
      findings.push({ check: 'reference-timing-drift', severity: 'warning', message: `Beat ${d.beat} starts at ${d.at.toFixed(2)}s; the nearest reference cut is at ${d.nearest.toFixed(2)}s (${d.diff > 0 ? '+' : ''}${d.diff.toFixed(2)}s). Build beat timing from the reference's measured cuts.` });
    }
    if (designBeats.length === 0) findings.push({ check: 'reference-timing-drift', severity: 'info', message: 'The design has no data-duration frames or timed animations, so its beats could not be compared with the reference cuts.' });
    if (referenceImage) {
      // One pair per shot: the reference's frame early in the shot beside the design at the same moment (6 pairs at most).
      const shotStarts = referenceBeats(reference);
      const picks = shotStarts
        .map((start) => reference.frames.find((f) => f.at >= start - 0.01))
        .filter((f): f is ReferenceFacts['frames'][number] => f !== undefined)
        .filter((f, i, all) => all.findIndex((x) => x.path === f.path) === i)
        .slice(0, 6);
      const shots = await captureMoments(options, executablePath, viewport, picks.map((p) => p.at));
      referenceSheet = [];
      for (const [i, p] of picks.entries()) {
        const ref = await fs.readFile(path.join(options.workspaceRoot, p.path)).catch(() => undefined);
        if (!ref || !shots[i]) continue;
        referenceSheet.push({ label: `reference t=${p.at}s`, png: ref }, { label: `design t=${p.at}s`, png: shots[i].png });
      }
    }
  }
  if (!filmstrip && !referenceSheet?.length) return { findings };
  const shots = filmstrip ? await captureMoments(options, executablePath, viewport, filmstripBeats({ frameDurationsMs: frames, animations: inventory.animations })) : [];
  const strip = await openArtifactPage({ workspaceRoot: options.workspaceRoot, relEntry, executablePath });
  try {
    const out: { findings: Finding[]; filmstrip?: CheckImage; reference?: CheckImage } = { findings };
    if (filmstrip) out.filmstrip = await toCheckImage(strip.browser, `filmstrip: ${shots.map((s) => s.label.slice(2)).join(', ')}`, await composeReviewSheet(strip.browser, shots));
    if (referenceSheet?.length) out.reference = await toCheckImage(strip.browser, `reference ${reference!.referenceId} vs design, at each shot`, await composeReviewSheet(strip.browser, referenceSheet));
    return out;
  } finally {
    await strip.close();
  }
}

/** Raw captures of the first viewport (or the card) at each time on the virtual clock, with page captions drawn. */
async function captureMoments(options: CheckArtifactOptions, executablePath: string, viewport: CheckViewport, times: number[]): Promise<Array<{ label: string; png: Buffer }>> {
  const relEntry = path.relative(options.workspaceRoot, path.resolve(options.workspaceRoot, options.entryPath));
  const session = await openArtifactPage({ workspaceRoot: options.workspaceRoot, relEntry, executablePath });
  try {
    const { page } = session;
    await page.evaluateOnNewDocument(VIRTUAL_CLOCK_SCRIPT);
    await page.setViewport({ width: viewport.width, height: viewport.height, deviceScaleFactor: 1 });
    await loadPage(page, session.url, options.readyTimeoutMs ?? 15000, options.settleMs ?? 300, [], { still: false });
    const card = await page.$(CARD_SELECTOR);
    const box = card ? await card.boundingBox() : null;
    const clip = box && box.width >= 1 && box.height >= 1 ? { x: box.x, y: box.y, width: box.width, height: box.height } : undefined;
    const cues = cuesFromPage((await page.evaluate(COLLECT_CAPTIONS_SCRIPT)) as RawCaptionCue[]);
    if (cues.length > 0) {
      const region = clip ?? { x: 0, y: 0, width: viewport.width, height: viewport.height };
      await page.evaluate(installCaptionOverlay, { cues, clip: region, safe: captionSafeArea(region.width, region.height), hideSource: true });
    }
    const out: Array<{ label: string; png: Buffer }> = [];
    for (const t of [...times].sort((a, b) => a - b)) {
      await page.evaluate(`window.__odClock.advanceTo(${t * 1000})`);
      if (cues.length > 0) await page.evaluate(`window.__odCaptions.show(${t * 1000})`);
      await page.evaluate('window.__odClock.painted()');
      out.push({ label: `t=${t}s`, png: Buffer.from(await page.screenshot({ type: 'png', ...(clip ? { clip } : {}) })) });
    }
    return out;
  } finally {
    await session.close();
  }
}

/** Captures the first viewport (or the card) at each time in `at` on the virtual clock, labelled t=<seconds>s. */
async function captureAtTimes(options: CheckArtifactOptions, executablePath: string, viewport: CheckViewport, warnings: string[]): Promise<CheckImage[]> {
  const relEntry = path.relative(options.workspaceRoot, path.resolve(options.workspaceRoot, options.entryPath));
  const session = await openArtifactPage({ workspaceRoot: options.workspaceRoot, relEntry, executablePath });
  try {
    const { browser, page } = session;
    await page.evaluateOnNewDocument(VIRTUAL_CLOCK_SCRIPT);
    await page.setViewport({ width: viewport.width, height: viewport.height, deviceScaleFactor: 1 });
    // Timed captures follow the scene's own clock, turntable included.
    await loadPage(page, session.url, options.readyTimeoutMs ?? 15000, options.settleMs ?? 300, warnings, { still: false });
    const card = await page.$(CARD_SELECTOR);
    const box = card ? await card.boundingBox() : null;
    const clip = box && box.width >= 1 && box.height >= 1 ? { x: box.x, y: box.y, width: box.width, height: box.height } : undefined;
    // Caption cues in the page are drawn as the export draws them, so the timed images show them.
    const cues = cuesFromPage((await page.evaluate(COLLECT_CAPTIONS_SCRIPT)) as RawCaptionCue[]);
    if (cues.length > 0) {
      const region = clip ?? { x: 0, y: 0, width: viewport.width, height: viewport.height };
      await page.evaluate(installCaptionOverlay, { cues, clip: region, safe: captionSafeArea(region.width, region.height), hideSource: true });
    }
    const images: CheckImage[] = [];
    for (const t of [...options.at!].sort((a, b) => a - b)) {
      await page.evaluate(`window.__odClock.advanceTo(${t * 1000})`);
      if (cues.length > 0) await page.evaluate(`window.__odCaptions.show(${t * 1000})`);
      await page.evaluate('window.__odClock.painted()');
      const png = Buffer.from(await page.screenshot({ type: 'png', ...(clip ? { clip } : {}) }));
      images.push(await toCheckImage(browser, `t=${t}s`, png));
    }
    return images;
  } finally {
    await session.close();
  }
}

interface StateCheckOptions {
  url: string;
  readyTimeoutMs: number;
  /** The entry calls requestAnimationFrame, so a reduced-motion render is worth it even with no CSS animation running. */
  scripted: boolean;
}

/**
 * Every viewport: preflight + horizontal-scroll (and tap-target at phone widths), its first screen; then the state
 * checks (states pass, reflow, reduced motion), whose error crops come before further screens down the page.
 */
async function checkPage(
  browser: Browser,
  page: Page,
  viewports: CheckViewport[],
  maxImages: number,
  diagram = false,
  states?: StateCheckOptions,
  warnings: string[] = [],
): Promise<{ findings: Finding[]; images: CheckImage[]; omitted: string[] }> {
  const findings: Finding[] = [];
  const screens: Array<{ viewport: CheckViewport; tops: number[] }> = [];
  const images: CheckImage[] = [];
  const omitted: string[] = [];
  const label = (v: CheckViewport, i: number, n: number): string => (n > 1 ? `${v.name} ${i + 1}/${n}` : v.name);
  const shootAt = async (v: CheckViewport, top: number): Promise<Buffer> => {
    await page.evaluate(`window.scrollTo(0, ${top})`);
    await settle(page, 100);
    return Buffer.from(await page.screenshot({ type: 'png' }));
  };
  const useViewport = async (v: CheckViewport): Promise<void> => {
    await page.setViewport({ width: v.width, height: v.height, deviceScaleFactor: 1 });
    await page.evaluate('window.scrollTo(0, 0)');
    await settle(page);
  };

  // Pass 1: checks and first screens, in viewport order (the first screens are the most important images).
  for (const [i, v] of viewports.entries()) {
    if (i > 0) await useViewport(v);
    // With no card, preflight measures against <body>: "outside the card" there is either sideways scroll
    // (reported better by horizontal-scroll, which names the cause) or content below a fixed-height body.
    if (diagram) await page.evaluate(waitForDiagrams, DIAGRAM_READY_MS);
    const preflight = await runPreflight(page, { cardSelector: CARD_SELECTOR, viewport: v.name });
    if (diagram) for (const f of (await page.evaluate(collectDiagramFindings)) as Finding[]) findings.push({ ...f, viewport: v.name });
    findings.push(...preflight.filter((f) => !(f.check === 'overflow' && / (extends outside|runs past the edge of) the card/.test(f.message))));
    for (const f of (await page.evaluate(collectHorizontalScroll, PHONE_MAX_WIDTH)) as Finding[]) findings.push({ ...f, viewport: v.name });
    if (states && v.width <= PHONE_MAX_WIDTH) for (const f of (await page.evaluate(collectTapTargets)) as Finding[]) findings.push({ ...f, viewport: v.name });
    const pageHeight = Number(await page.evaluate('Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0)'));
    const count = Math.min(1 + MAX_TILES_PER_VIEWPORT, Math.max(1, Math.ceil(pageHeight / v.height)));
    const tops = Array.from({ length: count }, (_, k) => Math.min(k * v.height, Math.max(0, pageHeight - v.height)));
    if (v.captureOnFindings && !findings.some((f) => f.viewport === v.name)) continue;
    screens.push({ viewport: v, tops: v.captureOnFindings ? [0] : tops });
    if (images.length < maxImages) images.push(await toCheckImage(browser, label(v, 0, v.captureOnFindings ? 1 : count), await shootAt(v, 0)));
    else omitted.push(label(v, 0, v.captureOnFindings ? 1 : count));
  }

  let current: CheckViewport | undefined = viewports[viewports.length - 1];
  if (states) {
    const shoot = async (label: string, take: () => Promise<Buffer>): Promise<void> => {
      if (images.length < maxImages) images.push(await toCheckImage(browser, label, await take()));
      else omitted.push(label);
    };
    const desktop = viewports.find((v) => v.width > PHONE_MAX_WIDTH) ?? viewports[0];
    await useViewport(desktop);
    findings.push(...(await statesPass(page, desktop, shoot, warnings)));
    findings.push(...(await reflowPass(page, findings, shoot)));
    findings.push(...(await reducedMotionPass(browser, page, desktop, states)));
    current = undefined;
  }

  // Pass 2: further screens, round-robin across viewports, while the image budget lasts.
  const extras: Array<{ s: (typeof screens)[number]; k: number }> = [];
  for (let k = 1; k <= MAX_TILES_PER_VIEWPORT; k++) for (const s of screens) if (k < s.tops.length) extras.push({ s, k });
  for (const { s, k } of extras) {
    const name = label(s.viewport, k, s.tops.length);
    if (images.length >= maxImages) {
      omitted.push(name);
      continue;
    }
    if (current !== s.viewport) {
      await useViewport(s.viewport);
      current = s.viewport;
    }
    images.push(await toCheckImage(browser, name, await shootAt(s.viewport, s.tops[k])));
  }
  return { findings: mergeAcrossViewports(groupStateFindings(findings)), images, omitted };
}

/**
 * Forces :hover, then :focus + :focus-visible, on up to MAX_STATE_TARGETS interactive elements through CDP
 * (CSS.forcePseudoState: no events, so computed styles can be read directly), with transitions off so each
 * read is the end state. One crop of the first element with no focus indicator, while it's forced.
 */
async function statesPass(page: Page, viewport: CheckViewport, shoot: (label: string, take: () => Promise<Buffer>) => Promise<void>, warnings: string[]): Promise<Finding[]> {
  const names = (await page.evaluate(collectStateTargets, MAX_STATE_TARGETS)) as string[];
  if (names.length === 0) return [];
  const findings: Finding[] = [];
  const noTransitions = await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' });
  let cdp: Awaited<ReturnType<Page['createCDPSession']>> | undefined;
  try {
    cdp = await page.createCDPSession();
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '[data-od-state-target]' });
    const force = async (classes: string[]): Promise<void> => {
      for (const nodeId of nodeIds) await cdp!.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: classes });
      await settle(page, 0);
    };
    const base = (await page.evaluate(compareStateStyles, 'default', null)) as { looks: StateLook[] };
    let skipped = 0;
    for (const [state, classes] of [['hover', ['hover']], ['focus-visible', ['focus', 'focus-visible']]] as const) {
      await force([...classes]);
      const run = (await page.evaluate(compareStateStyles, state, base.looks)) as { findings: Finding[]; skipped: number };
      skipped += run.skipped;
      findings.push(...run.findings.map((f) => ({ ...f, viewport: viewport.name })));
      const firstMissing = run.findings.findIndex((f) => f.check === 'focus-visible');
      if (firstMissing >= 0) {
        const index = names.indexOf(run.findings[firstMissing].selector ?? '');
        const handle = index >= 0 ? await page.$(`[data-od-state-target="${index}"]`) : null;
        if (handle) {
          await handle.evaluate((el) => (el as unknown as { scrollIntoView(o: object): void }).scrollIntoView({ block: 'center' }));
          await shoot(`focus: ${run.findings[firstMissing].selector}`, async () => Buffer.from(await handle.screenshot({ type: 'png' })));
        }
      }
      await force([]);
    }
    if (skipped > 0) findings.push({ check: 'state-contrast', severity: 'info', message: `Contrast in hover and focus states not checked for ${skipped} element(s) on gradient, image or translucent backgrounds — check those by eye.` });
  } catch (err) {
    warnings.push(`The hover and focus checks were skipped: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    await cdp?.detach().catch(() => undefined);
    await noTransitions.evaluate((el) => (el as unknown as { remove(): void }).remove());
    await page.evaluate("document.querySelectorAll('[data-od-state-target]').forEach((el) => el.removeAttribute('data-od-state-target'))");
    await page.evaluate('window.scrollTo(0, 0)');
  }
  return findings;
}

/** Text in a kit-built display font that uses characters the font lacks (openspec add-display-fonts). */
async function fontFallbackPass(page: Page, warnings: string[]): Promise<Finding[]> {
  try {
    return fontFallbackFindings((await page.evaluate(FONT_FALLBACK_SCRIPT)) as Array<{ family: string; chars: string; selector: string; text: string }>);
  } catch (err) {
    warnings.push(`The display font check didn't run: ${err instanceof Error ? err.message : String(err)}`);
    return [];
  }
}

/**
 * Structural accessibility (openspec add-structural-accessibility-checks), at the first viewport: axe-core
 * (email: the mail-client rules only), then zoom-disabled, field outlines below 3:1, and WCAG 1.4.12 text
 * spacing (the overrides applied, overflow and overlap measured again, only new findings kept).
 */
export async function structuralPass(page: Page, viewport: CheckViewport, earlier: Finding[], email: boolean, warnings: string[]): Promise<Finding[]> {
  const findings: Finding[] = [];
  try {
    findings.push(...(await structuralFindings(page, email ? 'email' : 'page')));
  } catch (err) {
    warnings.push(`The structural accessibility checks (axe-core) didn't run: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (email) return findings.map((f) => ({ ...f, viewport: viewport.name }));
  findings.push(...((await page.evaluate(collectZoomDisabled)) as Finding[]));
  findings.push(...((await page.evaluate(collectInputBoundaries)) as Finding[]));
  findings.push(...(await textSpacingPass(page, viewport, earlier)));
  return findings.map((f) => ({ ...f, viewport: f.viewport ?? viewport.name }));
}

/** WCAG 1.4.12: with the text-spacing overrides on, clipping or overlap that wasn't there before is an error. */
async function textSpacingPass(page: Page, viewport: CheckViewport, earlier: Finding[]): Promise<Finding[]> {
  const layout = (f: Finding): boolean => (f.check === 'overflow' || f.check === 'overlap') && !/ (extends outside|runs past the edge of) the card/.test(f.message);
  const before = new Set(earlier.filter((f) => layout(f) && (f.viewport === undefined || f.viewport.split(', ').includes(viewport.name))).map((f) => f.selector ?? f.message));
  const style = await page.addStyleTag({ content: TEXT_SPACING_CSS });
  try {
    await settle(page);
    const allowed = (await page.evaluate(`(() => { const v = document.documentElement.getAttribute('data-od-allow'); return !!v && v.split(/\\s+/).indexOf('text-spacing') >= 0; })()`)) as boolean;
    if (allowed) return [];
    const after = (await runPreflight(page, { cardSelector: CARD_SELECTOR, viewport: viewport.name })).filter(layout);
    const seen = new Set<string>();
    const out: Finding[] = [];
    for (const f of after) {
      const key = f.selector ?? f.message;
      if (before.has(key) || seen.has(key)) continue;
      seen.add(key);
      out.push({ ...f, check: 'text-spacing', severity: 'error', message: `With wider text spacing (WCAG 1.4.12: line height 1.5, letter spacing 0.12em, word spacing 0.16em, paragraph spacing 2em, as readers with dyslexia or low vision set it), ${f.message} Let the box grow with its text (no fixed height, min-height instead).` });
    }
    return out.slice(0, GROUP_SELECTORS);
  } finally {
    await style.evaluate((el) => (el as unknown as { remove(): void }).remove());
    await settle(page, 50);
  }
}

/** Reflow (WCAG 1.4.10): one render at 320 CSS px; sideways scroll or clipped text there is an error. Skips what the phone viewport already reported. */
async function reflowPass(page: Page, earlier: Finding[], shoot: (label: string, take: () => Promise<Buffer>) => Promise<void>): Promise<Finding[]> {
  await page.setViewport({ width: REFLOW_WIDTH, height: REFLOW_HEIGHT, deviceScaleFactor: 1 });
  await page.evaluate('window.scrollTo(0, 0)');
  await settle(page);
  const findings: Finding[] = [];
  const scrolledOnPhone = earlier.some((f) => f.check === 'horizontal-scroll' && f.severity === 'error');
  if (!scrolledOnPhone) {
    for (const f of (await page.evaluate(collectHorizontalScroll, PHONE_MAX_WIDTH)) as Finding[]) {
      findings.push({ ...f, check: 'reflow', severity: 'error', message: `At ${REFLOW_WIDTH}px wide (WCAG reflow, a phone with large text or a zoomed window): ${f.message}` });
    }
  }
  const clippedBefore = new Set(earlier.filter((f) => f.check === 'overflow').map((f) => f.selector));
  const clipped = (await runPreflight(page, { cardSelector: CARD_SELECTOR })).filter(
    (f) => f.check === 'overflow' && f.selector !== undefined && !/ (extends outside|runs past the edge of) the card/.test(f.message) && !clippedBefore.has(f.selector),
  );
  for (const f of clipped) findings.push({ ...f, check: 'reflow', severity: 'error', message: `At ${REFLOW_WIDTH}px wide (WCAG reflow), ${f.message}` });
  if (findings.length > 0) await shoot(`reflow ${REFLOW_WIDTH}px`, async () => Buffer.from(await page.screenshot({ type: 'png' })));
  return findings.map((f) => ({ ...f, viewport: `${REFLOW_WIDTH}px` }));
}

/** Reduced motion: when the page animates, one more render with prefers-reduced-motion: reduce emulated, in a second tab. */
async function reducedMotionPass(browser: Browser, page: Page, viewport: CheckViewport, states: StateCheckOptions): Promise<Finding[]> {
  const animating = Number(await page.evaluate('document.getAnimations ? document.getAnimations().length : 0')) > 0;
  if (!animating && !states.scripted) return [];
  const reduced = await browser.newPage();
  try {
    await reduced.evaluateOnNewDocument('globalThis.__name = globalThis.__name || ((fn) => fn)');
    await reduced.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await reduced.setViewport({ width: viewport.width, height: viewport.height, deviceScaleFactor: 1 });
    await reduced.goto(states.url, { waitUntil: 'load', timeout: states.readyTimeoutMs }).catch(() => undefined);
    await new Promise((r) => setTimeout(r, REDUCED_MOTION_WAIT_MS));
    // Entrance and looping motion (animations, script loops) still running is an error, motion-no-reduced-path
    // (openspec add-motion-checks-and-steering); a transition still running stays a reduced-motion warning.
    return ((await reduced.evaluate(collectRunningMotion, REDUCED_MOTION_MIN_MS)) as Finding[]).map((f) =>
      / keeps its transition of /.test(f.message) ? { ...f, viewport: viewport.name } : { ...f, check: 'motion-no-reduced-path', severity: 'error' as const, viewport: viewport.name },
    );
  } finally {
    await reduced.close();
  }
}

/** The state checks can fire on dozens of links at once: one finding per code, severity and viewport, listing GROUP_SELECTORS selectors and the count. */
function groupStateFindings(findings: Finding[]): Finding[] {
  const groups = new Map<string, Finding[]>();
  const out: Array<Finding | string> = [];
  for (const f of findings) {
    if (!STATE_CODES.has(f.check) || f.severity === 'info') {
      out.push(f);
      continue;
    }
    const key = `${f.check}|${f.severity}|${f.viewport ?? ''}`;
    const list = groups.get(key);
    if (list) list.push(f);
    else {
      groups.set(key, [f]);
      out.push(key);
    }
  }
  return out.map((entry) => {
    if (typeof entry !== 'string') return entry;
    const list = groups.get(entry)!;
    if (list.length === 1) return list[0];
    const names = list.map((f) => f.selector ?? '').filter(Boolean);
    const more = names.length > GROUP_SELECTORS ? ` and ${names.length - GROUP_SELECTORS} more` : '';
    return { ...list[0], message: `${list.length} elements: ${names.slice(0, GROUP_SELECTORS).join('; ')}${more}. The first: ${list[0].message}` };
  });
}

/** The same finding at several viewports is reported once, tagged with every viewport it appears at. */
function mergeAcrossViewports(findings: Finding[]): Finding[] {
  const byKey = new Map<string, Finding>();
  const out: Finding[] = [];
  for (const f of findings) {
    const key = `${f.check}|${f.severity}|${f.state ?? ''}|${f.message}`;
    const seen = byKey.get(key);
    if (seen && f.viewport && seen.viewport && !seen.viewport.split(', ').includes(f.viewport)) seen.viewport += `, ${f.viewport}`;
    else if (!seen) {
      const copy = { ...f };
      byKey.set(key, copy);
      out.push(copy);
    }
  }
  return out;
}

/** Card designs: each card at its format size (as export lays it out), one image or a contact sheet of all cards. */
async function checkCards(
  browser: Browser,
  page: Page,
  entryContent: string,
  manifest: JsonRecord,
  aspectHint: string | undefined,
  sourceSkillId: string | undefined,
  maxImages: number,
): Promise<{ findings: Finding[]; images: CheckImage[]; omitted: string[] }> {
  const fluid = isFluidHtml(entryContent);
  const recordedId = manifest.metadata && typeof manifest.metadata === 'object' ? (manifest.metadata as JsonRecord).format : undefined;
  const canvas = typeof recordedId === 'string' ? getFormat(recordedId) : undefined;
  const bleed = canvas?.medium === 'print' ? (canvas.bleed ?? 0) : undefined;
  const size = resolveExportSize({ aspectHint, sourceSkillId, selector: CARD_SELECTOR, canvas: canvas ? { format: canvas, source: 'recorded-format', bleed } : undefined });
  // Same roomy layout viewport as export, so a preview wrapper can't squeeze a fixed-size card.
  const layout =
    canvas?.medium === 'screen'
      ? { width: Math.max(Math.ceil(size.viewport.width * 1.25), ELEMENT_LAYOUT_VIEWPORT.width), height: Math.max(size.viewport.height, ELEMENT_LAYOUT_VIEWPORT.height) }
      : size.viewport;
  await page.setViewport({ width: layout.width, height: layout.height, deviceScaleFactor: 1 });
  if (fluid && canvas) {
    const unit = canvas.medium === 'print' ? 'mm' : 'px';
    const shape: ShapeCss = { widthCss: `${canvas.width}${unit}`, heightCss: `${canvas.height}${unit}`, bleedCss: `${bleed ?? 0}mm` };
    await page.evaluate(applyShape, CARD_SELECTOR, shape);
  }
  await settle(page);

  const findings = [...fitFindings(await page.evaluate(fitBoundText, CARD_SELECTOR)), ...(await runPreflight(page, { cardSelector: CARD_SELECTOR, format: canvas, bleed, fluid }))];
  const handles = await page.$$(CARD_SELECTOR);
  const label = handles.length > 1 ? `cards 1–${handles.length}` : canvas ? canvas.label : 'card';
  if (maxImages === 0) return { findings, images: [], omitted: [label] };

  const thumbnails: ShapeThumbnail[] = [];
  for (const [i, handle] of handles.entries()) {
    const box = await handle.boundingBox();
    if (!box || box.width < 1 || box.height < 1) continue;
    const errors = findings.filter((f) => f.severity === 'error' && (handles.length > 1 ? f.card === i + 1 : true)).length;
    thumbnails.push({ label: `Card ${i + 1}`, png: Buffer.from(await handle.screenshot({ type: 'png' })), errors });
  }
  if (thumbnails.length === 0) return { findings, images: [], omitted: [] };
  const png = thumbnails.length === 1 ? thumbnails[0].png : await composeSheet(browser, thumbnails);
  return { findings, images: [await toCheckImage(browser, label, png)], omitted: [] };
}

/** Decks: preflight per slide (the shown slide is the card) and one contact sheet of up to SHEET_SLIDES slides. */
async function checkDeck(
  browser: Browser,
  page: Page,
  slideCount: number,
  slides: number[] | undefined,
  maxImages: number,
  warnings: string[],
): Promise<{ findings: Finding[]; images: CheckImage[]; omitted: string[]; slidesChecked: number[] }> {
  const numbers = slides ?? Array.from({ length: slideCount }, (_, i) => i + 1);
  const onSheet = new Set(numbers.slice(0, SHEET_SLIDES));
  const findings: Finding[] = [];
  const thumbnails: ShapeThumbnail[] = [];
  let k = 0;
  await page.evaluate(indexCheckSlides, SLIDE_SELECTOR, PRESENTER_CLONE_SELECTOR);
  const captured = await captureDeckSlides(page, {
    slideCount,
    slides: numbers,
    scale: 1,
    format: 'png',
    encode: async (shoot) => {
      const n = numbers[k++];
      const marked = await page.evaluate(markCheckSlide, n - 1);
      const slideFindings = marked ? await runPreflight(page, { cardSelector: SLIDE_CARD_SELECTOR, slide: n }) : [];
      findings.push(...slideFindings);
      const buffer = await shoot('png');
      if (onSheet.has(n) && maxImages > 0) thumbnails.push({ label: `Slide ${n}`, png: buffer, errors: slideFindings.filter((f) => f.severity === 'error').length });
      return { buffer, format: 'png' };
    },
  });
  warnings.push(...captured.warnings);
  const sheetLabel = (list: number[]): string => (list.length === 1 ? `slide ${list[0]}` : `slides ${list[0]}–${list[list.length - 1]}`);
  const shown = numbers.filter((n) => onSheet.has(n));
  const omitted: string[] = [];
  const images: CheckImage[] = [];
  if (maxImages > 0 && thumbnails.length > 0) {
    const png = thumbnails.length === 1 ? thumbnails[0].png : await composeSheet(browser, thumbnails);
    images.push(await toCheckImage(browser, sheetLabel(shown), png));
  } else if (shown.length > 0) {
    omitted.push(sheetLabel(shown));
  }
  if (numbers.length > SHEET_SLIDES) {
    const rest = numbers.slice(SHEET_SLIDES);
    omitted.push(`slide${rest.length === 1 ? '' : 's'} ${rest.join(', ')} (pass slides to see them)`);
  }
  return { findings, images, omitted, slidesChecked: numbers };
}

/** Compact, model-friendly text rendering of a check, shared by every host. */
export function formatCheckResult(result: CheckArtifactResult): string {
  if (!result.ok) return `Check failed (${result.code}): ${result.error}`;
  const what =
    result.mode === 'deck'
      ? `the deck (${result.slidesChecked?.length ?? 0} of ${result.slideCount} slide(s))`
      : result.mode === 'cards'
        ? 'the design at its card size'
        : `the page at ${(result.viewports ?? []).map((v) => `${v.name} ${v.width}×${v.height}`).join(' and ')}`;
  const lines = [`Checked ${what}.${result.savedRun ? '' : ' No files were written.'}`];
  if (result.editSummary) lines.push(result.editSummary);
  lines.push(...formatPreflight(result.findings, 're-check'));
  if (result.images.length > 0) {
    lines.push(`Screenshots (${result.images.length}, attached in this order): ${result.images.map((i) => `${i.label} ${i.width}×${i.height}`).join('; ')}.`);
    lines.push('Look at them for what the checks can\'t measure: balance, hierarchy, crowded or empty areas, text over busy imagery. Each is one moment: animations are captured mid-way.');
  }
  if (result.omitted.length > 0) lines.push(`Not attached: ${result.omitted.join('; ')}.`);
  if (result.savedRun) lines.push(...formatSavedCheckRun(result.savedRun));
  if (result.scene3d) lines.push(...formatSceneEvidence(result.scene3d));
  const warnings = result.warnings.filter((w) => !w.startsWith('Failed to load: '));
  if (warnings.length > 0) lines.push('Warnings:', ...warnings.map((w) => `- ${w}`));
  return lines.join('\n');
}

/** What the brief and the screen's flow plan say, for counts it promised ("6 products"). */
/** `metadata.brief.text`, when the manifest records the brief. */
function briefTextOf(manifest: JsonRecord): string | undefined {
  const meta = manifest.metadata && typeof manifest.metadata === 'object' ? (manifest.metadata as JsonRecord) : {};
  const brief = meta.brief && typeof meta.brief === 'object' ? (meta.brief as JsonRecord) : undefined;
  return typeof brief?.text === 'string' ? brief.text : undefined;
}

function promisedTexts(manifest: JsonRecord): string[] {
  const meta = manifest.metadata && typeof manifest.metadata === 'object' ? (manifest.metadata as JsonRecord) : {};
  const out: string[] = [];
  const brief = meta.brief && typeof meta.brief === 'object' ? (meta.brief as JsonRecord) : undefined;
  if (typeof brief?.text === 'string') out.push(brief.text);
  const flow = meta.flow && typeof meta.flow === 'object' ? (meta.flow as JsonRecord) : undefined;
  const plan = flow?.plan && typeof flow.plan === 'object' ? (flow.plan as JsonRecord) : undefined;
  if (Array.isArray(plan?.screens)) {
    const screen = (plan.screens as JsonRecord[]).find((x) => x && x.id === flow?.screenId);
    if (typeof screen?.role === 'string') out.push(screen.role);
  }
  return out;
}

/** The design's recorded exports, when its format is a share format, checked against the platform limits. */
async function recordedExportLimitFindings(workspaceRoot: string, metadata: unknown): Promise<Finding[]> {
  const m = metadata && typeof metadata === 'object' ? (metadata as Record<string, unknown>) : undefined;
  const format = typeof m?.format === 'string' ? getFormat(m.format) : undefined;
  if (!format?.platform || !Array.isArray(m?.exports)) return [];
  const out: Finding[] = [];
  for (const r of m.exports as Array<Record<string, unknown>>) {
    if (typeof r?.path !== 'string') continue;
    const stat = await fs.stat(path.join(workspaceRoot, r.path)).catch(() => undefined);
    if (!stat?.isFile()) continue;
    const ext = path.extname(r.path).slice(1).toLowerCase();
    const kind = ext === 'pdf' ? 'document' : ext === 'mp4' || ext === 'webm' || ext === 'mov' ? 'video' : 'image';
    out.push(...platformLimitFindings(format.id, { path: r.path, kind, bytes: stat.size, width: typeof r.width === 'number' ? r.width : undefined }));
  }
  return out;
}
