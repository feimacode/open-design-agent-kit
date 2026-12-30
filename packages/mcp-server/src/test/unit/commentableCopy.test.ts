// openspec add-comments-on-every-route: a commentable copy beside each local design, and the
// preview link first in the Files list for ChatGPT and Codex clients.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { isOpenAiDesktopClient } from '../../tools';

const SERVER = path.join(__dirname, '..', '..', 'index.ts');
const text = (result: unknown): string =>
  ((result as CallToolResult).content ?? []).filter((c): c is { type: 'text'; text: string } => c.type === 'text').map((c) => c.text).join('\n');

async function connect(root: string, clientName: string): Promise<Client> {
  const client = new Client({ name: clientName, version: '1.0.0' }, { capabilities: {} });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: ['--require', require.resolve('tsx/cjs'), SERVER],
      cwd: root,
      env: { ...process.env, OPEN_DESIGN_WORKSPACE_ROOT: root, OPEN_DESIGN_PREVIEW: 'off' } as Record<string, string>,
      stderr: 'ignore',
    }),
  );
  return client;
}

describe('commentable copy beside local designs', function () {
  this.timeout(60000);

  it('knows ChatGPT and Codex clients', () => {
    for (const name of ['codex-mcp-client', 'Codex', 'openai-mcp']) assert.ok(isOpenAiDesktopClient(name), name);
    for (const name of ['claude-code', 'claude-ai', 'vscode', undefined]) assert.ok(!isOpenAiDesktopClient(name), String(name));
  });

  for (const [clientName, linked] of [['codex-mcp-client', true], ['claude-code', false]] as const) {
    it(`writes .preview/<entry> on register${linked ? ' and puts the preview first for ' : ' with no Files-list note for '}${clientName}`, async () => {
      const root = await fs.mkdtemp(path.join(os.tmpdir(), 'od-commentable-'));
      const design = '<!doctype html><html><head><title>Poster</title></head><body><h1 data-od-id="headline">Saturday</h1></body></html>';
      await fs.mkdir(path.join(root, '.open-design', 'poster'), { recursive: true });
      await fs.writeFile(path.join(root, '.open-design', 'poster', 'poster.html'), design);
      const client = await connect(root, clientName);
      try {
        const reg = await client.callTool({ name: 'register_feima_design_artifact', arguments: { entryPath: '.open-design/poster/poster.html', kind: 'html', title: 'Poster' } });
        assert.ok(!reg.isError, text(reg));
        const copy = await fs.readFile(path.join(root, '.open-design', 'poster', '.preview', 'poster.html'), 'utf8');
        assert.match(copy, /<base href="\.\.\/">/);
        assert.match(copy, /feima-bar/);
        assert.strictEqual(await fs.readFile(path.join(root, '.open-design', 'poster', 'poster.html'), 'utf8'), design);
        if (linked) {
          assert.match(text(reg), /Commentable preview: \.open-design\/poster\/\.preview\/poster\.html/);
          assert.match(text(reg), /Preview \(click to comment\)/);
        } else assert.doesNotMatch(text(reg), /Commentable preview/);
      } finally {
        await client.close();
      }
    });
  }
});
