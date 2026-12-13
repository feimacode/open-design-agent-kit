Roadmap area: Import and export

## Why

The picture route of `import_feima_design_file` (`import/pictureRebuild.ts`) rebuilds a PNG or JPEG by eye: the agent writes HTML with live text and names crops of the original for photos and art. It assumes the parts can be separated. An AI-generated poster can't: the art fills the page and the lettering is painted into it. Any crop of the art carries the old words, so live text laid on top doubles them; leaving the art out loses what the person liked. Text positions and colours are also the agent's estimate, not a measurement.

The fix is a **clean plate**: the same image with the text removed. With it, the plate becomes the page background, and the difference between poster and plate shows exactly where each text block was and what colour it was. People bring images made anywhere, often from a chat that is long gone, so the plate must come from whatever is at hand:

| Source | Where it works | Limits |
|---|---|---|
| An image editor the person has: ChatGPT Images or Gemini, given the image and "remove all text, change nothing else" | Any chat; the image is uploaded again | May move or redraw parts of the art (measured as drift) |
| Canva's `separate-image-layers` (text, objects and background as separate elements), then the existing Canva design import | When the Canva connector is present | Canva says photos convert poorly |
| The kit fills each text box from its surroundings | Every host, including Claude, which can't edit images | Only plain colour and gradients; detailed art smears |

A probe script (project files, `ai-art-refine/probe/`, 12 December 2026) shows the measurement works on synthetic posters: with a plate shifted 6 px, 3% brighter and blurred it still found all 3 text blocks with the right ink colours and 0.4% drift; a plate with a recoloured shape was flagged at 11% drift. The kit fill came within 2 to 5 levels out of 255 of the true background on a gradient, and its detail measure separated a gradient (0.4) from texture (60). Real ChatGPT and Gemini pairs are task 1.1.

## What Changes

- **`cleanPlate` on the picture route.** `import_feima_design_file` takes an optional clean plate (`cleanPlate` as a path, base64 or ChatGPT file). The kit aligns it with the poster (shift search, per-channel colour fit), diffs them with a neighbourhood tolerance so small shifts and softening don't count, groups changed pixels into text blocks merged by line, and measures drift outside the blocks.
- **Measured text blocks in the steps.** The `needs-visual-rebuild` steps list each block's box in page px, its median ink colour and stroke density, and tell the agent to place live text at those boxes with the plate as the page background (`assets/plate.png`), instead of cropping art.
- **Drift verdicts.** Under 2% drift: the plate is used. 2% to 8%: used with a `plate-drift` warning naming where the art changed. Over 8%, or a changed region too large to be text: refused as `plate-redrawn`, and the steps fall back to another source.
- **Getting a plate.** Without one, the steps say how to get one on this host, in order: an image editor (the exact request to paste, which works in a new chat), Canva layers when the Canva connector is listed (upload, `separate-image-layers`, then `import_feima_design_canva_design`), or the kit fill.
- **Kit fill.** The import may ask the kit to make the plate: `plateFill: [boxes]` with the agent's text boxes (on the first call or the rebuild call). The kit measures fine detail in a ring around each box, fills plain ones from their surroundings (coarse-to-fine harmonic fill), and refuses busy ones with `plate-fill-busy`, naming the boxes and suggesting an editor or Canva.
- **Provenance.** `metadata.origin.plate = { source: "editor" | "canva" | "kit-fill", drift, blocks }`; the fidelity check compares plate plus live text with the original as today.

Not in this change: the kit calling image models itself, AI inpainting inside the kit, vectorizing the image (Unlimited-SVG was considered and left for later), the refine pass (`add-ai-image-refine`).

## Capabilities

### New Capabilities
- `clean-plate-rebuild`: rebuilding a picture whose text is painted into its art, from a text-free plate and measured text blocks.

### Modified Capabilities
None. Without `cleanPlate`, `plateFile` or `plateFill`, the picture route behaves as today.

## Impact

- Core: new `import/cleanPlate.ts` (align, diff, blocks, drift, fill) beside `pictureRebuild.ts`; `designFile.ts` passes the plate through; steps text in `composeVisualRebuildSteps`.
- No new dependency: pngjs and the kit's browser are enough (the probe used numpy and Pillow only to test the idea).
- Skills: main, poster and social-post routing for "refine this AI poster"; integrations guide (Canva layers); import guide; tools reference; CHANGELOG; ROADMAP.
