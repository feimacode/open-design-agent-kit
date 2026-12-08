// The browser preview's navigation data and words (openspec
// improve-preview-navigation, improve-preview-stage): grouping and order,
// prefix stripping, platform from device, product validation, overview rows,
// the index filter and the frame scale.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { saveCheckRun } from '../../export/checkHistory';
import { writeArtifactManifest } from '../../vendored/artifactCreate';
import { buildDesignIndex, buildGroupView, groupDesigns, overviewRows, stripGroupPrefix, type IndexEntry, type RawEntry } from '../../preview/server/designIndex';
import { checkStatus, checksButtonLabel, filterGroups, groupEyebrow, kindCounts, relativeTime } from '../../preview/shell/format';
import { frameScale, hostRectOf } from '../../preview/overlays';
import { platformForDevice, productOf, validateProductInput, withProductMetadata } from '../../workspace/productRecord';
import type { FlowPlan } from '../../generation/flowPlan';

const raw = (entryPath: string, manifest: Record<string, unknown>, editedAt: number, extra: Partial<RawEntry> = {}): RawEntry => ({ entryPath, manifest, editedAt, check: null, openComments: 0, ...extra });

describe('preview navigation', () => {
  describe('stripGroupPrefix', () => {
    it('drops a leading group name and its separator', () => {
      assert.strictEqual(stripGroupPrefix('Atlas — Saved', 'Atlas'), 'Saved');
      assert.strictEqual(stripGroupPrefix('atlas: Saved', 'Atlas'), 'Saved');
      assert.strictEqual(stripGroupPrefix('Atlas - Home', 'Atlas'), 'Home');
      assert.strictEqual(stripGroupPrefix('Atlas (Saved (v1))', 'Atlas'), 'Saved (v1)');
    });
    it('keeps titles that only start with the same letters', () => {
      assert.strictEqual(stripGroupPrefix('Atlassian home', 'Atlas'), 'Atlassian home');
      assert.strictEqual(stripGroupPrefix('Atlas', 'Atlas'), 'Atlas');
      assert.strictEqual(stripGroupPrefix('Saved', ''), 'Saved');
    });
  });

  describe('groupDesigns', () => {
    it('groups by product, then flow, then exploration, newest first', () => {
      const groups = groupDesigns(
        [
          raw('a/web/home.html', { title: 'Atlas — Home', metadata: { product: { id: 'atlas', name: 'Atlas' } }, collectionId: 'web', screenIndex: 0 }, 100),
          raw('a/app/home.html', { title: 'Atlas — Home', metadata: { product: { id: 'atlas', name: 'Atlas' } }, collectionId: 'app', screenIndex: 0 }, 300, { device: 'iphone' }),
          raw('f/2.html', { title: 'Signup — Done', collectionId: 'signup', collectionName: 'Signup', screenIndex: 1 }, 50),
          raw('f/1.html', { title: 'Signup — Start', collectionId: 'signup', collectionName: 'Signup', screenIndex: 0 }, 60),
          raw('x/b.html', { title: 'Gallery — Dark', explorationId: 'g', directionId: 'dark' }, 10),
          raw('x/a.html', { title: 'Gallery — Brutal', explorationId: 'g', directionId: 'brutal' }, 20),
          raw('x/compare.html', { title: 'Gallery — Compare', explorationId: 'g' }, 5),
          raw('poster.html', { title: 'Poster' }, 200),
          raw('notes.md', { title: 'Not an entry' }, 999),
        ],
        { g: ['dark', 'brutal'] },
      );
      assert.deepStrictEqual(
        groups.map((g) => [g.type, g.name]),
        [
          ['product', 'Atlas'],
          ['single', 'Poster'],
          ['flow', 'Signup'],
          ['exploration', 'Gallery'],
        ],
      );
      const [product, , flow, exploration] = groups;
      assert.deepStrictEqual(product.platforms, ['web', 'app']);
      assert.deepStrictEqual(
        product.entries.map((e) => [e.platform, e.displayTitle]),
        [
          ['web', 'Home'],
          ['app', 'Home'],
        ],
      );
      assert.deepStrictEqual(
        flow.entries.map((e) => e.displayTitle),
        ['Start', 'Done'],
      );
      // The comparison first, then directions in plan order.
      assert.deepStrictEqual(
        exploration.entries.map((e) => e.entryPath),
        ['x/compare.html', 'x/b.html', 'x/a.html'],
      );
    });
  });

  describe('overviewRows', () => {
    const entry = (screenId: string, i: number): IndexEntry => ({ entryPath: `s/${screenId}.html`, title: screenId, displayTitle: screenId, platform: 'app', editedAt: 0, check: null, openComments: 0, screenId, screenIndex: i });
    const members = ['home', 'detail', 'search', 'results', 'settings', 'orphan'].map(entry);
    const plan: FlowPlan = {
      screens: members.map((m) => ({ id: m.screenId!, title: m.title })),
      links: [
        { from: 'home', trigger: 'Tap a card', to: 'detail' },
        { from: 'search', trigger: 'Search', to: 'results' },
        { from: 'results', trigger: 'Open', to: 'detail' },
      ],
      nav: [
        { label: 'Home', to: 'home' },
        { label: 'Search', to: 'search' },
        { label: 'Settings', to: 'settings' },
      ],
    };

    it('puts each tab on its own row with the screens it reaches first', () => {
      assert.deepStrictEqual(overviewRows(members, plan), [
        { label: 'Home', entryPaths: ['s/home.html', 's/detail.html'] },
        { label: 'Search', entryPaths: ['s/search.html', 's/results.html'] },
        { label: 'Settings', entryPaths: ['s/settings.html'] },
        { label: 'Other screens', entryPaths: ['s/orphan.html'] },
      ]);
    });

    it('uses one row in screen order without shared navigation', () => {
      assert.deepStrictEqual(overviewRows(members, { ...plan, nav: undefined }), [{ label: '', entryPaths: members.map((m) => m.entryPath) }]);
      assert.strictEqual(overviewRows(members, undefined).length, 1);
    });
  });

  describe('product record', () => {
    it('validates the id and defaults the name to it', () => {
      assert.deepStrictEqual(validateProductInput({ id: 'atlas-1', name: '  Atlas  ' }), { ok: true, value: { id: 'atlas-1', name: 'Atlas' } });
      assert.deepStrictEqual(validateProductInput({ id: 'atlas' }), { ok: true, value: { id: 'atlas', name: 'atlas' } });
      assert.strictEqual(validateProductInput({ id: 'has space' }).ok, false);
      assert.strictEqual(validateProductInput('atlas').ok, false);
      assert.strictEqual(productOf({ product: { id: '../x' } }), undefined);
    });
    it('keeps the earlier product on a re-registration that passes none', () => {
      assert.deepStrictEqual(withProductMetadata({ a: 1 }, undefined, { product: { id: 'atlas', name: 'Atlas' } }), { a: 1, product: { id: 'atlas', name: 'Atlas' } });
      assert.deepStrictEqual(withProductMetadata(undefined, { id: 'b', name: 'B' }, { product: { id: 'atlas', name: 'Atlas' } }), { product: { id: 'b', name: 'B' } });
      assert.strictEqual(withProductMetadata(undefined, undefined, undefined), undefined);
    });
    it('reads the platform from the device', () => {
      assert.strictEqual(platformForDevice('iphone'), 'app');
      assert.strictEqual(platformForDevice('tablet'), 'app');
      assert.strictEqual(platformForDevice('desktop-app'), 'web');
      assert.strictEqual(platformForDevice(undefined), 'web');
    });
  });

  describe('words', () => {
    it('says how long ago', () => {
      const now = Date.UTC(2026, 11, 4, 12);
      assert.strictEqual(relativeTime(now - 10_000, now), 'just now');
      assert.strictEqual(relativeTime(now - 5 * 60_000, now), '5 min ago');
      assert.strictEqual(relativeTime(now - 3 * 3600_000, now), '3 h ago');
      assert.strictEqual(relativeTime(now - 26 * 3600_000, now), 'yesterday');
    });
    it('names check status and the Checks button', () => {
      assert.deepStrictEqual(checkStatus(null), { text: 'Not checked yet', tone: 'none' });
      assert.deepStrictEqual(checkStatus({ errors: 1, warnings: 0, runId: 'r' }), { text: '1 check error', tone: 'bad' });
      assert.deepStrictEqual(checksButtonLabel({ errors: 0 }), { text: 'Checks passed', tone: 'good' });
      assert.deepStrictEqual(checksButtonLabel({ errors: 2 }), { text: 'Checks · 2 errors', tone: 'bad' });
    });
    it('filters and counts by kind and search', () => {
      const groups = groupDesigns([
        raw('a.html', { title: 'Coffee poster', kind: 'html' }, 3),
        raw('b.html', { title: 'Habit — Today', collectionId: 'habit', collectionName: 'Habit', screenIndex: 0 }, 2, { device: 'iphone' }),
        raw('c.html', { title: 'Habit — Stats', collectionId: 'habit', collectionName: 'Habit', screenIndex: 1 }, 1, { device: 'iphone' }),
      ]);
      assert.strictEqual(groupEyebrow(groups[1]), 'Flow · iPhone · 2 screens');
      assert.deepStrictEqual(kindCounts(groups), [
        { kind: 'App screens', count: 2 },
        { kind: 'Page', count: 1 },
      ]);
      assert.deepStrictEqual(
        filterGroups(groups, 'stats', '').map((g) => g.entries.map((e) => e.entryPath)),
        [['c.html']],
      );
      // A match on the group's name keeps all of its entries.
      assert.strictEqual(filterGroups(groups, 'habit', '')[0].entries.length, 2);
      assert.deepStrictEqual(
        filterGroups(groups, '', 'Page').map((g) => g.id),
        ['single:a.html'],
      );
    });
  });

  describe('buildDesignIndex', () => {
    it("reads the device, the latest check's first image as the thumbnail, and the matching screen on the other platform", async () => {
      const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-index-'));
      const plan = { screens: [{ id: 'home', title: 'Home' }, { id: 'stats', title: 'Stats' }], links: [{ from: 'home', trigger: 'Stats', to: 'stats' }] };
      const write = async (entry: string, body: string, collectionId: string, screenId: string, i: number): Promise<void> => {
        await fs.mkdir(path.dirname(path.join(root, entry)), { recursive: true });
        await fs.writeFile(path.join(root, entry), `<!doctype html><html><body${body}><h1>x</h1></body></html>`);
        await writeArtifactManifest({ workspaceRoot: root, entryPath: entry, artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: `Habit — ${screenId}`, collectionId, screenIndex: i, metadata: { flow: { plan, screenId }, product: { id: 'habit', name: 'Habit' } } } });
      };
      await write('.open-design/app/home.html', ' data-od-device="iphone"', 'app', 'home', 0);
      await write('.open-design/app/stats.html', ' data-od-device="iphone"', 'app', 'stats', 1);
      await write('.open-design/web/home.html', '', 'web', 'home', 0);
      const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
      await saveCheckRun(root, '.open-design', '.open-design/app/stats.html', { mode: 'page', findings: [], images: [{ label: 'iphone', data: jpg, width: 1, height: 1 }] }, new Date('2026-12-04T10:00:00Z'));

      const [group] = await buildDesignIndex(root, '.open-design');
      assert.strictEqual(group.type, 'product');
      const stats = group.entries.find((e) => e.entryPath.endsWith('app/stats.html'))!;
      assert.strictEqual(stats.device, 'iphone');
      assert.strictEqual(stats.platform, 'app');
      assert.ok(stats.check?.image, 'the first image of the latest run');
      assert.strictEqual(group.entries.find((e) => e.entryPath.endsWith('app/home.html'))!.check, null);

      const fromStats = await buildGroupView(root, '.open-design', '.open-design/app/stats.html');
      assert.deepStrictEqual(fromStats?.counterpart, { platform: 'web', entryPath: '.open-design/web/home.html', matched: false });
      assert.deepStrictEqual(fromStats?.members.map((m) => m.entryPath), ['.open-design/app/home.html', '.open-design/app/stats.html']);
      assert.deepStrictEqual(fromStats?.overview?.links, [{ from: '.open-design/app/home.html', to: '.open-design/app/stats.html', label: 'Stats' }]);
      const fromWeb = await buildGroupView(root, '.open-design', '.open-design/web/home.html');
      assert.deepStrictEqual(fromWeb?.counterpart, { platform: 'app', entryPath: '.open-design/app/home.html', matched: true });
    });
  });

  describe('frame scale', () => {
    const fakeFrame = (layoutWidth: number, drawn: { left: number; top: number; width: number }) =>
      ({ offsetWidth: layoutWidth, getBoundingClientRect: () => ({ ...drawn, height: 0 }) }) as unknown as HTMLIFrameElement;

    for (const scale of [0.5, 0.75, 1]) {
      it(`maps page rects to the window at ${scale * 100}%`, () => {
        const frame = fakeFrame(390, { left: 100, top: 50, width: 390 * scale });
        assert.strictEqual(frameScale(frame), scale);
        assert.deepStrictEqual(hostRectOf(frame, { left: 20, top: 40, width: 100, height: 60 }), { left: 100 + 20 * scale, top: 50 + 40 * scale, width: 100 * scale, height: 60 * scale });
      });
    }
    it('is 1 for a frame that has no size yet', () => {
      assert.strictEqual(frameScale(fakeFrame(0, { left: 0, top: 0, width: 0 })), 1);
    });
  });
});
