## Context

`pictureRebuild.ts` returns `needs-visual-rebuild` steps; the agent writes HTML and names crops; the kit saves crops, writes the page and runs the shared fidelity check (`importFidelity.ts`, a 48-cell grid). Images arrive as PNG, JPEG or WebP and are scaled so the longest side is at most 1600 CSS px.

## Decisions

### Measure text from the plate, read the words by eye

The diff finds where text was and its ink colour; it can't read it. The agent still reads the words (vision models read poster text well) and chooses the font; the kit gives it boxes and colours so placement is measured. OCR in the kit was rejected: another dependency, and worse than the agent on stylised lettering.

### Tolerant diff

A pixel counts as changed when the poster's value falls outside the range of the plate's pixels in a 5×5 neighbourhood, after a per-channel linear colour fit and an integer shift found on a 512 px copy. Strokes are grown into blocks (max filter 7, min filter 3 at 512 px) and blocks on one line are merged when they overlap by half their height and the gap is under 1.2× their height. Blocks over 15% of the page, or with stroke density outside 5–70%, count as changed art, not text.

### Drift as the trust signal

Drift = share of pixels outside text blocks whose plain difference exceeds 15 levels. Thresholds 2% and 8% come from the probe and are constants to tune with the real pairs (task 1.1).

### Kit fill only where it can't be noticed

Detail = mean distance of ring pixels from a 3 px Gaussian blur of themselves. Fill only under 6 (gradient measured 0.4, texture 60). Fill is harmonic (Jacobi iterations) on a coarse copy, upsampled, then refined at full size.

### Run in the kit's browser or Node

The maths is small array work at 512 px plus a full-size fill per box. Implemented in TypeScript over pngjs buffers, decoded through the existing `pictureToPng` for JPEG and WebP, so the hosted gateway runs it too.

## Risks / Trade-offs

- **Editors that redraw.** If ChatGPT or Gemini regenerate rather than edit, drift will be high and the route falls back. Task 1.1 measures this before building.
- **Text over busy art with no editor or Canva.** The kit fill refuses; the person gets today's picture route plus a clear reason.
- **Watermarks.** A visible Gemini watermark stays in the plate; the kit never removes it (see `add-ai-image-refine`).
