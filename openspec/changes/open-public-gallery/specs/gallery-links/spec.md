## ADDED Requirements

### Requirement: One Switch Makes the Gallery Public
`live` in `gallery-site.json` SHALL govern search indexing as well as the kit's links. While it is `false`, every page SHALL carry `noindex` and the build SHALL write no sitemap. While it is `true`, no page SHALL carry `noindex`, except the pages of hidden designs, and the build SHALL write `sitemap.xml`. No workflow input or build option SHALL override this for a deployed site.

#### Scenario: Not live
- **WHEN** the site is deployed with `live: false`
- **THEN** every page SHALL carry `noindex` and there SHALL be no sitemap

#### Scenario: Live
- **WHEN** the site is deployed with `live: true`
- **THEN** the hubs and design pages SHALL have no `noindex` tag and SHALL be listed in the sitemap
