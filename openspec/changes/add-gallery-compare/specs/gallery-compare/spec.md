## ADDED Requirements

### Requirement: Compare Page
The gallery SHALL include `design-systems/compare/index.html`, which reads design system ids from its hash (`#ids=<id>,<id>…`) and shows each known bundled system in its own column, in the order given, with the system's name, swatches, its sample page in a sandboxed frame, a link to its own page and a **Copy prompt** button with its Feima Design prompt.

#### Scenario: Three systems
- **WHEN** a visitor opens `design-systems/compare/#ids=duolingo,kami,notion`
- **THEN** the page SHALL show three columns, Duolingo, Kami and Notion, each framing that system's showcase page

### Requirement: Compare Page Limits
The compare page SHALL show two to four columns. It SHALL drop unknown ids with a note naming them, ignore ids past the fourth with a note, and, with fewer than two known ids, show no columns and link the design systems hub in pick mode.

#### Scenario: Unknown id
- **WHEN** a visitor opens `design-systems/compare/#ids=duolingo,nope,kami`
- **THEN** the page SHALL show Duolingo and Kami and a note that `nope` isn't a design system

#### Scenario: One id
- **WHEN** a visitor opens `design-systems/compare/#ids=duolingo`
- **THEN** the page SHALL show no columns and SHALL link the hub with Duolingo already picked

### Requirement: Same Sample Pages in Every Column
Every design system page in the gallery SHALL have `showcase.html` (the kit's full product sample page in that system) next to `preview.html` (the Visualize page). The compare page SHALL have one **Showcase / Visualize** switch that changes every column at once, SHALL default to Showcase, and SHALL keep the choice in the hash (`&view=visualize`).

#### Scenario: Switch view
- **WHEN** a visitor on a compare page picks Visualize
- **THEN** every column SHALL show that system's `preview.html` and the hash SHALL include `view=visualize`

### Requirement: Pick to Compare
The design systems hub SHALL let a visitor pick up to four systems with a **Compare** toggle on each card and open the compare page with them. A hub opened with `#pick=<id>` SHALL start with that system picked. Each design system page SHALL link **Compare with…** to the hub with itself picked.

#### Scenario: Pick from the hub
- **WHEN** a visitor toggles Compare on Duolingo and Kami and presses Open compare
- **THEN** the browser SHALL open `compare/#ids=duolingo,kami`

#### Scenario: Fifth pick
- **WHEN** four systems are picked and the visitor toggles a fifth
- **THEN** the fifth SHALL NOT be picked and the bar SHALL say four is the most

### Requirement: Reserved Compare Slug
The content sync check SHALL fail when a bundled design system's id is `compare`.

#### Scenario: Id clash
- **WHEN** a design system with id `compare` is added to the bundled content
- **THEN** the content sync check SHALL fail naming it
