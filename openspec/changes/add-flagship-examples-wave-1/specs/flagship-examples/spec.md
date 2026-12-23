## ADDED Requirements

### Requirement: First-Wave Flagships
The kit SHALL ship 17 flagship examples: six posters, six social sets and five prototypes. Each SHALL be made with the kit's own skills from a written brief, on a bundled design system, for a believable made-up client, and SHALL be gallery grade with a passing `gallery-grade.json`.

#### Scenario: Flagship listed
- **WHEN** a flagship is added to the catalog
- **THEN** its `gallery-grade.json` SHALL show the check passed, a critic `ship` with appeal 4 or more and a panel score of 4 or more

### Requirement: Poster Flagships
Each poster flagship SHALL be at a print size with bleed and SHALL include a social crop of the same design. Together the six SHALL cover a gig, a café opening, a sale, an exhibition, a conference and a community event, on six different design systems, and each SHALL carry a photo or illustration.

#### Scenario: Remix a poster flagship
- **WHEN** a user remixes a poster flagship and asks for a PDF
- **THEN** the export SHALL be print-ready with bleed, and the social crop SHALL be in the remixed workspace too

### Requirement: Social Set Flagships
Each social flagship SHALL be a set in one style: a post, a story and a banner at the platform's sizes, plus a carousel where the brief calls for one. The six SHALL cover Instagram, LinkedIn, X, Xiaohongshu (in Chinese, tagged `zh`), YouTube (thumbnail and channel banner) and a restaurant's weekly specials.

#### Scenario: Set in one remix
- **WHEN** a user remixes a social set
- **THEN** every size in the set SHALL be copied and SHALL export with `export_feima_design_artifact` at its platform size

### Requirement: Prototype Flagships
Each prototype flagship SHALL work at desktop and phone and SHALL have five sections or more, with working navigation between them. The five SHALL cover a SaaS product, a café or restaurant, a clinic or studio booking, a photographer's or designer's portfolio, and an event with schedule and tickets.

#### Scenario: Phone check
- **WHEN** a prototype flagship is checked at 390 px and 320 px
- **THEN** it SHALL report no reflow, horizontal-scroll or tap-target errors

### Requirement: Flagships Replace Weak Examples
Each flagship SHALL list in `example-tiers.json` the upstream examples it replaces, and those SHALL be hidden while the flagship is listed. Up to eight flagships SHALL be featured, spread across the three kinds.

#### Scenario: Gallery after the wave
- **WHEN** all 17 flagships are listed
- **THEN** `poster-hero`, `card-twitter` and `social-carousel` SHALL be hidden and the gallery's first row SHALL be flagships

### Requirement: Flagship Briefs Shown
Each flagship's gallery page SHALL show the brief it was made from, and the brief SHALL be in the evals gallery set.

#### Scenario: Gallery page
- **WHEN** a visitor opens a flagship's gallery page
- **THEN** the page SHALL show its brief beside the remix prompt
