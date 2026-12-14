# Rule corpora

Pages that pin down what the quality rules should and shouldn't flag (openspec add-quality-scorecard). A unit test (`packages/core/src/test/unit/ruleCorpora.test.ts`) runs the page preflight over both at 1440 × 900:

- **`good/pages.json`** lists 20 of the kit's own examples (`packages/content/local/examples/<id>/example.html`, MIT, in this repository). Each must have no error, and no taste or rhythm warning unless `allowed` names it with a reason. The 3D examples (three.js) and the two experiment-readout variants whose layout needs Tailwind from a CDN are left out; the rest render without the network (web fonts fall back).
- **`bad/<code>.html`** is one small page per taste and rhythm rule, written for this corpus. Each must trip its own rule and no other taste or rhythm rule.

When you add a taste or rhythm rule, add its bad page. When a rule starts flagging a good page, fix the rule, or list the warning in `allowed` with the reason if the page really uses that look on purpose.
