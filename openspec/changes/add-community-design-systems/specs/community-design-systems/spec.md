## ADDED Requirements

### Requirement: Community Design Systems
Creators SHALL be able to share a design system under `community/design-systems/` with a DESIGN.md and tokens.css, credited to them and shared under CC BY 4.0 unless it names another licence.

#### Scenario: Tokens disagree
- **WHEN** DESIGN.md names a primary colour that tokens.css doesn't have
- **THEN** the community check SHALL fail and name both values

#### Scenario: Real brand
- **WHEN** a submitted design system is named after a real company
- **THEN** the check SHALL fail and point to the guide

### Requirement: Using a Community Design System
The kit SHALL find and apply a listed community design system by id in every app, and a design that names it SHALL link to it in the gallery.

#### Scenario: Remixing a design that names one
- **WHEN** someone remixes a design with `"designSystem": "ana-lopez/market"`
- **THEN** the kit SHALL offer that design system for the remix
