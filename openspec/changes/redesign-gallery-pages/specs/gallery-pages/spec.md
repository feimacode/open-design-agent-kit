## ADDED Requirements

### Requirement: Home Page Shows the Designs
The gallery's home page SHALL show the designs themselves, with a search box and buttons for their types above them. Design systems SHALL be reachable from the header and from a row below the designs.

#### Scenario: First visit
- **WHEN** a visitor opens the gallery's address
- **THEN** designs SHALL be visible without a click, and each SHALL link to its own page

#### Scenario: Searching from the home page
- **WHEN** a visitor searches or picks a type on the home page
- **THEN** the grid SHALL show every match, including designs not shown at first
- **AND** the address SHALL carry the filter, so it can be shared

### Requirement: Whole Designs in the Grid
A card SHALL show its design at the design's own proportions: the first card or printed side, the first slide, a film's poster, or the top of a web page.

#### Scenario: A4 poster
- **WHEN** the grid shows an A4 poster
- **THEN** the whole poster SHALL be visible, uncropped

#### Scenario: 3D design
- **WHEN** the build pictures a design that draws with WebGL
- **THEN** the picture SHALL show the scene once it is ready
- **AND** the build log SHALL name any design whose scene comes out empty

### Requirement: Cards Say What the Design Is
Each card SHALL carry a short label on its picture for what the design is, such as Font, Logo or Flyer. The design's page SHALL show the same label, and a search for it SHALL find the design.

#### Scenario: A font in the grid
- **WHEN** the grid shows a design of a display font
- **THEN** its card SHALL say **Font**

### Requirement: Design Page Gives the Design the Width
A design's page SHALL show the design across the page's width, with its title and actions above it and everything else below. It SHALL have no permanent sidebar.

#### Scenario: Design with several cards
- **WHEN** a visitor opens a design made of several cards or printed sides
- **THEN** each SHALL be shown whole, with controls to go through them when they don't fit side by side

#### Scenario: Web page on a phone
- **WHEN** a visitor opens a website design on a phone
- **THEN** the design SHALL lay itself out for the phone's width

#### Scenario: Remixing
- **WHEN** a visitor presses **Remix this design**
- **THEN** a panel SHALL show the prompt with **Copy prompt**, **Open in Claude** and **Open in ChatGPT**
- **AND** Escape SHALL close it and return the focus to the button

### Requirement: Existing Gallery Links Keep Working
The hubs, design pages, compare page and the hash filters `#tag=`, `#q=`, `#pick=`, `#showcase`, `#components` and `#claude` SHALL keep working at their addresses.

#### Scenario: Shared tag link
- **WHEN** a visitor opens `examples/#tag=poster`
- **THEN** only designs with that tag SHALL show, with a control that removes the tag
