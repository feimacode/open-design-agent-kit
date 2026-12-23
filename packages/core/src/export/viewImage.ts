// Presentation images of a design in a view (openspec add-design-views): a
// framed sheet, slide, feed card or inbox, or a mockup scene. The design is
// captured bare at its own size, then shown inside the view drawn by the same
// mountView the previews use, and the view is captured. Never used for print,
// shop or platform exports: those carry the design alone.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import type { Browser } from 'puppeteer-core';
import { mountView } from '../preview/views/mountView';
import { readDesignFacts } from '../preview/views/facts';
import { availableViews, resolveViewId } from '../preview/views/registry';
import { buildScene, mockupDesignSize } from '../preview/views/scenes';
import type { DesignFacts, ViewMount } from '../preview/views/types';
import { openArtifactPage, type ArtifactPageSession } from './artifactPage';
import { findBrowser } from './browserDiscovery';

export interface ViewImageOptions {
  workspaceRoot: string;
  entryPath: string;
  view: string;
  format?: 'png' | 'jpeg';
  quality?: number;
  scale?: number;
  guides?: boolean;
  browserPath?: string;
  readyTimeoutMs?: number;
  settleMs?: number;
  /** Where exports go: `exports/` beside the entry (classic) or beside it (visible). */
  layout?: 'classic' | 'visible';
  /** Loads the page and waits for it (exportArtifact's loadPage), passed in to avoid a module cycle. */
  loadPage(page: import('puppeteer-core').Page, url: string, readyTimeoutMs: number, settleMs: number, warnings: string[]): Promise<void>;
}

export type ViewImageResult =
  | { ok: true; view: string; path: string; width: number; height: number; format: 'png' | 'jpeg'; warnings: string[]; browserPath: string }
  | { ok: false; code: 'invalid-args' | 'not-found' | 'no-browser' | 'capture-failed'; error: string };

/** The design's own size inside a view: what is captured before the view is drawn around it. */
export function viewDesignSize(facts: DesignFacts, view: string): { width: number; height: number } {
  if (view.startsWith('mockup:')) return mockupDesignSize(facts);
  if (view.startsWith('original:') && facts.original) return { width: Math.ceil(facts.original.width), height: Math.ceil(facts.original.height) };
  if (view === 'inbox') return { width: 640, height: 960 };
  if (facts.card) return { width: facts.card.width, height: facts.card.height * (view === 'slide' ? 1 : Math.max(1, facts.card.count)) };
  return { width: 1440, height: 900 };
}

/** File-name part for a view: `frame-paper`, `mockup-poster-wall`, `mockup-own-kitchen`. */
export function viewFilePart(view: string): string {
  return (view.startsWith('mockup:') ? view : `frame-${view}`).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

async function wrapInView(browser: Browser, png: Buffer, mount: ViewMount, size: { width: number; height: number }, options: { scale: number; format: 'png' | 'jpeg'; quality?: number }): Promise<{ buffer: Buffer; width: number; height: number }> {
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: 2400, height: 1800, deviceScaleFactor: options.scale });
    const src = `data:image/png;base64,${png.toString('base64')}`;
    const inner = `<!doctype html><html><head><style>html,body{margin:0;background:#fff;overflow:hidden}img{display:block;width:${size.width}px;height:${size.height}px}</style></head><body><img src="${src}"></body></html>`;
    await page.setContent('<!doctype html><html><head><style>html,body{margin:0;background:transparent}</style></head><body><div id="stage"><iframe></iframe></div></body></html>');
    const ok = (await page.evaluate(
      `(function(){var __name=globalThis.__name||function(f){return f};${mountView.toString()}
var frame=document.querySelector('iframe');var size=mountView(document,frame,${JSON.stringify(mount)});
if(!size)return Promise.resolve(false);
var stage=document.getElementById('stage');stage.style.cssText=${JSON.stringify(mount.view === 'paper' ? 'background:#e9e7e3;padding:56px;display:inline-flex!important;overflow:visible!important' : 'background:transparent;padding:24px;display:inline-block')};
return new Promise(function(resolve){frame.onload=function(){var img=frame.contentDocument.querySelector('img');if(img.complete)resolve(true);else{img.onload=function(){resolve(true)};img.onerror=function(){resolve(false)}}};frame.srcdoc=${JSON.stringify(inner)};});})()`,
    )) as boolean;
    if (!ok) throw new Error('the view did not render');
    // Scene backgrounds that are images need to load too.
    await page.evaluate(`Promise.all(Array.from(document.querySelectorAll('.od-view-bg img, .od-orig-sheet img')).map(function(i){return i.complete?0:new Promise(function(r){i.onload=i.onerror=r})}))`);
    // A paper sheet is shot on a neutral table, so its shadow shows; other views are shot to their own edges.
    const handle = await page.$(mount.view === 'paper' ? '#stage' : '.od-view');
    if (!handle) throw new Error('the view did not render');
    const box = await handle.boundingBox();
    const buffer = Buffer.from(await handle.screenshot({ type: options.format, quality: options.format === 'jpeg' ? (options.quality ?? 90) : undefined }));
    return { buffer, width: Math.round((box?.width ?? 0) * options.scale), height: Math.round((box?.height ?? 0) * options.scale) };
  } finally {
    await page.close();
  }
}

/** Exports a presentation image of a registered design in a view, beside its other exports. */
export async function exportViewImage(options: ViewImageOptions): Promise<ViewImageResult> {
  const facts = await readDesignFacts(options.workspaceRoot, options.entryPath);
  if (!facts) return { ok: false, code: 'not-found', error: `No artifact entry file found at ${options.entryPath}.` };
  const view = resolveViewId(facts, options.view);
  const offered = availableViews(facts).filter((v) => v.id !== 'plain' && v.id !== 'device');
  if (view === 'plain') return { ok: false, code: 'invalid-args', error: 'view "plain" is the design itself: export without a view.' };
  if (view === 'device') return { ok: false, code: 'invalid-args', error: 'Device screens get their device frame on every PNG and JPEG export already (shell: true); export without a view.' };
  if (!offered.some((v) => v.id === view)) {
    return { ok: false, code: 'invalid-args', error: `This design has no "${options.view}" view. Its views: ${offered.map((v) => v.id).join(', ') || 'none (it has no canvas format; register it with format to get frames and mockups)'}.` };
  }
  // Own photos are read from disk and inlined, so the capture page can load them.
  if (facts.ownMockups) {
    for (const m of facts.ownMockups) {
      const ext = path.extname(m.image).toLowerCase();
      const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      m.image = `data:${mime};base64,${(await fs.readFile(path.join(options.workspaceRoot, m.image))).toString('base64')}`;
    }
  }
  // The Original overlay's pictures are inlined the same way (openspec add-import-diff-review).
  if (facts.original) {
    const inline = async (rel: string) => `data:image/png;base64,${(await fs.readFile(path.join(options.workspaceRoot, rel))).toString('base64')}`;
    facts.original.image = await inline(facts.original.image);
    if (facts.original.heatmap) facts.original.heatmap = await inline(facts.original.heatmap).catch(() => '');
    if (!facts.original.heatmap) delete facts.original.heatmap;
  }
  const scene = view.startsWith('mockup:') ? buildScene(view, facts) : undefined;
  if (view.startsWith('mockup:') && !scene) return { ok: false, code: 'invalid-args', error: `The mockup ${view} doesn't suit this design.` };
  const size = viewDesignSize(facts, view);
  const browser = await findBrowser({ explicitPath: options.browserPath });
  if (!browser.ok) return { ok: false, code: 'no-browser', error: browser.message };
  const warnings: string[] = [];
  const relEntry = path.relative(options.workspaceRoot, path.resolve(options.workspaceRoot, options.entryPath));
  const format = options.format ?? 'png';
  const scale = options.scale ?? 1;
  let session: ArtifactPageSession | undefined;
  try {
    session = await openArtifactPage({ workspaceRoot: options.workspaceRoot, relEntry, executablePath: browser.executablePath });
    const { page, browser: instance } = session;
    await page.setViewport({ width: size.width, height: size.height, deviceScaleFactor: scale });
    await options.loadPage(page, session.url, options.readyTimeoutMs ?? 15000, options.settleMs ?? 500, warnings);
    const bare = Buffer.from(await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: size.width, height: size.height } }));
    const mount: ViewMount = { view, facts, guides: options.guides === true, ...(scene ? { scene } : {}) };
    const framed = await wrapInView(instance, bare, mount, size, { scale, format, quality: options.quality });
    const posix = relEntry.split(path.sep).join('/');
    const base = path.posix.basename(posix, path.posix.extname(posix));
    const dir = options.layout === 'visible' ? path.posix.dirname(posix) : path.posix.join(path.posix.dirname(posix), 'exports');
    const relOut = path.posix.join(dir, `${base}-${viewFilePart(view)}.${format === 'jpeg' ? 'jpg' : 'png'}`);
    const abs = path.join(options.workspaceRoot, relOut);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, framed.buffer);
    return { ok: true, view, path: relOut, width: framed.width, height: framed.height, format, warnings, browserPath: browser.executablePath };
  } catch (err) {
    return { ok: false, code: 'capture-failed', error: `Couldn't capture the ${view} view: ${err instanceof Error ? err.message : String(err)}` };
  } finally {
    await session?.close();
  }
}
