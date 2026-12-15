## ADDED Requirements

### Requirement: No Server in the Serverless Plugin

The serverless Claude plugin SHALL contain no MCP server declaration, no `package.json` or lockfile, and no script that downloads code, packages or browsers at run time. It SHALL contain at most 512 files, every non-image file SHALL be under 256 KiB, and no script SHALL be minified.

#### Scenario: Build check
- **WHEN** the serverless plugin is built
- **THEN** the build SHALL fail if any of these limits is broken, naming the file

### Requirement: Render With a Browser Already Present

`render.mjs` SHALL look for a Chrome or Chromium binary already in the sandbox and use it for checks, PNG and PDF exports. When none is found it SHALL exit with `no-browser` and a one-line reason, and the skills SHALL tell the person that checks and exports aren't available here and offer the alternatives, without estimating results.

#### Scenario: Sandbox without a browser
- **WHEN** Claude runs `render.mjs check` and no browser is found
- **THEN** the script SHALL print `no-browser`, and Claude SHALL NOT report the design as checked

### Requirement: Claude Artifact as the Durable Copy

At the end of each round the person accepts, the skills SHALL have Claude publish the design as the person's private Claude artifact, with the working files packed by `pack.mjs` in an `application/od-sync+json` block, updating the same artifact on later rounds. In a new chat, given the artifact's link or its HTML, `unpack.mjs` SHALL restore the files and report any that failed their integrity check.

#### Scenario: Continue in a new chat
- **WHEN** the person pastes the artifact link in a new chat and asks for a change
- **THEN** Claude SHALL restore the files from the artifact before editing, and publish the next version to the same artifact

#### Scenario: Interoperable with the local kit
- **WHEN** a serverless design's artifact is restored with the local `restore_feima_design_artifact`
- **THEN** the files SHALL restore unchanged

### Requirement: Curated Content Bundled, the Rest Fetched on Request

The serverless plugin SHALL bundle a curated set of design systems and remixable examples, with an index of the full catalogue. When the person picks a design system or example that isn't bundled, the skills SHALL have Claude fetch its files with Claude's own web fetch tool from the kit's public repository at the plugin's release tag, and SHALL NOT have a script download them. If the fetch fails, Claude SHALL say so and offer the closest bundled one.

#### Scenario: A bundled design system
- **WHEN** the person asks for a poster in a design system in the curated set
- **THEN** Claude SHALL use the plugin's bundled files without fetching anything

#### Scenario: A design system outside the curated set
- **WHEN** the person names a design system that is in the index but not bundled
- **THEN** Claude SHALL fetch its `DESIGN.md` and `tokens.css` from the repository at the plugin's release tag and write them into the sandbox before the brief

#### Scenario: Fetch unavailable
- **WHEN** Claude's web fetch is off or the fetch fails
- **THEN** Claude SHALL tell the person and offer the closest bundled design system or example
