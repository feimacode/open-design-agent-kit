## ADDED Requirements

### Requirement: Second-Wave Examples
The kit SHALL ship 18 wave 2 examples in three batches: print for life events, office and school, and social and marketing. Each SHALL be made with the kit's own skills from a written brief that names two colours and one style word, SHALL be for a believable made-up client, and SHALL have a passing `gallery-grade.json`.

#### Scenario: Example listed
- **WHEN** a wave 2 example is added to the catalogue
- **THEN** its `gallery-grade.json` SHALL show the check passed, a critic `ship` with appeal 4 or more, and a panel score of 4 or more

### Requirement: Sets Where The Category Is A Set
Where Canva's category is sold as a set, the example SHALL be a set: the wedding invitation with its RSVP card, the business card front and back, the greeting card front and inside, the calendar cover and 12 months, the Instagram Story set of three, and the Facebook post with its event cover.

#### Scenario: Remix a set
- **WHEN** a user remixes a set example
- **THEN** every page of the set SHALL be copied and SHALL export at its own size

### Requirement: Original Designs Only
Wave 2 examples SHALL NOT copy or trace a Canva template's layout, artwork or copy. Briefs MAY borrow Canva's categories and the style words of its template titles.

#### Scenario: Review a brief
- **WHEN** a wave 2 brief is written
- **THEN** it SHALL describe our own client, copy and layout, and name no Canva template

### Requirement: Wave 2 Replacements
The résumé SHALL replace `resume-modern`, the invoice SHALL replace `invoice`, and the email newsletter SHALL replace `email-marketing` in `example-tiers.json`.

#### Scenario: Gallery after the wave
- **WHEN** all 18 wave 2 examples are listed
- **THEN** `resume-modern`, `invoice` and `email-marketing` SHALL be hidden
