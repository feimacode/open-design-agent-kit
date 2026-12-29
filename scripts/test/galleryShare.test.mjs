import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(import.meta.dirname, '..', '..');
/** What `code` returns, run through tsx with the share and view modules as `s` and `v`. */
const run = (code) =>
  JSON.parse(execFileSync(path.join(root, 'node_modules/.bin/tsx'), ['-e', `const s=require('./scripts/galleryShare.ts'),v=require('./scripts/galleryView.ts');Promise.resolve((async()=>{${code}})()).then(r=>process.stdout.write(JSON.stringify(r)))`], { cwd: root, encoding: 'utf8', maxBuffer: 1e8 }));

const { script, ours, theirs, set } = run(`
  const base = { heading: 'Share', url: 'https://e.com/d/view/', address: 'e.com/d', line: 'by Ana', name: 'Ana', file: 'd', pages: [] };
  return { script: s.shareScript(),
    ours: { ...base, title: 'Night Market', ...s.designWords('Night Market', 'poster', undefined) },
    theirs: { ...base, title: 'Night Market', by: 'Ana', ...s.designWords('Night Market', 'poster', 'Ana') },
    set: { ...base, title: 'Ana', many: true, ...s.creatorWords('Ana', 5) } };`);
const context = { TextEncoder, Blob, console };
vm.runInNewContext(script, context);
const { APPS, words, plan, zip, pdf } = context.feimaShare;
const app = (id) => APPS.find((a) => a.id === id);

test('the dialog offers the eight apps in order, each with an icon', () => {
  assert.equal(APPS.map((a) => a.id).join(), 'email,x,instagram,xiaohongshu,wechat,reddit,linkedin,youtube');
  for (const a of APPS.slice(1)) assert.match(script, new RegExp(`"${a.id}":"M`), a.id);
});

test('links open the apps that take one, with the words and the address encoded', () => {
  const x = new URL(app('x').open(theirs, words(theirs, app('x'))));
  assert.equal(x.searchParams.get('text'), '“Night Market”, a poster by Ana.');
  assert.equal(x.searchParams.get('url'), theirs.url);
  const reddit = new URL(app('reddit').open(theirs, ''));
  assert.equal(reddit.searchParams.get('title'), 'Night Market, by Ana');
  assert.equal(new URL(app('linkedin').open(theirs, '')).searchParams.get('url'), theirs.url);
  assert.match(app('email').open(theirs, words(theirs, app('email'))), /^mailto:\?subject=Night%20Market%2C%20by%20Ana&body=.*https%3A%2F%2Fe\.com/);
  for (const id of ['instagram', 'xiaohongshu', 'wechat', 'youtube']) assert.equal(app(id).open, undefined, id);
});

test('the words credit the creator everywhere, and Xiaohongshu gets no web address', () => {
  for (const a of APPS) assert.match(words(theirs, a), /Ana/, a.id);
  assert.match(words(ours, app('instagram')), /from the Feima Design gallery/);
  assert.doesNotMatch(words(theirs, app('xiaohongshu')), /e\.com|http/);
  assert.equal(app('xiaohongshu').plain, true);
  assert.match(words(theirs, app('wechat')), /《Night Market》，Ana 的海报设计[^]*https:\/\/e\.com/);
  assert.match(words(set, app('instagram')), /5 designs by Ana/);
});

test('a set shows every page up to the app’s limit, and pages too small alone share a picture', () => {
  const pages = (n, a) => Array.from({ length: n }, () => ({ src: 'x', a }));
  const post = app('instagram').sizes[0];
  const sets = (d, size, max) => plan(d, size, max).map((p) => p.join('+')).join(' ');
  assert.equal(sets({ pages: pages(3, 0.8) }, post, 20), '0 1 2');
  assert.equal(sets({ pages: pages(5, 16 / 9) }, post, 20), '0+1 2+3 4');
  assert.equal(sets({ pages: pages(5, 16 / 9) }, app('instagram').sizes[1], 20), '0+1+2 3+4');
  assert.equal(sets({ pages: pages(7, 0.75) }, app('x').sizes[0], 4), '0+1+2 3+4+5 6');
  assert.equal(plan({ pages: pages(30, 0.8) }, post, 20).length, 20);
  // Several designs: all together first, then one each.
  assert.equal(sets({ pages: pages(3, 0.8), many: true }, post, 20), '0+1+2 0 1 2');
  assert.equal(sets({ pages: [] }, post, 20), '');
});

test('several pictures are saved as a zip and pages as a PDF that other programs read', async () => {
  const bytes = new TextEncoder().encode('123456789');
  const z = Buffer.from(await zip([{ name: 'a.jpg', bytes }, { name: '湖.jpg', bytes }]).arrayBuffer());
  const { default: JSZip } = await import('jszip');
  const read = await JSZip.loadAsync(z, { checkCRC32: true });
  assert.deepEqual(Object.keys(read.files), ['a.jpg', '湖.jpg']);
  assert.equal(await read.file('湖.jpg').async('string'), '123456789');

  const p = Buffer.from(await pdf([{ bytes, w: 1200, h: 1600 }, { bytes, w: 800, h: 600 }]).arrayBuffer()).toString('latin1');
  assert.match(p, /\/Count 2/);
  assert.match(p, /\/MediaBox \[0 0 900 1200\]/);
  const xref = Number(/startxref\n(\d+)/.exec(p)[1]);
  assert.equal(p.slice(xref, xref + 4), 'xref');
  for (const [i, at] of [...p.slice(xref).matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1])).entries()) assert.ok(p.slice(at).startsWith(`${i + 1} 0 obj`), `object ${i + 1}`);
});

test('the QR code reads back as the address', async () => {
  const url = 'https://gallery.feimacode.com/community/west-lake-cards/view/';
  const qr = run(`return s.qrPath(${JSON.stringify(url)})`);
  const sharp = (await import('sharp')).default;
  const { data, info } = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${qr.size} ${qr.size}" width="400" height="400"><path fill="#fff" d="M0 0h99v99H0z"/><path d="${qr.path}"/></svg>`)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const jsqr = (await import('jsqr')).default;
  assert.equal((jsqr.default ?? jsqr)(new Uint8ClampedArray(data), info.width, info.height)?.data, url);
});

test('the slide view numbers its slides, links each design of a set, and escapes names', () => {
  const html = run(`
    const sharing = { heading: 'h', url: 'https://e.com/v/', address: 'e.com', title: 't', line: 'l', name: 'n', file: 'f', pages: [], ...s.creatorWords('n', 2) };
    return v.renderView({ title: 'Small <b>prints', by: { name: 'Ana', href: '../../' }, back: { href: '../', label: 'Back' }, description: 'd', css: '', root: '../../../../', share: { path: '' }, sharing,
      slides: [1, 2, 3].map((n) => ({ src: n + '.webp', aspect: 0.75, alt: 'D' + n, design: { title: 'D' + n, href: '../d' + n + '/' } })) });`);
  assert.deepEqual([...html.matchAll(/<li id="(\d)">/g)].map((m) => m[1]), ['1', '2', '3']);
  assert.match(html, /<a href="\.\.\/d2\/">D2<\/a>/);
  assert.match(html, /1 of 3/);
  assert.match(html, /<h1>Small &lt;b&gt;prints<\/h1>/);
  assert.match(html, /"slides":true/);
  assert.match(html, /src="\.\.\/\.\.\/\.\.\/\.\.\/share\.js"/);
  assert.match(html, /<link rel="icon" href="\.\.\/\.\.\/\.\.\/\.\.\/favicon\.ico"/);
});
