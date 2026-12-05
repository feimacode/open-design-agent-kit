## 1. Rule corpora

- [ ] 1.1 `evals/rules/good/`: about 20 known-good pages with `expected.json`; sources and licences recorded
- [ ] 1.2 `evals/rules/bad/<code>.html` for every checked rule
- [ ] 1.3 Unit test over both corpora

## 2. Comparison and judge

- [ ] 2.1 Per-rule table in RESULTS.md for two-arm runs
- [ ] 2.2 `--judge`: blind pairwise preference with random order, win, tie and loss counts
- [ ] 2.3 `npm run evals:scorecard` writes `evals/SCORECARD.md`

## 3. First results

- [ ] 3.1 `npm run calibrate:taste -- --write`; commit `taste-calibration.json` and results
- [ ] 3.2 Set `EVALS_BASE_URL`, `EVALS_MODEL` and `EVALS_API_KEY`; run the Evals workflow with `--arm both --judge`; commit RESULTS.md and the scorecard

## 4. Docs

- [ ] 4.1 `evals/README.md`, design quality guide, CHANGELOG; roadmap
