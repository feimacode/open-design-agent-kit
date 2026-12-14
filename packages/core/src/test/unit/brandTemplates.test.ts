import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { compareOutsideSlots, fillHtml, fillTemplate, inferSlots, readFromTemplate, readTemplateMeta, saveTemplate, slotValueFindings, templateFindings, templateUsage, validateSlot } from '../../templates/template';
import { readArtifact, writeArtifactManifest } from '../../vendored/artifactCreate';

const ENTRY = 'designs/gig/gig.html';

const poster = (band = 'The Lanterns', date = 'Fri 12 Dec', logoLeft = '20mm') => `<!doctype html><html><head><style>
  [data-od-card]{width:303mm;height:426mm;position:relative;background:#14213d;color:#fff}
</style></head><body><div data-od-card>
  <img class="logo" src="assets/logo.svg" alt="Club logo" style="position:absolute;left:${logoLeft};top:20mm;width:40mm">
  <h1 data-od-field="band">${band}</h1>
  <p data-od-field="date">${date}</p>
  <img data-od-field="photo" src="assets/band.jpg" width="1200" height="800" alt="">
  <a data-od-field="tickets" href="https://example.org/t">Tickets</a>
</div></body></html>`;

async function workspace(): Promise<string> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-tmpl-'));
  await fs.mkdir(path.join(root, 'designs/gig/assets'), { recursive: true });
  await fs.writeFile(path.join(root, ENTRY), poster());
  await fs.writeFile(path.join(root, 'designs/gig/assets/logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  await writeArtifactManifest({ workspaceRoot: root, entryPath: ENTRY, artifactManifest: { kind: 'html', renderer: 'html', exports: ['html'], title: 'Gig poster', metadata: { format: 'a3' } } });
  return root;
}

describe('brand templates: slots', () => {
  it('infers slot types and limits from the fields', () => {
    const slots = inferSlots(poster());
    assert.deepStrictEqual(Object.keys(slots), ['band', 'date', 'photo', 'tickets']);
    assert.strictEqual(slots.band.type, 'text');
    assert.ok((slots.band.maxLength ?? 0) >= 12);
    assert.strictEqual(slots.photo.type, 'image');
    assert.strictEqual(slots.photo.aspect, 1.5);
    assert.strictEqual(slots.tickets.type, 'link');
  });

  it('validates slot descriptions', () => {
    assert.ok(validateSlot({ type: 'text', maxLength: 40 }).ok);
    assert.ok(!validateSlot({ type: 'video' }).ok);
    assert.ok(!validateSlot({ minLength: 10, maxLength: 5 }).ok);
    assert.ok(!validateSlot({ focus: [2, 0] }).ok);
  });

  it('fills text escaped, with line breaks, and image and link attributes', async () => {
    const html = await fillHtml(poster(), { band: 'Rock & <Roll>\nTour', photo: 'assets/x.jpg', tickets: 'https://t.example' });
    assert.match(html, /Rock &amp; &lt;Roll&gt;<br>Tour/);
    assert.match(html, /src="assets\/x.jpg"/);
    assert.match(html, /href="https:\/\/t.example"/);
  });
});

describe('brand templates: locks', () => {
  it('ignores slot changes and names a moved logo', () => {
    assert.deepStrictEqual(compareOutsideSlots(poster(), poster('Other band', 'Sat 13 Dec')), []);
    const changes = compareOutsideSlots(poster(), poster('Other band', 'Sat 13 Dec', '60mm'));
    assert.strictEqual(changes.length, 1, JSON.stringify(changes));
    assert.match(changes[0], /img\.logo "Club logo" changed \(style\)/);
  });

  it('names added and removed elements and style changes', () => {
    const added = compareOutsideSlots(poster(), poster().replace('</div></body>', '<p class="extra">New</p></div></body>'));
    assert.match(added[0], /p\.extra "New" was added/);
    const style = compareOutsideSlots(poster(), poster().replace('#14213d', '#ff0000'));
    assert.match(style[0], /^style has different text/);
  });

  it('checks slot values against their limits', () => {
    const f = slotValueFindings(poster('A band name that is far too long for the slot', ''), { band: { type: 'text', maxLength: 20 }, date: { type: 'text' } });
    assert.ok(f.some((x) => x.check === 'slot-too-long'));
    assert.ok(f.some((x) => x.check === 'slot-empty'));
  });
});

describe('brand templates: save, fill, refill, detach', () => {
  it('proposes, then saves, the slots', async () => {
    const root = await workspace();
    const proposed = await saveTemplate({ workspaceRoot: root, entryPath: ENTRY, slots: { band: { maxLength: 30, label: 'Band name' } } });
    assert.ok(proposed.ok && !proposed.saved, JSON.stringify(proposed));
    assert.strictEqual(readTemplateMeta((await readArtifact({ workspaceRoot: root, entryPath: ENTRY }))!.manifest), undefined, 'nothing saved before confirm');
    const bad = await saveTemplate({ workspaceRoot: root, entryPath: ENTRY, slots: { venue: {} } });
    assert.ok(!bad.ok && /venue/.test(bad.error));
    const saved = await saveTemplate({ workspaceRoot: root, entryPath: ENTRY, slots: { band: { maxLength: 30, label: 'Band name' } }, confirm: true });
    assert.ok(saved.ok && saved.saved);
    const meta = readTemplateMeta((await readArtifact({ workspaceRoot: root, entryPath: ENTRY }))!.manifest)!;
    assert.strictEqual(meta.id, 'gig-poster');
    assert.strictEqual(meta.slots.band.maxLength, 30);
    assert.strictEqual(meta.slots.band.label, 'Band name');
  });

  it('fills one per spreadsheet row, records the template, and checks locks', async () => {
    const root = await workspace();
    await saveTemplate({ workspaceRoot: root, entryPath: ENTRY, confirm: true, slots: { band: { maxLength: 30 }, photo: { required: false }, tickets: { required: false } } });
    await fs.writeFile(path.join(root, 'gigs.csv'), 'band,date\nNorth Lights,Fri 2 Jan\nSouthpaw,Sat 3 Jan\nEast River,Sun 4 Jan\nWest End Kids,Mon 5 Jan\nThe Quiet Ones,Tue 6 Jan\n');
    const result = await fillTemplate({ workspaceRoot: root, templatePath: ENTRY, dataPath: 'gigs.csv', nameField: 'band' });
    assert.ok(result.ok, JSON.stringify(result));
    assert.strictEqual(result.designs.length, 5);
    const first = result.designs[0].entryPath;
    assert.strictEqual(first, 'designs/gig-poster-north-lights/gig.html');
    const art = await readArtifact({ workspaceRoot: root, entryPath: first });
    assert.match(art!.entryContent, /North Lights/);
    const from = readFromTemplate(art!.manifest)!;
    assert.strictEqual(from.templateId, 'gig-poster');
    assert.strictEqual(from.templatePath, ENTRY);
    assert.ok(from.version);
    await fs.access(path.join(root, 'designs/gig-poster-north-lights/assets/logo.svg'));
    assert.deepStrictEqual(await templateFindings(root, first), []);

    // A hand edit to the logo is caught.
    await fs.writeFile(path.join(root, first), art!.entryContent.replace('left:20mm', 'left:80mm'));
    const lock = await templateFindings(root, first);
    assert.ok(lock.some((f) => f.check === 'template-lock' && f.severity === 'error' && /logo/.test(f.message)), JSON.stringify(lock));

    // A value over its limit is caught.
    await fs.writeFile(path.join(root, first), art!.entryContent.replace('North Lights', 'North Lights and the Extremely Long Band Name'));
    assert.ok((await templateFindings(root, first)).some((f) => f.check === 'slot-too-long'));

    // Detach stops the locks.
    await fs.writeFile(path.join(root, first), art!.entryContent.replace('left:20mm', 'left:80mm'));
    const detached = await fillTemplate({ workspaceRoot: root, detach: first });
    assert.ok(detached.ok);
    assert.deepStrictEqual(await templateFindings(root, first), []);
  });

  it('reports designs on an older template version and refills them with their values', async () => {
    const root = await workspace();
    await saveTemplate({ workspaceRoot: root, entryPath: ENTRY, confirm: true, slots: { photo: { required: false }, tickets: { required: false } } });
    const made = await fillTemplate({ workspaceRoot: root, templatePath: ENTRY, values: { band: 'Southpaw', date: 'Sat 3 Jan' } });
    assert.ok(made.ok, JSON.stringify(made));
    const design = made.designs[0].entryPath;
    // The template gets a new logo position.
    await fs.writeFile(path.join(root, ENTRY), poster(undefined, undefined, '30mm'));
    const usage = await templateUsage(root, ENTRY, [design]);
    assert.deepStrictEqual(usage.outdated, [design]);
    const outdated = await templateFindings(root, design);
    assert.ok(outdated.some((f) => f.check === 'template-outdated'));
    assert.ok(!outdated.some((f) => f.check === 'template-lock'), 'locks compare with the version it was filled from');
    const refilled = await fillTemplate({ workspaceRoot: root, refill: design });
    assert.ok(refilled.ok, JSON.stringify(refilled));
    const art = await readArtifact({ workspaceRoot: root, entryPath: design });
    assert.match(art!.entryContent, /left:30mm/);
    assert.match(art!.entryContent, /Southpaw/);
    assert.deepStrictEqual((await templateUsage(root, ENTRY, [design])).current, [design]);
    assert.deepStrictEqual(await templateFindings(root, design), []);
  });

  it('refuses a fill without required values or with an unknown slot', async () => {
    const root = await workspace();
    await saveTemplate({ workspaceRoot: root, entryPath: ENTRY, confirm: true });
    const missing = await fillTemplate({ workspaceRoot: root, templatePath: ENTRY, values: { band: 'X' } });
    assert.ok(!missing.ok && /required/.test(missing.error));
    const unknown = await fillTemplate({ workspaceRoot: root, templatePath: ENTRY, values: { venue: 'X' } });
    assert.ok(!unknown.ok && /no slot "venue"/.test(unknown.error));
  });
});
