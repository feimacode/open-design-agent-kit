import * as assert from 'node:assert';
import JSZip from 'jszip';
import { issueProblemsComment, issueSubmission, readIssueForm, readSubmissionZip, SUBMISSION_ZIP_LIMITS } from '../../community/issueSubmission';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const BODY = `### Your design as a zip

[market.zip](https://github.com/user-attachments/files/123456/market.zip)

### Title

Night market poster

### Description

A poster for a riverside night market.

### What is it?

poster

### The brief

A poster for a weekly night market with lanterns.

### Tags

Market, Lanterns

### Where every picture came from

\`\`\`markdown
## assets/hero.png

- Source: my own photo
- Licence: CC BY 4.0
\`\`\`

### Sharing it

- [X] I made this design`;

async function zipOf(files: Record<string, string | Buffer>, opts: { unsafe?: string } = {}): Promise<Buffer> {
  const zip = new JSZip();
  for (const [name, data] of Object.entries(files)) zip.file(name, data);
  if (opts.unsafe) zip.file(opts.unsafe, 'x');
  return zip.generateAsync({ type: 'nodebuffer' });
}

describe('issue form submission', () => {
  it('reads the form GitHub writes, with only a GitHub attachment as the zip', () => {
    const form = readIssueForm(BODY);
    assert.strictEqual(form.zip, 'https://github.com/user-attachments/files/123456/market.zip');
    assert.strictEqual(form.title, 'Night market poster');
    assert.strictEqual(form.kind, 'poster');
    assert.deepStrictEqual(form.tags, ['market', 'lanterns']);
    assert.match(form.images!, /^## assets\/hero\.png\n\n- Source: my own photo/);
    assert.strictEqual(readIssueForm(BODY.replace('https://github.com/user-attachments/files/123456/market.zip', 'https://evil.example/market.zip')).zip, undefined);
  });

  it('refuses a zip with a path outside the folder and writes nothing', async () => {
    const data = await zipOf({ 'market/index.html': '<!doctype html>' }, { unsafe: '../../.github/workflows/x.yml' });
    const read = await readSubmissionZip(data);
    assert.ok(!read.ok);
    assert.match(read.problems.join(), /outside the design's folder/);
  });

  it('refuses an oversized zip before unpacking', async () => {
    const read = await readSubmissionZip(Buffer.alloc(SUBMISSION_ZIP_LIMITS.bytes + 1));
    assert.ok(!read.ok);
    assert.match(read.problems[0], /at most/);
  });

  it('credits the issue author and writes the records from the form', async () => {
    const read = await readSubmissionZip(await zipOf({ 'market/index.html': '<!doctype html><title>M</title><img src="assets/hero.png" alt="">', 'market/assets/hero.png': PNG, 'market/design.json': '{"creatorId": 1}' }));
    assert.ok(read.ok);
    const sub = issueSubmission({ form: readIssueForm(BODY), files: read.files, author: { id: 42, login: 'Ana-L' }, today: '2026-12-29' });
    assert.ok(sub.ok, sub.ok ? '' : sub.problems.join('\n'));
    assert.strictEqual(sub.slug, 'night-market-poster');
    assert.strictEqual(sub.record.creatorId, 42);
    assert.strictEqual(sub.creator.slug, 'ana-l');
    assert.deepStrictEqual(sub.files.map((f) => f.path).sort(), ['IMAGES.md', 'assets/hero.png', 'design.json', 'index.html']);
  });

  it("refuses a title already taken by someone else's design, and says what to fix", async () => {
    const read = await readSubmissionZip(await zipOf({ 'index.html': '<!doctype html><title>M</title>' }));
    assert.ok(read.ok);
    const sub = issueSubmission({ form: readIssueForm(BODY), files: read.files, author: { id: 42, login: 'ana' }, today: '2026-12-29', existing: () => 7 });
    assert.ok(!sub.ok);
    assert.match(issueProblemsComment(sub.problems), /already in the gallery; pick another title/);
    assert.match(issueProblemsComment(sub.problems), /comment `\/retry`/);
  });
});
