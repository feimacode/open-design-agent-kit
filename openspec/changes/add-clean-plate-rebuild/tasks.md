## 1. Probe

- [x] 1.0 Probe script and synthetic tests (`ai-art-refine/probe/`, 12 December 2026)
- [ ] 1.1 Run on 5 real pairs from ChatGPT Images and Gemini, plates made in a new chat; tune the drift thresholds and record results here

## 2. Measurement

- [x] 2.1 `cleanPlate.ts`: decode, align (shift search), colour fit, tolerant diff
- [x] 2.2 Blocks: grow, merge by line, classify text vs changed art; ink colour and stroke density
- [x] 2.3 Drift and verdicts (`plate-drift`, `plate-redrawn`)
- [x] 2.4 Kit fill with the detail measure and `plate-fill-busy`

## 3. Tool

- [x] 3.1 `cleanPlate` argument (path, data, ChatGPT file from `add-image-intake`); `plateFile` in ChatGPT; plate saved as `assets/plate-<page>.png` with its measure in `plate-<page>.json`
- [x] 3.2 Steps list measured blocks and say to use the plate as the background; no plate: how to get one on this host
- [x] 3.3 `plateFill` boxes on either call (spec amended)
- [x] 3.4 `origin.plate` in the manifest

## 4. Skills and docs

- [x] 4.1 Routing for "refine/fix this AI poster" in the main, poster and social-post skills; Canva layers route in the integrations skill
- [x] 4.2 Import guide section, tools reference, CHANGELOG, ROADMAP

## 5. Verification

- [x] 5.1 Unit tests from synthetic fixtures (exact, drifted, redrawn, flat and textured fills)
- [ ] 5.2 Live: one ChatGPT poster with an editor plate, one Gemini poster with Canva layers, one flat poster with the kit fill
