Roadmap area: Design quality and steering

## Why

The critic's rubric has eight areas (purpose and hierarchy, typography, colour and contrast, layout and rhythm, copy, states, task, fit), and each says briefly what to look for. The best-known usability guidance, Nielsen's ten heuristics and the Laws of UX, is in the kit's `laws-of-ux` craft doc that the builder reads, but the critic is never told to look for it by name. Reviews that name a heuristic are more specific and easier to act on ("no way back from the confirmation screen: user control and freedom") than general ones.

The critic is the only part of the kit that can judge these principles, since none of them is measurable from a page (design quality survey, 5 December 2026).

## What Changes

- **Named heuristics in the rubric.** The rubric's table gains a "Heuristics to look for" column mapping each heuristic to the area it belongs in:
  - purpose and hierarchy: aesthetic and minimalist design, Hick's law (how many choices compete for the first action), Von Restorff (one element stands out, and it is the right one), recognition rather than recall (visible labels, not icon-only navigation);
  - layout and rhythm: proximity and common region (labels sit with their fields, groups look like groups);
  - copy: match between the system and the real world (the reader's words, not internal terms);
  - states: visibility of system status (current page, selection, progress), help users recognise and recover from errors (what went wrong and what to do);
  - task: user control and freedom (a way back or cancel on every step), error prevention (confirmation or undo for destructive actions), Fitts's law (the main action is big enough and within thumb reach on a phone);
  - fit: consistency and standards (one style per action type, platform conventions on app screens).
- **Optional heuristic on findings.** A finding may name the heuristic in a new optional `heuristic` field, kept in the critique record. Plain-words replies for Desktop and Cowork still don't show it.
- **Same limits.** At most five findings, the brief still wins, and the critic still doesn't repeat what the check reported.
- **Kept in sync.** The rubric source is `packages/content/local/prompts/critique.md`; the existing sync script copies it to every host's critic agent and skill.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `design-critique`: named heuristics per rubric area and the optional `heuristic` field.

## Impact

- `packages/content/local/prompts/critique.md` and the generated copies (`packages/content/scripts/critiqueRubric.mjs` sync); critique record validation in `workspace/critiqueTypes.ts`.
- Docs: design quality guide, CHANGELOG, roadmap.
- Eval: compare finding specificity on the existing critic trial briefs before and after (the "critic on five briefs" trial already on the roadmap).
