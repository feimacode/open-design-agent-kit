## ADDED Requirements

### Requirement: Quality Rule Catalogue

The kit SHALL ship `packages/content/local/quality-rules.json`, listing each quality rule once with `id`, `title`, `principle`, `source`, `enforcement` (`check`, `critic` or `guidance`), default `severity` and `fix`, and, where they apply, `craft` (a craft doc id and heading) and `critic` (a rubric area).

#### Scenario: Contrast rule
- **WHEN** a contributor looks up `contrast` in the catalogue
- **THEN** it SHALL have source "WCAG 2.2 SC 1.4.3", enforcement `check`, craft `accessibility-baseline` with its colour contrast heading, and critic area `colour-contrast`

### Requirement: Rule IDs

A rule enforced by a check SHALL use its check code as `id`; a rule judged only by the critic SHALL use an id starting `critic:`; a rule stated only in guidance SHALL use an id starting `guide:`.

#### Scenario: Line length before it is checked
- **WHEN** line length is stated in the typography craft doc and nothing checks it
- **THEN** its catalogue id SHALL be `guide:line-length` with enforcement `guidance`

### Requirement: Catalogue Drift Test

A unit test SHALL fail when a check code that the kit can emit has no catalogue entry, or when an entry names a craft doc or heading that does not exist.

#### Scenario: New check without an entry
- **WHEN** a contributor adds a page script that emits `line-length` and no catalogue entry
- **THEN** the unit tests SHALL fail naming `line-length`

### Requirement: Findings Carry Their Rule

Check results and the site audit's saved findings SHALL include, for each finding with a catalogue entry, `rule` with its `title`, `source` and `enforcement`, and the formatted check output SHALL show the source next to the code. The critic's findings MAY include a `rule` id, which SHALL be kept in the critique record when it names a catalogue entry.

#### Scenario: Formatted output
- **WHEN** a check finds body text at 3:1
- **THEN** the formatted output SHALL show the finding as `contrast [WCAG 1.4.3]`

### Requirement: Briefs Name Checked Rules

When a brief includes a craft doc, it SHALL add, for each catalogue rule of that doc with enforcement `check`, one line saying the rule is checked after the build and naming its code.

#### Scenario: Typography doc in a brief
- **WHEN** a brief includes the typography craft doc and the catalogue lists `type-scale` under it
- **THEN** the brief SHALL say `type-scale` is checked after the build

### Requirement: Generated Rule Reference

The repository SHALL contain `docs/reference/quality-rules.md`, generated from the catalogue, grouping rules by principle and showing each rule's source and enforcement; a content check SHALL fail when it is out of date.

#### Scenario: Catalogue changed without regenerating
- **WHEN** a catalogue entry's title changes and the reference is not regenerated
- **THEN** the content check SHALL fail

### Requirement: GitHub Annotation Output

The CLI `check` command SHALL accept `--format text|json|github`, default `text`, with `--json` meaning `--format json`. With `github`, it SHALL print each `error` finding as a `::error` line and each `warning` as a `::warning` line, each with `file` set to the entry path and `title` set to the code and rule title, followed by the summary; exit codes SHALL follow `--fail-on` as before.

#### Scenario: CI run with an error
- **WHEN** `check page.html --format github --fail-on error` finds a `reflow` error
- **THEN** the output SHALL contain a `::error file=page.html,title=reflow` line and the process SHALL exit non-zero
