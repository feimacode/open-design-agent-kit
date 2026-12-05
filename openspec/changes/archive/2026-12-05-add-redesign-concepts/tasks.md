## 1. Exploration

- [x] 1.1 `redesign` input on `prepare_feima_design_exploration` (MCP, VS Code, gateway); refuse without `content.json`
- [x] 1.2 Pitch range directions `keep`, `refresh`, `bold` in `explorationPlan.ts`; `count` 2 = keep + bold
- [x] 1.3 Direction instructions reuse the brief's redesign section

## 2. Checks

- [x] 2.1 Concepts register as redesigns; before/after per concept
- [x] 2.2 `concepts-too-similar` and `concept-audit-open` in the exploration comparison

## 3. Skills, docs and evals

- [x] 3.1 Redesign and explore skills; hand-off to the showcase `client-pitch` preset
- [x] 3.2 Docs: redesign guide, explorations guide, CHANGELOG
- [ ] 3.3 Eval: `redesign-trattoria` with three concepts

## Notes from the implementation

- 1.1: VS Code passes the input through to core, so only its schema changed; the gateway refuses it until the content inventory exists (extraction there takes a measured source).
- 1.3: the redesign section now also lists the inventory's facts (phones, emails, addresses, hours, prices), in single redesign briefs too.
- 2.1: concepts are redesigns through the redesign section (`data-od-redesign` on `<body>`); each concept gets the extraction's home page screenshot as its base screen so the before/after page works on it.
- 2.2: `concepts-too-similar` compares the pages' element skeletons (tags and depth, no classes, colours or text), warning at 90% the same; `concept-audit-open` reads each concept's before/after manifest, and names concepts not yet compared.
