# claude-artifact-import Specification

## Purpose

TBD - created by archiving change add-claude-artifact-import. Update Purpose after archive.

## Requirements

### Requirement: Artifact Import

`import_feima_design_claude_artifact` SHALL take a Claude artifact saved in the workspace (`kind: "artifact"`, with its claude.ai URL), a Claude Design export ZIP (`kind: "export-zip"`), or a plain HTML file from Claude (`kind: "html"`), and SHALL write one kit design under `imports/<name>/`, registered with `metadata.source` recording the source kind, the URL when given, the import time and the content hash. The tool SHALL never fetch a claude.ai URL itself.

#### Scenario: HTML artifact imported
- **WHEN** the agent saves an HTML artifact and calls the tool with its path and URL
- **THEN** a design is registered under `imports/`, its `metadata.source.url` is the artifact URL, and check, preview and export work on it

#### Scenario: Inline images moved to files
- **WHEN** an imported HTML page holds `data:` images
- **THEN** each becomes a file under the design's `assets/` and the page refers to it by relative path

### Requirement: React Artifacts

A React artifact (`.jsx` or `.tsx`) SHALL be wrapped in a runnable HTML page that loads pinned React, ReactDOM, Babel standalone and the Tailwind CDN, and maps the commonly used libraries to pinned CDN builds. The design SHALL be registered as kind `html`, with the original component file kept beside it. Each import that can't be mapped SHALL be reported as an `import-partial` finding naming the module.

#### Scenario: Component with lucide icons
- **WHEN** a React artifact imports `useState` from `react` and icons from `lucide-react`
- **THEN** the wrapped page renders the component with working state and icons, with no findings

#### Scenario: shadcn import
- **WHEN** a React artifact imports from `@/components/ui/card`
- **THEN** the design is still imported, and an `import-partial` finding names `@/components/ui/card` and says how to replace it

### Requirement: Flatten

With `flatten: true`, the tool SHALL render the page once in the kit's browser and save the rendered document without scripts as the design, and SHALL say that interactivity was removed.

#### Scenario: Poster flattened
- **WHEN** a React poster artifact is imported with `flatten: true`
- **THEN** the design has no `<script>` elements and looks the same as the rendered component

### Requirement: Export ZIP

A Claude Design export ZIP SHALL be unpacked without writing outside the import folder, within size and file-count limits and skipping symlinks. The standalone page SHALL become the design, a print version SHALL be kept as a supporting file, and images and fonts SHALL be kept as assets. The ZIP route SHALL work in every host, including those without an Artifact tool.

#### Scenario: Unsafe path refused
- **WHEN** a ZIP entry is named `../../evil.html`
- **THEN** that entry is skipped and reported, and nothing is written outside the import folder

#### Scenario: ZIP in ChatGPT
- **WHEN** a person attaches a Claude Design export ZIP in ChatGPT and asks for a phone check
- **THEN** the ZIP is imported through the hosted server and the check runs on the imported design

### Requirement: Re-Import

Importing the same artifact URL, or a ZIP with the same content hash, again SHALL update the same design and report whether it changed.

#### Scenario: Unchanged artifact
- **WHEN** an artifact is imported twice without changes on claude.ai
- **THEN** the second import reports `unchanged` and keeps the design's comments and checks

### Requirement: Design System Offer

The reply SHALL suggest extracting a design system from the imported design, so later designs can match it.

#### Scenario: Suggestion after import
- **WHEN** an import succeeds and no design system is active
- **THEN** the reply suggests running the design system extraction on the imported page
