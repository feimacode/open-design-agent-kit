import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { findBrowser } from '../../export/browserDiscovery';
import { FORMATS } from '../../poster/formats';
import { MENU_MARKS, resolveMark, suggestedAllergens } from '../../menu/marks';
import { columnsFor, MENU_LAYOUTS } from '../../menu/layouts';
import { applyVariant, formatPrice, parsePrice, validateMenuPlan, type MenuPlan } from '../../menu/plan';
import { diffMenus, guessColumnMap, menuFromTable } from '../../menu/data';
import { menuFitFindings, staticMenuFindings } from '../../menu/checks';
import { boardMinPx, foldPositions, readMenuFit, renderMenuHtml } from '../../menu/render';
import { menuJsonLd, renderWebMenu } from '../../menu/web';
import { bookStyle } from '../../photobook/render';
import { checkMenu, renderMenuArtifact } from '../../menu/menu';
import { exportMenu } from '../../menu/print';
import { applyMenuEdits, editMenu } from '../../menu/edit';
import { checkMenuConsistency, refreshGuard, syncMenu } from '../../menu/sync';
import { isMenuComment, menuCommentsMessage } from '../../menu/menuComments';
import { steerCommentMessage } from '../../generation/steeringVerbs';
import { prepareEdit } from '../../generation/steeringEdits';

const MENU_FORMATS = Object.values(FORMATS).filter((f) => f.menu);

function menu(over: Record<string, unknown> = {}): Record<string, unknown> {
  const dishes = (n: number, p: string, marks: string[][] = []) =>
    Array.from({ length: n }, (_, i) => ({ name: `${p} ${i + 1}`, description: 'Slow-cooked with garlic, thyme and a little lemon', price: 12 + i, marks: marks[i] ?? [] }));
  return {
    format: 'menu-a4-trifold',
    restaurant: "Rosa's",
    currency: 'AUD',
    info: { hours: 'Tue–Sun 5–10pm', address: '12 King St' },
    sections: [
      { title: 'Starters', items: dishes(5, 'Starter', [['v', 'gf'], ['vg']]) },
      { title: 'Mains', items: dishes(8, 'Main', [[], ['gf']]) },
      { title: 'Wine', layout: 'drinks', priceHeads: ['Glass', 'Bottle'], items: [{ name: 'Nebbiolo', prices: [14, 62] }, { name: 'Vermentino', prices: ['$12', '55'] }] },
    ],
    ...over,
  };
}

const planOf = (raw: Record<string, unknown>): MenuPlan => {
  const v = validateMenuPlan(raw);
  assert.ok(v.ok, JSON.stringify(v));
  return (v as { plan: MenuPlan }).plan;
};

describe('menu formats (add-menu-format)', () => {
  it('every menu format has panels that add up to its sheet, and a reading order on real panels', () => {
    assert.strictEqual(MENU_FORMATS.length, 16);
    for (const f of MENU_FORMATS) {
      const m = f.menu!;
      assert.strictEqual(m.panels.length, m.sides, f.id);
      for (const sizes of m.panels) assert.ok(Math.abs(sizes.reduce((a, b) => a + b, 0) - (m.axis === 'x' ? f.width : f.height)) < 0.05, `${f.id} panels add up`);
      for (const p of m.order) assert.ok(p.side < m.sides && p.index < m.panels[p.side].length, `${f.id} order`);
      assert.ok(m.order.some((p) => p.role === 'flow'), f.id);
      assert.strictEqual(f.inDefaultSheet, false);
    }
  });

  it('a tri-fold folds where the printer templates say, the inside flap narrower', () => {
    const f = FORMATS['menu-a4-trifold'];
    assert.deepStrictEqual(foldPositions(f, 0), [97, 197]);
    assert.deepStrictEqual(foldPositions(f, 1), [100, 200]);
    assert.strictEqual(f.menu!.order[0].role, 'cover');
  });

  it('every layout works in every menu format (columns at least 1, at most the layout\'s)', () => {
    for (const f of MENU_FORMATS)
      for (const l of MENU_LAYOUTS)
        for (const w of f.menu!.panels.flat()) {
          const cols = columnsFor(l, f.unit === 'px' ? w / 4 : w);
          assert.ok(cols >= 1 && cols <= Math.max(1, l.columns), `${l.id} in ${f.id}`);
        }
  });

  it('boards set their smallest text from the viewing distance', () => {
    assert.strictEqual(boardMinPx(FORMATS['menu-board-1080p']), 40);
    assert.strictEqual(boardMinPx(FORMATS['menu-board-4k']), 80);
    assert.strictEqual(boardMinPx(FORMATS['menu-board-1080p'], 6), 80);
  });
});

describe('menu file (add-menu-format)', () => {
  it('validates, fills stable ids, and names the section and item in errors', () => {
    const v = validateMenuPlan(menu());
    assert.ok(v.ok);
    if (!v.ok) return;
    const sections = v.raw.sections as Array<{ id: string; items: Array<{ id: string }> }>;
    assert.deepStrictEqual(sections.map((s) => s.id), ['starters', 'mains', 'wine']);
    assert.strictEqual(sections[0].items[0].id, 'starter-1');
    assert.deepStrictEqual(v.plan.sections[2].items[1].prices, [12, 55]);
    const bad = validateMenuPlan(menu({ sections: [{ title: 'Mains', items: [{ name: 'Risotto' }, { name: 'Soup', price: 9, marks: ['vegan-ish'] }] }] }));
    assert.ok(!bad.ok);
    if (bad.ok) return;
    assert.ok(bad.errors.some((e) => /section "Mains", item "Risotto": no price/.test(e)), bad.errors.join('\n'));
    assert.ok(bad.errors.some((e) => /item "Soup": unknown mark "vegan-ish"/.test(e)));
    assert.ok(!validateMenuPlan(menu({ format: 'a4' })).ok);
  });

  it('takes market price and price heads, and refuses a count that doesn\'t match the heads', () => {
    assert.ok(validateMenuPlan(menu({ sections: [{ title: 'Fish', items: [{ name: 'Catch', price: 'MP' }] }] })).ok);
    const bad = validateMenuPlan(menu({ sections: [{ title: 'Wine', priceHeads: ['Glass', 'Carafe', 'Bottle'], items: [{ name: 'Rosé', prices: [10, 40] }] }] }));
    assert.ok(!bad.ok && bad.errors.some((e) => /2 prices but the section has 3 price heads/.test(e)));
  });

  it('reads and prints prices in one style', () => {
    assert.strictEqual(parsePrice('$24'), 24);
    assert.strictEqual(parsePrice('16,50 €'), 16.5);
    assert.strictEqual(parsePrice('1,234.50'), 1234.5);
    assert.strictEqual(parsePrice('free'), undefined);
    assert.strictEqual(formatPrice(24, { priceStyle: 'plain', currency: 'AUD' }), '24');
    assert.strictEqual(formatPrice(16.5, { priceStyle: 'plain', currency: 'AUD' }), '16.50');
    assert.strictEqual(formatPrice(24, { priceStyle: 'decimal', currency: 'AUD' }), '24.00');
    assert.strictEqual(formatPrice(24, { priceStyle: 'symbol', currency: 'EUR' }), '€24');
  });

  it('variants pick sections, override prices, add items and put their language first', () => {
    const raw = validateMenuPlan(menu({ languages: ['en', 'it'], variants: [{ name: 'Lunch', sections: ['mains'], prices: { 'main-1': 10 }, items: [{ section: 'mains', item: { name: 'Panino', price: 9 } }], language: 'it' }] }));
    assert.ok(raw.ok);
    if (!raw.ok) return;
    const v = applyVariant(raw.raw, 'lunch')!;
    const plan = planOf(v);
    assert.deepStrictEqual(plan.sections.map((s) => s.id), ['mains']);
    assert.deepStrictEqual(plan.sections[0].items[0].prices, [10]);
    assert.ok(plan.sections[0].items.some((i) => i.name === 'Panino'));
    assert.deepStrictEqual(plan.languages, ['it', 'en']);
  });

  it('a hidden section shows only in the variant that names it', () => {
    const raw = menu();
    (raw.sections as unknown[]).push({ id: 'specials', title: 'Specials', hidden: true, items: [{ name: 'Gnocchi', price: 24 }] });
    raw.variants = [{ id: 'specials', name: 'Specials', sections: ['specials'] }];
    assert.ok(!planOf(raw).sections.some((s) => s.id === 'specials'));
    assert.deepStrictEqual(planOf(applyVariant(raw, 'specials')!).sections.map((s) => s.id), ['specials']);
  });
});

describe('menu marks (add-menu-format)', () => {
  it('has the 14 allergens and resolves codes, badges and labels', () => {
    assert.strictEqual(MENU_MARKS.filter((m) => m.kind === 'allergen').length, 14);
    assert.strictEqual(resolveMark('Vegan'), 'vg');
    assert.strictEqual(resolveMark('GF'), 'gf');
    assert.strictEqual(resolveMark('contains peanuts'), 'peanuts');
    assert.strictEqual(resolveMark('soy'), 'soya');
    assert.strictEqual(resolveMark('tasty'), undefined);
  });

  it('suggests allergens from words, never when the marks already answer', () => {
    assert.deepStrictEqual(suggestedAllergens('Prawn linguine with cream', []).sort(), ['crustaceans', 'milk'].concat(suggestedAllergens('linguine', []).includes('gluten') ? ['gluten'] : []).sort());
    assert.ok(!suggestedAllergens('Coconut cream curry', ['vg']).includes('milk'));
  });
});

describe('menu data import (add-menu-format)', () => {
  it('reads a Square item library export: categories, variations as prices with heads', () => {
    const columns = ['Token', 'Item Name', 'Variation Name', 'SKU', 'Description', 'Categories', 'Price Main St'];
    const rows = [
      ['A1', 'Nebbiolo', 'Glass', '', 'Langhe, Piedmont', 'Wine', '14'],
      ['A1', 'Nebbiolo', 'Bottle', '', 'Langhe, Piedmont', 'Wine', '62'],
      ['A2', 'Vermentino', 'Glass', '', '', 'Wine', '12'],
      ['A2', 'Vermentino', 'Bottle', '', '', 'Wine', '55'],
      ['B1', 'Flat white', 'Regular', '', '', 'Coffee, Hot drinks', '$4.50'],
    ].map((r) => Object.fromEntries(columns.map((c, i) => [c, r[i]])));
    const map = guessColumnMap(columns);
    assert.strictEqual(map.name, 'Item Name');
    assert.strictEqual(map.variation, 'Variation Name');
    assert.strictEqual(map.section, 'Categories');
    assert.strictEqual(map.price, 'Price Main St');
    const imp = menuFromTable({ columns, rows });
    assert.deepStrictEqual(imp.sections.map((s) => s.title), ['Wine', 'Coffee']);
    assert.deepStrictEqual(imp.sections[0].priceHeads, ['Glass', 'Bottle']);
    assert.deepStrictEqual(imp.sections[0].items[0].prices, [14, 62]);
    assert.strictEqual(imp.sections[1].items[0].price, 4.5);
    assert.ok(planOf({ restaurant: 'Café', currency: 'AUD', sections: imp.sections }));
  });

  it('reports new, removed and re-priced items, and guards a broken refresh', () => {
    const before = { sections: [{ items: [{ id: 'a', name: 'A', price: 10 }, { id: 'b', name: 'B', price: 20 }, { id: 'c', name: 'C', price: 5 }, { id: 'd', name: 'D', price: 6 }] }] };
    const after = { sections: [{ items: [{ id: 'a', name: 'A', price: 11 }, { id: 'b', name: 'B', price: 20 }, { id: 'c', name: 'C', price: 5 }, { id: 'd', name: 'D', price: 6 }, { id: 'e', name: 'E', price: 7 }] }] };
    const d = diffMenus(before, after);
    assert.deepStrictEqual(d.added, ['E']);
    assert.deepStrictEqual(d.repriced.map((r) => r.id), ['a']);
    assert.strictEqual(refreshGuard(d, 4), undefined);
    assert.match(String(refreshGuard(diffMenus(before, { sections: [{ items: [{ id: 'a', name: 'A', price: 100 }] }] }), 4)), /changed by more than half/);
    assert.match(String(refreshGuard(diffMenus(before, { sections: [{ items: [{ id: 'a', name: 'A', price: 10 }, { id: 'b', name: 'B', price: 20 }] }] }), 4)), /2 of 4 items disappeared/);
  });
});

describe('menu checks and render (add-menu-format, add-menu-channels)', () => {
  it('finds mixed price styles, repeats, empty sections and unmarked allergen words', () => {
    const plan = planOf(menu({ sections: [
      { title: 'Mains', items: [{ name: 'Risotto', price: 24 }, { name: 'Risotto', price: 26 }, { name: 'Prawn pasta', price: 16.5, marks: ['gluten'] }] },
      { title: 'Sides', items: [] },
    ] }));
    const ids = staticMenuFindings(plan).map((f) => `${f.id}:${f.severity}`);
    assert.ok(ids.includes('menu-price:warning'));
    assert.ok(ids.includes('menu-repeats:warning'));
    assert.ok(ids.includes('menu-repeats:error'));
    assert.ok(staticMenuFindings(plan).some((f) => f.id === 'menu-marks' && f.item === 'prawn-pasta'));
  });

  it('reports an overflow from the fit result with the sections', () => {
    const f = menuFitFindings({ ok: false, size: 9, overflow: [{ section: 'mains', items: ['a', 'b'], lines: 6 }], panels: [], screens: 1 }, 9, 'pt');
    assert.strictEqual(f[0].severity, 'error');
    assert.match(f[0].message, /2 items \(about 6 lines\) don't fit/);
  });

  it('renders items with their ids, prices, marks and the fitting engine', () => {
    const html = renderMenuHtml({ plan: planOf(menu()), style: bookStyle() });
    assert.match(html, /data-od-menu-item="starter-1"/);
    assert.match(html, /data-od-price="14\/62"/);
    assert.match(html, /data-od-mark="vg"/);
    assert.match(html, /data-od-sizes="\[10.5,9.66,9\]"/);
    assert.strictEqual((html.match(/<section class="od-side"/g) ?? []).length, 2);
    assert.match(html, /data-od-guide="fold"/);
    assert.strictEqual(readMenuFit(html), undefined);
  });

  it('the web menu has a filter for the diets used, sold out shown, and schema.org Menu data', () => {
    const raw = menu();
    ((raw.sections as Array<{ items: Array<Record<string, unknown>> }>)[1].items[0]).soldOut = true;
    const plan = planOf(raw);
    const html = renderWebMenu({ plan, style: bookStyle(), url: 'https://rosas.example/menu' });
    assert.match(html, /data-mark="vg"/);
    assert.match(html, /data-mark="gf"/);
    assert.doesNotMatch(html, /data-mark="df"/);
    assert.match(html, /confirm allergens/);
    assert.match(html, /wm-sold/);
    const ld = menuJsonLd(plan, 'https://rosas.example/menu') as { hasMenuSection: Array<{ hasMenuItem: Array<Record<string, unknown>> }> };
    assert.deepStrictEqual(ld.hasMenuSection[0].hasMenuItem[1].suitableForDiet, ['https://schema.org/VeganDiet']);
    assert.strictEqual((ld.hasMenuSection[1].hasMenuItem[0].offers as Array<{ availability: string }>)[0].availability, 'https://schema.org/SoldOut');
  });
});

describe('menu edits and comments (add-menu-format)', () => {
  it('applies price, sold out, add, move, section and special edits, all or nothing', () => {
    const v = validateMenuPlan(menu());
    assert.ok(v.ok);
    if (!v.ok) return;
    const r = applyMenuEdits(v.raw, [
      { op: 'price', item: 'main-1', price: 26 },
      { op: 'soldOut', item: 'main-2' },
      { op: 'item', section: 'starters', set: { name: 'Burrata', price: 18, marks: ['v'] }, after: 'starter-1' },
      { op: 'move', item: 'starter-5', section: 'mains', after: 'start' },
      { op: 'section', set: { title: 'Desserts' } },
      { op: 'special', items: [{ name: 'Gnocchi', price: 24 }] },
    ]);
    assert.ok(!('errors' in r), JSON.stringify(r));
    if ('errors' in r) return;
    const plan = planOf(r.menu);
    const mains = plan.sections.find((s) => s.id === 'mains')!;
    assert.strictEqual(mains.items[0].id, 'starter-5');
    assert.deepStrictEqual(mains.items.find((i) => i.id === 'main-1')!.prices, [26]);
    assert.ok(mains.items.find((i) => i.id === 'main-2')!.soldOut);
    assert.strictEqual(plan.sections[0].items[1].name, 'Burrata');
    assert.ok(!plan.sections.some((s) => s.id === 'specials'));
    assert.ok((r.menu.variants as Array<{ id: string }>).some((x) => x.id === 'specials'));
    const bad = applyMenuEdits(v.raw, [{ op: 'price', item: 'main-1', price: 20 }, { op: 'remove', item: 'nope' }]);
    assert.ok('errors' in bad && /edit 2: no item "nope"/.test(bad.errors[0]));
  });

  it('a menu comment asks for the menu tool, never an HTML edit', () => {
    const c = { id: 'c-1', note: 'Make this 26', menu: { section: 'mains', item: 'main-1' } };
    assert.ok(isMenuComment(c));
    assert.match(menuCommentsMessage('m/rosa.html', [c]), /edit_feima_design_menu.*never by editing the HTML/s);
    assert.match(steerCommentMessage('m/rosa.html', { ...c, text: '', verb: undefined }), /edit_feima_design_menu/);
  });
});

describe('menus end to end in a browser (add-menu-format, add-menu-channels)', function () {
  this.timeout(240_000);
  let ws: string;
  before(async function () {
    const found = await findBrowser({});
    if (!found.ok) this.skip();
    ws = await fs.mkdtemp(path.join(os.tmpdir(), 'od-menu-'));
  });
  after(async () => {
    if (ws) await fs.rm(ws, { recursive: true, force: true });
  });

  it('fits a tri-fold with a key per panel, checks it, exports a 2-page PDF with trim boxes, and keeps outputs in step', async () => {
    const r = await renderMenuArtifact({ workspaceRoot: ws, outputDir: 'out', menu: menu({ qr: 'https://rosas.example/menu' }), outputs: ['print', 'web', 'board'] });
    assert.ok(r.ok, JSON.stringify(r.errors));
    const print = r.outputs.find((o) => o.kind === 'print')!;
    assert.ok(print.fit?.ok, JSON.stringify(print.fit));
    const withMarks = print.fit!.panels.filter((p) => p.marks.length);
    assert.ok(withMarks.length >= 1 && withMarks.every((p) => p.marks.every((m) => ['v', 'gf', 'vg'].includes(m))));
    const html = await fs.readFile(path.join(ws, print.entryPath), 'utf8');
    assert.doesNotMatch(html, /id="od-menu-fit"/, 'the fit is baked');
    assert.ok(readMenuFit(html)?.ok);

    const check = await checkMenu({ workspaceRoot: ws, outputDir: 'out', entryPath: print.entryPath });
    assert.ok(check.ok);
    assert.deepStrictEqual(check.findings.filter((f) => f.severity === 'error'), []);
    assert.strictEqual(check.images.length, 2);

    const pdf = await exportMenu({ workspaceRoot: ws, outputDir: 'out', entryPath: print.entryPath });
    assert.ok(pdf.ok, pdf.error);
    const doc = await PDFDocument.load(await fs.readFile(path.join(ws, pdf.files[0].path)));
    assert.strictEqual(doc.getPageCount(), 2);
    const trim = doc.getPage(0).getTrimBox();
    assert.ok(Math.abs(trim.width / 2.8346 - 297) < 1 && Math.abs(trim.height / 2.8346 - 210) < 1);

    const web = await checkMenu({ workspaceRoot: ws, outputDir: 'out', entryPath: r.outputs.find((o) => o.kind === 'web')!.entryPath });
    assert.deepStrictEqual(web.findings.filter((f) => f.severity === 'error'), []);

    // A hand-edited output is caught; sync puts it right.
    const board = r.outputs.find((o) => o.kind === 'board')!;
    const bp = path.join(ws, board.entryPath);
    await fs.writeFile(bp, (await fs.readFile(bp, 'utf8')).replace('data-od-price="12"', 'data-od-price="99"'));
    const raw = JSON.parse(await fs.readFile(path.join(ws, r.menuPath!), 'utf8'));
    assert.ok((await checkMenuConsistency(ws, r.menuPath!, raw)).some((f) => f.id === 'menu-consistency' && f.where === board.entryPath));
    const s = await syncMenu({ workspaceRoot: ws, outputDir: 'out', entryPath: print.entryPath, url: 'https://rosas.example/menu' });
    assert.ok(s.ok, JSON.stringify(s));
    assert.ok(!s.findings.some((f) => f.id === 'menu-consistency'));
    const moved = await syncMenu({ workspaceRoot: ws, outputDir: 'out', entryPath: print.entryPath, url: 'https://elsewhere.example/menu' });
    assert.match(String(moved.stopped), /Printed QR codes point at https:\/\/rosas.example\/menu/);
  });

  it('reports what doesn\'t fit instead of shrinking below 9 pt', async () => {
    const long = Array.from({ length: 80 }, (_, i) => ({ name: `Dish ${i + 1}`, description: 'A long description of the dish that goes on and on about where everything comes from', price: 10 + i }));
    const r = await renderMenuArtifact({ workspaceRoot: ws, outputDir: 'out', menu: { format: 'menu-dl', restaurant: 'Tiny', currency: 'USD', sections: [{ title: 'All', items: long }] }, entryPath: 'out/tiny/tiny.html' });
    assert.ok(r.ok);
    const fit = r.outputs[0].fit!;
    assert.strictEqual(fit.ok, false);
    assert.strictEqual(fit.size, 9);
    assert.ok(r.findings.some((f) => f.id === 'menu-fit' && f.severity === 'error'));
  });

  it('splits 60 items across board screens at 40 px or more', async () => {
    const items = Array.from({ length: 60 }, (_, i) => ({ name: `Item ${i + 1}`, price: 4 + (i % 7) }));
    const r = await renderMenuArtifact({ workspaceRoot: ws, outputDir: 'out', menu: { format: 'menu-a4', restaurant: 'Counter', currency: 'USD', layout: 'three-column', sections: [{ title: 'Coffee', items: items.slice(0, 20) }, { title: 'Food', items: items.slice(20) }] }, entryPath: 'out/counter/counter.html', outputs: ['print', 'board'] });
    const board = r.outputs.find((o) => o.kind === 'board')!;
    assert.ok(board.fit?.ok, JSON.stringify(board.fit));
    assert.ok(board.fit!.size >= 40);
    assert.ok((board.screens ?? 1) >= 1 && (board.screens ?? 1) <= 3);
  });

  it('edits re-render every output, undo restores, and the steering tool refuses menus', async () => {
    const r = await renderMenuArtifact({ workspaceRoot: ws, outputDir: 'out', menu: menu(), entryPath: 'out/edit/rosa.html', outputs: ['print', 'web'] });
    const e = await editMenu({ workspaceRoot: ws, outputDir: 'out', entryPath: 'out/edit/web/index.html', edits: [{ op: 'price', item: 'main-1', price: 30 }], noCheck: true });
    assert.ok(e.ok, e.errors.join('\n'));
    assert.match(await fs.readFile(path.join(ws, 'out/edit/web/index.html'), 'utf8'), /data-od-menu-item="main-1"[\s\S]*?data-od-price="30"/);
    const u = await editMenu({ workspaceRoot: ws, outputDir: 'out', entryPath: r.outputs[0].entryPath, undo: 1, noCheck: true });
    assert.ok(u.ok);
    assert.match(await fs.readFile(path.join(ws, 'out/edit/web/index.html'), 'utf8'), /data-od-menu-item="main-1"[\s\S]*?data-od-price="12"/);
    const p = await prepareEdit({ workspaceRoot: ws, outputDir: 'out', entryPath: r.outputs[0].entryPath, verb: 'bolder', scope: {} } as never);
    assert.strictEqual(p.status, 'error');
    assert.match(String((p as { error?: string }).error), /edit_feima_design_menu/);
  });

  it('a refresh from the data file reports changes and stops on a broken spreadsheet', async () => {
    await fs.mkdir(path.join(ws, 'data'), { recursive: true });
    const csv = (rows: string[]) => ['Item Name,Categories,Price', ...rows].join('\n');
    await fs.writeFile(path.join(ws, 'data/items.csv'), csv(['Latte,Coffee,4.5', 'Mocha,Coffee,5', 'Toast,Food,6', 'Muffin,Food,4']));
    const r = await renderMenuArtifact({ workspaceRoot: ws, outputDir: 'out', menu: { restaurant: 'Bean', currency: 'AUD', format: 'menu-a4' }, data: 'data/items.csv', entryPath: 'out/bean/bean.html' });
    assert.ok(r.ok, JSON.stringify(r.errors));
    await fs.writeFile(path.join(ws, 'data/items.csv'), csv(['Latte,Coffee,4.8', 'Mocha,Coffee,5', 'Toast,Food,6', 'Muffin,Food,4', 'Scone,Food,4.5']));
    const ok = await syncMenu({ workspaceRoot: ws, outputDir: 'out', entryPath: 'out/bean/bean.html', fromSource: true });
    assert.ok(ok.ok, JSON.stringify(ok));
    assert.deepStrictEqual(ok.diff?.added, ['Scone']);
    assert.deepStrictEqual(ok.diff?.repriced.map((x) => x.name), ['Latte']);
    await fs.writeFile(path.join(ws, 'data/items.csv'), csv(['Latte,Coffee,48', 'Mocha,Coffee,5']));
    const stop = await syncMenu({ workspaceRoot: ws, outputDir: 'out', entryPath: 'out/bean/bean.html', fromSource: true });
    assert.ok(stop.stopped && /broken spreadsheet/.test(stop.stopped));
  });
});
