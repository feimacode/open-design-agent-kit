#!/usr/bin/env bash
# Builds and smoke-tests the app bundles a GitHub release carries, then writes a
# .sha256 beside each: the Claude Desktop extension (.mcpb), the ChatGPT desktop
# plugin (.zip), its hosted variant for the ChatGPT plugin directory
# (-hosted.zip), the skills-only plugin people upload on ChatGPT on the web
# (feima-design-chatgpt-web-*.zip) and the VS Code extension (.vsix). Used by release.yml (stable,
# -rc) and dev-publish.yml (the rolling dev-build pre-release), so both ship
# bundles built and checked the same way.
#
#   scripts/build-app-bundles.sh <version> <out dir> <content .tgz> [label]
#
# <version> must already be stamped into the packages (bump-version.mjs); the
# smoke tests check the bundles report it. [label] goes in the file names and
# defaults to <version>; dev builds pass "dev" so the names never change.
# Run from the repository root after `npm ci`.
set -euo pipefail

VERSION="$1"
OUT="$(mkdir -p "$2" && cd "$2" && pwd)"
CONTENT="$(cd "$(dirname "$3")" && pwd)/$(basename "$3")"
LABEL="${4:-$VERSION}"

MCPB="open-design-${LABEL}.mcpb"
CHATGPT="open-design-chatgpt-plugin-${LABEL}.zip"
CHATGPT_HOSTED="open-design-chatgpt-plugin-${LABEL}-hosted.zip"
# The hosted gateway the hosted zip names; HOSTED_MCP_URL overrides it. Dev
# builds name the dev gateway (design-dev, which follows the dev branch) so a
# dev zip tests the dev server's tools; releases name the production gateway,
# the one directory submissions must use.
if [ "$LABEL" = "dev" ]; then DEFAULT_HOSTED_URL="https://design-dev.feimacode.com/mcp"; else DEFAULT_HOSTED_URL="https://open-design.feimacode.com/mcp"; fi
HOSTED_URL="${HOSTED_MCP_URL:-$DEFAULT_HOSTED_URL}"
VSIX="open-design-agent-kit-${LABEL}.vsix"
CHATGPT_WEB="feima-design-chatgpt-web-${LABEL}.zip"

# --- Claude Desktop extension (openspec add-desktop-extension-bundle) ---
# Built from this run's own content tarball and the pinned @anthropic-ai/mcpb
# devDependency; nothing is fetched with npx. mcpb info prints the file, size
# and signature status; test-mcpb.mjs checks the manifest's name and version,
# the size limit, then starts the unzipped bundle outside the checkout and
# completes an MCP handshake.
npm run build --workspace=packages/desktop-extension -- --content "$CONTENT" --out "$OUT/$MCPB"
node_modules/.bin/mcpb info "$OUT/$MCPB"
node scripts/test-mcpb.mjs "$OUT/$MCPB" --version "$VERSION"

# --- ChatGPT desktop plugin (openspec add-chatgpt-desktop-plugin) ---
# Same bundled server and content as the .mcpb, plus .agents/skills/. The test
# unzips outside the checkout, checks plugin.json and skills/, starts the server
# the way mcp.json says and completes an MCP handshake.
npm run build --workspace=packages/chatgpt-plugin -- --content "$CONTENT" --out "$OUT/$CHATGPT"
node scripts/test-chatgpt-plugin.mjs "$OUT/$CHATGPT" --version "$VERSION"
# ChatGPT desktop runs plugins through the Codex it bundles and shows no error
# when it finds no server (openspec add-chatgpt-install-check). Install the zip
# and the marketplace plugin with each Codex in
# packages/chatgpt-plugin/codex-versions.json and check `codex mcp list` finds
# the server.
node scripts/test-codex-plugins.mjs "$OUT/$CHATGPT"

# --- ChatGPT plugin directory zip (openspec deploy-hosted-gateway) ---
# The listing allows only a hosted (remote) MCP server from publishers that
# aren't verified partners, so the zip submitted to the directory names the
# hosted gateway and carries no server/. Built here so every build has one
# ready to upload; the local zip above stays the one people install.
npm run build --workspace=packages/chatgpt-plugin -- --hosted "$HOSTED_URL" --out "$OUT/$CHATGPT_HOSTED"
node scripts/test-chatgpt-plugin.mjs "$OUT/$CHATGPT_HOSTED" --version "$VERSION" --hosted "$HOSTED_URL"

# --- ChatGPT web plugin (openspec add-chatgpt-serverless-plugin) ---
# Skills only (no server, no app), so ChatGPT on the web accepts it as an
# upload; ChatGPT copies its small Python scripts into its own sandbox. The
# build fails on a server file, a script over the copy budget or a network
# call; the check below confirms the zip's layout.
node scripts/build-chatgpt-serverless-plugin.mjs --out "$OUT/chatgpt-web" --zip "$OUT/$CHATGPT_WEB" --version "$VERSION"
rm -rf "$OUT/chatgpt-web"
unzip -l "$OUT/$CHATGPT_WEB" | grep -E " \.codex-plugin/plugin\.json$" >/dev/null && unzip -l "$OUT/$CHATGPT_WEB" | grep -E " skills/feima-design/SKILL\.md$" >/dev/null || {
  echo "❌ $CHATGPT_WEB is missing .codex-plugin/plugin.json or skills/feima-design/SKILL.md"
  exit 1
}
if unzip -l "$OUT/$CHATGPT_WEB" | grep -E "(mcp|\.app)\.json$" >/dev/null; then
  echo "❌ $CHATGPT_WEB declares a server: ChatGPT would mark it Desktop only"
  exit 1
fi
echo "✅ ChatGPT web plugin validated"

# --- VS Code extension ---
# vsce runs this package's own "vscode:prepublish" script first (the esbuild
# production bundle), then zips packages/vscode per .vscodeignore.
#
# --no-dependencies is required, not optional: packages/vscode has no
# node_modules of its own (npm workspaces hoists everything to the repo root),
# so without it vsce's production-dependency walk resolves the core package
# through the root node_modules/@feimacode/ symlinks and sweeps in every other
# workspace package too (a 16MB+ VSIX full of unrelated monorepo content).
# Safe because esbuild already bundles every runtime dependency into
# dist/extension.js with only `vscode` left external.
(cd packages/vscode && npx --yes @vscode/vsce package --no-dependencies --out "$OUT/$VSIX")
unzip -l "$OUT/$VSIX" | grep -E "extension.vsixmanifest|extension/package.json" >/dev/null || {
  echo "❌ $VSIX is missing required files"
  exit 1
}
echo "✅ VSIX structure validated"

cd "$OUT"
for f in "$MCPB" "$CHATGPT" "$CHATGPT_HOSTED" "$CHATGPT_WEB" "$VSIX"; do
  sha256sum "$f" > "$f.sha256"
  echo "$(cat "$f.sha256")"
done
