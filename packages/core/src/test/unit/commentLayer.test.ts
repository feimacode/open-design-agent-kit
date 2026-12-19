// openspec add-comments-on-every-route: one comment layer, added to preview pages only.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { COMMENT_LAYER_JS, COMMENTABLE_DIR, commentableCopy, withCommentLayer, writeCommentableCopy } from '../../preview/feedback/commentLayer';

describe('comment layer', () => {
  it('is plain script the web plugin can copy byte for byte', () => {
    assert.ok(!COMMENT_LAYER_JS.includes('`'), 'no backticks');
    assert.match(COMMENT_LAYER_JS, /'Feedback on ' \+ PAGE/);
    assert.match(COMMENT_LAYER_JS, /execCommand\('copy'\)/);
  });

  it('goes before the last </body> and names the page', () => {
    const out = withCommentLayer('<!doctype html><html lang="en"><body><p>a</p></body></html>', 'posters/poster.html');
    assert.match(out, /<html data-feima-page="poster\.html" lang="en">/);
    assert.match(out, /<p>a<\/p><script>[\s\S]*feima-bar[\s\S]*<\/script>\n<\/body><\/html>$/);
  });

  it('keeps a closing script tag inside the layer from ending it early', () => {
    const out = withCommentLayer('<html><body></body></html>', 'a.html');
    assert.strictEqual(out.match(/<\/script>/g)?.length, 1);
  });

  it('gives the commentable copy a base one folder up, unless it has one', () => {
    assert.match(commentableCopy('<html><head><title>x</title></head><body></body></html>', 'a.html'), /<head><base href="\.\.\/"><title>/);
    const own = commentableCopy('<html><head><base href="https://example.com/"></head><body></body></html>', 'a.html');
    assert.strictEqual(own.match(/<base\b/g)?.length, 1);
  });

  it('writes the copy in .preview/ and leaves the design alone', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-comment-copy-'));
    const design = '<!doctype html><html><head></head><body><img src="images/a.png"></body></html>';
    await fs.writeFile(path.join(dir, 'poster.html'), design);
    const copy = await writeCommentableCopy(path.join(dir, 'poster.html'));
    assert.strictEqual(copy, path.join(dir, COMMENTABLE_DIR, 'poster.html'));
    const text = await fs.readFile(copy!, 'utf8');
    assert.match(text, /<base href="\.\.\/">/);
    assert.match(text, /feima-bar/);
    assert.strictEqual(await fs.readFile(path.join(dir, 'poster.html'), 'utf8'), design);
    assert.strictEqual(await writeCommentableCopy(path.join(dir, 'logo.svg')), undefined);
  });
});
