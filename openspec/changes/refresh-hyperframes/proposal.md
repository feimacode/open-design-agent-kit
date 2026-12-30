Roadmap area: Professional workflows

## Why

The kit's motion recipe follows HyperFrames markup (`data-start`, `data-duration`) from the copy vendored with upstream open-design v0.24.1. HyperFrames (Apache 2.0, by HeyGen) has moved on: the npm package is at 0.10.70 (25 December 2026), with a linter, a player, shader transitions and project files. OpenMotion builds on those packages (0.9.7) and imports HyperFrames project ZIPs, and HeyGen lists a HyperFrames connector in Claude's directory. Films made in the kit should open in those tools, and theirs in the kit.

From the motion gap study (25 December 2026), recommendation 5. Replaces the Later item "Refresh the vendored HyperFrames template to upstream".

## What Changes

- **Recipe refresh.** Update `od-video-video-hyperframes` and its example to the current HyperFrames markup and authoring rules, pinned to a named HyperFrames release and recorded in NOTICE.
- **Shader transitions.** Add HyperFrames' shader transitions as an option between frames, captured on the virtual clock. Falls back to a cross-fade where WebGL is missing, with a warning.
- **HyperFrames lint in preflight**, if the licence and installed size allow (task 1.1 decides): its findings join the motion audit as `hyperframes-<rule>` warnings. If it doesn't fit, the kit keeps its own checks and records why.
- **Import a HyperFrames project ZIP** through `import_feima_design_file` (`.zip` with a HyperFrames composition): the composition becomes a kit motion design with assets copied, timing kept and the origin recorded. Unsupported parts are listed, never dropped silently.
- **Export a HyperFrames project ZIP** (`format: "hyperframes"`): the page, assets and a project file that HyperFrames tools open, plus MOTION.md when it exists.

Not in this change: running HyperFrames' studio server, its renderer in place of the kit's, HeyGen avatars.

## Capabilities

### New Capabilities
- `hyperframes-interop`: current HyperFrames markup, shader transitions, optional lint, and project ZIP import and export.

### Modified Capabilities
- None.

## Impact

- Content: the HyperFrames recipe and example, NOTICE.
- Core: shader transition runtime hook in capture, `import/hyperframes.ts`, `export/hyperframesZip.ts`, motion audit merge.
- Dependencies: possibly `@hyperframes/lint` and `@hyperframes/shader-transitions` (decided in task 1.1).
- MCP server, gateway, CLI, VS Code; docs, CHANGELOG, ROADMAP.
