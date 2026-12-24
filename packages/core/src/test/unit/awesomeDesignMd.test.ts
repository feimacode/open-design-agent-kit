import * as assert from 'node:assert';
import { readFileSync } from 'node:fs';
import * as path from 'node:path';
import { parseDesignSystemRefresh } from '../../content/contentIndex';
import { brandName, proposeBrand, refreshFileFor, restoreBrandNames, reviewTable, suggestedDecisions } from '../../generation/awesomeDesignMd';

const FIXTURES = path.resolve(__dirname, '../../../src/test/fixtures/designMdSpec');
const fixture = (name: string) => readFileSync(path.join(FIXTURES, `${name}.DESIGN.md`), 'utf8');
const ours = (entries: Record<string, string>) => new Map(Object.entries(entries));

describe('awesomeDesignMd', () => {
  it('undoes the deliberate misspellings of brand names', () => {
    assert.strictEqual(brandName('Stripi', 'stripe'), 'Stripe');
    assert.strictEqual(brandName(undefined, 'Linear'), 'Linear');
    assert.strictEqual(restoreBrandNames('Built like Stripi and Slacc.'), 'Built like Stripe and Slack.');
  });

  it('treats a near-black primary as the button ink and keeps our accent', () => {
    const p = proposeBrand({
      folder: 'vercel',
      id: 'vercel',
      status: 'refresh',
      designMd: fixture('vercel'),
      ours: ours({ '--accent': '#0070f3', '--bg': '#ffffff', '--fg': '#171717' }),
    });
    assert.ok(p.readable);
    assert.ok(p.flags.includes('primary-is-ink'), p.flags.join(','));
    const accent = p.fields.find((f) => f.field === 'accent')!;
    const ink = p.fields.find((f) => f.field === 'accentInk')!;
    assert.strictEqual(accent.suggestion, 'ours');
    assert.strictEqual(ink.suggestion, 'theirs');
    assert.match(ink.theirs ?? '', /^#1[0-9a-f]{5}$/i);
  });

  it('writes only decided fields into refresh.json', () => {
    const p = proposeBrand({ folder: 'vercel', id: 'vercel', status: 'refresh', designMd: fixture('vercel'), ours: ours({ '--accent': '#0070f3' }) });
    const file = refreshFileFor(p, suggestedDecisions(p), 'abc1234')!;
    assert.ok(file, 'expected a refresh file');
    assert.strictEqual(file.tokens['--accent'], undefined, 'our accent is kept');
    assert.ok(file.tokens['--accent-ink']);
    assert.strictEqual(refreshFileFor(p, { accent: { use: 'ours' } }, 'abc1234'), undefined);
  });

  it('sets a literal value on the field’s main token and refuses unsafe ones', () => {
    const p = proposeBrand({ folder: 'stripe', id: 'stripe', status: 'refresh', designMd: fixture('stripe'), ours: ours({ '--accent': '#635bff' }) });
    const file = refreshFileFor(p, { accent: { use: '#533afd' } }, 'abc1234')!;
    assert.deepStrictEqual(file.tokens, { '--accent': '#533afd' });
    assert.throws(() => refreshFileFor(p, { accent: { use: 'red; } body { display:none' } }, 'abc1234'));
    assert.throws(() => refreshFileFor(p, { prose: { use: 'theirs' } }, 'abc1234'), /prose/);
  });

  it('marks a file with broken YAML as unreadable', () => {
    const p = proposeBrand({ folder: 'raycast', id: 'raycast', status: 'refresh', designMd: fixture('raycast-invalid'), ours: ours({ '--accent': '#ff6363' }) });
    assert.strictEqual(p.readable, false);
    assert.ok(p.problems.length > 0);
  });

  it('builds a review table with decided marks', () => {
    const p = proposeBrand({ folder: 'linear', id: 'linear', status: 'refresh', designMd: fixture('linear'), ours: ours({ '--accent': '#5e6ad2' }) });
    const table = reviewTable([p], '990a5dcc995de6690a4af28ad65c2cad0b2eb475', {});
    assert.match(table, /`990a5dc`/);
    assert.match(table, /\| Field \| Ours \| Theirs \| Suggestion \| Why \|/);
  });
});

describe('parseDesignSystemRefresh', () => {
  it('keeps safe custom-property tokens and drops the rest', () => {
    const r = parseDesignSystemRefresh(JSON.stringify({ commit: '990a5dc', tokens: { '--accent-ink': '#171717', 'color': 'red', '--bad': 'x;}y' }, components: [{ name: 'button', props: { backgroundColor: '#000' } }, { nope: 1 }] }))!;
    assert.deepStrictEqual(r.tokens, { '--accent-ink': '#171717' });
    assert.strictEqual(r.components.length, 1);
    assert.strictEqual(parseDesignSystemRefresh('{not json'), undefined);
    assert.strictEqual(parseDesignSystemRefresh(JSON.stringify({ tokens: {} })), undefined);
  });
});
