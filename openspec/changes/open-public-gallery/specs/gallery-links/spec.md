## ADDED Requirements

### Requirement: One Switch Makes the Gallery Public
`live` in `gallery-site.json` SHALL govern search indexing as well as the kit's links. While it is `false`, every page the gallery writes SHALL carry `noindex`, and the build SHALL write no sitemap. While it is `true`, no hub or design page SHALL carry `noindex`, and the build SHALL write `sitemap.xml`. No workflow input or build option SHALL override this for a deployed site.

#### Scenario: Not live
- **WHEN** the site is deployed with `live: false`
- **THEN** every hub and design page SHALL carry `noindex` and there SHALL be no sitemap

#### Scenario: Live
- **WHEN** the site is deployed with `live: true`
- **THEN** the hubs and design pages SHALL have no `noindex` tag and SHALL be listed in the sitemap

### Requirement: Frames and Copies
A page the gallery shows inside a frame SHALL always carry `noindex`, so that a search result opens the design's own page. An `artifact.html` or a download file SHALL never carry it, since people copy those files as they are.

#### Scenario: Artifact page
- **WHEN** the site is built with `live: false`
- **THEN** an example's `preview.html` SHALL carry `noindex` and its `artifact.html` SHALL be the example's page unchanged
