## ADDED Requirements

### Requirement: No Server in the Serverless Plugin

The serverless Claude plugin SHALL declare no MCP server other than the read-only catalogue connector, SHALL contain no `package.json` or lockfile, and no script that downloads code, packages or browsers at run time. It SHALL contain at most 512 files, every non-image file SHALL be under 256 KiB, and no script SHALL be minified.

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

### Requirement: Content From a Read-Only Catalogue Connector

The serverless plugin SHALL get design systems, remixable examples, recipes' list and icons from a remote MCP server in a `catalogue` profile that has no projects and no tool that writes, uploads or stores files. The plugin SHALL bundle a small offline set (about 5 design systems and one example per surface) and SHALL use it when the connector is unavailable, saying so.

#### Scenario: A design system from the catalogue
- **WHEN** the person names a design system that isn't bundled
- **THEN** Claude SHALL get its files with `get_feima_design_design_system_files` and write them into the sandbox before the brief

#### Scenario: Catalogue profile is read-only
- **WHEN** the gateway runs in the `catalogue` profile
- **THEN** it SHALL list only the catalogue tools, and a call to any other tool SHALL fail as unknown

#### Scenario: Connector unavailable
- **WHEN** the catalogue connector is off or fails
- **THEN** Claude SHALL tell the person and offer the closest bundled design system or example
