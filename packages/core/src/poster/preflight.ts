// Preflight (openspec poster-format-pipeline, "export-preflight"):
// deterministic checks run in the export browser before capture. They never
// block an export; findings come back for the agent to fix and re-check.
import type { Page } from 'puppeteer-core';
import { bleedBox, foldLinesMm, mmToPx, type CanvasFormat } from './formats';
import { applyShape, collectPreflight, measureScalables, type PageFinding, type ShapeCss } from './pageScripts';
import { measureCardMm } from './printPdf';
import { collectPrintChecks } from './printChecks';
import { decodeQrPng } from './qr';
import { ruleFor, ruleTag } from '../content/qualityRules';

export type FindingSeverity = 'error' | 'warning' | 'info';

export interface Finding {
  check: string;
  severity: FindingSeverity;
  message: string;
  selector?: string;
  /** 1-based card number, when the page has several cards. */
  card?: number;
  /** Which face of a card the finding is on, when the design has a back (openspec add-print-house-images). */
  face?: 'front' | 'back';
  /** 1-based data row, for bulk exports. */
  row?: number;
  /** The row's nameField value, for bulk exports. */
  rowName?: string;
  /** The canvas format id, for multi-shape exports. */
  shape?: string;
  /** The viewport name, for visual checks of pages (e.g. "mobile"). */
  viewport?: string;
  /** 1-based slide number, for visual checks of decks. */
  slide?: number;
  /** The state frame ([data-od-state]) the finding is in, for app screens (openspec add-states-board). */
  state?: string;
  /** The screen of a collection the finding is on (openspec add-linked-flows). */
  screen?: string;
  /** The colour scheme it was measured in, when not the page's own (openspec add-dark-mode-check). */
  scheme?: 'light' | 'dark';
  /** The quality rule it enforces, from the catalogue (openspec add-quality-rule-catalogue); set on check results. */
  rule?: { title: string; source: string; enforcement: string };
}

export interface PreflightOptions {
  cardSelector: string;
  format?: CanvasFormat;
  /** Print: bleed in mm (defaults to the format's). */
  bleed?: number;
  row?: number;
  rowName?: string;
  /** The card is fluid (data-od-fluid): it was resized to the shape, so size mismatches are export's, not the author's. */
  fluid?: boolean;
  /** Tag findings with this shape (multi-shape exports). */
  shape?: string;
  /** Tag findings with this viewport name (visual checks). */
  viewport?: string;
  /** Tag findings with this slide number (visual checks of decks). */
  slide?: number;
}


/** The finding with its catalogue rule attached, when the catalogue has one. */
export function withRule(f: Finding): Finding {
  const rule = ruleFor(f.check);
  return rule ? { ...f, rule: { title: rule.title, source: rule.source, enforcement: rule.enforcement } } : f;
}

const FIXED_DESIGN_HINT = ' This design is fixed-size; use adapt_feima_design_artifact to make other shapes, or build it fluid (data-od-fluid) so export can reflow it.';

/** Screen text under this many px (scaled for canvases wider than 1080px) reads poorly in a feed. */
const SCREEN_MIN_TYPE_PX = 14;
/** At most this many findings per check and card; the rest are summarized. */
const MAX_PER_CHECK = 8;

export async function runPreflight(page: Page, options: PreflightOptions): Promise<Finding[]> {
  const format = options.format;
  const print = format?.medium === 'print';
  const bleedMm = print ? (options.bleed ?? format?.bleed ?? 0) : 0;
  const folds = foldLinesMm(format);
  const raw: PageFinding[] = await page.evaluate(collectPreflight, {
    cardSelector: options.cardSelector,
    print,
    bleedPx: mmToPx(bleedMm),
    safeInsetPx: format ? (print ? mmToPx(format.safeInset) : format.safeInset) : 0,
    minTypePt: print ? format?.minTypePt : undefined,
    minTypePx: format && !print ? SCREEN_MIN_TYPE_PX * Math.max(1, format.width / 1080) : undefined,
    cornerRadiusPx: print && format?.cornerRadius ? mmToPx(format.cornerRadius) : undefined,
    folds: print && folds ? { axis: folds.axis, atPx: folds.at.map((side) => side.map(mmToPx)) } : undefined,
  });
  const findings: Finding[] = [...raw];

  if (print && format) {
    const expected = bleedBox(format, bleedMm);
    const actual = await measureCardMm(page, options.cardSelector);
    if (!actual) {
      findings.push({ check: 'bleed-size', severity: 'error', message: `No ${options.cardSelector} element found; a print piece is one card sized ${expected.width}×${expected.height} mm (trim plus bleed).` });
    } else if (!options.fluid && (Math.abs(actual.width - expected.width) > 1 || Math.abs(actual.height - expected.height) > 1)) {
      const r = (n: number): number => Math.round(n * 10) / 10;
      findings.push({
        check: 'bleed-size',
        severity: 'error',
        message: `The card is ${r(actual.width)}×${r(actual.height)} mm but the bleed box is ${expected.width}×${expected.height} mm (trim ${format.width}×${format.height} mm plus ${bleedMm} mm bleed on every side). Resize the card so backgrounds run into the bleed.${FIXED_DESIGN_HINT}`,
      });
    }
  }

  if (format && !print) {
    const handles = await page.$$(options.cardSelector);
    for (const [i, handle] of handles.entries()) {
      const b = await handle.boundingBox();
      if (b && (Math.abs(b.width - format.width) > 1 || Math.abs(b.height - format.height) > 1)) {
        findings.push({
          check: 'card-size',
          severity: 'error',
          message: `The card is ${Math.round(b.width)}×${Math.round(b.height)}px but ${format.label} is ${format.width}×${format.height}px. Give it that fixed size (and flex-shrink: 0 inside a flex wrapper).${options.fluid ? '' : FIXED_DESIGN_HINT}`,
          card: handles.length > 1 ? i + 1 : undefined,
        });
      }
    }
  }

  findings.push(...(await measurePixelContrast(page)));

  // Print-only checks (openspec add-print-proof): hairlines, small rich black, transparency, side order.
  if (print) findings.push(...(await page.evaluate(collectPrintChecks, { cardSelector: options.cardSelector, smallTextPt: 10 })));
  findings.push(...(await checkQrCodes(page)));
  for (const f of findings) {
    if (options.row !== undefined) f.row = options.row;
    if (options.rowName) f.rowName = options.rowName;
    if (options.shape) f.shape = options.shape;
    if (options.viewport) f.viewport = options.viewport;
    if (options.slide !== undefined) f.slide = options.slide;
  }
  return capFindings(findings);
}

interface PixelContrastCandidate {
  name: string;
  color: { r: number; g: number; b: number };
  need: number;
  large: boolean;
  lines: Array<{ left: number; top: number; width: number; height: number }>;
}

const channel = (v: number): number => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const relLum = (r: number, g: number, b: number): number => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
const ratioOf = (a: number, b: number): number => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/**
 * Contrast of text over pictures, gradients and translucent layers
 * (openspec add-ai-image-refine): the page is rendered once with all text
 * hidden, and the text colour is tested against the light and dark ends
 * (90th and 10th percentile luminance) of the pixels under each line.
 */
export async function measurePixelContrast(page: Page): Promise<Finding[]> {
  const candidates = (await page.evaluate(() => (window as unknown as { __odPixelContrast?: unknown }).__odPixelContrast ?? []).catch(() => [])) as PixelContrastCandidate[];
  if (!Array.isArray(candidates) || !candidates.length) return [];
  const findings: Finding[] = [];
  const styleId = 'od-hide-text-for-contrast';
  try {
    await page.evaluate((id: string) => {
      const st = document.createElement('style');
      st.id = id;
      st.textContent = '*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important;caret-color:transparent!important}';
      document.head.appendChild(st);
    }, styleId);
    const { PNG } = await import('pngjs');
    for (const c of candidates.slice(0, 60)) {
      const left = Math.min(...c.lines.map((l) => l.left));
      const top = Math.min(...c.lines.map((l) => l.top));
      const right = Math.max(...c.lines.map((l) => l.left + l.width));
      const bottom = Math.max(...c.lines.map((l) => l.top + l.height));
      if (!(right - left > 1 && bottom - top > 1)) continue;
      const clip = { x: Math.max(0, left), y: Math.max(0, top), width: right - Math.max(0, left), height: bottom - Math.max(0, top) };
      const shot = Buffer.from(await page.screenshot({ type: 'png', clip, captureBeyondViewport: true }));
      const png = PNG.sync.read(shot);
      const k = png.width / clip.width;
      const lums: number[] = [];
      for (const l of c.lines) {
        // The middle band of each line, where the letters sit.
        const x0 = Math.max(0, Math.floor((l.left - clip.x) * k));
        const x1 = Math.min(png.width, Math.ceil((l.left + l.width - clip.x) * k));
        const y0 = Math.max(0, Math.floor((l.top + l.height * 0.2 - clip.y) * k));
        const y1 = Math.min(png.height, Math.ceil((l.top + l.height * 0.8 - clip.y) * k));
        const step = Math.max(1, Math.floor(Math.sqrt(((x1 - x0) * (y1 - y0)) / 4000)));
        for (let y = y0; y < y1; y += step) {
          for (let x = x0; x < x1; x += step) {
            const i = (y * png.width + x) * 4;
            lums.push(relLum(png.data[i]!, png.data[i + 1]!, png.data[i + 2]!));
          }
        }
      }
      if (lums.length < 8) continue;
      lums.sort((a, b) => a - b);
      const dark = lums[Math.floor(lums.length * 0.1)]!;
      const light = lums[Math.floor(lums.length * 0.9)]!;
      const fg = relLum(c.color.r, c.color.g, c.color.b);
      const worst = Math.min(ratioOf(fg, dark), ratioOf(fg, light));
      if (worst < c.need) {
        const where = ratioOf(fg, light) < ratioOf(fg, dark) ? 'the lighter parts' : 'the darker parts';
        findings.push({
          check: 'contrast',
          severity: 'warning',
          message: `${c.name} sits on a picture or gradient and drops to ${Math.floor(worst * 100) / 100}:1 over ${where} of it (needs ${c.need}:1 for ${c.large ? 'large' : 'body'} text). Add a scrim or a soft text shadow behind it, move it to a quieter part of the picture, or use the polish steering verb on it.`,
          selector: c.name,
        });
      }
    }
  } catch {
    // A page that can't be captured keeps its other findings.
  } finally {
    await page.evaluate((id: string) => document.getElementById(id)?.remove(), styleId).catch(() => undefined);
  }
  return findings;
}

/** Decodes every `[data-od-qr]` element at 2× and compares it to its attribute. */
async function checkQrCodes(page: Page): Promise<Finding[]> {
  const handles = await page.$$('[data-od-qr]');
  if (handles.length === 0) return [];
  const findings: Finding[] = [];
  const viewport = page.viewport();
  if (viewport) await page.setViewport({ ...viewport, deviceScaleFactor: 2 });
  try {
    for (const handle of handles) {
      const expected = await handle.evaluate((el) => (el as unknown as { getAttribute(n: string): string | null }).getAttribute('data-od-qr') ?? '');
      const box = await handle.boundingBox();
      if (!box || box.width < 1 || box.height < 1) continue;
      let decoded: string | undefined;
      try {
        decoded = decodeQrPng(Buffer.from(await handle.screenshot({ type: 'png' })));
      } catch {
        decoded = undefined;
      }
      if (decoded === undefined) {
        findings.push({ check: 'qr', severity: 'warning', message: `The QR code for "${expected}" couldn't be decoded from the render. It may still scan, but a too-small quiet zone, low contrast or an overlaid logo is the usual cause.`, selector: 'QR code' });
      } else if (expected !== '' && decoded !== expected) {
        findings.push({ check: 'qr', severity: 'error', message: `A QR code labelled "${expected}" actually decodes to "${decoded}".`, selector: 'QR code' });
      }
    }
  } finally {
    if (viewport) await page.setViewport(viewport);
  }
  return findings;
}

function capFindings(findings: Finding[]): Finding[] {
  const counts = new Map<string, number>();
  const out: Finding[] = [];
  const dropped = new Map<string, Finding & { extra: number }>();
  for (const f of findings) {
    const key = `${f.check}|${f.severity}|${f.card ?? ''}|${f.face ?? ''}|${f.row ?? ''}|${f.viewport ?? ''}|${f.slide ?? ''}`;
    const n = (counts.get(key) ?? 0) + 1;
    counts.set(key, n);
    if (n <= MAX_PER_CHECK) out.push(f);
    else {
      const d = dropped.get(key);
      if (d) d.extra++;
      else dropped.set(key, { ...f, extra: 1 });
    }
  }
  for (const d of dropped.values()) {
    const { extra, ...rest } = d;
    out.push({ ...rest, selector: undefined, message: `…and ${extra} more ${d.check} ${d.severity}(s) like the above.` });
  }
  return out;
}

/** Growth below this when the card grows 1.5× means a size ignored the card. A fixed size grows exactly 1×; a relative size with a max(…) floor still grows somewhat, so it isn't flagged. */
const MIN_FLUID_GROWTH = 1.05;

/**
 * fixed-size (fluid-canvas spec): measures text sizes and graphic widths, renders
 * the card at 1.5× the shape, measures again, restores the shape, and reports
 * elements that didn't grow with the card.
 */
export async function checkFixedSize(page: Page, cardSelector: string, shape: ShapeCss, tag: { shape?: string } = {}): Promise<Finding[]> {
  const scale = (css: string): string => {
    const m = /^(-?[\d.]+)([a-z%]*)$/i.exec(css.trim());
    return m ? `${Number(m[1]) * 1.5}${m[2]}` : css;
  };
  const before = await page.evaluate(measureScalables, cardSelector);
  await page.evaluate(applyShape, cardSelector, { widthCss: scale(shape.widthCss), heightCss: scale(shape.heightCss), bleedCss: shape.bleedCss });
  const after = await page.evaluate(measureScalables, cardSelector);
  await page.evaluate(applyShape, cardSelector, shape);
  const findings: Finding[] = [];
  if (after.length !== before.length) return findings;
  for (const [i, b] of before.entries()) {
    const a = after[i];
    const growth = b.text ? (b.font > 0 ? a.font / b.font : 1.5) : b.width > 0 ? a.width / b.width : 1.5;
    if (growth < MIN_FLUID_GROWTH) {
      findings.push({
        check: 'fixed-size',
        severity: 'warning',
        message: `${b.name} doesn't scale with the poster (its ${b.text ? 'font size' : 'width'} grew ${Math.round(growth * 100) / 100}× when the card grew 1.5×). Size it in cqw/cqh/cqmin so it reflows with every shape.`,
        selector: b.name,
        ...(tag.shape ? { shape: tag.shape } : {}),
      });
    }
  }
  return capFindings(findings);
}

const SEVERITY_ORDER: Record<FindingSeverity, number> = { error: 0, warning: 1, info: 2 };

export function sortFindings(findings: Finding[]): Finding[] {
  return [...findings].sort(
    (a, b) =>
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
      (a.shape ?? '').localeCompare(b.shape ?? '') ||
      (a.row ?? 0) - (b.row ?? 0) ||
      (a.card ?? 0) - (b.card ?? 0) ||
      (a.viewport ?? '').localeCompare(b.viewport ?? '') ||
      (a.slide ?? 0) - (b.slide ?? 0),
  );
}

export function formatFinding(f: Finding): string {
  const where = [f.screen ? `screen ${f.screen}` : '', f.state ? `${f.state} state` : '', f.viewport ? f.viewport : '', f.slide !== undefined ? `slide ${f.slide}` : '', f.shape ? `shape ${f.shape}` : '', f.row !== undefined ? `row ${f.row}${f.rowName ? ` (${f.rowName})` : ''}` : '', f.card !== undefined ? `card ${f.card}` : '', f.face ? `${f.face}` : ''].filter(Boolean).join(', ');
  const tag = ruleTag(f.check);
  return `- ${f.severity.toUpperCase()} [${f.check}]${tag ? ` [${tag}]` : ''}${where ? ` ${where}:` : ''} ${f.message}`;
}

/** The preflight section of a formatted export result. */
export function formatPreflight(findings: Finding[], recheck = 're-check with checkOnly: true'): string[] {
  if (findings.length === 0) return ['Preflight: passed (no problems found).'];
  const sorted = sortFindings(findings);
  const errors = sorted.filter((f) => f.severity === 'error').length;
  const warnings = sorted.filter((f) => f.severity === 'warning').length;
  const head =
    errors + warnings === 0 ? 'Preflight: passed, with notes:' : `Preflight: ${errors} error(s), ${warnings} warning(s) — fix the errors, then ${recheck}:`;
  // The same note on every row of a bulk export, or every shape of a multi-shape one, is said once, listing where it applies.
  const noteKey = (f: Finding): string | undefined =>
    f.severity === 'info' && (f.row !== undefined || f.shape !== undefined || f.viewport !== undefined || f.slide !== undefined) ? `${f.check}|${f.card ?? ''}|${f.message}` : undefined;
  const grouped = new Map<string, Finding[]>();
  for (const f of sorted) {
    const key = noteKey(f);
    if (key) grouped.set(key, [...(grouped.get(key) ?? []), f]);
  }
  const lines: string[] = [];
  const emitted = new Set<string>();
  for (const f of sorted) {
    const key = noteKey(f);
    const group = key ? grouped.get(key)! : undefined;
    if (!key || !group || group.length === 1) lines.push(formatFinding(f));
    else if (!emitted.has(key)) {
      emitted.add(key);
      const shapes = [...new Set(group.map((g) => g.shape).filter(Boolean))];
      const rows = [...new Set(group.map((g) => g.row).filter((r) => r !== undefined))];
      const viewports = [...new Set(group.map((g) => g.viewport).filter(Boolean))];
      const slides = [...new Set(group.map((g) => g.slide).filter((n) => n !== undefined))];
      const where = [
        viewports.length ? viewports.join(', ') : '',
        slides.length ? `slides ${slides.join(', ')}` : '',
        shapes.length ? `shapes ${shapes.join(', ')}` : '',
        rows.length ? `rows ${rows.join(', ')}` : '',
        f.card !== undefined ? `card ${f.card}` : '',
      ]
        .filter(Boolean)
        .join('; ');
      lines.push(`- INFO [${f.check}] ${where}: ${f.message}`);
    }
  }
  if (findings.some((f) => TASTE_CHECKS.has(f.check))) {
    lines.push('Taste warnings (slop-glow, card-row, uniform-surface, type-scale, intent, gradient-text, overused-font and the other tells) point at common "default AI" looks: fix them unless the brief or the design system asks for that look. Don\'t add data-od-allow just to silence one.');
  }
  return [head, ...lines];
}

/** Rhythm checks (openspec add-rhythm-and-slop-checks): measured craft rules, warnings. */
export const RHYTHM_CHECKS: ReadonlySet<string> = new Set(['line-length', 'leading', 'spacing-scale', 'accent-count']);
/** The taste tells added by add-rhythm-and-slop-checks. */
export const MORE_TELLS: readonly string[] = ['gradient-text', 'nested-cards', 'icon-tile-stack', 'hero-eyebrow-chip', 'kicker-above-heading', 'gray-on-color', 'hard-offset-shadow', 'italic-serif-display', 'overused-font', 'cream-palette', 'em-dash-overuse', 'marketing-buzzword', 'monotonous-spacing'];
/** The visual appeal checks (openspec add-gallery-grade-bar); kept here, not imported, so the page scripts stay free of Node modules. */
export const APPEAL_CHECK_CODES: readonly string[] = ['value-range', 'palette-harmony', 'missing-imagery'];
/** The taste check codes (openspec add-taste-checks, add-rhythm-and-slop-checks): judgement calls, always warnings. */
export const TASTE_CHECKS: ReadonlySet<string> = new Set(['slop-glow', 'card-row', 'uniform-surface', 'type-scale', 'intent', ...MORE_TELLS]);

/** Rhythm checks and the newer tells describe the page, not a viewport: keep each code from the first viewport that reported it. */
export function oncePerPage<F extends { check: string; viewport?: string }>(findings: F[]): F[] {
  const first = new Map<string, string | undefined>();
  return findings.filter((f) => {
    if (!RHYTHM_CHECKS.has(f.check) && !MORE_TELLS.includes(f.check)) return true;
    if (!first.has(f.check)) first.set(f.check, f.viewport);
    return first.get(f.check) === f.viewport;
  });
}
