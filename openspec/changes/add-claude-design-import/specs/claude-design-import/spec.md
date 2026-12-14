## ADDED Requirements

### Requirement: Canvas Import

`import_feima_design_canvas` SHALL take a local folder holding a canvas's `project/canvas.json`, its artboard files and its saved uploads, plus the canvas URL, and SHALL write one plain HTML design per artboard under `imports/<canvas>/`, with holes filled, conditionals, repeats and child components expanded, upload URLs pointing at the saved files, and prototype links kept as relative links. Each design SHALL be registered with `metadata.source` naming the canvas URL and artboard.

#### Scenario: Two-screen flow imported
- **WHEN** a canvas has `Main.dc.html` linking to `Menu.dc.html`
- **THEN** two designs are registered and clicking the link in the first opens the second

#### Scenario: Partial conversion
- **WHEN** an artboard's `renderVals()` throws
- **THEN** the artboard is imported with its defaults, and an `import-partial` finding names the artboard and the error

#### Scenario: Missing upload
- **WHEN** an artboard names `/_blob/abc` and no saved file for it is in the folder
- **THEN** the import reports which upload to read and leaves that image as a labelled placeholder

### Requirement: Suggested Moments

For each interactive artboard or prototype flow, the import SHALL suggest moments along its links, returned in the reply for the agent to register.

#### Scenario: Flow becomes a moment
- **WHEN** a canvas has a three-artboard flow linked by buttons
- **THEN** the reply suggests one moment that clicks through the three artboards

### Requirement: Re-Import

Importing a canvas already imported SHALL update the same designs and report which artboards changed since the last import.

#### Scenario: One artboard edited
- **WHEN** the person edited one artboard in Claude Design and the canvas is imported again
- **THEN** the reply names that artboard as changed and the others as unchanged
