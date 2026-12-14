## ADDED Requirements

### Requirement: Rule Corpora

The repository SHALL contain known-good pages under `evals/rules/good/`, each with an `expected.json` listing any warnings it is allowed and why, and one known-bad page per checked rule under `evals/rules/bad/`. A unit test SHALL run the page preflight over both and fail when a good page has an `error` or an unlisted taste or rhythm warning, when a bad page does not trip its rule, or when it trips a different taste rule.

#### Scenario: Rule drifts into false alarms
- **WHEN** a change to `card-row` makes it fire on a known-good page that doesn't list it
- **THEN** the unit test SHALL fail naming the page and the rule

#### Scenario: Rule goes silent
- **WHEN** a change makes `gradient-text` stop firing on `evals/rules/bad/gradient-text.html`
- **THEN** the unit test SHALL fail

### Requirement: Per-Rule Comparison

When an eval run includes both the kit arm and the bare arm, RESULTS.md SHALL include a table giving, for each check code that fired in either arm, the share of designs it fired on in each arm, sorted by the difference.

#### Scenario: Two-arm run
- **WHEN** a run with `--arm both` completes
- **THEN** RESULTS.md SHALL contain the per-rule table for that run

### Requirement: Blind Preference

With `--judge`, the eval runner SHALL show a judge model, for each brief and repeat that produced a design in both arms, the brief and the two designs' first screenshots in random order without arm labels, and record its pick (first, second or same) and one sentence. RESULTS.md SHALL report the kit arm's wins, ties and losses.

#### Scenario: Labels hidden
- **WHEN** the judge prompt is built
- **THEN** it SHALL contain no arm name, no kit rule name and no file path

### Requirement: Quality Scorecard

`npm run evals:scorecard` SHALL write `evals/SCORECARD.md` with the latest taste calibration rate per rule, the latest per-rule comparison, the latest blind preference counts and the critic verdict mix, each with its date and kit version.

#### Scenario: No two-arm run yet
- **WHEN** the scorecard is generated before any two-arm run
- **THEN** those sections SHALL say no result yet and the others SHALL still be filled
