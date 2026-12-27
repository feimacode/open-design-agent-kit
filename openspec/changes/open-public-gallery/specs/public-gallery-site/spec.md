## ADDED Requirements

### Requirement: Gallery Deploys from dev
The Gallery workflow SHALL be able to deploy from the `dev` branch. While `gallery-site.json` has `live: true`, a push to `dev` that changes the gallery's content or its build SHALL deploy the site. While `live` is `false`, the workflow SHALL run only by hand.

#### Scenario: Merge while live
- **WHEN** the gallery is live and a pull request that changes `packages/content/local/examples/` merges into `dev`
- **THEN** the workflow SHALL build and deploy the site without anyone starting it

#### Scenario: Merge while not live
- **WHEN** `live` is `false` and the same pull request merges
- **THEN** nothing SHALL be deployed

#### Scenario: Failed build
- **WHEN** a build fails
- **THEN** the site deployed before it SHALL stay up unchanged

### Requirement: Gallery Address
The site's address SHALL come from `url` in `gallery-site.json`, for the site's own absolute links and for the kit's. The build SHALL fail when the address GitHub Pages reports differs from it while the gallery is live.

#### Scenario: Address changed in one place only
- **WHEN** the gallery is live, `url` names our own domain, and Pages still serves the default address
- **THEN** the build SHALL fail and name both addresses

### Requirement: First Version on Each Page
A design's page SHALL name the kit version that first includes the design. A design not yet in a stable release SHALL say so.

#### Scenario: Unreleased example
- **WHEN** a visitor opens the page of an example merged after the last stable release
- **THEN** the page SHALL say it comes with the next release

### Requirement: Link Previews
Each hub and design page SHALL carry `og:title`, `og:description`, `og:image` and the matching `twitter:card` tags. The image SHALL be 1200×630 and show the design. Without a browser at build time the image tag SHALL be left out rather than point to a missing file.

#### Scenario: Design page posted on a social site
- **WHEN** someone posts a design page's address
- **THEN** the preview SHALL show the design's picture, its title and a one-line description

### Requirement: Report Link
Every design page SHALL have a **Report** link that opens the repository's gallery report form with the page's address filled in. The form SHALL ask for the reason: rights, safety, broken, or other.

#### Scenario: Reporting a rights problem
- **WHEN** a visitor clicks **Report** on a design's page
- **THEN** a GitHub issue form SHALL open with that page's address in it and a rights option

### Requirement: Creators Guide
The docs SHALL include a guide for people who want their designs in the gallery. It SHALL say what makes a gallery design, which images may be used and how to record them, what may not be included, what the licence lets others do, and what becomes public. It SHALL be readable without knowing git.

#### Scenario: Designer without git experience
- **WHEN** a designer reads the guide
- **THEN** they SHALL learn whether their design qualifies and what they would be agreeing to, before any step that needs GitHub

### Requirement: Brand Notice
The page of a design system named after a company or product SHALL say that it is not affiliated with or endorsed by it, and that names and trademarks belong to their owners. Its entry in `gallery.json` SHALL carry the same notice. The name SHALL come from `brand` in the design system's descriptor row, and the content check SHALL fail when a row of kind `brand` has none.

#### Scenario: Brand-inspired design system
- **WHEN** a visitor opens the page of the Stripe design system
- **THEN** it SHALL say "Inspired by Stripe. Not affiliated with or endorsed by Stripe."

#### Scenario: Style with no brand
- **WHEN** a visitor opens the page of the Minimal design system
- **THEN** it SHALL show no brand notice

#### Scenario: New brand without a name
- **WHEN** a design system of kind `brand` is added without `brand`
- **THEN** the content check SHALL fail and name it

### Requirement: Licences and Credits
Every page SHALL link to `licences/`, which SHALL name each project whose work the gallery shows, what it is used for, its licence, and the full licence text. The texts SHALL ship with the content packages in `notices/`, and the content check SHALL fail when a licence text has no row in `notices/sources.json`, a row has no text, or bundled content is made from another project that has no row. An entry that only points to a project needs none.

#### Scenario: Whose work is this
- **WHEN** a visitor opens Licences and credits
- **THEN** Open Design SHALL be listed as Apache-2.0 with a link to that licence's text

#### Scenario: New source without its licence
- **WHEN** a synced example states an MIT upstream that `sources.json` doesn't list
- **THEN** the content check SHALL fail and name the upstream and the example
