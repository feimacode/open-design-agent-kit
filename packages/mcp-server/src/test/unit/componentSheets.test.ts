// openspec vendor-upstream-component-sheets: the files tool returns components.html only when asked.
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { ContentIndex } from '@feimacode/open-design-agent-kit-core';
import * as tools from '../../tools';
import type { ToolContext } from '../../tools';
import { createFileActiveDesignSystemStore } from '../../store';

async function makeCtx(): Promise<ToolContext> {
  const assetsRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'od-sheet-assets-'));
  const dir = path.join(assetsRoot, 'design-systems', 'acme');
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, 'DESIGN.md'), '# Acme\n\nRules.');
  await fs.writeFile(path.join(dir, 'manifest.json'), JSON.stringify({ id: 'acme', name: 'Acme', category: 'SaaS', description: 'A SaaS brand.' }));
  await fs.writeFile(path.join(dir, 'tokens.css'), ':root { --accent: #533afd; }\n');
  await fs.writeFile(path.join(dir, 'components.html'), '<!doctype html><html><head><style>.c{color:var(--accent)}</style></head><body><section data-od-id="pricing">Plans</section></body></html>');
  const workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'od-sheet-ws-'));
  return { contentIndex: new ContentIndex(assetsRoot), store: createFileActiveDesignSystemStore(workspaceRoot), workspaceRoot, outputDir: '.open-design', assetsRoot } as ToolContext;
}

const names = (out: unknown) => ((out as { structuredContent: { files: Array<{ path?: string; name?: string }> } }).structuredContent.files).map((f) => f.path ?? f.name);

describe('get_feima_design_design_system_files component sheet', () => {
  it('leaves components.html out by default and says it is available', async () => {
    const out = await tools.getDesignSystemFiles(await makeCtx(), { id: 'acme' });
    assert.ok(!names(out).includes('components.html'), names(out).join(','));
    assert.strictEqual((out as { structuredContent: { componentSheet?: string } }).structuredContent.componentSheet, 'available');
  });

  it('returns it with include ["components"]', async () => {
    const out = await tools.getDesignSystemFiles(await makeCtx(), { id: 'acme', include: ['components'] });
    assert.ok(names(out).includes('components.html'), names(out).join(','));
  });
});
