## ADDED Requirements

### Requirement: Gallery-Grade Gates
An example SHALL be gallery grade when it passes three gates in order: (1) `check_feima_design_artifact` at the example's real size reports no errors, no contrast warnings, and no file fetched from a remote host to render; (2) the design critic returns `ship` with a visual-appeal score of 4 or more; (3) the panel scores it 4 or more out of 5 on "I'd show this to a client as is". The panel SHALL be the people named in the example guide; at first, Iven alone.

#### Scenario: Critic says polish
- **WHEN** a candidate passes the check and the critic returns `polish`
- **THEN** it SHALL NOT go to the panel until the fixes are made and the critic returns `ship`

#### Scenario: Remote image
- **WHEN** a candidate loads a photo from a remote host
- **THEN** it SHALL fail gate 1 until the image is in the example folder

### Requirement: Gallery-Grade Record
A gallery-grade example SHALL carry `gallery-grade.json` in its folder with the brief, the check summary (errors, warnings, date, kit version), the critic verdict and visual-appeal score, and the panel score with reviewer and date. The content sync SHALL fail when a featured example, or an overlay example added after this change, has no record or a record whose gates did not all pass.

#### Scenario: New example without a record
- **WHEN** a pull request adds an overlay example with no `gallery-grade.json`
- **THEN** the content sync SHALL fail and name the example

#### Scenario: Record with a low panel score
- **WHEN** a record's panel score is 3
- **THEN** the content sync SHALL fail for that example if it is featured or new

### Requirement: Gallery Content Rules
A gallery-grade example SHALL be made for a believable, made-up client and SHALL NOT have Feima Design, Open Design, OpenDesign or HTML Anything as its subject in visible text. It SHALL carry a `lang` tag, and English examples SHALL come first in English listings. The content sync SHALL lint the product names and the `lang` tag.

#### Scenario: Example about the product
- **WHEN** a gallery-grade candidate's visible text names "HTML Anything" as its subject
- **THEN** the content lint SHALL fail it

### Requirement: Complete Pieces
A gallery-grade example SHALL be a complete piece for its kind: a landing page or prototype with five sections or more at desktop and phone; a deck with eight slides or more including a chart and an image slide; a poster at print size with bleed plus a social crop; a social post as a set of post, story and banner. The content sync SHALL lint the counts it can read.

#### Scenario: Short deck
- **WHEN** a gallery-grade deck has six slides
- **THEN** the content lint SHALL fail it with the minimum

### Requirement: Gallery Imagery
Gallery-grade examples of visual kinds (posters, social posts, landing pages and prototypes, menus, and deck title and section slides) SHALL carry real imagery: public-domain or CC0 photos, or AI-generated images. Every image SHALL be listed in the example's `IMAGES.md` with its source URL and licence, or with the model, prompt and date that made it. Images in one design SHALL share one treatment through the design system's image treatment tokens.

#### Scenario: Unlisted image
- **WHEN** an example folder has an image that `IMAGES.md` doesn't list
- **THEN** the content sync SHALL fail and name the file

#### Scenario: Swapped photo keeps the mood
- **WHEN** a user remixes a gallery-grade poster and replaces its photo
- **THEN** the new photo SHALL take the same treatment from the token without further edits

### Requirement: Image Budget
Example images SHALL be WebP, at most 1600 px on the long side, and together at most 400 KB per example.

#### Scenario: Over budget
- **WHEN** an example's images total 650 KB
- **THEN** the content sync SHALL fail with the total and the budget

### Requirement: Image Treatment Token
A design system MAY define `--image-treatment` (a CSS `filter` value) or the pair `--image-duotone-dark` and `--image-duotone-light`. The design-system docs and `DESIGN.md` template SHALL describe them, and the brief SHALL pass them to the agent when present.

#### Scenario: Design system with a treatment
- **WHEN** the active design system defines `--image-treatment`
- **THEN** `prepare_feima_design_brief` SHALL tell the agent to apply it to every photo

### Requirement: Reference Board
For each kind with gallery-grade examples, `packages/content/local/example-references/<kind>.md` SHALL describe three to five admired designs as measurable traits (palette, light range, image share, type pairing, layout) with a link to each, and SHALL NOT include copies of them. The critic SHALL receive the board for a gallery candidate.

#### Scenario: Critic on a poster candidate
- **WHEN** the critic judges a gallery candidate poster
- **THEN** its input SHALL include the poster reference board

### Requirement: Gallery Briefs as Evals
Each gallery-grade example's brief SHALL be added to the evals brief set, so an eval run rebuilds it with the kit and scores the result with the check and the critic.

#### Scenario: Eval run
- **WHEN** `npm run evals` runs the gallery set
- **THEN** each gallery brief SHALL be built and scored, and the report SHALL show the critic verdict and appeal score per brief
