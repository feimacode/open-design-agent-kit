// A design packed by the serverless Claude plugin restores with the local kit
// (openspec add-claude-serverless-plugin, artifact-sync "Bundle Written and Read Without the Server").
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { restoreArtifact } from '../../generation/restoreArtifact';
import { parseSyncBundle } from '../../workspace/artifactSync';

const PACK = path.join(__dirname, '..', '..', '..', '..', 'content', 'serverless', 'scripts', 'pack.mjs');
// tsc would turn import() into require(); keep it a real dynamic import of the .mjs script.
const importModule = new Function('u', 'return import(u)') as (u: string) => Promise<{ pack: (dir: string, opts?: object) => { page: string } }>;

describe('serverless pack, local restore', () => {
  it('restores every packed file with a matching hash', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-sl-rt-'));
    try {
      const dir = path.join(root, 'src', 'seed-swap');
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(path.join(dir, 'seed-swap.html'), '<!doctype html><html><head><title>Seed swap</title></head><body><h1>Seed swap</h1></body></html>');
      await fs.writeFile(path.join(dir, 'style.css'), 'h1{color:#123}');
      const { pack } = await importModule(pathToFileURL(PACK).href);
      const { page } = pack(dir);
      const parsed = parseSyncBundle(page);
      assert.ok(parsed.ok, parsed.ok ? '' : parsed.error);
      const ws = path.join(root, 'ws');
      await fs.mkdir(ws, { recursive: true });
      await fs.writeFile(path.join(ws, 'page.html'), page);
      const result = await restoreArtifact({ workspaceRoot: ws, outputDir: '.open-design', pagePath: 'page.html', artifactUrl: 'https://claude.ai/artifact/abc' });
      assert.ok(result.ok, result.text);
      assert.strictEqual(await fs.readFile(path.join(ws, '.open-design', 'seed-swap', 'style.css'), 'utf8'), 'h1{color:#123}');
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});
