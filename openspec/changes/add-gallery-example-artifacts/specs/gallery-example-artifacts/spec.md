## ADDED Requirements

### Requirement: Artifact-Ready Example Page
The gallery build SHALL write `examples/<slug>/artifact.html` for every example whose standalone page fits a Claude artifact: one self-contained page with its local CSS, scripts, pictures and fonts inlined, at most 16 MB, loading nothing from outside the artifact viewer's allowed hosts. An example that doesn't fit SHALL get no artifact page and SHALL be listed with the reason in the build output.

#### Scenario: Example with pictures
- **WHEN** the gallery is built and an example uses a local WebP picture
- **THEN** its `artifact.html` SHALL contain the picture as a data URL and load no local file

#### Scenario: Blocked host
- **WHEN** an example loads a script from a host the artifact viewer blocks
- **THEN** the build SHALL write no `artifact.html` for it and SHALL name the example and the host

### Requirement: Put It In Claude
Each example page with an artifact page SHALL offer a Claude Code or Claude Desktop prompt that publishes `artifact.html` unchanged as a private Claude artifact, and a download of `artifact.html`. It SHALL offer an Open in Claude prompt for claude.ai chat only when the artifact page is within the copy budget (default 60 KB) and has no inlined pictures.

#### Scenario: Small text-only example
- **WHEN** an example's `artifact.html` is 40 KB with no data-URL pictures
- **THEN** its page SHALL show Open in Claude, the Claude Code prompt and the download

#### Scenario: Example with photos
- **WHEN** an example's `artifact.html` is 900 KB because of inlined photos
- **THEN** its page SHALL show the Claude Code prompt and the download, and no Open in Claude prompt

### Requirement: Listed For Agents
`gallery.json` SHALL give each example's `artifact` URL, its size in bytes and the routes it offers.

#### Scenario: Agent reads the catalogue
- **WHEN** an agent reads `gallery.json`
- **THEN** each example with an artifact page SHALL carry `artifact: { url, bytes, routes }`
