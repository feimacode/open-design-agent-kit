## ADDED Requirements

### Requirement: Skills-Only Plugin Layout

The ChatGPT serverless plugin SHALL consist of `.codex-plugin/plugin.json` naming `./skills/` and the skill folders, with no `mcp.json`, `.mcp.json`, `.app.json` or other server or app declaration, and no script that reaches the network. The build SHALL fail when any of these appears.

#### Scenario: Build check
- **WHEN** the ChatGPT serverless plugin is built and a server declaration or a network call is present
- **THEN** the build SHALL fail, naming the file

### Requirement: Scripts Written Out and Verified

Before first use in a chat, the skill SHALL have ChatGPT read each bundled script through the skill reader and write it to `/mnt/data/.feima/tools/`, one file per step, and SHALL compare each written file's SHA-256 with the value listed in SKILL.md. Every script SHALL be under the per-file size budget set by the build.

#### Scenario: A script copied incompletely
- **WHEN** a written script's hash doesn't match
- **THEN** ChatGPT SHALL rewrite it, and after two failed attempts SHALL tell the person that setup failed and not run the script

### Requirement: Render Without Navigation

`render.py` SHALL render a design by passing one HTML string, with local stylesheets, images and fonts inlined, to the sandbox's Chromium through Playwright's `set_content`, and SHALL NOT navigate to any URL. It SHALL produce check findings, PNG and PDF from that page. Remote resources the page references SHALL be reported as findings, not fetched.

#### Scenario: Poster export
- **WHEN** ChatGPT runs `render.py export` on a poster folder with a local stylesheet and image
- **THEN** a PNG and a PDF SHALL be written to `/mnt/data` showing the styled poster with its image

#### Scenario: No browser in the sandbox
- **WHEN** no Chromium is found
- **THEN** `render.py` SHALL exit with `no-browser`, and ChatGPT SHALL NOT describe the design as checked or exported

### Requirement: Preview in the Side Browser

After each build or change, the skill SHALL write a self-contained `preview.html` (assets inlined) and give the person its link, so the design opens in ChatGPT's side browser.

#### Scenario: First draft
- **WHEN** the first draft of a design is written
- **THEN** the reply SHALL include a link to its `preview.html`

### Requirement: Zip as the Durable Copy

At the end of each round the person accepts, the skill SHALL give a download link to `<design>.zip` holding the working files in the kit's folder layout, without exports or check output. When the person attaches such a zip in a new chat, the skill SHALL unpack it and continue from it, reporting any file that failed its integrity check.

#### Scenario: Continue in a new chat
- **WHEN** the person attaches `<design>.zip` in a new chat and asks for a change
- **THEN** ChatGPT SHALL unpack it before editing and offer an updated zip at the end of the round

#### Scenario: Open in the local kit
- **WHEN** the zip is unpacked into a local Feima Design workspace
- **THEN** the local kit SHALL open the design without conversion

### Requirement: Bundled Content and Gallery Links

The plugin SHALL bundle the index of every design system with gallery links, a curated set of design systems in full and one starter example per surface. When the person asks for a design system that isn't bundled, the skill SHALL give its gallery link and offer to use its files if the person attaches them, and SHALL NOT imitate it from memory.

#### Scenario: A design system that isn't bundled
- **WHEN** the person asks for a design system outside the bundled set
- **THEN** ChatGPT SHALL reply with its gallery link and the attach option, and SHALL NOT build with an invented version of it
