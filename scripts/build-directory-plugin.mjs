#!/usr/bin/env node
// Builds the Claude directory copy of the serverless plugin
// (packages/claude-plugin-serverless, openspec add-claude-serverless-plugin) into
// another folder, for the public repo feimacode/feima-design-plugin. The full
// hosted plugin (packages/claude-plugin) stays in this repository's marketplace.
//
// The directory's security scan refuses a plugin whose skills run code or follow
// steps fetched at run time, or that runs a job on its own. So the copy leaves out:
//   - every `<!-- directory-omit -->…<!-- /directory-omit -->` region in a
//     Markdown file (running the hosted server's measurement script in a page,
//     downloading the desktop extension);
//   - the skills in OMITTED_SKILLS (none today: the recurring-jobs skill, which
//     runs unattended, is `hosted: none`, so the hosted plugin no longer has it;
//     openspec add-hosted-skill-sets).
// Everything else is copied as it is. The output folder's .git, README.md and
// LICENSE are kept.
//
//   node scripts/build-directory-plugin.mjs --out <folder>
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(repoRoot, 'packages', 'claude-plugin-serverless');
const KEPT = new Set(['.git', 'README.md', 'LICENSE']);
export const OMITTED_SKILLS = [];
// A region inside one line drops just that text; a region over several lines drops them.
const OMIT_INLINE_RE = /<!-- directory-omit -->[^\n]*?<!-- \/directory-omit -->/g;
const OMIT_RE = /\n?<!-- directory-omit -->[\s\S]*?<!-- \/directory-omit -->\n?/g;

/** Markdown as the directory copy has it: omitted regions removed, blank runs collapsed. */
export function forDirectory(text) {
  const out = text.replace(OMIT_INLINE_RE, '').replace(OMIT_RE, '\n').replace(/\n{3,}/g, '\n\n');
  if (out.includes('directory-omit')) throw new Error('unbalanced directory-omit marker');
  return out;
}

async function copyTree(from, to) {
  await fs.mkdir(to, { recursive: true });
  for (const entry of await fs.readdir(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) {
      if (path.relative(source, src) === path.join('skills') ) {
        await fs.mkdir(dest, { recursive: true });
        for (const skill of await fs.readdir(src, { withFileTypes: true })) {
          if (skill.isDirectory() && OMITTED_SKILLS.includes(skill.name)) continue;
          await copyEntry(path.join(src, skill.name), path.join(dest, skill.name), skill);
        }
      } else {
        await copyTree(src, dest);
      }
    } else {
      await copyEntry(src, dest, entry);
    }
  }
}

async function copyEntry(src, dest, entry) {
  if (entry.isDirectory()) return copyTree(src, dest);
  if (entry.name.endsWith('.md')) {
    await fs.writeFile(dest, forDirectory(await fs.readFile(src, 'utf8')));
  } else {
    await fs.copyFile(src, dest);
  }
}

async function main() {
  const i = process.argv.indexOf('--out');
  const out = i > 0 ? process.argv[i + 1] : undefined;
  if (!out) {
    console.error('usage: node scripts/build-directory-plugin.mjs --out <folder>');
    process.exit(1);
  }
  const target = path.resolve(out);
  await fs.mkdir(target, { recursive: true });
  for (const name of await fs.readdir(target)) {
    if (!KEPT.has(name)) await fs.rm(path.join(target, name), { recursive: true, force: true });
  }
  await copyTree(source, target);
  const omitted = OMITTED_SKILLS.length ? `${OMITTED_SKILLS.join(', ')} and ` : '';
  console.log(`Built the directory plugin into ${target} (left out: ${omitted}directory-omit regions).`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
