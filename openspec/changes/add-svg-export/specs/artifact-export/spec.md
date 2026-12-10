## MODIFIED Requirements

### Requirement: Accurate Export Formats in Manifests
Artifacts registered or remixed SHALL record in their manifest's `exports` only the formats this system can produce for that kind:
- `html`/`mini-app` → `html, standalone, site, png, jpeg, pdf, svg`
- `deck` → `html, standalone, site, png, jpeg, pdf, pptx, svg`
- `svg`/`diagram` → `svg, png, jpeg`
- `markdown-document` → `md`
- `react-component` → `jsx`
- `code-snippet` → `txt`
- `design-system` → `md`

For `html`, `mini-app` and `deck`, `svg` SHALL apply to parts picked by `selector` or `part` only. The manifest validator SHALL accept `png`, `jpeg`, `pptx`, `svg`, `standalone` and `site`. Export requests for a format outside the artifact kind's list SHALL fail with a message listing the supported formats, with three exceptions: an explicit `deck: true` SHALL make the `deck` list apply (for artifacts registered as `html` that really are decks); `standalone`/`site` SHALL be accepted for `html`, `mini-app` and `deck` kinds even when an older manifest's stored `exports` omits them; and `svg` with a selector or part SHALL be accepted for those kinds on older manifests. Existing manifests SHALL NOT be rewritten.

#### Scenario: New deck registration
- **WHEN** an artifact is registered with kind `deck`
- **THEN** its manifest `exports` SHALL be `["html", "standalone", "site", "png", "jpeg", "pdf", "pptx", "svg"]`, with no `zip`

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

#### Scenario: SVG export of a diagram
- **WHEN** an artifact of kind `diagram` is exported with `format: "svg"`
- **THEN** the export SHALL write the diagram as one SVG instead of answering that SVG is for boards
