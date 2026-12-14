/// <reference lib="dom" />
// Interaction moments in the browser (openspec add-interaction-moments): the
// check replays each moment and reports what broke; the export records each
// one in real time, with a visible pointer, as a clip and a key frame. The
// steps are data (generation/moments.ts), so both run the same thing, and the
// showcase page plays the same steps.
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { Page } from 'puppeteer-core';
import { openArtifactPage, type ArtifactPageSession } from './artifactPage';
import { findBrowser } from './browserDiscovery';
import { loadCollectionFlow } from './collectionFlow';
import { analyzeFlow, taskPathsOf } from './flowCheck';
import { encodeWithinBudget, type MotionExportResult } from './motion/motionExport';
import { findFfmpeg, type MotionFormat } from './motion/ffmpeg';
import type { Finding } from '../poster/preflight';
import { readArtifact, writeArtifactManifest } from '../vendored/artifactCreate';
import type { JsonRecord } from '../vendored/artifactManifest';
import { MOMENT_VIEWPORT_SIZES, momentExportPath, momentsOf, stepsForTaskPath, type Moment, type MomentExpect, type MomentStep } from '../generation/moments';

/** A moment ready to run: where it starts and its steps (a fromTask moment's are resolved from the flow). */
export interface ResolvedMoment {
  moment: Moment;
  /** Workspace-relative page the moment starts on. */
  startEntry: string;
  steps: MomentStep[];
  expect?: MomentExpect;
}

const TARGET_ATTR = 'data-od-moment-target';
const SETTLE_MAX_MS = 2000;
const STEP_PAUSE_MS = 450;
/** Clips: frames per second captured (screenshots, so lower than a film's). */
const CLIP_FPS = 12;
const GIF_MAX_BYTES = 8 * 1024 * 1024;
const MAX_CLIP_MS = 60_000;

/** Resolves every moment of a design: a fromTask moment gets the clicks along its task's shortest path, starting on the task's first screen. */
export async function resolveMoments(
  workspaceRoot: string,
  outputDir: string,
  entryPath: string,
  manifest: JsonRecord,
): Promise<{ resolved: ResolvedMoment[]; findings: Finding[] }> {
  const moments = momentsOf(manifest);
  const resolved: ResolvedMoment[] = [];
  const findings: Finding[] = [];
  const collectionId = typeof manifest.collectionId === 'string' ? manifest.collectionId : undefined;
  let flow: Awaited<ReturnType<typeof loadCollectionFlow>> | undefined;
  for (const moment of moments) {
    if (!moment.fromTask) {
      resolved.push({ moment, startEntry: entryPath, steps: moment.steps, expect: moment.expect });
      continue;
    }
    if (collectionId && flow === undefined) flow = await loadCollectionFlow(workspaceRoot, outputDir, collectionId).catch(() => undefined);
    const task = flow?.plan?.tasks?.find((t) => t.name === moment.fromTask);
    if (!flow || !task) {
      findings.push({ check: 'moment-task-unresolved', severity: 'error', message: `Moment "${moment.title}": the flow task "${moment.fromTask}" isn't in this design's flow plan. Register the screen with the plan that has it, or give the moment its own steps.` });
      continue;
    }
    const analysis = analyzeFlow({ screens: flow.screens, plan: flow.plan, sharedNav: flow.sharedNav, collectionDir: flow.collectionDir });
    const [taskPath] = taskPathsOf([task], analysis.links);
    const start = flow.screens.find((s) => s.id === task.start);
    const end = flow.screens.find((s) => s.id === task.end);
    if (!taskPath.path || !taskPath.triggers || !start) {
      findings.push({ check: 'moment-task-unresolved', severity: 'error', message: `Moment "${moment.title}": the task "${task.name}" has no path of links from ${task.start} to ${task.end}, so there is nothing to play. Add the missing link.` });
      continue;
    }
    const expect: MomentExpect | undefined = moment.expect ?? (end && end.entryPath !== start.entryPath ? { url: path.posix.basename(end.entryPath) } : undefined);
    resolved.push({ moment, startEntry: start.entryPath, steps: stepsForTaskPath(taskPath.triggers), expect });
  }
  return { resolved, findings };
}

type LocatedBox = { x: number; y: number; width: number; height: number; navigates: boolean };

/** Marks the element a target names, and returns its box and whether clicking it leaves the page; null when nothing matches. */
function locateInPage(args: { target: string; attr: string }): { x: number; y: number; width: number; height: number; navigates: boolean } | null {
  const { target, attr } = args;
  document.querySelectorAll(`[${attr}]`).forEach((e) => e.removeAttribute(attr));
  const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
  let el: Element | null = null;
  if (target.startsWith('text=')) {
    const want = norm(target.slice(5));
    const candidates = Array.from(
      document.querySelectorAll('a, button, [role="button"], [role="tab"], [role="menuitem"], [role="link"], input[type="submit"], input[type="button"], summary, label, [data-od-goto], [onclick]'),
    ).filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
    const textOf = (e: Element) => norm((e as HTMLElement).innerText || (e as HTMLInputElement).value || '');
    el = candidates.find((e) => textOf(e) === want || norm(e.getAttribute('aria-label')) === want) ?? candidates.find((e) => textOf(e).includes(want)) ?? null;
  } else {
    if (/^[A-Za-z0-9_-]+$/.test(target)) el = document.querySelector(`[data-od-id="${target}"]`);
    if (!el) {
      try {
        el = document.querySelector(target);
      } catch {
        el = null;
      }
    }
  }
  if (!el) return null;
  el.setAttribute(attr, '1');
  const r = el.getBoundingClientRect();
  const link = el.closest('a[href]');
  const href = link?.getAttribute('href') ?? '';
  const navigates = !!link && href !== '' && !href.startsWith('#') && !href.startsWith('javascript:') && link.getAttribute('target') !== '_blank';
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, width: r.width, height: r.height, navigates };
}

/** Waits until no finite animation is running (at most 2 s) and the network is idle. */
async function settlePage(page: Page): Promise<void> {
  await page.waitForNetworkIdle({ idleTime: 150, timeout: SETTLE_MAX_MS }).catch(() => undefined);
  const started = Date.now();
  while (Date.now() - started < SETTLE_MAX_MS) {
    const running = await page
      .evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && Number.isFinite(Number(a.effect?.getComputedTiming().endTime))).length)
      .catch(() => 0);
    if (running === 0) break;
    await delay(100);
  }
  await delay(120);
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function openAt(page: Page, url: string): Promise<void> {
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 15000 }).catch(() => undefined);
  await page.evaluate('document.fonts ? document.fonts.ready.then(() => true) : true').catch(() => undefined);
  await settlePage(page);
}

const POINTER_SCRIPT = `(() => {
  if (document.getElementById('od-moment-pointer')) return;
  const style = document.createElement('style');
  style.id = 'od-moment-style';
  style.textContent = '#od-moment-pointer{position:fixed;left:-40px;top:-40px;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(17,17,17,.55);border:2px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.35);z-index:2147483647;pointer-events:none;transition:left .35s ease,top .35s ease,transform .15s ease}#od-moment-pointer.down{transform:scale(.7)}#od-moment-ring{position:fixed;border:3px solid #ff6a3d;border-radius:8px;z-index:2147483646;pointer-events:none;opacity:0;transition:opacity .2s ease}';
  document.documentElement.appendChild(style);
  const p = document.createElement('div'); p.id = 'od-moment-pointer'; p.setAttribute('aria-hidden', 'true');
  const r = document.createElement('div'); r.id = 'od-moment-ring'; r.setAttribute('aria-hidden', 'true');
  document.documentElement.appendChild(r); document.documentElement.appendChild(p);
})()`;

async function movePointer(page: Page, box: { x: number; y: number; width: number; height: number }, down: boolean): Promise<void> {
  await page.evaluate(POINTER_SCRIPT).catch(() => undefined);
  await page
    .evaluate(
      (b: { x: number; y: number; width: number; height: number }, isDown: boolean) => {
        const p = document.getElementById('od-moment-pointer')!;
        const r = document.getElementById('od-moment-ring')!;
        p.style.left = `${b.x}px`;
        p.style.top = `${b.y}px`;
        p.classList.toggle('down', isDown);
        r.style.left = `${b.x - b.width / 2 - 4}px`;
        r.style.top = `${b.y - b.height / 2 - 4}px`;
        r.style.width = `${b.width + 8}px`;
        r.style.height = `${b.height + 8}px`;
        r.style.opacity = '1';
      },
      box,
      down,
    )
    .catch(() => undefined);
}

async function hidePointer(page: Page): Promise<void> {
  await page.evaluate(`(() => { for (const id of ['od-moment-pointer', 'od-moment-ring', 'od-moment-style']) document.getElementById(id)?.remove(); })()`).catch(() => undefined);
}

async function viewportShot(page: Page): Promise<Buffer | undefined> {
  try {
    return Buffer.from(await page.screenshot({ type: 'png' }));
  } catch {
    return undefined;
  }
}

function viewportFor(value: string): { width: number; height: number } {
  if (value === 'desktop' || value === 'phone') return MOMENT_VIEWPORT_SIZES[value];
  const [w, h] = value.split('x').map(Number);
  return { width: w, height: h };
}

export interface MomentRunResult {
  findings: Finding[];
  /** Milliseconds the moment took to play. */
  durationMs: number;
}

/**
 * Plays one moment on a page that is already open at its start page. With
 * `show`, the pointer moves to each target and pauses so a recording reads;
 * without it, each acting step is compared before and after for an effect.
 */
export async function playMoment(page: Page, resolved: ResolvedMoment, options: { show?: boolean; errors: string[] }): Promise<MomentRunResult> {
  const { moment } = resolved;
  const findings: Finding[] = [];
  const started = Date.now();
  const label = (i: number) => `Moment "${moment.title}", step ${i + 1}`;
  for (let i = 0; i < resolved.steps.length; i++) {
    const step = resolved.steps[i];
    const before = options.show ? undefined : await viewportShot(page);
    const urlBefore = page.url();
    let box = null as LocatedBox | null;
    if (step.target && step.action !== 'scroll') {
      box = (await page.evaluate(locateInPage, { target: step.target, attr: TARGET_ATTR }).catch(() => null)) as LocatedBox | null;
      if (!box) {
        findings.push({ check: 'moment-target-missing', severity: 'error', message: `${label(i)} (${step.action}): nothing on the page matches "${step.target}". Update the moment, or put the control back.` });
        break;
      }
      const handle = await page.$(`[${TARGET_ATTR}]`);
      await handle?.evaluate((e) => e.scrollIntoView({ block: 'center', inline: 'nearest' })).catch(() => undefined);
      box = ((await page.evaluate(locateInPage, { target: step.target, attr: TARGET_ATTR }).catch(() => null)) as LocatedBox | null) ?? box;
      if (options.show) {
        await movePointer(page, box, false);
        await delay(STEP_PAUSE_MS);
      }
    }
    const handle = step.target && step.action !== 'scroll' ? await page.$(`[${TARGET_ATTR}]`) : null;
    try {
      switch (step.action) {
        case 'click': {
          const nav = box?.navigates ? page.waitForNavigation({ timeout: 5000, waitUntil: 'networkidle0' }).catch(() => null) : Promise.resolve(null);
          if (options.show && box) await movePointer(page, box, true);
          await handle!.click();
          await nav;
          break;
        }
        case 'hover':
          await handle!.hover();
          break;
        case 'type':
          await handle!.click();
          await handle!.evaluate((e) => {
            if ('value' in e) (e as HTMLInputElement).value = '';
          });
          await handle!.type(String(step.value ?? ''), { delay: options.show ? 70 : 0 });
          break;
        case 'scroll':
          if (step.target) {
            const found = await page.evaluate(locateInPage, { target: step.target, attr: TARGET_ATTR }).catch(() => null);
            if (!found) {
              findings.push({ check: 'moment-target-missing', severity: 'error', message: `${label(i)} (scroll): nothing on the page matches "${step.target}".` });
              break;
            }
            await page.evaluate((attr: string) => document.querySelector(`[${attr}]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), TARGET_ATTR);
          } else {
            await page.evaluate((y: number) => window.scrollBy({ top: y, behavior: 'smooth' }), Number(step.value));
          }
          await delay(700);
          break;
        case 'wait':
          await delay(Number(step.value));
          break;
        case 'resize': {
          const vp = viewportFor(String(step.value));
          await page.setViewport({ ...vp, deviceScaleFactor: 1 });
          break;
        }
        case 'navigate':
          await openAt(page, new URL(String(step.value), page.url()).href);
          break;
      }
    } catch (err) {
      findings.push({ check: 'moment-step-failed', severity: 'error', message: `${label(i)} (${step.action}) failed: ${err instanceof Error ? err.message.split('\n')[0] : String(err)}` });
      break;
    }
    if (findings.some((f) => f.severity === 'error')) break;
    await settlePage(page);
    if (options.show) {
      await delay(STEP_PAUSE_MS);
    } else if (before && (step.action === 'click' || step.action === 'hover' || step.action === 'type' || step.action === 'navigate')) {
      const after = await viewportShot(page);
      if (after && page.url() === urlBefore && before.equals(after)) {
        findings.push({ check: 'moment-no-effect', severity: 'warning', message: `${label(i)} (${step.action} on "${step.target ?? step.value}") changed nothing on screen. If it should open, show or move something, the control may be dead.` });
      }
    }
  }
  if (options.show) await hidePointer(page);
  if (!findings.some((f) => f.severity === 'error') && resolved.expect) {
    const failed = await expectationFailures(page, resolved.expect);
    for (const why of failed) findings.push({ check: 'moment-expect-failed', severity: 'error', message: `Moment "${moment.title}" ended without ${why}.` });
  }
  for (const e of options.errors.splice(0)) {
    findings.push({ check: 'moment-console-error', severity: 'error', message: `Moment "${moment.title}": the page logged an error while it played: ${e}` });
  }
  return { findings, durationMs: Date.now() - started };
}

async function expectationFailures(page: Page, expect: MomentExpect): Promise<string[]> {
  const out: string[] = [];
  if (expect.url && !decodeURIComponent(page.url()).includes(expect.url)) out.push(`reaching a page whose address has "${expect.url}" (it is on ${path.posix.basename(new URL(page.url()).pathname)})`);
  if (expect.text) {
    const has = await page.evaluate((t: string) => (document.body?.innerText ?? '').replace(/\s+/g, ' ').toLowerCase().includes(t.replace(/\s+/g, ' ').toLowerCase()), expect.text).catch(() => false);
    if (!has) out.push(`showing the text "${expect.text}"`);
  }
  if (expect.visible) {
    const box = await page.evaluate(locateInPage, { target: expect.visible, attr: TARGET_ATTR }).catch(() => null);
    if (!box || box.width === 0 || box.height === 0) out.push(`"${expect.visible}" visible`);
  }
  return out;
}

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err instanceof Error ? err.message.split('\n')[0] : String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().split('\n')[0]);
  });
  return errors;
}

function urlFor(session: ArtifactPageSession, sessionEntry: string, entry: string): string {
  const rel = path.posix.relative(path.posix.dirname(sessionEntry), entry);
  return new URL(rel.split('/').map(encodeURIComponent).join('/'), session.url).href;
}

/** Replays a design's moments for the check: findings per moment (one retry before an error is reported). */
export async function checkMoments(options: { workspaceRoot: string; outputDir?: string; entryPath: string; browserPath?: string }): Promise<{ findings: Finding[]; warnings: string[]; played: number }> {
  const relEntry = path.relative(options.workspaceRoot, path.resolve(options.workspaceRoot, options.entryPath)).split(path.sep).join('/');
  const artifact = await readArtifact({ workspaceRoot: options.workspaceRoot, entryPath: relEntry });
  if (!artifact?.manifest || momentsOf(artifact.manifest).length === 0) return { findings: [], warnings: [], played: 0 };
  const { resolved, findings } = await resolveMoments(options.workspaceRoot, options.outputDir ?? '.open-design', relEntry, artifact.manifest);
  const warnings: string[] = [];
  if (resolved.length === 0) return { findings, warnings, played: 0 };
  const browser = await findBrowser({ explicitPath: options.browserPath });
  if (!browser.ok) return { findings, warnings: [`The moments weren't played: ${browser.message}`], played: 0 };
  let session: ArtifactPageSession | undefined;
  try {
    session = await openArtifactPage({ workspaceRoot: options.workspaceRoot, relEntry, executablePath: browser.executablePath });
    const { page } = session;
    const errors = watchErrors(page);
    for (const r of resolved) {
      let result: MomentRunResult | undefined;
      for (let attempt = 0; attempt < 2; attempt++) {
        await page.setViewport({ ...MOMENT_VIEWPORT_SIZES[r.moment.viewport], deviceScaleFactor: 1 });
        await openAt(page, urlFor(session, relEntry, r.startEntry));
        errors.splice(0);
        result = await playMoment(page, r, { errors });
        if (!result.findings.some((f) => f.severity === 'error')) break;
      }
      findings.push(...result!.findings);
    }
  } catch (err) {
    warnings.push(`The moments couldn't be played: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    await session?.close();
  }
  return { findings, warnings, played: resolved.length };
}

export interface MomentClipOptions {
  workspaceRoot: string;
  outputDir?: string;
  entryPath: string;
  format: MotionFormat;
  /** One moment id, or "all". */
  moments: string;
  maxBytes?: number;
  browserPath?: string;
  ffmpegPath?: string;
}

/** A recorded moment, or why it wasn't recorded. */
export interface MomentClip {
  id: string;
  title: string;
  clip?: string;
  keyFrame?: string;
  durationMs?: number;
  skipped?: string;
}

/**
 * Records moments as clips (openspec add-interaction-moments, "Recorded
 * Moment Clips"): each one is checked first, then played again in real time
 * with the pointer shown while frames are captured. Writes
 * exports/moments/<name>-<id>.<ext> and a PNG key frame of the end state.
 */
export async function exportMomentClips(options: MomentClipOptions): Promise<MotionExportResult> {
  const relEntry = path.relative(options.workspaceRoot, path.resolve(options.workspaceRoot, options.entryPath)).split(path.sep).join('/');
  const artifact = await readArtifact({ workspaceRoot: options.workspaceRoot, entryPath: relEntry });
  if (!artifact) return { ok: false, code: 'not-found', error: `No artifact entry file found at ${options.entryPath}.` };
  if (!artifact.manifest) return { ok: false, code: 'not-registered', error: `${options.entryPath} isn't registered. Call register_feima_design_artifact first.` };
  const all = momentsOf(artifact.manifest);
  if (all.length === 0) return { ok: false, code: 'invalid-args', error: `${options.entryPath} has no moments. Register it with moments first (the 2 or 3 things worth trying on it).` };
  const wanted = options.moments === 'all' ? all : all.filter((m) => m.id === options.moments);
  if (wanted.length === 0) return { ok: false, code: 'invalid-args', error: `No moment "${options.moments}" on ${options.entryPath}. Moments: ${all.map((m) => m.id).join(', ')}.` };
  const ff = await findFfmpeg(options.format, { explicitPath: options.ffmpegPath });
  if (!ff.ok) return { ok: false, code: ff.code, error: ff.message };
  const browser = await findBrowser({ explicitPath: options.browserPath });
  if (!browser.ok) return { ok: false, code: 'no-browser', error: browser.message };

  const outputDir = options.outputDir ?? '.open-design';
  const { resolved, findings: unresolved } = await resolveMoments(options.workspaceRoot, outputDir, relEntry, artifact.manifest);
  const clips: MomentClip[] = [];
  for (const m of wanted) {
    if (!resolved.some((r) => r.moment.id === m.id)) clips.push({ id: m.id, title: m.title, skipped: unresolved.find((f) => f.message.includes(`"${m.title}"`))?.message ?? 'its steps could not be resolved' });
  }
  const warnings: string[] = [];
  const files: Array<{ path: string; bytes: number; width: number; height: number }> = [];
  let totalFrames = 0;
  let totalMs = 0;
  let session: ArtifactPageSession | undefined;
  try {
    session = await openArtifactPage({ workspaceRoot: options.workspaceRoot, relEntry, executablePath: browser.executablePath });
    const { page } = session;
    const errors = watchErrors(page);
    for (const r of resolved.filter((x) => wanted.some((w) => w.id === x.moment.id))) {
      const size = MOMENT_VIEWPORT_SIZES[r.moment.viewport];
      const url = urlFor(session, relEntry, r.startEntry);
      // Checked first: a broken moment is not recorded.
      await page.setViewport({ ...size, deviceScaleFactor: 1 });
      await openAt(page, url);
      errors.splice(0);
      const check = await playMoment(page, r, { errors });
      const broken = check.findings.filter((f) => f.severity === 'error');
      if (broken.length > 0) {
        clips.push({ id: r.moment.id, title: r.moment.title, skipped: `${broken[0].check}: ${broken[0].message}` });
        continue;
      }
      await openAt(page, url);
      errors.splice(0);
      const framesDir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-moment-'));
      try {
        const recorder = startRecorder(page, framesDir, CLIP_FPS);
        await delay(500);
        const run = await playMoment(page, r, { show: true, errors });
        await delay(700);
        const frames = await recorder.stop();
        if (frames === 0) {
          clips.push({ id: r.moment.id, title: r.moment.title, skipped: 'no frames were captured' });
          continue;
        }
        const clipRel = momentExportPath(relEntry, r.moment.id, options.format);
        const keyRel = momentExportPath(relEntry, r.moment.id, 'png');
        const clipAbs = path.join(options.workspaceRoot, clipRel);
        await fs.mkdir(path.dirname(clipAbs), { recursive: true });
        await fs.writeFile(path.join(options.workspaceRoot, keyRel), Buffer.from(await page.screenshot({ type: 'png' })));
        const gifWidth = options.format === 'gif' && size.width > 800 ? 800 : undefined;
        const budget = options.maxBytes ?? (options.format === 'gif' ? GIF_MAX_BYTES : undefined);
        const encoded = await encodeWithinBudget(
          { ffmpegPath: ff.path, format: options.format, webmCodec: ff.webmCodec, framesDir, frameExt: 'jpg', fps: CLIP_FPS, width: size.width, loop: true, out: clipAbs, gifFps: options.format === 'gif' ? 10 : undefined, gifWidth },
          budget,
          Math.max(run.durationMs, 1000),
          warnings,
        );
        if (!encoded.ok) {
          clips.push({ id: r.moment.id, title: r.moment.title, skipped: `encoding failed: ${encoded.error}` });
          continue;
        }
        const bytes = (await fs.stat(clipAbs)).size;
        files.push({ path: clipRel, bytes, width: size.width, height: size.height });
        totalFrames += frames;
        totalMs += frames * (1000 / CLIP_FPS);
        clips.push({ id: r.moment.id, title: r.moment.title, clip: clipRel, keyFrame: keyRel, durationMs: Math.round(frames * (1000 / CLIP_FPS)) });
      } finally {
        await fs.rm(framesDir, { recursive: true, force: true });
      }
    }
  } catch (err) {
    return { ok: false, code: 'capture-failed', error: `Recording the moments failed: ${err instanceof Error ? err.message : String(err)}` };
  } finally {
    await session?.close();
  }
  if (files.length === 0) {
    return { ok: false, code: 'capture-failed', error: `No moment was recorded: ${clips.map((c) => `${c.title}: ${c.skipped}`).join('; ')}` };
  }
  for (const c of clips) if (c.skipped) warnings.push(`Not recorded: ${c.title} (${c.skipped}).`);
  await recordMomentExports(options.workspaceRoot, relEntry, clips);
  return { ok: true, motion: options.format, files, fps: CLIP_FPS, frames: totalFrames, durationMs: Math.round(totalMs), durationSource: 'moment', warnings, ffmpegPath: ff.path, browserPath: browser.executablePath, moments: clips };
}

/** Keeps the clip and key frame paths on the manifest (`metadata.momentClips`), so the showcase and PDFs find them. */
async function recordMomentExports(workspaceRoot: string, entryPath: string, clips: MomentClip[]): Promise<void> {
  const artifact = await readArtifact({ workspaceRoot, entryPath });
  if (!artifact?.manifest) return;
  const metadata = (artifact.manifest.metadata as JsonRecord | undefined) ?? {};
  const previous = (metadata.momentClips as Record<string, { clip: string; keyFrame: string }> | undefined) ?? {};
  const next = { ...previous };
  for (const c of clips) if (c.clip && c.keyFrame) next[c.id] = { clip: c.clip, keyFrame: c.keyFrame };
  await writeArtifactManifest({ workspaceRoot, entryPath, artifactManifest: { ...artifact.manifest, metadata: { ...metadata, momentClips: next } } });
}

/** The clips recorded for a design, by moment id. */
export function momentClipsOf(manifest: JsonRecord | null | undefined): Record<string, { clip: string; keyFrame: string }> {
  const raw = (manifest?.metadata as { momentClips?: unknown } | undefined)?.momentClips;
  return raw && typeof raw === 'object' ? (raw as Record<string, { clip: string; keyFrame: string }>) : {};
}

/**
 * Captures JPEG screenshots in a loop, writing frame-00001.jpg … so the
 * frame count follows real time: a slow capture repeats the last frame.
 */
function startRecorder(page: Page, framesDir: string, fps: number): { stop(): Promise<number> } {
  let running = true;
  let written = 0;
  const started = Date.now();
  const interval = 1000 / fps;
  const loop = (async () => {
    let last: Buffer | undefined;
    while (running && Date.now() - started < MAX_CLIP_MS) {
      const shotAt = Date.now();
      const shot = await page.screenshot({ type: 'jpeg', quality: 85 }).catch(() => undefined);
      if (shot) last = Buffer.from(shot);
      const due = Math.floor((Date.now() - started) / interval) + 1;
      while (last && written < due) {
        written++;
        await fs.writeFile(path.join(framesDir, `frame-${String(written).padStart(5, '0')}.jpg`), last);
      }
      const wait = interval - (Date.now() - shotAt);
      if (wait > 0) await delay(wait);
    }
  })();
  return {
    async stop() {
      running = false;
      await loop;
      return written;
    },
  };
}
