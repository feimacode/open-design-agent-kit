Roadmap area: Design quality and steering, Import and export

## Why

Once an AI poster is rebuilt with live text on a clean plate (`add-clean-plate-rebuild`), the person has an editable copy of a design they already think looks cheap: a popular ChatGPT thread (December 2026) says AI posters look like scratch-off tickets. A copy alone doesn't answer that. The value is the refine step: the kit's type, hierarchy, contrast and checks applied to art the person likes. Three things stand in the way today:

- **The fidelity check rewards copying.** After the replica, any improvement lowers the import-fidelity score. The import's next step is the structure pass; nothing says "now improve it" or how to show the improvement.
- **Contrast over art isn't checked.** Poster preflight skips text on image, gradient or translucent backgrounds and reports only a count ("check those by eye", `poster/pageScripts.ts`). On an AI poster that is every word.
- **Provenance.** The kit doesn't record that the art is AI-generated or by which tool. Gemini free and AI Pro images keep a visible watermark; ChatGPT images carry C2PA content credentials when not stripped. Print resolution is already checked (`image-ppi` covers `<img>` and CSS backgrounds), but only at export, after the person has picked a print size.

## What Changes

- **Refine pass.** After an AI-image import (origin has a plate, or the person says the image is AI-made), the skills offer one refine round: swap the painted lettering's stand-in fonts for the active design system's type (or a recommended system); one clear headline and readable details; spacing on the system's scale; slop rules and checks as on any kit design. The replica stays version 1 in the library, and the result is shown with `compare_feima_design_before_after` against it. The import-fidelity score is not used to judge the refined version.
- **Contrast over images.** The check measures text on image and gradient backgrounds instead of skipping it: render the page with the text hidden, sample the pixels under each text box, and test the text colour against the 10th and 90th percentile luminance there. A failure suggests a scrim, a text shadow, or moving the block to a quieter part of the art; the steering verb "sturdier" applies it. Text on backgrounds that can't be rendered still reports as unchecked.
- **Provenance.** `metadata.origin.generator`: `chatgpt` when the file carries OpenAI C2PA credentials, otherwise the person's answer (`chatgpt`, `gemini`, `other`, `unknown`), asked once. The skills never crop, cover or remove a visible watermark; the person decides. Ownership (`origin.ownership`, already asked before public links, shops and templates) defaults to the person's answer as today.
- **Resolution up front.** When a plate is saved, the reply states the largest print size it supports at 150 ppi and 300 ppi, so the person picks sizes knowing the limit; screen and social sizes are unaffected.
- **Guide.** "Refine an AI-generated poster" in the posters guide: bring the image in, get a plate, rebuild, refine, export.

Not in this change: generating images, upscaling, an "art first" route where the kit writes the image prompt (it suits new work and can follow later).

## Capabilities

### New Capabilities
- `ai-image-refine`: improving a rebuilt AI-generated poster in the design system, checking text over its art, and recording where the art came from.

### Modified Capabilities
None formally. The contrast check gains measurement over image and gradient backgrounds; designs without such text are unaffected.

## Impact

- Core: `poster/pageScripts.ts` contrast over images (render with text hidden, sample under boxes); C2PA presence read in `import/designFile.ts` (JUMBF box in PNG `caBX` or JPEG APP11, presence and claim generator only, no validation).
- Skills: main, poster, social-post and edit (refine round, before and after); critique rubric line for text legibility over art.
- Docs: posters guide section, checks reference, CHANGELOG, ROADMAP.
