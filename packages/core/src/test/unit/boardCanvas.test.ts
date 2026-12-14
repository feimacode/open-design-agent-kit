// The board canvas (openspec add-board-canvas): pure helpers, the server
// side, and the real canvas in the browser preview driven in headless
// Chromium (skipped when no browser is installed).
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import puppeteer, { type Browser, type Frame, type Page } from 'puppeteer-core';
import { createBoard, readBoard } from '../../board';
import { findBrowser } from '../../export/browserDiscovery';
import { handleBoardRequest } from '../../preview/board/api';
import { inverseOps, listOrder, reverseStep } from '../../preview/board/canvas';
import type { ClientBoard, ClientElement } from '../../preview/board/protocol';
import { loadPreviewAssets } from '../../preview/server/assets';
import { startPreviewServer, type PreviewServer } from '../../preview/server/previewServer';
import { readArtifactComments } from '../../workspace/artifactComments';

async function until<T>(fn: () => Promise<T | undefined | false>, what: string, ms = 10000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn().catch(() => undefined);
    if (v) return v;
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 100));
  }
}

const el = (id: string, rev: number, extra: Partial<ClientElement> = {}): ClientElement => ({ id, type: 'note', rev, page: 'p1', x: 0, y: 0, w: 160, h: 100, ...extra });
const boardOf = (elements: ClientElement[]): ClientBoard => ({ title: 't', version: 1, pages: [{ id: 'p1', name: 'Page 1', at: 0 }], elements, claims: [] });

describe('board canvas helpers', () => {
  it('undoes a move with the current revision, and skips it when someone changed the element since', () => {
    const ops = inverseOps('move', boardOf([el('e1', 3)]), { ids: ['e1'], revs: { e1: 3 }, dx: 40, dy: -8 });
    assert.deepStrictEqual(ops, [{ op: 'move', id: 'e1', rev: 3, dx: -40, dy: 8 }]);
    assert.strictEqual(inverseOps('move', boardOf([el('e1', 4)]), { ids: ['e1'], revs: { e1: 3 }, dx: 40, dy: 0 }), undefined);
  });

  it('undoes an update by restoring and unsetting fields', () => {
    const ops = inverseOps('update', boardOf([el('e1', 2)]), { ids: ['e1'], revs: { e1: 2 }, before: { e1: { text: 'Old', color: undefined } } });
    assert.deepStrictEqual(ops, [{ op: 'update', id: 'e1', rev: 2, set: { text: 'Old' }, unset: ['color'] }]);
  });

  it('undoes a delete by adding the elements back with their ids, arrows after what they join', () => {
    const removed = [el('e3', 1, { type: 'arrow', from: 'e1', to: 'e2' }), el('e1', 1), el('e2', 1)];
    const ops = inverseOps('remove', boardOf([]), { ids: ['e1', 'e2'], revs: {}, removed })!;
    assert.deepStrictEqual(
      ops.map((o) => (o.element as { id: string }).id),
      ['e1', 'e2', 'e3'],
    );
    assert.strictEqual(inverseOps('remove', boardOf([el('e1', 1)]), { ids: ['e1'], revs: {}, removed }), undefined);
    const redo = reverseStep({ label: 'Delete', kind: 'remove', data: { ids: ['e1', 'e2'], revs: {}, removed } }, boardOf([el('e1', 1), el('e2', 1), el('e3', 1)]));
    assert.strictEqual(redo.kind, 'add');
    assert.deepStrictEqual(redo.data.revs, { e3: 1, e1: 1, e2: 1 });
  });

  it('lists elements in reading order', () => {
    const order = listOrder([el('b', 1, { x: 300, y: 10 }), el('c', 1, { x: 0, y: 400 }), el('a', 1, { x: 0, y: 0 })]).map((e) => e.id);
    assert.deepStrictEqual(order, ['a', 'b', 'c']);
  });
});

describe('board canvas server side', () => {
  let root: string;
  let entryPath: string;
  before(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-board-api-'));
    const created = await createBoard({ workspaceRoot: root, outputDir: '.open-design', title: 'Ideas', ops: [{ op: 'add', element: { type: 'note', text: 'One' } }] });
    assert.ok(created.ok);
    entryPath = created.ok ? created.entryPath : '';
  });
  after(() => fs.rm(root, { recursive: true, force: true }));

  it('loads, applies ops as the person, says when nothing changed, and saves the view and an Ask', async () => {
    const load = await handleBoardRequest({ workspaceRoot: root, outputDir: '.open-design', entryPath, request: { kind: 'load' } });
    assert.ok(load.ok && load.board && load.pages?.[0].html.includes('One'));
    const v = load.version;
    const same = await handleBoardRequest({ workspaceRoot: root, outputDir: '.open-design', entryPath, request: { kind: 'since', version: v } });
    assert.ok(same.ok && !same.changed && !same.board);
    const e = load.board!.elements[0];
    const ops = await handleBoardRequest({ workspaceRoot: root, outputDir: '.open-design', entryPath, by: 'Dana', request: { kind: 'ops', ops: [{ op: 'move', id: e.id, rev: e.rev, dx: 50 }] } });
    assert.ok(ops.ok && ops.version === v + 1);
    const stale = await handleBoardRequest({ workspaceRoot: root, outputDir: '.open-design', entryPath, request: { kind: 'ops', ops: [{ op: 'move', id: e.id, rev: e.rev, dx: 50 }] } });
    assert.ok(!stale.ok && stale.staleBy === 'Dana' && stale.board);
    await handleBoardRequest({ workspaceRoot: root, outputDir: '.open-design', entryPath, request: { kind: 'view', view: { selected: [e.id], page: 'p1' } } });
    const view = JSON.parse(await fs.readFile(path.join(root, path.dirname(entryPath), '.view.json'), 'utf8'));
    assert.deepStrictEqual(view.selected, [e.id]);
    const ask = await handleBoardRequest({ workspaceRoot: root, outputDir: '.open-design', entryPath, request: { kind: 'ask', text: 'Group these', selected: [e.id] } });
    assert.ok(ask.ok);
    const comments = await readArtifactComments(root, entryPath);
    assert.strictEqual(comments[0].elementId, e.id);
  });

  it('keeps the canvas under its 120 KB budget', async () => {
    const name = 'esbuild';
    const esbuild = (await import(name)) as typeof import('esbuild');
    const src = path.join(__dirname, '..', '..', 'preview', 'board');
    const ts = path.join(src, 'canvas.ts');
    const file = (await fs.stat(ts).catch(() => undefined)) ? ts : path.join(src, 'canvas.js');
    const out = await esbuild.build({ entryPoints: [file], bundle: true, minify: true, write: false, platform: 'browser', format: 'iife', target: 'es2020' });
    assert.ok(out.outputFiles[0].text.length < 120 * 1024, `canvas is ${out.outputFiles[0].text.length} bytes`);
  });
});

describe('board canvas in the browser preview (real browser)', function () {
  this.timeout(90000);
  let browser: Browser | undefined;
  let server: PreviewServer;
  let root: string;
  let page: Page;
  let entryPath: string;

  const frame = (): Promise<Frame> => until(async () => page.frames().find((f) => f.url().includes('/boards/plan/index.html')), 'the board frame');
  const board = async () => {
    const r = await readBoard({ workspaceRoot: root, entryPath });
    if ('error' in r) throw new Error(r.error);
    return r.board;
  };

  before(async function () {
    const found = await findBrowser();
    if (!found.ok) this.skip();
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-canvas-'));
    const created = await createBoard({
      workspaceRoot: root,
      outputDir: '.open-design',
      title: 'Plan',
      ops: [
        { op: 'add', key: 'a', element: { type: 'note', text: 'Alpha', x: 0, y: 0 } },
        { op: 'add', element: { type: 'note', text: 'Beta', x: 400, y: 0 } },
      ],
    });
    assert.ok(created.ok);
    entryPath = created.ok ? created.entryPath : '';
    server = await startPreviewServer({ workspaceRoot: root, assets: await loadPreviewAssets() });
    browser = await puppeteer.launch({ executablePath: found.executablePath, headless: true, args: ['--no-sandbox'] });
    page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 860 });
    await page.goto(server.urlFor(entryPath));
  });

  after(async () => {
    await browser?.close();
    await server?.close();
    if (root) await fs.rm(root, { recursive: true, force: true });
  });

  it('shows the board with its toolbar', async () => {
    const f = await frame();
    await until(async () => f.$('.od-cv-bar'), 'the canvas toolbar');
    await until(async () => (await f.$$('[data-od-el]')).length === 2 && f.$('[data-od-el][tabindex="0"]'), 'the elements, focusable');
  });

  it('adds a note on a double-click on the empty board and saves its text', async () => {
    const f = await frame();
    const box = await (await f.$('.od-board-page.od-active'))!.boundingBox();
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height - 120, { clickCount: 2 });
    await until(async () => f.$('.od-cv-edit'), 'the text editor');
    await f.type('.od-cv-edit', 'Gamma');
    await f.$eval('.od-cv-edit', (t) => (t as HTMLTextAreaElement).blur());
    await until(async () => (await board()).elements.some((e) => e.text === 'Gamma'), 'the new note on disk');
  });

  it('moves a note by dragging, and undo puts it back', async () => {
    const f = await frame();
    const before = (await board()).elements.find((e) => e.text === 'Alpha')!;
    const id = before.id;
    // Saving the note above re-renders the canvas when its reply lands, which can
    // be after the note reaches disk (slower CI runners): a handle taken before
    // that is detached and has no box. Wait for the canvas to show the new note,
    // then query the element and its box together until both are there.
    const r = await until(async () => {
      const fr = await frame();
      const texts = await fr.$$eval('[data-od-el]', (els) => els.map((e) => e.textContent ?? ''));
      if (!texts.some((t) => t.includes('Gamma'))) return undefined;
      return (await (await fr.$(`[data-od-el="${id}"]`))?.boundingBox()) ?? undefined;
    }, 'the note to drag, laid out');
    await page.mouse.move(r.x + 20, r.y + 20);
    await page.mouse.down();
    await page.mouse.move(r.x + 80, r.y + 60, { steps: 6 });
    await page.mouse.up();
    const moved = await until(async () => {
      const e = (await board()).elements.find((x) => x.id === id)!;
      return (e.x as number) > (before.x as number) ? e : undefined;
    }, 'the move on disk');
    assert.ok((moved.y as number) > (before.y as number));
    await f.click('button[aria-label^="Undo"]');
    await until(async () => (await board()).elements.find((x) => x.id === id)!.x === before.x, 'the undo on disk');
  });

  it('follows a change the agent makes', async () => {
    const f = await frame();
    const { updateBoard } = await import('../../board');
    await updateBoard({ workspaceRoot: root, outputDir: '.open-design', entryPath, ops: [{ op: 'add', element: { type: 'note', text: 'From the agent' } }] });
    await until(async () => (await f.$$eval('[data-od-el]', (els) => els.map((e) => e.textContent ?? ''))).some((t) => t.includes('From the agent')), 'the agent note in the canvas');
  });

  // openspec fix-board-comment-picking: Comment mode picks board elements, never the canvas's own controls.
  it('in Comment mode, comments on a note and on an empty spot, never on the toolbar, and drags pan', async () => {
    const f = await frame();
    const beta = (await board()).elements.find((e) => e.text === 'Beta')!;
    const composerOpen = async () => page.$eval('#od-comment-text', (n) => (n as HTMLElement).offsetParent !== null).catch(() => false);
    await page.click('button[data-mode="comment"]');
    await until(async () => f.$('html.od-commenting'), 'the canvas in Comment mode');
    assert.strictEqual(await f.$eval('.od-cv-ask', (n) => getComputedStyle(n).display), 'none', 'Ask is hidden while commenting');
    // The note selected in View mode (the drag above) carries over: its composer opens.
    await until(composerOpen, 'the composer for the carried selection');
    await page.click('#od-comment-cancel');
    // The toolbar is not a target.
    const bar = await (await f.$('.od-cv-bar'))!.boundingBox();
    await page.mouse.click(bar!.x + 60, bar!.y + bar!.height / 2);
    await new Promise((r) => setTimeout(r, 300));
    assert.strictEqual(await composerOpen(), false, 'no composer for the toolbar');
    // A note.
    const nb = await (await f.$(`[data-od-el="${beta.id}"]`))!.boundingBox();
    await page.mouse.click(nb!.x + nb!.width / 2, nb!.y + nb!.height / 2);
    await until(composerOpen, 'the composer');
    assert.strictEqual(await page.$$eval('.od-verb', (v) => v.length), 0, 'no style verbs on a board');
    await page.type('#od-comment-text', 'Make this a question');
    await page.click('#od-comment-save');
    // A drag pans and opens nothing.
    const pg = await (await f.$('.od-board-page.od-active'))!.boundingBox();
    const before = await f.$eval('.od-board-page.od-active .od-scale', (n) => (n as HTMLElement).style.transform);
    await page.mouse.move(pg!.x + pg!.width - 100, pg!.y + pg!.height - 150);
    await page.mouse.down();
    await page.mouse.move(pg!.x + pg!.width - 200, pg!.y + pg!.height - 200, { steps: 6 });
    await page.mouse.up();
    await new Promise((r) => setTimeout(r, 300));
    assert.notStrictEqual(await f.$eval('.od-board-page.od-active .od-scale', (n) => (n as HTMLElement).style.transform), before, 'the drag panned');
    assert.strictEqual(await composerOpen(), false, 'a pan is not a pick');
    // An empty spot.
    await page.mouse.click(pg!.x + pg!.width - 60, pg!.y + pg!.height - 120);
    await until(composerOpen, 'the composer for a spot');
    await page.type('#od-comment-text', 'Add a risks section here');
    await page.click('#od-comment-save');
    const saved = await until(async () => {
      const list = await readArtifactComments(root, entryPath);
      return list.length >= 2 ? list : undefined;
    }, 'both comments on disk');
    const onNote = saved.find((c) => c.note === 'Make this a question')!;
    assert.deepStrictEqual({ elementId: onNote.board?.elementId, type: onNote.board?.type }, { elementId: beta.id, type: 'note' });
    const atSpot = saved.find((c) => c.note === 'Add a risks section here')!;
    assert.ok(atSpot.board && typeof atSpot.board.x === 'number' && typeof atSpot.board.y === 'number' && !atSpot.board.elementId, JSON.stringify(atSpot.board));
  });
});
