## ADDED Requirements

### Requirement: SVG Entry Files

`register_feima_design_artifact` SHALL accept an `.svg` entry with kind `svg`, clean it with the import's rules on registration, add `data-od-id` to top-level groups and named shapes, and record it in the library like any design.

#### Scenario: Register a logo
- **WHEN** the agent registers `logo-acme/logo-acme.svg` with kind `svg`
- **THEN** the design is listed in the library and its manifest exports are `svg, png, jpeg`

#### Scenario: Script in the file
- **WHEN** the SVG holds a `<script>` element
- **THEN** it is removed on registration and the reply says so

### Requirement: SVG Stage

The browser preview, MCP App and VS Code SHALL show an SVG design at its own size on a light and a dark ground, with copies at 16, 32 and 128 px, and comments SHALL pick its elements by `data-od-id`. The visual check SHALL use the same stage.

#### Scenario: Small-size view
- **WHEN** the user opens a logo mark in the preview
- **THEN** it appears at full size and at 16, 32 and 128 px on light and dark grounds

#### Scenario: Comment on a shape
- **WHEN** the user comments on the mark's circle
- **THEN** the comment carries that shape's `data-od-id`
