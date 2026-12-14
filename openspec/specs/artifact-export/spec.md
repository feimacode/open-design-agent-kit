# artifact-export Specification

## Purpose
Turn a registered Open Design artifact into files ready to upload or share (PNG/JPEG images, deck PPTX/PDF, page PDF, a self-contained standalone HTML file, a deploy-ready site folder, and daemon-free HyperFrames MP4 renders). The same export runs in the VS Code tool, the MCP tool and the CLI, uses an already-installed Chromium-family browser, and writes next to the artifact under `exports/`.

## Requirements

### Requirement: Raster Export of Registered Artifacts
The system SHALL provide an `export_open_design_artifact` tool, in both the VS Code language-model tool surface and the MCP server, that renders a registered HTML artifact's entry file in a headless Chromium-family browser and writes it as PNG (default) or JPEG. The tool SHALL NOT write or modify the artifact's own source files.

#### Scenario: Export a single-image artifact
- **WHEN** `export_open_design_artifact` is invoked with the `entryPath` of a registered HTML artifact and no other arguments
- **THEN** exactly one PNG SHALL be written under `<artifact-dir>/exports/`, and the result SHALL list its workspace-relative path, pixel width and height, and the size source used

#### Scenario: Unregistered or missing entry
- **WHEN** the tool is invoked with an `entryPath` that doesn't exist or has no manifest sidecar
- **THEN** it SHALL return a clear "not found / not registered" result without launching a browser

#### Scenario: JPEG output
- **WHEN** the tool is invoked with `format: "jpeg"` and a `quality` between 1 and 100
- **THEN** the output file SHALL be a JPEG with the `.jpg` extension, encoded at that quality

### Requirement: Export Size Resolution
The system SHALL determine the capture size in this order: (1) explicit `width` and `height`; (2) the canvas format named by `preset`, or else by the manifest's `metadata.format`; (3) the first `W×H` pair parsed from the `aspect_hint` of the catalog entry named by the manifest's `sourceSkillId`; (4) when `selector` is given, each matched element's bounding box; (5) 1080×1080. For a **fluid** design (see the fluid-canvas capability), steps (1) and (2) SHALL also resize the card to that size in the rendered page before capture, instead of assuming the card already has it. A screen `preset` SHALL also default `selector` to `[data-od-card]` and `maxBytes` to the format's budget. A print preset, or a print default shape (the recorded format) when no `format` is given, SHALL select the print PDF path. Explicit arguments SHALL override anything a preset supplies. A `scale` argument (1–3, default 1) SHALL multiply output pixels without changing layout size. The result SHALL report which rule applied, and for a fluid design that it was reflowed.

#### Scenario: Size taken from the source skill
- **WHEN** an artifact registered with `sourceSkillId` `od:prototype:card-twitter` (aspect_hint `"1600×900 (16:9)"`) is exported with no size arguments and no preset or recorded format
- **THEN** the PNG SHALL be 1600×900 pixels and the result SHALL report the size source as the skill's aspect hint

#### Scenario: Explicit size wins
- **WHEN** the same artifact is exported with `width: 1080, height: 1350`
- **THEN** the PNG SHALL be 1080×1350 pixels

#### Scenario: Preset supplies size, selector and budget
- **WHEN** an artifact is exported with `preset: "ig-portrait"` and no other arguments
- **THEN** each `[data-od-card]` SHALL be captured at 1080×1350 within 8000000 bytes, and the result SHALL report the preset as the size source

#### Scenario: Preset beats the skill hint
- **WHEN** a `card-twitter` artifact is exported with `preset: "story"`
- **THEN** the capture SHALL be 1080×1920

#### Scenario: Fluid design reflowed to the preset
- **WHEN** a fluid poster authored at A3 is exported with `preset: "x-image"`
- **THEN** the card SHALL be resized to 1600×900 px in the page, laid out by its wide rule, and captured at that size, and the result SHALL say it was reflowed

#### Scenario: Unparseable hint falls back
- **WHEN** the source skill's `aspect_hint` has no `W×H` pair (e.g. `"A4 / 长页面"`) and no size, preset, recorded format or selector is given
- **THEN** the export SHALL use 1080×1080 and the result SHALL say so

#### Scenario: High-DPI export
- **WHEN** an artifact is exported at 1280×720 with `scale: 2`
- **THEN** the PNG SHALL be 2560×1440 pixels

### Requirement: Per-Element Multi-Image Export
When a `selector` is supplied, the system SHALL write one image per matching element, in document order. When more than one element matches, files SHALL be named `<entry-basename>-NN.<ext>` with a two-digit, 1-based index; a single match SHALL use the plain `<entry-basename>.<ext>`. When the selector matches nothing, the tool SHALL return an error and write no files.

#### Scenario: Carousel with three cards
- **WHEN** an artifact containing three elements marked `data-od-card` is exported with `selector: "[data-od-card]"`
- **THEN** three files ending `-01.png`, `-02.png` and `-03.png` SHALL be written, each cropped to its card

#### Scenario: Single-card post
- **WHEN** an artifact with exactly one `data-od-card` element is exported with `selector: "[data-od-card]"`
- **THEN** one file named `<entry-basename>.png` (no index suffix) SHALL be written, cropped to that element

#### Scenario: Selector matches nothing
- **WHEN** the selector matches zero elements
- **THEN** the tool SHALL return an error naming the selector and SHALL NOT write any file

### Requirement: Render Readiness Before Capture
The system SHALL wait for web fonts (`document.fonts.ready`) and network idle before capturing, with an upper bound of 15 seconds, and SHALL report any failed subresource requests as warnings in the result, not fail silently.

#### Scenario: A remote image fails to load
- **WHEN** the artifact references an image URL that returns 404
- **THEN** the export SHALL still complete and the result's `warnings` SHALL name the failed URL

### Requirement: Use an Installed Browser, Never Download One
The system SHALL use an explicitly configured browser path (VS Code setting or `OPEN_DESIGN_BROWSER_PATH`) if set. Otherwise it SHALL discover an installed Chrome, Edge or Chromium at well-known per-OS locations. The system SHALL NOT download or bundle a browser. When none is found, the tool SHALL return a structured error listing the locations checked and how to configure or install one.

#### Scenario: No browser available
- **WHEN** no configured path is set and no Chromium-family browser is installed
- **THEN** the tool SHALL return an error that lists the searched paths and names the `OPEN_DESIGN_BROWSER_PATH` override, and SHALL NOT throw an unstructured launch exception

#### Scenario: Configured path wins
- **WHEN** `OPEN_DESIGN_BROWSER_PATH` points to a valid browser executable
- **THEN** that executable SHALL be used even if others are installed

### Requirement: Export Bookkeeping
The system SHALL overwrite previous export files that have the same name, and SHALL record each export in the artifact manifest's `metadata.exports` as `{ path, width, height, scale, format, exportedAt }`, replacing earlier records for the same path.

#### Scenario: Re-export after editing
- **WHEN** an artifact is exported, edited, then exported again with the same arguments
- **THEN** the export file SHALL be replaced and `metadata.exports` SHALL contain one record for that path with the newer `exportedAt`

### Requirement: Daemon-Free Video Render for HyperFrames Artifacts
For the `hyperframes` design template, the brief returned by `prepare_open_design_brief` SHALL instruct the model to render the composition to MP4 using the HyperFrames CLI (`npx hyperframes render --output <artifact-dir>/exports/<name>.mp4`) from its own terminal, after validating it with the CLI's lint/check command and confirming FFmpeg is available, and SHALL tell it to ignore every instruction that dispatches through the Open Design daemon.

#### Scenario: YouTube video brief
- **WHEN** `prepare_open_design_brief` is called with the HyperFrames template's skill id
- **THEN** the returned instructions SHALL contain a host-override section, after the skill text, that names `npx hyperframes render`, an `exports/` MP4 output path and a 1920×1080 default, and that explicitly supersedes the daemon render step

#### Scenario: Missing FFmpeg
- **WHEN** the model follows the override and `ffmpeg -version` fails
- **THEN** the override's instructions SHALL direct the model to stop and tell the user to install FFmpeg rather than attempt another render path

### Requirement: Fit Within a Byte Budget
When a `maxBytes` argument is given and an export exceeds it, the system SHALL re-capture that image as JPEG at successively lower quality (90, 80, 70, 60, 50, 40) and keep the first result that fits. If none fits, it SHALL keep the smallest result and return a warning stating the final size and the budget.

#### Scenario: PNG over budget becomes a fitting JPEG
- **WHEN** a photo-heavy artifact whose PNG export is 3.1 MB is exported with `maxBytes: 2000000`
- **THEN** the written file SHALL be a `.jpg` of at most 2,000,000 bytes, and the result SHALL report the quality used

#### Scenario: Budget cannot be met
- **WHEN** even quality 40 exceeds `maxBytes`
- **THEN** the quality-40 file SHALL be kept and the result's `warnings` SHALL state its size and the budget

### Requirement: Non-Interactive CLI Export
The `open-design-agent-kit` CLI SHALL provide an `export <entryPath>` command that accepts the same options as the export tool (`--width`, `--height`, `--scale`, `--format`, `--quality`, `--selector`, `--max-bytes`, `--browser`, `--workspace`) and prints the written file paths, exiting non-zero on failure. It SHALL also provide `render-video <compositionDir> --output <file.mp4>`, which runs the HyperFrames CLI render and prints the exact command it runs.

#### Scenario: Scripted X image export
- **WHEN** `npx @feimacode/open-design-agent-kit export .open-design/launch/launch.html --max-bytes 5000000` is run in a workspace
- **THEN** the PNG (or fitted JPEG) SHALL be written under `.open-design/launch/exports/`, its path printed to stdout, and the process SHALL exit 0

#### Scenario: Missing browser in CI
- **WHEN** the export command runs with no discoverable browser
- **THEN** it SHALL print the structured not-found message to stderr and exit non-zero

### Requirement: Document Export Formats
`export_open_design_artifact` (VS Code tool, MCP tool) and the CLI `export` command SHALL accept `format` values `png`, `jpeg`, `pdf`, `pptx`, `standalone` and `site`, the arguments `deck` (boolean) and `slides` (1-based slide numbers), and the argument `badge` (boolean; CLI `--badge`/`--no-badge`), which applies only to `standalone` and `site`. `pdf` and `pptx` SHALL be routed to deck or page export per the deck-detection rules. `maxBytes` SHALL apply only to image formats; for `pdf`/`pptx`, an output over `maxBytes` SHALL produce a warning, not re-encoding. `scale` SHALL default to 2 for `pdf`/`pptx` deck exports and to 1 otherwise.

#### Scenario: CLI deck to PPTX
- **WHEN** `open-design-agent-kit export .open-design/pitch/pitch.html --format pptx` is run for a registered deck
- **THEN** `.open-design/pitch/exports/pitch.pptx` SHALL be written, its path printed to stdout, and the process SHALL exit 0

#### Scenario: Result reports slides
- **WHEN** a deck is exported as PPTX or PDF through any host
- **THEN** the result SHALL report the output path, the slide count, the stage size and scale used, and any warnings

#### Scenario: CLI standalone export
- **WHEN** `open-design-agent-kit export .open-design/pitch/pitch.html --format standalone` is run
- **THEN** `.open-design/pitch/exports/pitch.html` SHALL be written, its path printed to stdout, and the process SHALL exit 0

### Requirement: Accurate Export Formats in Manifests
Artifacts registered or remixed SHALL record in their manifest's `exports` only the formats this system can produce for that kind:
- `html`/`mini-app` → `html, standalone, site, png, jpeg, pdf`
- `deck` → `html, standalone, site, png, jpeg, pdf, pptx`
- `svg`/`diagram` → `svg, png, jpeg`
- `markdown-document` → `md`
- `react-component` → `jsx`
- `code-snippet` → `txt`
- `design-system` → `md`

The manifest validator SHALL accept `png`, `jpeg`, `pptx`, `standalone` and `site`. Export requests for a format outside the artifact kind's list SHALL fail with a message listing the supported formats, with two exceptions: an explicit `deck: true` SHALL make the `deck` list apply (for artifacts registered as `html` that really are decks), and `standalone`/`site` SHALL be accepted for `html`, `mini-app` and `deck` kinds even when an older manifest's stored `exports` omits them. Existing manifests SHALL NOT be rewritten.

#### Scenario: New deck registration
- **WHEN** an artifact is registered with kind `deck`
- **THEN** its manifest `exports` SHALL be `["html", "standalone", "site", "png", "jpeg", "pdf", "pptx"]`, with no `zip`

#### Scenario: html-registered deck with explicit flag
- **WHEN** an artifact of kind `html` that contains slides is exported with `format: "pptx"` and `deck: true`
- **THEN** it SHALL be exported as a deck PPTX

#### Scenario: Unsupported format for kind
- **WHEN** an artifact of kind `html` is exported with `format: "pptx"` and no `deck: true`
- **THEN** the export SHALL fail, stating that PPTX applies to decks and listing the kind's supported formats

#### Scenario: Older manifest without packaging formats
- **WHEN** an artifact registered before this change (manifest `exports` of `["html", "png", "jpeg", "pdf"]`) is exported with `format: "standalone"`
- **THEN** the export SHALL succeed and the manifest's `exports` SHALL NOT be rewritten

#### Scenario: Packaging format on an SVG artifact
- **WHEN** an artifact of kind `svg` is exported with `format: "site"`
- **THEN** the export SHALL fail with `unsupported-format` listing `svg, png, jpeg`

### Requirement: Standalone HTML Export
`export_open_design_artifact` (VS Code tool, MCP tool) and the CLI `export` command SHALL accept `format: "standalone"` for artifacts of kind `html`, `mini-app` and `deck`. It SHALL write one self-contained file, `<artifact-dir>/exports/<entry-basename>.html`. In that file, every workspace-local stylesheet, `@import`, CSS `url()`, classic and module script, image (including `srcset`), font and worker referenced by the entry SHALL be inlined. Remote (`http:`/`https:`) references SHALL be left unchanged and listed in the result's `warnings`. The source files SHALL NOT be modified.

#### Scenario: Artifact with sibling stylesheet and image
- **WHEN** an artifact whose entry links `./styles.css` (which uses `url(./bg.png)`) and contains `<img src="assets/logo.svg">` is exported with `format: "standalone"`
- **THEN** `exports/<name>.html` SHALL contain the stylesheet inline and both images as `data:` URLs, and opening it from any folder SHALL render without requests to workspace paths

#### Scenario: Remote font left in place
- **WHEN** the entry links a Google Fonts stylesheet
- **THEN** the link SHALL be preserved and the result's `warnings` SHALL name that URL as an external dependency

#### Scenario: Missing local dependency
- **WHEN** the entry references `./missing.js`, which does not exist
- **THEN** the export SHALL fail with a structured error naming `missing.js` and its reference chain, and SHALL write no file

#### Scenario: Reference escaping the workspace
- **WHEN** the entry references `../../../etc/passwd`
- **THEN** the export SHALL fail with a path-outside-workspace error and SHALL NOT read that file

### Requirement: Site Bundle Export
`export_open_design_artifact` and the CLI `export` command SHALL accept `format: "site"` for artifacts of kind `html`, `mini-app` and `deck`. It SHALL replace `<artifact-dir>/exports/site/` with a folder containing:
- the entry, rewritten to `index.html`, with its relative references adjusted
- every workspace file reachable from the entry's HTML references, inline CSS references, linked CSS (recursively), relative `import`/`export from`/`import()` specifiers of local and inline scripts (recursively; bare specifiers are left alone), and the manifest's `supportingFiles`, at paths relative to the entry's folder

The result SHALL list each file with its size, the total bytes, and preflight warnings. When any reference is missing or outside the workspace, the export SHALL fail with code `missing-references` listing them, and SHALL leave no partial bundle.

#### Scenario: Bundle layout
- **WHEN** `.open-design/pitch/pitch.html` referencing `assets/hero.jpg` is exported with `format: "site"`
- **THEN** `.open-design/pitch/exports/site/index.html` and `.open-design/pitch/exports/site/assets/hero.jpg` SHALL exist, and `index.html`'s reference SHALL resolve to the copied image

#### Scenario: Module imports are bundled
- **WHEN** the entry loads `<script type="module" src="app.js">` and `app.js` imports `./lib/dep.js` and `react`
- **THEN** the bundle SHALL contain `app.js` and `lib/dep.js`, and SHALL NOT fail over the bare `react` specifier

#### Scenario: Re-export replaces the bundle
- **WHEN** the artifact drops an image and is exported as `site` again
- **THEN** the dropped image SHALL no longer be present in `exports/site/`

### Requirement: Packaging Formats Need No Browser
The `standalone` and `site` formats SHALL complete without discovering or launching a browser, and SHALL succeed on a machine with no Chromium-family browser installed.

#### Scenario: Export on a machine with no browser
- **WHEN** no browser is configured or installed and an artifact is exported with `format: "site"`
- **THEN** the export SHALL succeed and SHALL NOT return the `no-browser` error

### Requirement: Preflight Findings in Export Results
Page-mode export results SHALL include the preflight findings defined by the export-preflight capability, in both the structured result and the formatted text, without changing which files are written.

#### Scenario: Existing call, new section
- **WHEN** an existing caller exports a page as PNG with the same arguments as before
- **THEN** the same files SHALL be written and the result SHALL additionally contain a preflight section

### Requirement: Embedded Remote Assets in Standalone Export
The `standalone` export SHALL accept `embedAssets` (default false) and `maxResolution` (default `1k`). With `embedAssets`, it SHALL download every remote asset the page declares (a `3d-scene` page's scene spec `assets`, including each file a glTF model references, or a `3d-object` page's `<script type="application/od-assets+json">` asset block), embed each as base64 in a single `<script type="application/od-embedded-assets+json">` block keyed by the URL the page requests, and inject an inline runtime that runs before the page's scripts, creates a `blob:` URL for each asset, and answers requests for the original URL with it: `fetch` (including a `Request`), `XMLHttpRequest` and an `<img>` `src`, which is what three.js's loaders use. Poly Haven assets SHALL be fetched at `maxResolution`. The result SHALL list each embedded asset with its size and the page's total size, SHALL warn from 12 MB and SHALL fail above 16 MB naming the largest assets. An asset that can't be downloaded SHALL be reported and left as its remote URL. The source file SHALL NOT change.

#### Scenario: Courtyard embedded
- **WHEN** the courtyard example is exported with `format: "standalone"` and `embedAssets: true`
- **THEN** the file SHALL render the same scene with no network requests to Poly Haven, and the result SHALL list the HDRI, textures and lantern model with their sizes

#### Scenario: Too large
- **WHEN** the embedded page would exceed 16 MB because the scene uses 4k textures and `maxResolution: "4k"`
- **THEN** the export SHALL fail with the total size and the largest assets named

#### Scenario: Download fails
- **WHEN** one texture URL returns 404
- **THEN** the export SHALL succeed, report that texture as not embedded, and keep its remote URL

### Requirement: Readable Export Names in the Visible Layout
In the visible layout, exports SHALL be written in the design's own folder instead of an `exports/` subfolder, named `<design>-<size>.<ext>`, where `<size>` is the format's `fileLabel` from the format registry (for example `A4`, `instagram-portrait`, `story`), or `<design>.<ext>` when the export has no size. In the classic layout, export paths SHALL stay as they are.

#### Scenario: Print PDF in the visible layout
- **WHEN** the user exports `Open Design/seed-swap-flyer/seed-swap-flyer.html` as a PDF with preset `a4`
- **THEN** `Open Design/seed-swap-flyer/seed-swap-flyer-A4.pdf` SHALL be written and listed in the result

#### Scenario: One file per spreadsheet row
- **WHEN** the user exports name badges with `data` and `nameField: "name"`, and a row's name is "Ana Lopez"
- **THEN** that row's image SHALL be named `name-badge-ana-lopez.png` (the row name made file-safe) in the design's folder

#### Scenario: Classic layout unchanged
- **WHEN** the same export runs in a Claude Code project
- **THEN** the PDF SHALL be written under `.open-design/seed-swap-flyer/exports/` as before

### Requirement: Row, Index and Shape Sheet Names
In the visible layout, spreadsheet-row exports SHALL add the row name to the export name, multi-image exports SHALL keep their two-digit index, and a shape sheet SHALL be named `<design>-all-sizes.png`.

#### Scenario: Shape sheet
- **WHEN** the user asks to see the seed swap flyer in every size
- **THEN** the sheet SHALL be written as `seed-swap-flyer-all-sizes.png` in the design's folder

### Requirement: Exports Don't Overwrite Other Files
An export SHALL NOT overwrite a file in the design's folder that the manifest doesn't record as an earlier export of that design; it SHALL add `-2` (then `-3`, and so on) to the name instead.

#### Scenario: Name already taken by a supporting file
- **WHEN** `seed-swap-flyer-A4.pdf` exists in the design's folder and isn't recorded as an export
- **THEN** the export SHALL be written as `seed-swap-flyer-A4-2.pdf`
