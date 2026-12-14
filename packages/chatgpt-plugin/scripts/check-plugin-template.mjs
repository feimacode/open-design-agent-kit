#!/usr/bin/env node
// Lint for the ChatGPT plugin templates (openspec add-chatgpt-desktop-plugin):
// both parse, the manifest keeps the fields OpenAI's portable format and our
// release rely on, the stdio entry starts the bundled server with the ChatGPT
// launcher value, and every path the manifest names exists or is built.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(root, '..', '..');
const problems = [];
const read = (name) => {
  try {
    return JSON.parse(readFileSync(path.join(root, name), 'utf8'));
  } catch (err) {
    problems.push(`${name}: ${err.message}`);
    return {};
  }
};

const plugin = read('plugin.template.json');
if (plugin.name !== 'feima-design') problems.push('plugin.template.json: name must be feima-design');
if (plugin.version !== '${VERSION}') problems.push('plugin.template.json: version must be the "${VERSION}" placeholder');
for (const field of ['description', 'author', 'homepage', 'license']) if (!plugin[field]) problems.push(`plugin.template.json: missing ${field}`);
const openai = plugin.extensions?.['com.openai'];
if (!openai?.interface?.displayName) problems.push('plugin.template.json: missing extensions.com.openai.interface.displayName');
// The submission portal's listing limits (developers.openai.com/plugins/deploy/submission).
const ui = openai?.interface ?? {};
for (const field of ['privacyPolicyURL', 'termsOfServiceURL']) {
  const m = /^https:\/\/github\.com\/feimacode\/open-design-agent-kit\/blob\/main\/(.+)$/.exec(ui[field] ?? '');
  if (m && !existsSync(path.join(repoRoot, m[1]))) problems.push(`plugin.template.json: interface.${field} points at ${m[1]}, which doesn't exist`);
}
for (const [field, max] of [['displayName', 30], ['shortDescription', 30], ['longDescription', 4000]]) {
  if (typeof ui[field] !== 'string' || !ui[field] || ui[field].length > max) problems.push(`plugin.template.json: interface.${field} must be 1-${max} characters`);
}
for (const field of ['developerName', 'category', 'websiteURL', 'supportURL', 'privacyPolicyURL', 'termsOfServiceURL', 'logo', 'composerIcon']) if (!ui[field]) problems.push(`plugin.template.json: missing interface.${field}`);
if (openai?.onboardingSkill !== './skills/feima-design/SKILL.md') problems.push('plugin.template.json: onboardingSkill must be ./skills/feima-design/SKILL.md');
if (!existsSync(path.join(repoRoot, '.agents', 'skills', 'feima-design', 'SKILL.md'))) problems.push('.agents/skills/feima-design/SKILL.md is missing (run npm run sync-content)');

const mcp = read('mcp.template.json');
const server = mcp.mcpServers?.['feima-design'];
if (!server) problems.push('mcp.template.json: no feima-design server');
else {
  if (server.type !== 'stdio' || server.command !== 'node') problems.push('mcp.template.json: feima-design must be a stdio server run with node');
  if (server.args?.[0] !== '${PLUGIN_ROOT}/server/out/index.js') problems.push('mcp.template.json: args must start the bundled server at ${PLUGIN_ROOT}/server/out/index.js');
  if (server.env?.OPEN_DESIGN_LAUNCHER !== 'chatgpt-plugin') problems.push('mcp.template.json: env.OPEN_DESIGN_LAUNCHER must be chatgpt-plugin');
}

// codex-versions.json: the Codex versions the release gate starts the plugin in (openspec add-chatgpt-install-check).
const codex = read('codex-versions.json');
if (!Array.isArray(codex.versions) || codex.versions.length === 0 || !codex.versions.every((v) => /^\d+\.\d+\.\d+$/.test(v))) problems.push('codex-versions.json: versions must be a non-empty list of x.y.z');
else if (!codex.versions.includes('0.146.0')) problems.push('codex-versions.json: keep 0.146.0 (ChatGPT desktop 26.727 on Windows) until a newer ChatGPT build is confirmed');

// review.json: OpenAI's review metadata for the hosted (directory) zip: 5 positive and 3 negative test cases, release notes.
const review = read('review.json');
const cases = review.review?.test_cases ?? {};
if ((cases.positive ?? []).length < 5) problems.push('review.json: needs at least 5 positive test cases');
if ((cases.negative ?? []).length < 3) problems.push('review.json: needs at least 3 negative test cases');
for (const [i, c] of (cases.positive ?? []).entries()) for (const field of ['description', 'prompt', 'tools_triggered', 'expected_behavior']) if (!c[field]) problems.push(`review.json: positive[${i}] missing ${field}`);
for (const [i, c] of (cases.negative ?? []).entries()) for (const field of ['description', 'prompt']) if (!c[field]) problems.push(`review.json: negative[${i}] missing ${field}`);
if (typeof review.review?.commerce !== 'boolean') problems.push('review.json: review.commerce must be true or false');
if (!review.publication?.release_notes) problems.push('review.json: missing publication.release_notes');

if (problems.length) {
  for (const p of problems) console.error(`check-plugin-template: ${p}`);
  process.exit(1);
}
console.log('ChatGPT plugin templates OK.');
