## 1. Reader

- [x] 1.1 `generation/designMdSpec.ts`: find front matter and spec-keyed `yaml` blocks, merge, flatten groups, resolve references, return tokens and problems (`gray-matter`'s YAML engine, no new dependency)
- [x] 1.2 Name table to the token contract; `--color-<name>` for unmapped colours; `light`/`dark` groups to scheme tokens
- [x] 1.3 Problems: `design-md-yaml-invalid`, `design-md-duplicate-key`, `design-md-missing-reference`, `design-md-bad-value`

## 2. Resolver and consumers

- [x] 2.1 `resolveDesignSystemTokens`: spec tokens after overrides and before the prose parse; `fromSpec` in the result
- [x] 2.2 Spec `components` into the brief's component recipes
- [x] 2.3 `get_feima_design_design_system_files` reports `format` and problems; local, hosted gateway and serverless catalogue
- [x] 2.4 `designMdFrontMatter` writes `version: alpha` and uses the same table

## 3. Tests and docs

- [x] 3.1 Fixtures: awesome-design-md Stripe, Vercel, Linear (MIT, credited), an interleaved file, a `light`/`dark` file, an invalid one
- [x] 3.2 Round trip for three bundled systems; resolver order with `tokens.css` present
- [x] 3.3 Design systems guide: bring your own DESIGN.md (Stitch, awesome-design-md, getdesign.md); CHANGELOG; ROADMAP
