import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { checkRunsDir } from '@feimacode/open-design-agent-kit-core';
import { latestCheckImage } from '../../tools';

// A design too large to inline shows its latest check screenshot on the home page (Iven, 23 Dec 2026).
describe('home page: check screenshot for a design too large to preview', () => {
  it('finds the newest run with an image under the designs folder', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-home-shot-'));
    const rel = 'designs/big/index.html';
    for (const [id, images] of [['2026-12-20T10-00-00', [{ label: 'Desktop', file: '01-desktop.jpg', width: 1, height: 1 }]], ['2026-12-21T10-00-00', []]] as const) {
      const dir = path.join(root, checkRunsDir('designs', rel), id);
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(path.join(dir, 'run.json'), JSON.stringify({ entryPath: rel, id, createdAt: id, mode: 'quick', errors: 0, warnings: 0, findings: [], images }));
      if (images.length) await fs.writeFile(path.join(dir, '01-desktop.jpg'), Buffer.from([0xff, 0xd8, 0xff]));
    }
    assert.strictEqual(await latestCheckImage(root, rel), `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff]).toString('base64')}`);
    assert.strictEqual(await latestCheckImage(root, 'designs/none/index.html'), undefined);
  });
});
