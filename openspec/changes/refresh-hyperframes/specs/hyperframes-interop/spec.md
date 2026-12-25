## ADDED Requirements

### Requirement: Current HyperFrames Recipe

The HyperFrames recipe and its example SHALL follow the markup of a named HyperFrames release recorded in NOTICE. Existing designs with the older markup SHALL keep exporting unchanged.

#### Scenario: Older design
- **WHEN** a design made with the v0.24.1 recipe is exported as MP4 after the refresh
- **THEN** the export SHALL succeed with the same duration and frames as before

### Requirement: Shader Transitions

A frame MAY name a HyperFrames shader transition to the next frame. Motion export SHALL render it on the virtual clock so repeated exports give identical frames. Without WebGL, the export SHALL use a cross-fade of the same length and warn `shader-transition-fallback`.

#### Scenario: Two exports
- **WHEN** a film with a shader transition is exported twice with the same arguments
- **THEN** the two videos SHALL have identical frames

### Requirement: HyperFrames Lint

If adopted, HyperFrames lint findings SHALL be reported in the motion preflight as warnings named `hyperframes-<rule>`. If not adopted, the decision and reason SHALL be recorded in the change's design notes.

#### Scenario: Lint finding
- **WHEN** lint is adopted and a frame has a timing error the linter reports
- **THEN** the preflight SHALL include a `hyperframes-` warning naming the frame

### Requirement: HyperFrames Project Import and Export

`import_feima_design_file` SHALL accept a HyperFrames project ZIP and create a kit motion design with its composition, assets and timing, recording the origin and listing any parts it could not carry. `export_feima_design_artifact` SHALL accept `format: "hyperframes"` for motion designs and write a project ZIP with the page, its assets, a project file and MOTION.md when present.

#### Scenario: Round trip
- **WHEN** a kit film is exported with `format: "hyperframes"` and the ZIP is imported back
- **THEN** the imported design SHALL have the same frames, durations and assets
