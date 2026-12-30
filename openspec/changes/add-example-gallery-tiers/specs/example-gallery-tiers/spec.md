## ADDED Requirements

### Requirement: Example Tiers
Each remixable example SHALL have a gallery tier: `featured`, `listed` or `hidden`. Tiers SHALL be set in `packages/content/local/example-tiers.json`, keyed by example id, each entry with a `tier` and an optional one-line `reason`. An example not named in the file SHALL be `listed`. The content index SHALL expose the tier on each example entry as `galleryTier`.

#### Scenario: Unnamed example is listed
- **WHEN** the catalog loads an example that `example-tiers.json` doesn't name
- **THEN** its entry SHALL have `galleryTier` `listed`

#### Scenario: Unknown id fails the sync
- **WHEN** `example-tiers.json` names an id that is not an example in the synced catalog
- **THEN** the content sync SHALL fail and name the id

### Requirement: Replacing an Upstream Example
An entry in `example-tiers.json` MAY list `replaces`: ids of examples it supersedes. When the replacing example is `listed` or `featured`, every example it replaces SHALL be treated as `hidden`, with the reason "replaced by <id>". When the replacing example is `hidden`, the examples it replaces SHALL return to their own tier. An explicit tier on a replaced example SHALL win over the automatic one.

#### Scenario: Replacement hides the original
- **WHEN** `poster-gig-night` is `featured` with `replaces: ["poster-hero"]`, and `poster-hero` has no entry
- **THEN** `poster-hero` SHALL have `galleryTier` `hidden` and reason "replaced by poster-gig-night"

#### Scenario: Hiding the replacement restores the original
- **WHEN** `poster-gig-night` is changed to `hidden`
- **THEN** `poster-hero` SHALL be `listed` again

#### Scenario: Replacement of a missing example
- **WHEN** `replaces` names an id that is not an example
- **THEN** the content sync SHALL fail and name the id

### Requirement: Listings Honour the Tier
Every listing of examples SHALL leave hidden examples out and SHALL show featured examples first, in the order `example-tiers.json` lists them, then listed examples in their usual order. Listings are the gallery hub and `gallery.json`, `show_feima_design_examples` and its text fallback, `list_feima_design_skills` with `remixableOnly`, VS Code's gallery, the remixable-examples reference and the MCP prompts.

#### Scenario: Picker leads with featured examples
- **WHEN** the agent calls `show_feima_design_examples` with no query
- **THEN** the featured examples SHALL come first and no hidden example SHALL appear

#### Scenario: Hidden example still remixes
- **WHEN** the agent calls `remix_feima_design_example` with the id of a hidden example
- **THEN** the remix SHALL succeed as for any other example

### Requirement: Hidden Examples on Request
The gallery hub SHALL say how many examples are hidden and offer a link that shows them, each with its reason.

#### Scenario: Gallery shows hidden on request
- **WHEN** a visitor opens the examples hub's "show hidden" link
- **THEN** the hidden examples SHALL be shown, each with its reason

### Requirement: Featured Examples Pass the Check
A featured example SHALL have no error-severity findings in the committed example scorecard. The content sync SHALL fail when a featured example has an error in the scorecard or is missing from it.

#### Scenario: Featured example with an error
- **WHEN** the scorecard records an `overflow` error for a featured example
- **THEN** the content sync SHALL fail, naming the example and the finding

### Requirement: Example Scorecard
`scripts/check-examples.ts` SHALL run `check_feima_design_artifact` on every example at its real size: decks on every slide, cards and posters at their declared size, pages at desktop and phone. It SHALL write a JSON scorecard (per example: tier, error and warning counts, finding codes) and a Markdown summary, and with `--write` SHALL update the committed scorecard in `packages/content/local/`.

#### Scenario: Scorecard run
- **WHEN** a contributor runs the scorecard script
- **THEN** every example SHALL appear in the scorecard with its tier and finding counts, and the summary SHALL list the examples with errors grouped by tier

### Requirement: Scorecard Without the Network
The scorecard SHALL serve the CDN scripts examples load from local package copies, so the result doesn't depend on the network, and SHALL record which examples used a substitute.

#### Scenario: Example that loads Tailwind's CDN
- **WHEN** an example loads `cdn.tailwindcss.com`
- **THEN** the check SHALL run with the local substitute and the scorecard SHALL mark the example as checked with a substitute

### Requirement: Scorecard in CI
CI SHALL run the example scorecard on pull requests that change `packages/content/`, post its findings as GitHub annotations, and fail only when a featured example has an error. A weekly run on `dev` SHALL report any featured example that gained an error and a committed scorecard older than the last content sync.

#### Scenario: Pull request breaks a featured example
- **WHEN** a pull request changes a featured example so it clips its headline
- **THEN** the CI job SHALL fail with an annotation on that example

#### Scenario: Pull request with errors on a listed example
- **WHEN** a pull request leaves a listed (not featured) example with errors
- **THEN** the CI job SHALL report the errors as annotations and pass
