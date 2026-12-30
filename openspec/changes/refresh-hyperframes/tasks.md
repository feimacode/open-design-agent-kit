## 1. Decide

- [x] 1.1 Read the current HyperFrames release: markup changes, project file format, licences and installed size of `@hyperframes/lint` and `@hyperframes/shader-transitions`; record the decision in design notes

## 2. Recipe

- [x] 2.1 Update the recipe and example to the pinned markup; NOTICE (recipe = host override; the vendored example already uses this markup; provenance in README)
- [ ] 2.2 Shader transitions on the virtual clock; cross-fade fallback. Partly: compositions film deterministically and warn `shader-transition-fallback`, but HyperShader scenes need HyperFrames' engine bridge to composite (see design.md)

## 3. Interop

- [x] 3.1 Lint in the motion preflight (if adopted): not adopted, reason in design.md
- [x] 3.2 Project ZIP import through `import_feima_design_file`
- [x] 3.3 `format: "hyperframes"` export with MOTION.md

## 4. Verification

- [x] 4.1 Old-markup designs export unchanged; identical frames across two exports with a shader transition (checked by hand with @hyperframes/shader-transitions 0.10.70 and GSAP; the unit test uses a stand-in timeline)
- [x] 4.2 Round trip kit to ZIP to kit; one OpenMotion-made ZIP imported (a hand-built project ZIP in OpenMotion's layout; no real OpenMotion ZIP was available)
- [ ] 4.3 Live: a kit ZIP opened in HyperFrames' own studio
