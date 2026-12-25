## 1. Format

- [ ] 1.1 Read OpenMotion's `docs/motion-md.md` at a pinned commit and record the sections and shot-table columns the kit writes; NOTICE credit
- [ ] 1.2 `generation/motionDoc.ts`: parse the shot table, write a draft, tolerate extra columns and sections
- [ ] 1.3 MOTION.md template in the film craft doc, with Brand Kit and Design pointing at the design system

## 2. Kit behaviour

- [ ] 2.1 `motion-doc-drift`, `motion-doc-missing` and `motion-doc-unreadable` in the film checks
- [ ] 2.2 `MOTION.draft.md` from `inspect_feima_design_reference_video`; brief line to finish it
- [ ] 2.3 Brief includes MOTION.md on remix and edit, with invariants and replaceable inputs; export results name it

## 3. Skills and docs

- [ ] 3.1 HyperFrames recipe and main skill motion lines write MOTION.md after the first build
- [ ] 3.2 Tools reference, CHANGELOG, ROADMAP

## 4. Verification

- [ ] 4.1 Unit tests: parse a hand-written OpenMotion Motion.md, drift and missing findings, draft from fixture facts
- [ ] 4.2 Round trip: a kit MOTION.md read by an agent with OpenMotion's recreate skill, and one of OpenMotion's repository Motion.md files read by the kit's brief
