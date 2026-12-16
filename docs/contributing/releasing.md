# Releasing

One version number covers the VS Code extension, the three npm packages (`content`, `mcp-server`, `cli`), the Claude Desktop extension (`.mcpb`), the ChatGPT desktop plugin (`.zip`) and the hosted gateway image. Releasing is split into **build** (automatic, on a tag) and **publish** (manual, confirmed), so a tag push alone never reaches a registry.

## Branches and channels

Two branches, two channels. Work never reaches users before a release promotes it.

| | `dev` (preview, `next`) | `main` (stable) |
|---|---|---|
| Gets changes from | Pull requests from feature, fix and `claude/*` branches, with **CI** green | `dev` at a release, or a `hotfix/*` branch |
| npm | A nightly build publishes `X.Y.Z-dev.N` under `next` when `dev` changed, or on demand (**Dev publish** workflow) | A release publishes `X.Y.Z` under `latest` |
| Gateway image | `:dev`, pulled by the dev host `design-dev.feimacode.com` on a timer | `:X.Y.Z` and `latest`, deployed to prod by hand |
| Plugins | [feimacode/feima-design-next](https://github.com/feimacode/feima-design-next), rewritten by each dev build: `feima-design-next` and `feima-design-next-hosted` (the serverless plugin, with the dev host's read-only catalogue) | This repository's marketplace, the Claude directory and awesome-copilot |
| App bundles (`.mcpb`, ChatGPT zip, `.vsix`) | The rolling [`dev-build`](https://github.com/feimacode/open-design-agent-kit/releases/tag/dev-build) pre-release, replaced by each dev build | A GitHub Release `vX.Y.Z` per release |

- `main` stays the default branch, because Claude's and Copilot's marketplaces and the Claude directory read the default branch. Open pull requests against `dev`.
- **CI** (`ci.yml`) runs typecheck, lint and the fast unit tests on every pull request, and its `pr-source` check fails a pull request into `main` that doesn't come from `dev` or `hotfix/*`. Make `pr-source` and `checks` required in the `main` ruleset.
- **Dev publish** (`dev-publish.yml`) runs every night at 16:00 UTC (3 AM in Sydney in summer), and only when `dev` has commits since the last build. To get a build now, use **Run workflow**, which always builds `dev`'s head. GitHub runs a schedule from the default branch's copy of the workflow (`main`), which only lags until a release, so that copy just checks whether `dev` moved and then starts the workflow on `dev`: changes to `dev-publish.yml` on `dev` apply from the next night. It runs the full suite first. A dev build's version is the packages' version plus `-dev.<run number>`; once that version is on npm (right after a release), it moves to the next minor, so `next` always sorts above `latest`. It needs the `NPM_TOKEN` secret (already used by **Publish npm Packages**) and `NEXT_REPO_TOKEN`, a fine-grained token with contents write on `feimacode/feima-design-next` and `feimacode/feima-design-plugin` only.
- Packages in this repository always point at prod: the hosted plugin's URL and the plugin pin never change per branch. `scripts/next-channel.mjs` writes the dev host and the dev version into the copies in feima-design-next.
- **Directory plugin sync** (`directory-plugin.yml`) builds the directory copy of `packages/claude-plugin-serverless`, the serverless plugin (skills and scripts run in Claude's sandbox; its only connector is the gateway's read-only `/catalogue/mcp`), with `scripts/build-directory-plugin.mjs` (no `<!-- directory-omit -->` regions, because the directory's scan refuses skills that run code fetched at run time) into the public repo [feimacode/feima-design-plugin](https://github.com/feimacode/feima-design-plugin) whenever it changes on `main`, or by hand. The Claude directory listing points at that repo because it refuses a repository archive over 10,000 files and folders, and this one is larger. It reuses `NEXT_REPO_TOKEN`, so that token must also have contents write on feimacode/feima-design-plugin.
- A hotfix merged into `main` is merged back into `dev` the same day, or the next release reverts it.
- Merge `dev` into `main` with a merge commit, never a squash, so the branches keep one history.

## Releasing from dev

A release is cut on `dev` and promoted:

1. On a branch off `dev`: bump (below), add the `CHANGELOG.md` section, open the pull request into `dev` and merge it.
2. Run **Release** on `dev` with the `version` input, then **Publish npm Packages** and **Publish to Marketplace** as below.
3. Pin the plugin to the new version (step 4) in a pull request into `dev`.
4. Open the pull request from `dev` into `main` and merge it. The marketplace, the directory and the plugin pin now match the published server.
5. Build and deploy the gateway image (step 5).

## 1. Bump and tag

```bash
node scripts/bump-version.mjs 0.2.0     # or 0.2.0-rc.1; --dry-run to preview
git push origin <branch> --follow-tags
```

`bump-version.mjs` sets the version in `packages/vscode`, `packages/content`, `packages/mcp-server` (including its MCP registry `server.json`) and `packages/cli`, then commits and tags `v0.2.0` locally. It never pushes. Optionally add a `## [0.2.0]` section to `CHANGELOG.md`; the release notes use it when present.

Where tags can't be pushed (a cloud session, for example), delete the local tag, merge the bump to `dev`, and run the **Release** workflow by hand on `dev` with the `version` input instead. It creates the tag and the release on that branch's head.

## 2. Release workflow (automatic)

Pushing a `vX.Y.Z` (or `-rc.N`, `-alpha.N` / `-beta.N`) tag runs [`.github/workflows/release.yml`](../../.github/workflows/release.yml):

1. Checks that the tag matches every package's version.
2. Runs `typecheck`, `lint` (every drift check and the docs check) and `test:unit`.
3. Pins the npm packages' dependency on `content` to this version (in the CI checkout only).
4. Builds the packages and runs `scripts/test-npm-publish.mjs`: a real publish to a throwaway local registry, then `npx` resolution, an MCP handshake and `init`.
5. Packs the npm tarballs. Steps 6 to 8 run `scripts/build-app-bundles.sh`, which **Dev publish** shares.
6. Builds the Claude Desktop extension `open-design-X.Y.Z.mcpb` (`packages/desktop-extension`): the server with its MCP SDK inlined, plus the content from this run's own tarball, validated and packed with the pinned `@anthropic-ai/mcpb` devDependency. `scripts/test-mcpb.mjs` then checks its manifest and size (40 MB at most), unzips it outside the checkout and completes an MCP handshake with plain Node.
7. Builds the ChatGPT desktop plugin `open-design-chatgpt-plugin-X.Y.Z.zip` (`packages/chatgpt-plugin`) from the same server and content plus the Codex skills, and `scripts/test-chatgpt-plugin.mjs` unzips it, checks `plugin.json` and the skills and completes an MCP handshake. `install chatgpt` downloads it from the release by version.
8. Packages the `.vsix` (with `--no-dependencies`; esbuild already bundles everything) and checks its structure.
9. Generates SHA-256 checksums and creates a GitHub Release with all artifacts attached. The `.mcpb` and the ChatGPT zip need no publish step: attaching them is the distribution.

The extension doesn't update itself, so when a release changes the server, start its `CHANGELOG.md` section with:

```markdown
**Claude Desktop extension:** install `open-design-X.Y.Z.mcpb` from this release to update it.
```

## 3. Publish (manual)

Both workflows publish the artifacts already built for the GitHub Release, and both require typing `PUBLISH` to confirm:

- **Publish npm Packages** (`publish-npm.yml`): publishes `content`, then `mcp-server`, then `cli`. A follow-up job then publishes `packages/mcp-server/server.json` to the [MCP registry](https://registry.modelcontextprotocol.io) as `io.github.feimacode/open-design` (GitHub OIDC, no secret), which feeds the GitHub MCP Registry and VS Code's `@mcp` gallery. If only that job fails, re-run it. The registry checks `mcpName` in the published npm package, so it can't list a version before it's on npm.
- **Publish to Marketplace** (`publish-marketplace.yml`): verifies the `.vsix` checksum and runs `vsce publish` with the `VSCE_PAT` secret.

## 4. Update the Claude Code plugin's MCP pin (manual, after npm publish)

The Claude Code plugin the marketplace installs (`packages/claude-plugin-local`) does not follow the release version automatically. It pins the MCP server to an exact version in its own `package.json` and `package-lock.json`, which Claude Code installs with `npm ci` when the plugin is installed. `.mcp.json` then starts `scripts/open-design-mcp.mjs`, which runs the server from the plugin's `node_modules`. Claude Desktop doesn't install plugin dependencies, so there the launcher runs `npx` with the same pinned version instead.

Once the new `mcp-server` version is on npm:

```bash
# set "@feimacode/open-design-agent-kit-mcp" to the new exact version (e.g. "0.2.0") in packages/claude-plugin-local/package.json, then:
npm run update-lock --workspace=@feimacode/open-design-agent-kit-claude-plugin
npm install                                   # refresh the root lockfile
git commit -am "chore(claude-plugin): pin MCP server 0.2.0"
```

`update-lock` resolves the plugin's standalone lockfile against the npm registry, so it only works after the version is published. The plugin's `lint` (`update-plugin-lock.mjs --check`) fails if the pin, the lockfile and `.mcp.json` disagree. It does not catch a pin that is still on the previous release, so don't skip this step. `packages/claude-plugin`, the marketplace's hosted plugin, uses the hosted server and has no pin; so does the directory's serverless plugin.

## 5. Update the hosted gateway (manual)

The hosted gateway behind the directory listings runs a container image, not the npm packages. After a release that should reach it, run the **Gateway image** workflow (`remote-image.yml`) with **push** ticked: it builds `deploy/Dockerfile`, smoke-tests it, and pushes `ghcr.io/feimacode/open-design-gateway:<version>` (plus `latest` for a stable version). Then redeploy it as described in [deploy/README.md](../../deploy/README.md).

The directory-listing ChatGPT zip (`build-chatgpt-plugin.ts --hosted <url>`) only changes when its metadata does; it isn't part of each release.

## Test before the stable release

The `next` channel is the everyday test bed: every change on `dev` reaches npm `next`, the dev host, feima-design-next and the `dev-build` pre-release with the next nightly build, or sooner if you run **Dev publish** by hand. Test there, then release.

### Dev builds on GitHub

Each dev build replaces the assets of one GitHub pre-release, tag [`dev-build`](https://github.com/feimacode/open-design-agent-kit/releases/tag/dev-build), and moves the tag to the commit it built. Its notes name the version, the commit, a compare link to the previous dev build and the install lines. Only the newest dev build is there; npm keeps every dev version.

- Assets: `open-design-dev.mcpb`, `open-design-chatgpt-plugin-dev.zip` and `open-design-agent-kit-dev.vsix`, each with a `.sha256`. The names never change, so a link to one always gets the newest build.
- It's never marked latest, and editing it sends no notifications, so this repository's "latest release" and watchers only see real releases. `dev-build` isn't a `v*` tag, so the release-tags ruleset doesn't cover it and the workflow can move it.
- `install chatgpt` in a dev CLI (`X.Y.Z-dev.N`) downloads the ChatGPT zip from `dev-build`, which can be newer than that CLI.

Testers:

- ChatGPT or Codex desktop: `npx @feimacode/open-design-agent-kit@next install chatgpt`, or download the zip and add `--from <file.zip>`.
- Claude Desktop: download `open-design-dev.mcpb` and open it.
- VS Code: download `open-design-agent-kit-dev.vsix`, then **Install from VSIX**.
- Claude Code, claude.ai and Copilot CLI: the feima-design-next marketplace.

### Release candidates

A release that changes how people install or update (a new artifact format, a rename, Desktop or ChatGPT packaging) can still get a release candidate first, to check the exact files that ship under a release version:

1. `node scripts/bump-version.mjs 0.6.0-rc.1` on `dev`, then **Release**. It creates a GitHub **pre-release**, which the docs' "latest release" links skip. Or run **Release** with `dry_run` to build and check every artifact without releasing.
2. Run **Publish npm Packages** with `0.6.0-rc.1` (it goes to `next`; the MCP registry job is skipped). Skip **Publish to Marketplace**: it only takes stable versions.
3. Test the `.mcpb` from the pre-release in Claude Desktop, and `npx @feimacode/open-design-agent-kit@0.6.0-rc.1 install chatgpt` (or `--from` the zip) in ChatGPT desktop.
4. Fix and repeat with `-rc.2` as needed, then release `0.6.0`: it goes to `latest` and the MCP registry, and `next` moves to it until the next dev build.

npm keeps every published version, so a dev build or a release candidate stays downloadable by its exact version. It's public, just never picked by default.

## Checklist before tagging

- [ ] `npm run lint` and `npm run test:unit` pass locally.
- [ ] If content changed: `npm run sync-content` was run and the output committed.
- [ ] **Docs:** new or changed tools, settings, commands, flags and behavior are reflected in `docs/`. The docs check catches missing names, not wrong descriptions.
- [ ] Any new ported code is recorded in `packages/core/src/vendored/SOURCE.md`.
