// Interaction moments (openspec add-interaction-moments): validation, the
// manifest round trip, the check's replay findings and recorded clips.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { findBrowser } from '../../export/browserDiscovery';
import { checkMoments, exportMomentClips, momentClipsOf } from '../../export/momentReplay';
import { findFfmpeg } from '../../export/motion/ffmpeg';
import { formatMotionExportResult } from '../../export/motion/motionExport';
import { exportArtifact } from '../../export/exportArtifact';
import { momentExportPath, momentsOf, momentsRegisterNote, slugifyMomentId, stepsForTaskPath, validateMoments, withMomentsMetadata } from '../../generation/moments';
import { readArtifact, writeArtifactManifest } from '../../vendored/artifactCreate';

describe('interaction moments: validation', () => {
  it('accepts a moment, fills its id from the title and defaults the viewport to desktop', () => {
    const r = validateMoments([{ title: 'Book a table', steps: [{ action: 'click', target: 'text=Book a table' }, { action: 'type', target: '#party', value: '4' }] }]);
    assert.ok(r.ok);
    assert.deepStrictEqual(r.moments[0], { id: 'book-a-table', title: 'Book a table', viewport: 'desktop', steps: [{ action: 'click', target: 'text=Book a table' }, { action: 'type', target: '#party', value: '4' }] });
  });

  it('refuses more than 8 moments, with a message to keep the main ones', () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ title: `M${i}`, steps: [{ action: 'wait', value: 100 }] }));
    const r = validateMoments(many);
    assert.ok(!r.ok);
    assert.match(r.error, /at most 8/);
    assert.match(r.error, /main ones/);
  });

  it('checks each action has what it needs', () => {
    assert.match((validateMoments([{ title: 'x', steps: [{ action: 'click' }] }]) as { error: string }).error, /click needs a target/);
    assert.match((validateMoments([{ title: 'x', steps: [{ action: 'type', target: '#a' }] }]) as { error: string }).error, /type needs a value/);
    assert.match((validateMoments([{ title: 'x', steps: [{ action: 'wait', value: 9000 }] }]) as { error: string }).error, /at most 3000/);
    assert.match((validateMoments([{ title: 'x', steps: [{ action: 'navigate', value: 'https://evil.example/' }] }]) as { error: string }).error, /relative path/);
    assert.match((validateMoments([{ title: 'x', steps: [{ action: 'jump', target: '#a' }] }]) as { error: string }).error, /must be one of/);
    assert.match((validateMoments([{ title: 'x', viewport: 'tablet', steps: [{ action: 'wait', value: 1 }] }]) as { error: string }).error, /desktop" or "phone/);
    assert.match((validateMoments([{ title: 'x', steps: [] }]) as { error: string }).error, /at least one step/);
    assert.match((validateMoments([{ title: 'a', steps: [{ action: 'wait', value: 1 }] }, { title: 'A', steps: [{ action: 'wait', value: 1 }] }]) as { error: string }).error, /two moments have the id "a"/);
  });

  it('takes fromTask only for a task of the flow plan, and without steps', () => {
    const tasks = [{ name: 'Change plan to Team', start: 'plans', end: 'done' }];
    const ok = validateMoments([{ title: 'Change plan', fromTask: 'Change plan to Team' }], { tasks });
    assert.ok(ok.ok);
    assert.deepStrictEqual(ok.moments[0].steps, []);
    assert.match((validateMoments([{ title: 'x', fromTask: 'Nope' }], { tasks }) as { error: string }).error, /isn't a task of the flow plan/);
    assert.match((validateMoments([{ title: 'x', fromTask: 'Change plan to Team', steps: [{ action: 'wait', value: 1 }] }], { tasks }) as { error: string }).error, /not both/);
    assert.deepStrictEqual(stepsForTaskPath(['Plans', 'Pick Team']), [
      { action: 'click', target: 'text=Plans' },
      { action: 'click', target: 'text=Pick Team' },
    ]);
  });

  it('keeps the stored moments when none are passed, replaces them when given and clears them with []', () => {
    const previous = { metadata: { moments: [{ id: 'a', title: 'A', viewport: 'phone', steps: [{ action: 'wait', value: 10 }] }] } };
    const kept = withMomentsMetadata({ format: 'x' }, undefined, previous);
    assert.strictEqual((kept as { moments: unknown[] }).moments.length, 1);
    const replaced = withMomentsMetadata(undefined, [{ id: 'b', title: 'B', viewport: 'desktop', steps: [{ action: 'wait', value: 5 }] }], previous);
    assert.deepStrictEqual((replaced as { moments: Array<{ id: string }> }).moments.map((m) => m.id), ['b']);
    const cleared = withMomentsMetadata({ format: 'x', moments: [] }, [], previous);
    assert.deepStrictEqual(cleared, { format: 'x' });
    assert.match(momentsRegisterNote({ metadata: { moments: previous.metadata.moments } }), /Moments \(1\): A \(phone, 1 step\)/);
    assert.strictEqual(momentsRegisterNote({ metadata: {} }), '');
  });

  it('names ids and clip paths predictably', () => {
    assert.strictEqual(slugifyMomentId('Open the menu (phone)!'), 'open-the-menu-phone');
    assert.strictEqual(momentExportPath('.open-design/cafe/index.html', 'open-menu', 'gif'), '.open-design/cafe/exports/moments/index-open-menu.gif');
  });

  it('refuses moment options on formats that are not clips', async () => {
    const r = await exportArtifact({ workspaceRoot: os.tmpdir(), entryPath: 'x.html', format: 'png', moments: 'all' });
    assert.ok(!r.ok);
    assert.match(r.error, /mp4, webm, gif or mov/);
    const both = await exportArtifact({ workspaceRoot: os.tmpdir(), entryPath: 'x.html', format: 'gif', moment: 'a', moments: 'all' });
    assert.ok(!both.ok);
    assert.match(both.error, /not both/);
  });
});

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>Cafe</title>
<style>body{font:16px sans-serif;margin:0;padding:24px} #menu{display:none;padding:12px;background:#222;color:#fff} #menu.open{display:block} button{padding:12px 16px}</style></head>
<body>
<button id="toggle" data-od-id="menu-button" onclick="document.getElementById('menu').classList.toggle('open')">Menu</button>
<button id="dead">Does nothing</button>
<button id="boom" onclick="throw new Error('boom')">Break</button>
<label>Party size <input id="party" type="text"></label>
<nav id="menu"><a href="book.html">Book a table</a></nav>
</body></html>`;

const BOOK = `<!doctype html><html><head><meta charset="utf-8"><title>Book</title></head><body><h1>Table booked</h1></body></html>`;

describe('interaction moments: in the browser', function () {
  this.timeout(120000);
  let root: string;

  before(async function () {
    const found = await findBrowser();
    if (!found.ok) this.skip();
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-moments-'));
    const dir = path.join(root, '.open-design', 'cafe');
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, 'index.html'), PAGE);
    await fs.writeFile(path.join(dir, 'book.html'), BOOK);
  });

  after(async () => {
    if (root) await fs.rm(root, { recursive: true, force: true });
  });

  async function register(moments: unknown[]): Promise<void> {
    const checked = validateMoments(moments);
    assert.ok(checked.ok, checked.ok ? '' : checked.error);
    await writeArtifactManifest({ workspaceRoot: root, entryPath: '.open-design/cafe/index.html', artifactManifest: { kind: 'html', renderer: 'html', exports: ['png'], title: 'Cafe', metadata: { moments: checked.moments } } });
  }

  it('plays a working moment with no findings, following a link to another page', async () => {
    await register([
      { title: 'Book a table', steps: [{ action: 'click', target: 'menu-button' }, { action: 'click', target: 'text=Book a table' }], expect: { url: 'book.html', text: 'Table booked' } },
      { title: 'Party size', viewport: 'phone', steps: [{ action: 'type', target: '#party', value: '4' }] },
    ]);
    const r = await checkMoments({ workspaceRoot: root, entryPath: '.open-design/cafe/index.html' });
    assert.strictEqual(r.played, 2);
    assert.deepStrictEqual(r.findings, [], JSON.stringify(r.findings, null, 2));
  });

  it('reports a missing target, a dead control, a page error and an unmet end', async () => {
    await register([
      { title: 'Gone', steps: [{ action: 'click', target: '#nothing-here' }] },
      { title: 'Dead', steps: [{ action: 'click', target: '#dead' }] },
      { title: 'Break', steps: [{ action: 'click', target: '#boom' }] },
      { title: 'Wrong end', steps: [{ action: 'click', target: 'menu-button' }], expect: { text: 'Table booked' } },
    ]);
    const r = await checkMoments({ workspaceRoot: root, entryPath: '.open-design/cafe/index.html' });
    const byCheck = (c: string) => r.findings.filter((f) => f.check === c).map((f) => f.message);
    assert.strictEqual(byCheck('moment-target-missing').length, 1);
    assert.match(byCheck('moment-target-missing')[0], /Moment "Gone", step 1/);
    assert.ok(byCheck('moment-no-effect').some((m) => /"Dead"/.test(m)), JSON.stringify(r.findings));
    assert.ok(byCheck('moment-console-error').some((m) => /"Break".*boom/.test(m)), JSON.stringify(r.findings));
    assert.ok(byCheck('moment-expect-failed').some((m) => /"Wrong end".*Table booked/.test(m)), JSON.stringify(r.findings));
  });

  it('records clips and key frames, and skips a moment that fails', async function () {
    const ff = await findFfmpeg('gif');
    if (!ff.ok) this.skip();
    await register([
      { title: 'Open menu', steps: [{ action: 'click', target: 'menu-button' }] },
      { title: 'Gone', steps: [{ action: 'click', target: '#nothing-here' }] },
    ]);
    const r = await exportMomentClips({ workspaceRoot: root, entryPath: '.open-design/cafe/index.html', format: 'gif', moments: 'all' });
    assert.ok(r.ok, r.ok ? '' : r.error);
    assert.strictEqual(r.files.length, 1);
    assert.strictEqual(r.files[0].path, '.open-design/cafe/exports/moments/index-open-menu.gif');
    assert.ok(r.files[0].bytes > 1000);
    const keyFrame = await fs.stat(path.join(root, '.open-design/cafe/exports/moments/index-open-menu.png'));
    assert.ok(keyFrame.size > 500);
    const text = formatMotionExportResult(r);
    assert.match(text, /Open menu: .*index-open-menu\.gif/);
    assert.match(text, /Gone: not recorded \(moment-target-missing/);
    const manifest = (await readArtifact({ workspaceRoot: root, entryPath: '.open-design/cafe/index.html' }))!.manifest;
    assert.deepStrictEqual(momentClipsOf(manifest)['open-menu'], { clip: '.open-design/cafe/exports/moments/index-open-menu.gif', keyFrame: '.open-design/cafe/exports/moments/index-open-menu.png' });
    assert.strictEqual(momentsOf(manifest).length, 2, 'recording keeps the moments');
  });
});
