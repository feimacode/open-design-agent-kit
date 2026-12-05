# design-showcase Specification

## Purpose

TBD - created by archiving change add-design-showcase. Update Purpose after archive.

## Requirements

### Requirement: Showcase Page

`showcase_feima_design` SHALL take 1 to 6 designs (entry paths, an exploration id, a collection or a redesign), a `preset` of `team-review`, `demo` or `client-pitch`, and optional notes per design. It SHALL write `showcase/<name>/index.html` with each design's files copied under `showcase/<name>/designs/`, show each design live in a frame at desktop and phone size, and register the showcase as its own artifact. The page SHALL print its build time and each design's revision.

#### Scenario: Exploration showcased
- **WHEN** the tool runs on an exploration with three directions and preset `team-review`
- **THEN** the page shows the three directions live, each switchable between desktop and phone

#### Scenario: Too many designs
- **WHEN** seven designs are passed
- **THEN** the call is refused with a message to pick at most six

### Requirement: Playable Moments

For each design with moments, the page SHALL show them as numbered hotspots and a play control that runs the moment's steps in its frame with a visible pointer. The steps SHALL be the same ones the moment check replays.

#### Scenario: Play a moment
- **WHEN** a viewer presses play on "Book a table"
- **THEN** the frame shows the pointer click the button, type the party size and reach the confirmation

#### Scenario: Design without moments
- **WHEN** a design has no moments
- **THEN** the design still shows live, with no hotspots, and the tool's reply offers to add moments

### Requirement: Presets

`team-review` SHALL show check results per design, a version label and, when an earlier showcase of the same designs exists, what changed since. `demo` SHALL offer a full-screen mode and a guided play through all moments, and SHALL NOT show check details or file names. `client-pitch` SHALL show the current site's top audit findings when an audit exists, each concept with the findings it fixes (re-checked by the before/after rule), a header with the agency name, logo and contact when given, concept marks, and one closing question, and SHALL NOT show the kit badge unless asked.

#### Scenario: Pitch without audit on the hosted gateway
- **WHEN** a `client-pitch` showcase is built on the hosted gateway, where the site audit is not available
- **THEN** the page shows the concepts without "before" findings and the reply says why

#### Scenario: Demo hides details
- **WHEN** the preset is `demo`
- **THEN** no check finding or file path appears on the page

### Requirement: Fallback Exports

`export_feima_design_artifact` on a showcase SHALL write a landscape PDF with one section per design (desktop and phone stills, and each moment's key frame with its clip's link or file name) and, when asked, the moment clips. An `email` export SHALL write a cover note as text (subject, 2 or 3 lines, the link or a note that the PDF is attached, and the closing question). The kit SHALL NOT send email.

#### Scenario: PDF for an attachment
- **WHEN** the person asks for a PDF of a three-concept pitch
- **THEN** the PDF has one section per concept, with stills and key frames

### Requirement: Delivery By Runtime

`publish_feima_design_artifact` on a showcase SHALL choose its default channel from the profile: the viewer link on the hosted gateway; a Claude artifact on Claude hosts with an Artifact tool when the inlined showcase fits the artifact preflight, otherwise temporary or own hosting; and on other local hosts the PDF and clips first, with temporary or own hosting offered. The reply SHALL name the channel and why. Every showcase page SHALL carry `noindex`, and concept pages SHALL keep the existing warning against public posting.

#### Scenario: Too big for an artifact
- **WHEN** an inlined showcase is 21 MB on a Claude host
- **THEN** no artifact is published, and the reply offers the PDF and a temporary or own-hosted link

#### Scenario: VS Code
- **WHEN** the showcase is published from the VS Code extension with no provider named
- **THEN** the reply gives the PDF and clips and offers a temporary or own-hosted link

### Requirement: No Long-Term Storage On The Gateway

On the hosted gateway, a showcase's viewer link SHALL follow the project's retention, SHALL serve static files read-only, and moment recording SHALL count toward the project's render cap.

#### Scenario: Anonymous project expires
- **WHEN** an anonymous project is deleted after 7 days without use
- **THEN** its showcase links stop working
