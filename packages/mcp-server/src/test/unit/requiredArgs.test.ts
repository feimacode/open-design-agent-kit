// A call that leaves out a required argument gets a plain refusal that names it,
// never a handler crash such as "Cannot read properties of undefined (reading 'replace')".
import * as assert from 'node:assert';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { missingRequiredArgs } from '../../session';

const register = {
  name: 'register_feima_design_artifact',
  inputSchema: { properties: { entryPath: { type: 'string' }, kind: { type: 'string' }, title: { type: 'string' }, screenIndex: { type: 'number' } }, required: ['entryPath', 'kind', 'title'] },
};

describe('missingRequiredArgs', () => {
  it('passes a call with every required argument', () => {
    assert.strictEqual(missingRequiredArgs(register, { entryPath: 'a/a.html', kind: 'deck', title: 'T' }), undefined);
  });

  it('names a missing or empty required argument and what the call had', () => {
    const message = missingRequiredArgs(register, { path: 'a/a.html', kind: 'deck', title: '' });
    assert.match(message ?? '', /entryPath is missing; title is missing/);
    assert.match(message ?? '', /This call had path, kind, title/);
    assert.match(message ?? '', /Nothing was done/);
  });

  it('refuses a required string sent as another type', () => {
    assert.match(missingRequiredArgs(register, { entryPath: ['a.html'], kind: 'deck', title: 'T' }) ?? '', /entryPath must be a string, not an array/);
  });

  it('ignores the hosted project handle', () => {
    const hosted = { ...register, inputSchema: { ...register.inputSchema, required: ['project', ...register.inputSchema.required] } };
    assert.strictEqual(missingRequiredArgs(hosted, { entryPath: 'a/a.html', kind: 'deck', title: 'T' }), undefined);
  });
});

describe('skills shared with the hosted plugin', () => {
  // The hosted server hides read_feima_design_source, so a skill that sends the agent
  // there must say what to do without it (Claude reported "Tool does not exist").
  it('give a way to read a document where read_feima_design_source is missing', async () => {
    const roots = [path.resolve(__dirname, '../../../../claude-plugin/skills'), path.resolve(__dirname, '../../../../content/local/prompts'), path.resolve(__dirname, '../../../../content/local/skills')];
    const offenders: string[] = [];
    const walk = async (dir: string): Promise<void> => {
      for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) await walk(full);
        else if (entry.name.endsWith('.md')) {
          (await fs.readFile(full, 'utf8')).split('\n').forEach((line, i) => {
            if (line.includes('read_feima_design_source') && !/your own tools|read it yourself/.test(line)) offenders.push(`${path.relative(process.cwd(), full)}:${i + 1}`);
          });
        }
      }
    };
    for (const root of roots) await walk(root);
    assert.deepStrictEqual(offenders, []);
  });
});
