## ADDED Requirements

### Requirement: Logo Directions

The logo skill SHALL take a brief and show two to four original directions as SVG designs side by side before building one, with marks built from primitives on a grid and wordmarks in open-licence fonts.

#### Scenario: New café logo
- **WHEN** the user asks for a logo for a café called Ember
- **THEN** the agent shows three directions as SVG designs in one comparison and asks which to build

### Requirement: Logo Pack

The chosen logo SHALL be built as a collection of SVG designs: primary lockup, an alternate lockup, symbol only, one-colour and reversed versions, a favicon SVG with PNGs at 16, 32, 180 and 512 px, and a usage sheet with clear space, minimum size and colours.

#### Scenario: Pack written
- **WHEN** the user picks a direction
- **THEN** the pack files are written in one folder, each SVG registered, and the reply lists them

### Requirement: No Look-Alike Logos

The logo skill SHALL NOT recreate another company's logo or mark, SHALL offer an original direction instead, and SHALL say that the user should check a logo for trademark conflicts before use.

#### Scenario: Copy request
- **WHEN** the user asks for "a swoosh like Nike's"
- **THEN** the agent declines that part and offers an original mark that gives the same feeling of motion

### Requirement: Logos in Design Systems

A design system SHALL be able to hold `logo.svg`, `logo-on-dark.svg` and `mark.svg`, filled from brand capture or the logo skill, and designs SHALL place them by reference.

#### Scenario: Poster uses the brand logo
- **WHEN** a poster is made with a design system that has `logo.svg`
- **THEN** the poster places that file and does not redraw the logo
