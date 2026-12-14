## Context

`npm run evals` runs fixed briefs through an agent and scores each design with the kit's check and, where available, the critic. The api loop runs the same briefs with and without the kit on any OpenAI-compatible endpoint. `calibrate:taste` loads hand-made and AI-default sites and records how often each taste rule fires.

## Goals / Non-Goals

**Goals:** each rule has a test against false alarms and against going silent; the kit's effect is reported per rule and as a blind preference, with dates.

**Non-Goals:** a single quality score (it would hide which rules matter); human rating panels; judging with the kit's own critic (it knows the kit's rubric, so it would favour the kit's arm).

## Decisions

### Corpora in the repository

Pages are saved with inline styles and no scripts, so the tests run offline in CI and in the container. Hand-made pages are included only with a licence that allows it; otherwise they stay in the calibration set, which fetches live.

### Blind pairwise, not absolute scores

Models rate single designs inconsistently but pick between two more reliably. Random order and hidden labels stop the judge learning which arm is which. "Same" is allowed so a weak preference is not forced.

### Judge separate from the critic

The critic is part of the kit's arm. The judge gets only the brief and two screenshots, and a fixed short prompt that names no kit rule.

## Risks / Trade-offs

- **Cost.** A two-arm run with the judge on eight briefs, two repeats, is about 48 model sessions. It runs by hand, not on pull requests.
- **Overfitting to the corpus.** Rules tuned to pass a fixed good set can still misfire elsewhere. The calibration on live hand-made sites remains the gate for audits.

## Implementation notes

- **Good corpus by reference.** `evals/rules/good/pages.json` lists 20 of the kit's own examples rather than copying pages in, so the corpus can't drift from what ships; sources and licence are this repository's (MIT). Two kit examples that set a serif heading in place were changed to declare `--font-display`.
- **Bad corpus scope.** One page per taste and rhythm rule (22 pages), the rules that are judgement calls. Accessibility and layout rules are covered by their own fixture tests.
- **Judge endpoint.** `--judge` reuses the api loop's endpoint (`EVALS_BASE_URL`, `EVALS_MODEL`), which must accept images.
- **Not run here.** Tasks 3.1 and 3.2 need network access and the eval secrets, so the first SCORECARD.md says no evidence yet.
