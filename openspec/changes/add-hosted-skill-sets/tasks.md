## 1. Content model

- [x] 1.1 `localPrompts.mjs`: read `hosted`; `forVariant(text, variant)` for `local-only` / `hosted-only` regions (inline and multi-line); `renderPromptBody(prompt, brief, host, variant)`; `promptIsForVariant`
- [x] 1.2 The same for hand-written skills, overviews and curated entries (`curatedEntries.mjs`)
- [x] 1.3 Content check: required `hosted`, valid values, no nested or unclosed regions; unit tests
- [x] 1.4 Hidden-tool list available to content scripts (import or a JSON export of `REMOTE_HIDDEN_TOOLS`); record the choice in design.md

## 2. Mark the sources

- [x] 2.1 `none`: site-audit, recurring, preview, docs
- [x] 2.2 `partial` with regions: design-system-from-url, redesign, showcase, publish, deck-from-source, dashboard, new, the Claude and Codex overviews, card-set, shop-pack, portfolio-review-round
- [x] 2.3 `full`: every other prompt, skill and curated entry
- [x] 2.4 Turn existing "the hosted server has no …" sentences into region pairs

## 3. Builds

- [x] 3.1 `generate-claude-skills.mjs`: hosted render into `packages/claude-plugin/skills`, local render into `packages/claude-plugin-local/skills`; `build-local-plugin.mjs` stops copying skills; both sync checks updated
- [x] 3.2 `generate-codex-skills.mjs`: export the render; `.agents/skills` stays local
- [x] 3.3 `build-chatgpt-plugin.ts --hosted`: hosted Codex render into the zip; smoke test checks no `none` skill is present
- [x] 3.4 `build-directory-plugin.mjs`: unchanged rules on top of the hosted plugin; drop `feima-design-recurring` from `OMITTED_SKILLS` if it is now `none`
- [x] 3.5 Remote sessions list only `full` and `partial` prompts, rendered hosted
- [x] 3.6 Hidden-tool check over every hosted render, wired into `npm run lint` (or the content check) and CI

## 4. Docs and roadmap

- [x] 4.1 `docs/getting-started/claude-and-chatgpt-web.md`: which skills the hosted plugins leave out
- [x] 4.2 Skill authoring notes in `docs/contributing/`: `hosted` field and regions
- [x] 4.3 CHANGELOG line; ROADMAP area 7 to Shipped (In progress until 5.2 and 5.3)

## 5. Verification

- [x] 5.1 Diff local outputs before and after: only region comments removed
- [ ] 5.2 One run each in ChatGPT web (developer mode) and Claude web with the hosted plugin: "audit my website" gets a plain answer that the hosted version can't, with the local route; "make a deck from this PDF" asks for the attachment
- [ ] 5.3 After release: rebuild and resubmit the ChatGPT hosted zip and the Claude directory copy
