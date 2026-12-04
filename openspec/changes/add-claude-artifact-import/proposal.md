Roadmap area: Import and export (also Artifact management)

## Why

People make a lot of pages in Claude chat: a landing page, a dashboard, a pitch one-pager, a React prototype. These are Claude artifacts. Today the kit can't take one in. The agent can save the HTML and register it, but the design forgets where it came from, React artifacts don't work at all, and nothing helps with what usually breaks (uploads, blocked hosts, `@/components/ui` imports).

Claude Design exports have the same gap. Its Export menu offers an HTML ZIP with a standalone page and a print version, plus PDF and PPTX (third-party write-ups, 14 Nov 2026; to confirm in task 1.1). The ZIP is a plain file, so unlike a canvas it can be brought into the kit from **any** host: ChatGPT, Copilot or Codex as well as Claude. That makes it the one route that helps someone who started in Claude carry on elsewhere.

The kit already imports Claude Design **canvases** (add-claude-design-import, Claude only, still awaiting its probe) and restores the kit's **own** designs from Claude artifacts (add-artifact-sync). This change covers the rest: Claude artifacts the kit didn't make, and Claude Design's export ZIP. It is independent of the artifact library work ("Bring Claude work into the kit, and let customers pick storage", 4 Dec 2026), which can later file imported designs into a library.

## What Changes

- **New MCP tool `import_feima_design_claude_artifact`.** Takes one of:
  - `{ kind: "artifact", path, url }`: a Claude artifact the agent read with its own Artifact tool and saved locally (HTML, or a React `.jsx`/`.tsx` file), with its claude.ai link;
  - `{ kind: "export-zip", path }`: a Claude Design HTML export ZIP in the workspace (attached, uploaded or downloaded), in any host;
  - `{ kind: "html", path }`: a plain HTML file the person says came from Claude, with no link.
  Writes one kit design under `imports/<name>/`, registers it with `metadata.source = { kind: "claude-artifact" | "claude-design-export", url?, importedAt, sha256 }`, and returns findings for anything that didn't come across.
- **HTML artifacts:** kept as they are. Remote references are checked against what the kit can render; inline `data:` images are moved into `assets/` files; the page's title and `lang` are kept.
- **React artifacts:** wrapped in a small runnable page: React and ReactDOM through an import map to pinned jsDelivr builds (as the kit already does for three.js), JSX compiled in the page by Babel standalone from unpkg, the Tailwind CDN for class names, and pinned mappings for the libraries Claude's React artifacts commonly import (`lucide-react`, `recharts`, `lodash`, `d3`, `three`). An import the kit can't map (for example `@/components/ui/*` from shadcn) is reported as `import-partial` with its name, and the agent is told how to replace it with plain markup. The design is registered as kind `html`, so check, preview, export and steering work unchanged. The original `.jsx` is kept beside it.
- **Flatten option:** `flatten: true` renders the page once in the kit's browser and saves the rendered HTML as the design, without scripts. Right for posters, one-pagers and anything meant to be printed; reported as losing interactivity.
- **Export ZIP:** unpacked safely (no paths outside the folder, size and file-count limits). The standalone page becomes the design; the print version, when present, is kept as a supporting file and noted in the reply; images and fonts in the ZIP become `assets/`.
- **Re-import:** importing the same artifact URL or ZIP again updates the same design and says whether it changed (by content hash).
- **Design system offer:** the reply suggests extracting a design system from the imported page (the existing extraction, run on the local file), so the next designs match it.
- **Skills:** a short block in the overview skill and the routing region: when the person shares a claude.ai artifact link or a Claude Design export, read or locate it, import it, then continue with whatever they asked (check, resize, export, restyle). Claude-only text says how to read an artifact with the Artifact tool; other hosts get the ZIP route.

Not in this change: Claude Design canvases (add-claude-design-import), the kit's own synced artifacts (add-artifact-sync), artifacts owned by someone else (the Artifact tool returns only a summary for those), writing back into the artifact, and filing imports into a library.

## Capabilities

### New Capabilities
- `claude-artifact-import`: importing Claude artifacts and Claude Design export ZIPs as kit designs.

### Modified Capabilities
None.

## Impact

- `packages/core`: `import/claudeArtifact.ts` (HTML intake, React wrapper, ZIP unpack, flatten via the existing browser), registration with source metadata, unit tests and fixtures.
- `packages/mcp-server`: the tool, its annotations and title; hosted gateway: available, with files arriving through `write_feima_design_file` or the upload page, and `flatten` run in the gateway's browser. VS Code: exposed for the ZIP and HTML routes (it has no Artifact tool).
- Content: overview skill routing line, Claude-only artifact-reading text, the import section of the docs, tools reference, CHANGELOG, roadmap.
- Risk: Claude's artifact runtime and Claude Design's export layout belong to Anthropic and can change. Imports report what they couldn't convert instead of failing, and the fixtures record the formats seen.
- Network: React wrappers load React, Babel and Tailwind from CDNs at render time, as three.js designs do today; `flatten` gives a script-free page for offline use.
