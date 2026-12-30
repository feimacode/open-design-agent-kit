## ADDED Requirements

### Requirement: Kit-Made Motion Examples

The content overlay SHALL include at least 12 motion examples, one for each of: social short, animated poster loop, logo sting, animated chart, product launch, explainer, talking-head caption layout, brand film template, event countdown, deck build, UI micro-interactions and email or web hero loop. Brands, people and words SHALL be original; any sound SHALL be kit-made or CC0 with its source recorded in the example's credits.

#### Scenario: Original brand
- **WHEN** the brand film template example is reviewed
- **THEN** its brand, words and sound SHALL be original or CC0 with recorded sources

### Requirement: Motion Example Contents

Each motion example SHALL contain `example.html`, `MOTION.md`, a poster image and a preview MP4, with the folder at most 2 MB.

#### Scenario: Logo sting example
- **WHEN** the logo sting example is listed
- **THEN** its folder SHALL contain a MOTION.md, a poster image and a preview MP4, and the folder SHALL be at most 2 MB

### Requirement: Motion Examples in the Gallery

The gallery site and the VS Code examples view SHALL offer a Motion filter. A motion example card SHALL play its preview muted on hover or focus, and SHALL show the poster image without playing when the viewer prefers reduced motion. At least five motion examples SHALL be in the featured tier.

#### Scenario: Reduced motion
- **WHEN** a visitor with reduced motion turned on opens the Motion filter
- **THEN** every card SHALL show its poster image and no preview SHALL play

### Requirement: Motion Examples Pass the Bar

Every motion example SHALL pass `check_feima_design_artifact` with captures at each beat start, report no motion audit warnings and no film check errors, and SHALL be covered by `npm run check:examples`.

#### Scenario: CI run
- **WHEN** `npm run check:examples` runs on the motion examples
- **THEN** each SHALL report no errors and no motion audit warnings
