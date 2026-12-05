#!/usr/bin/env node
// Generates a chatPromptFile (VS Code / Copilot slash command) for each
// curated skill/design-template (see packages/content/scripts/curatedEntries.mjs
// for the shared detection logic), so the ~20-ish most-curated entries are
// reachable with zero ambiguity (the model doesn't have to guess a skillId
// from natural language) without flooding the `/` autocomplete with all
// ~280 vendored entries. Run after copy-content-assets.mjs, as part of
// `npm run sync-content`. Idempotent: clears and rewrites prompts/featured/
// and the generated slice of package.json's contributes.chatPromptFiles on
// every run.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectCuratedEntries } from '../../content/scripts/curatedEntries.mjs';
import { loadLocalPrompts, promptIsForHost, renderPromptBody } from '../../content/scripts/localPrompts.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const assetsRoot = path.join(repoRoot, 'assets', 'open-design');
const featuredPromptsDir = path.join(repoRoot, 'prompts', 'featured');
const GENERATED_PREFIX = './prompts/featured/';
// Hand-written, host-agnostic prompts from packages/content/local/prompts/
// (e.g. feima-design-social-post), rendered as VS Code prompt files.
const localPromptsDir = path.join(repoRoot, 'prompts', 'local');
const LOCAL_PREFIX = './prompts/local/';

function localPromptFileContent(prompt) {
  const placeholder = prompt.placeholder.replace(/"/g, '\\"');
  return `---
name: "${prompt.name}"
description: ${prompt.description}
mode: agent
---

${renderPromptBody(prompt, `\${input:brief:${placeholder}}`, 'vscode')}
`;
}

function promptFileContent(entry) {
  const placeholder = entry.examplePrompt
    ? entry.examplePrompt.replace(/"/g, '\\"')
    : `What do you want to build with ${entry.displayName}?`;
  // Hyphens, not colons: VS Code's chat input treats a colon in a prompt
  // name as a subcommand separator and renders/inserts it as a literal
  // space (`od:video:x` -> `/od video x`). A hyphenated form displays as
  // written and matches Claude Code's own naming.
  const invocationName = entry.publicId.replace(/:/g, '-');
  return `---
name: "${invocationName}"
description: ${entry.displayName} (Feima Design)
mode: agent
---

Use the Feima Design skill \`${entry.publicId}\` (${entry.displayName}).

Brief: \${input:brief:${placeholder}}

Call \`prepare_feima_design_brief\` with skillId "${entry.publicId}" and this brief (call \`list_feima_design_design_systems\` first only if the user names a brand or visual direction). Author the files yourself with your own file-editing tools per the returned instructions, then call \`register_feima_design_artifact\`.
`;
}

async function main() {
  const entries = await collectCuratedEntries(assetsRoot);

  await fs.rm(featuredPromptsDir, { recursive: true, force: true });
  await fs.mkdir(featuredPromptsDir, { recursive: true });
  for (const entry of entries) {
    await fs.writeFile(path.join(featuredPromptsDir, `${entry.id}.prompt.md`), promptFileContent(entry));
  }

  // Prompts for other hosts only (e.g. the browser preview) are left out.
  const localPrompts = (await loadLocalPrompts(assetsRoot)).filter((p) => promptIsForHost(p, 'vscode'));
  await fs.rm(localPromptsDir, { recursive: true, force: true });
  await fs.mkdir(localPromptsDir, { recursive: true });
  for (const prompt of localPrompts) {
    await fs.writeFile(path.join(localPromptsDir, `${prompt.name}.prompt.md`), localPromptFileContent(prompt));
  }

  const pkgPath = path.join(repoRoot, 'package.json');
  const pkg = JSON.parse(await fs.readFile(pkgPath, 'utf8'));
  const handAuthored = (pkg.contributes.chatPromptFiles || []).filter(
    (e) => !e.path.startsWith(GENERATED_PREFIX) && !e.path.startsWith(LOCAL_PREFIX),
  );
  const local = localPrompts.map((prompt) => ({ path: `${LOCAL_PREFIX}${prompt.name}.prompt.md` }));
  const generated = entries.map((entry) => ({ path: `${GENERATED_PREFIX}${entry.id}.prompt.md` }));
  pkg.contributes.chatPromptFiles = [...handAuthored, ...local, ...generated];
  await fs.writeFile(pkgPath, JSON.stringify(pkg, null, 2) + '\n');

  console.log(`Generated ${entries.length} featured and ${localPrompts.length} local prompt files, updated package.json contributes.chatPromptFiles.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
