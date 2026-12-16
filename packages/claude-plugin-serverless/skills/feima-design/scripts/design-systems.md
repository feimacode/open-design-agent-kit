# design-systems.mjs

Readable Node script for the feima-design skill. It uses Node's built-in modules only and reaches no network. Before first use, SKILL.md's setup step writes the code below to `~/feima/.tools/design-systems.mjs` and runs it from there.

````js
#!/usr/bin/env node
// Feima Design serverless: the design systems this plugin carries, and an
// index of all of them (openspec add-claude-serverless-plugin).
//
// Node built-ins only; reads design-systems/ in the skill folder (--skill,
// default: the folder above this script).
//
//   node design-systems.mjs [--skill <skill folder>] list [words]   all 198, bundled ones marked
//   node design-systems.mjs recommend <words>   the three that fit the words best
//   node design-systems.mjs show <id>           where a bundled one's files are
//
// A design system that isn't bundled comes from the Feima Design catalogue
// connector (get_feima_design_design_system_files), when it is connected.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'design-systems');

export function loadIndex(root = ROOT) {
  return JSON.parse(readFileSync(join(root, 'index.json'), 'utf8'));
}

const words = (text) => String(text ?? '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);

/** Systems scored by how many of the words appear in their name, category and summary; bundled ones win ties. */
export function recommend(index, query, limit = 3) {
  const want = new Set(words(query));
  return index.systems
    .map((s) => {
      const have = new Set(words(`${s.id} ${s.name} ${s.category ?? ''} ${s.summary}`));
      return { ...s, score: [...want].filter((w) => have.has(w)).length };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || Number(b.bundled) - Number(a.bundled) || a.id.localeCompare(b.id))
    .slice(0, limit);
}

export function run(args, root = ROOT) {
  const [command, ...rest] = args;
  const index = loadIndex(root);
  if (command === 'list') {
    const q = words(rest.join(' '));
    const systems = index.systems.filter((s) => q.every((w) => `${s.id} ${s.name} ${s.category ?? ''} ${s.summary}`.toLowerCase().includes(w)));
    return { total: systems.length, systems: systems.map(({ id, name, category, summary, bundled }) => ({ id, name, category, summary, bundled })) };
  }
  if (command === 'recommend') {
    const picks = recommend(index, rest.join(' '));
    const fallback = index.systems.filter((s) => s.bundled).slice(0, 3);
    return { recommendations: (picks.length ? picks : fallback).map(({ id, name, summary, bundled }) => ({ id, name, summary, bundled })) };
  }
  if (command === 'show') {
    const id = rest[0];
    const s = index.systems.find((x) => x.id === id);
    if (!s) return { status: 'unknown', message: `No design system "${id}". Run list to see the ids.` };
    if (!s.bundled) return { status: 'not-bundled', id, name: s.name, message: 'Not carried by this plugin: get it with get_feima_design_design_system_files from the Feima Design catalogue connector.' };
    const dir = join(root, id);
    return { status: 'ok', id, name: s.name, files: ['DESIGN.md', 'tokens.css', 'tokens.md', 'tokens.override.css', 'tokens.override.md'].filter((f) => existsSync(join(dir, f))).map((f) => join(dir, f)) };
  }
  throw new Error('usage: design-systems.mjs list [words] | recommend <words> | show <id>');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    const args = process.argv.slice(2);
    const at = args.indexOf('--skill');
    const root = at === -1 ? ROOT : join(args.splice(at, 2)[1], 'design-systems');
    console.log(JSON.stringify(run(args, root), null, 2));
  } catch (err) {
    console.log(JSON.stringify({ status: 'error', message: err.message }));
    process.exit(1);
  }
}
````
