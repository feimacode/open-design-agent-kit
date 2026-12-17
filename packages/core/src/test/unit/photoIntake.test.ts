import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';
import { findBrowser, openHeadlessBrowser, type HeadlessBrowser } from '../../export/browserDiscovery';
import { exifDate, hasHeifTransform, isHeic, readExif } from '../../photos/exif';
import { formatImportPhotosResult, getPhotoSet, importPhotos, safeRef } from '../../photos/importPhotos';
import { assignDuplicateGroups, hammingHex, photoFlags, readPhotoSet, type PhotoRecord } from '../../photos/photoSet';
import { sniffImage } from '../../portfolio/images';
import { fakeJpeg, realHeic, realJpeg, withExif, withHeicExif } from './photoFixtures';

describe('photo intake (add-photo-intake)', () => {
  let root: string;
  const out = 'Open Design';

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-photos-'));
  });
  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  describe('EXIF', () => {
    it('reads date, orientation, camera and GPS from a JPEG', () => {
      const jpeg = withExif(fakeJpeg(4032, 3024), { date: '2026:04:03 10:22:11', orientation: 6, make: 'Canon', gps: { lat: 35.6586, lon: -139.7454 } });
      const facts = readExif(jpeg);
      assert.strictEqual(facts.takenAt, '2026-04-03T10:22:11');
      assert.strictEqual(facts.orientation, 6);
      assert.strictEqual(facts.camera, 'Canon');
      assert.ok(facts.gps);
      assert.ok(Math.abs(facts.gps!.lat - 35.6586) < 0.001);
      assert.ok(Math.abs(facts.gps!.lon + 139.7454) < 0.001);
    });
    it('returns nothing for a photo with no EXIF, and ignores zeroed dates', () => {
      assert.deepStrictEqual(readExif(fakeJpeg(10, 10)), {});
      assert.strictEqual(exifDate('0000:00:00 00:00:00'), undefined);
    });
    it('spots HEIC and reads date, orientation, camera and GPS from a HEIC', () => {
      const heic = withHeicExif({ date: '2026:04:05 14:30:00', orientation: 6, make: 'Apple', gps: { lat: 35.6586, lon: -139.7454 } });
      assert.ok(isHeic(heic));
      assert.ok(hasHeifTransform(heic));
      assert.ok(!isHeic(fakeJpeg(10, 10)));
      const facts = readExif(heic);
      assert.strictEqual(facts.takenAt, '2026-04-05T14:30:00');
      assert.strictEqual(facts.orientation, 6);
      assert.strictEqual(facts.camera, 'Apple');
      assert.ok(facts.gps);
      assert.ok(Math.abs(facts.gps!.lat - 35.6586) < 0.001);
      assert.ok(Math.abs(facts.gps!.lon + 139.7454) < 0.001);
    });
  });

  describe('facts', () => {
    it('flags small, blurry, dark and blown photos', () => {
      assert.deepStrictEqual(photoFlags({ width: 512, height: 384 }), ['small']);
      assert.deepStrictEqual(photoFlags({ width: 4000, height: 3000, sharpness: 5, brightness: 0.1 }), ['blurry', 'dark']);
      assert.deepStrictEqual(photoFlags({ width: 4000, height: 3000, sharpness: 300, brightness: 0.5, clipHigh: 0.4 }), ['blown']);
    });
    it('groups near-duplicates by hash distance', () => {
      const p = (n: number, hash: string) => ({ n, hash, flags: [] }) as unknown as PhotoRecord;
      const photos = [p(1, 'ffff0000ffff0000'), p(2, 'ffff0000ffff0001'), p(3, '0123456789abcdef'), p(4, 'ffff0000ffff0003')];
      assignDuplicateGroups(photos);
      assert.strictEqual(photos[0].dupGroup, 1);
      assert.strictEqual(photos[1].dupGroup, 1);
      assert.strictEqual(photos[3].dupGroup, 1);
      assert.strictEqual(photos[2].dupGroup, undefined);
      assert.strictEqual(hammingHex('f0', '0f'), 8);
    });
    it('keeps tokens out of link references', () => {
      assert.strictEqual(safeRef('https://dl.example.com/a/b.jpg?token=secret#x'), 'https://dl.example.com/a/b.jpg');
    });
  });

  describe('import without a browser', () => {
    it('imports a folder in capture order and strips location from every copy', async () => {
      await fs.mkdir(path.join(root, 'trip'));
      await fs.writeFile(path.join(root, 'trip', 'b.jpg'), withExif(fakeJpeg(4000, 3000, 1), { date: '2026:04:04 09:00:00', gps: { lat: 35.6, lon: 139.7 } }));
      await fs.writeFile(path.join(root, 'trip', 'a.jpg'), withExif(fakeJpeg(4000, 3000, 2), { date: '2026:04:03 09:00:00' }));
      await fs.writeFile(path.join(root, 'trip', 'notes.txt'), 'not a photo');
      const r = await importPhotos({ workspaceRoot: root, outputDir: out, set: 'Japan 2026', sources: [{ kind: 'folder', path: 'trip' }], noBrowser: true });
      assert.ok(r.ok, r.error);
      assert.strictEqual(r.set, 'japan-2026');
      assert.deepStrictEqual(
        r.added.map((p) => [p.n, p.name]),
        [
          [1, 'a.jpg'],
          [2, 'b.jpg'],
        ],
      );
      const set = await readPhotoSet(root, out, 'japan-2026');
      assert.strictEqual(set!.photos.length, 2);
      assert.strictEqual(set!.photos[1].place, undefined, 'location is not kept unless the set allows grouping by place');
      const stored = await fs.readFile(path.join(root, out, 'photos', 'japan-2026', set!.photos[1].file));
      assert.deepStrictEqual(readExif(stored), {}, 'the stored copy has no EXIF');
    });

    it('keeps places only when allowed, and skips exact repeats', async () => {
      const photo = withExif(fakeJpeg(4000, 3000, 3), { date: '2026:04:03 09:00:00', gps: { lat: 35.6, lon: 139.7 } });
      await fs.writeFile(path.join(root, 'p.jpg'), photo);
      const r = await importPhotos({ workspaceRoot: root, outputDir: out, set: 'trip', allowPlace: true, sources: [{ kind: 'file', path: 'p.jpg' }], noBrowser: true });
      assert.ok(r.added[0].place);
      const again = await importPhotos({ workspaceRoot: root, outputDir: out, set: 'trip', sources: [{ kind: 'file', path: 'p.jpg' }], noBrowser: true });
      assert.strictEqual(again.added.length, 0);
      assert.match(again.skipped[0].reason, /already in the set as #1/);
    });

    it('turns sides for a camera-turned photo when reading the header only', async () => {
      await fs.writeFile(path.join(root, 'turned.jpg'), withExif(fakeJpeg(4000, 3000), { orientation: 6 }));
      const r = await importPhotos({ workspaceRoot: root, outputDir: out, set: 'trip', sources: [{ kind: 'file', path: 'turned.jpg' }], noBrowser: true });
      assert.deepStrictEqual([r.added[0].width, r.added[0].height], [3000, 4000]);
    });

    it('imports a HEIC photo without a browser, reads EXIF date, and strips camera and location', async () => {
      await fs.writeFile(path.join(root, 'iphone.heic'), withHeicExif({ date: '2026:04:05 14:30:00', orientation: 6, make: 'Apple', gps: { lat: 35.6, lon: 139.7 } }));
      const r = await importPhotos({ workspaceRoot: root, outputDir: out, set: 'heic-no-browser', sources: [{ kind: 'file', path: 'iphone.heic' }], noBrowser: true });
      assert.ok(r.ok, r.error);
      assert.strictEqual(r.added.length, 1);
      assert.deepStrictEqual([r.added[0].width, r.added[0].height], [200, 400]);
      assert.strictEqual(r.added[0].takenAt, '2026-04-05T14:30:00');
      assert.strictEqual(r.added[0].camera, 'Apple');
      assert.strictEqual(r.added[0].place, undefined);
      const stored = await fs.readFile(path.join(root, out, 'photos', 'heic-no-browser', r.added[0].file));
      assert.strictEqual(sniffImage(stored), 'image/png');
      assert.deepStrictEqual(readExif(stored), {}, 'the stored copy has no EXIF');
    });

    it('refuses big base64 photos, too many base64 photos, corrupt HEIC, and folders on the hosted server', async () => {
      const big = Buffer.alloc(5 * 1024 * 1024, 1).toString('base64');
      const r = await importPhotos({ workspaceRoot: root, outputDir: out, set: 'trip', sources: [{ kind: 'data', data: big, name: 'big' }], noBrowser: true });
      assert.match(r.failed[0].error, /limit for data is 4 MB.*file, a folder, a link or through the upload page/);
      const many = await importPhotos({ workspaceRoot: root, outputDir: out, set: 'trip', sources: Array.from({ length: 11 }, () => ({ kind: 'data', data: 'AA==', name: 'x' })), noBrowser: true });
      assert.ok(!many.ok);
      assert.match(many.error!, /At most 10 base64 photos/);
      const heic = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic', 'latin1'), Buffer.alloc(16)]);
      const h = await importPhotos({ workspaceRoot: root, outputDir: out, set: 'trip', sources: [{ kind: 'data', data: heic.toString('base64'), name: 'h' }], noBrowser: true });
      assert.match(h.failed[0].error, /HEIC/);
      const hosted = await importPhotos({ workspaceRoot: root, outputDir: out, set: 'trip', hosted: true, sources: [{ kind: 'folder', path: '.' }], noBrowser: true });
      assert.match(hosted.failed[0].error, /upload/);
    });

    it('takes uploads from the staging folder and returns the upload link', async () => {
      const staging = path.join(root, '.photo-uploads', 'trip');
      await fs.mkdir(staging, { recursive: true });
      await fs.writeFile(path.join(staging, 'up.jpg'), fakeJpeg(3000, 2000, 9));
      const r = await importPhotos({ workspaceRoot: root, outputDir: '.', set: 'trip', hosted: true, uploadLink: (s) => `https://example.test/upload/${s}`, sources: [{ kind: 'upload' }], noBrowser: true });
      assert.ok(r.ok);
      assert.strictEqual(r.added.length, 1);
      assert.strictEqual(r.added[0].source.kind, 'upload');
      assert.strictEqual(r.uploadLink, 'https://example.test/upload/trip');
      assert.deepStrictEqual(await fs.readdir(staging), [], 'taken-in uploads leave the staging folder');
      assert.match(formatImportPhotosResult(r), /Upload page for this set/);
    });

    describe('links', () => {
      let server: Server;
      let base: string;
      before(async () => {
        server = createServer((req, res) => {
          if (req.url === '/photo.jpg') {
            res.writeHead(200, { 'content-type': 'image/jpeg' });
            res.end(fakeJpeg(512, 384, 5));
          } else if (req.url?.startsWith('/redirect')) {
            res.writeHead(302, { location: '/photo.jpg' });
            res.end();
          } else if (req.url === '/login') {
            res.writeHead(200, { 'content-type': 'text/html' });
            res.end('<html>sign in</html>');
          } else {
            res.writeHead(403);
            res.end();
          }
        });
        await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
        base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      });
      after(() => new Promise<void>((r) => server.close(() => r())));

      it('downloads links, follows redirects, flags previews and explains sign-in pages', async () => {
        const r = await importPhotos({
          workspaceRoot: root,
          outputDir: out,
          set: 'trip',
          sources: [{ kind: 'url', url: `${base}/redirect?token=abc` }, { kind: 'url', url: `${base}/login` }, { kind: 'url', url: `${base}/private` }],
          allowHostsForTesting: ['127.0.0.1'],
          noBrowser: true,
        });
        assert.strictEqual(r.added.length, 1, JSON.stringify(r.failed));
        assert.ok(r.added[0].maybePreview);
        assert.ok(r.added[0].flags.includes('small'));
        assert.ok(!r.added[0].source.ref.includes('token'));
        assert.match(r.failed[0].error, /needs sign-in/);
        assert.match(r.failed[1].error, /needs sign-in/);
        assert.match(r.notes.join('\n'), /previews, not the originals/);
      });

      it('refuses private addresses unless allowed', async () => {
        const r = await importPhotos({ workspaceRoot: root, outputDir: out, set: 'trip', sources: [{ kind: 'url', url: `${base}/photo.jpg` }], noBrowser: true });
        assert.match(r.failed[0].error, /local and private addresses|private address/);
      });
    });
  });

  describe('import with a browser', function () {
    this.timeout(120_000);
    let handle: HeadlessBrowser | undefined;
    before(async function () {
      const found = await findBrowser({});
      if (!found.ok) this.skip();
      handle = await openHeadlessBrowser({ executablePath: found.executablePath });
    });
    after(async () => handle?.close());

    it('turns camera-turned photos upright, makes thumbnails, groups twins and writes contact sheets', async () => {
      const b = handle!.browser;
      const base = await realJpeg(b, 1600, 1200, 1);
      await fs.writeFile(path.join(root, '1.jpg'), withExif(base, { date: '2026:04:03 10:00:00', orientation: 6 }));
      await fs.writeFile(path.join(root, '2.jpg'), withExif(await realJpeg(b, 1600, 1200, 1), { date: '2026:04:03 10:00:02' }));
      // The same picture again at a slightly different quality: a near-duplicate, not an exact repeat.
      await fs.writeFile(path.join(root, '3.jpg'), withExif(await realJpeg(b, 1600, 1201, 1), { date: '2026:04:03 10:00:04' }));
      await fs.writeFile(path.join(root, '4.jpg'), withExif(await realJpeg(b, 1600, 1200, 7), { date: '2026:04:04 12:00:00' }));
      await fs.writeFile(path.join(root, '5.jpg'), withExif(await realJpeg(b, 1600, 1200, 9, { blur: 25 }), { date: '2026:04:04 13:00:00' }));
      const r = await importPhotos({ workspaceRoot: root, outputDir: out, set: 'trip', sources: ['1', '2', '3', '4', '5'].map((n) => ({ kind: 'file', path: `${n}.jpg` })) });
      assert.ok(r.ok, r.error);
      assert.strictEqual(r.added.length, 5);
      const turned = r.added.find((p) => p.name === '1.jpg')!;
      assert.deepStrictEqual([turned.width, turned.height], [1200, 1600], 'stored upright');
      assert.ok(turned.thumb);
      assert.ok(turned.hash);
      const twins = r.added.filter((p) => p.name === '2.jpg' || p.name === '3.jpg');
      assert.ok(twins[0].dupGroup && twins[0].dupGroup === twins[1].dupGroup, 'near-duplicates share a group');
      const soft = r.added.find((p) => p.name === '5.jpg')!;
      const sharp = r.added.find((p) => p.name === '4.jpg')!;
      assert.ok(soft.sharpness! < sharp.sharpness!, 'the blurred photo scores softer');
      assert.ok(r.sheets && r.sheets.length === 1);
      assert.deepStrictEqual(r.sheets[0].photos, [1, 2, 3, 4, 5]);
      assert.ok(r.sheetImages && r.sheetImages[0].data.length > 1000);
      const got = await getPhotoSet({ workspaceRoot: root, outputDir: out, set: 'trip' });
      assert.match(got.text, /5 photos/);
      assert.match(got.text, /#1 · 2026-04-03 10:00 · 1200×1600 portrait/);
      assert.strictEqual(got.images.length, 1);
    });

    it('imports a HEIC photo end to end with a browser, keeps it upright, makes thumbnails and screen copies, and strips EXIF', async () => {
      await fs.writeFile(
        path.join(root, 'iphone.heic'),
        withHeicExif({ date: '2026:04:05 14:30:00', orientation: 6, make: 'Apple', gps: { lat: 35.6586, lon: -139.7454 } }),
      );
      await fs.writeFile(path.join(root, 'duplicate.heic'), realHeic());
      const r = await importPhotos({ workspaceRoot: root, outputDir: out, set: 'heic-trip', sources: [{ kind: 'file', path: 'iphone.heic' }, { kind: 'file', path: 'duplicate.heic' }] });
      assert.ok(r.ok, r.error);
      assert.strictEqual(r.added.length, 1);
      assert.strictEqual(r.skipped.length, 1);
      const first = r.added[0];
      assert.strictEqual(first.name, 'iphone.heic');
      assert.strictEqual(first.mime, 'image/jpeg');
      assert.deepStrictEqual([first.width, first.height], [200, 400]);
      assert.strictEqual(first.takenAt, '2026-04-05T14:30:00');
      assert.strictEqual(first.camera, 'Apple');
      assert.strictEqual(first.place, undefined);
      assert.ok(first.thumb && first.screen && first.hash);
      assert.ok(r.sheets && r.sheets.length === 1);
      const stored = await fs.readFile(path.join(root, out, 'photos', 'heic-trip', first.file));
      assert.strictEqual(sniffImage(stored), 'image/jpeg');
      assert.deepStrictEqual(readExif(stored), {}, 'the stored JPEG has no EXIF');
    });
  });
});
