## 1. Decide

- [ ] 1.1 Read the current HyperFrames release: markup changes, project file format, licences and installed size of `@hyperframes/lint` and `@hyperframes/shader-transitions`; record the decision in design notes

## 2. Recipe

- [ ] 2.1 Update the recipe and example to the pinned markup; NOTICE
- [ ] 2.2 Shader transitions on the virtual clock; cross-fade fallback

## 3. Interop

- [ ] 3.1 Lint in the motion preflight (if adopted)
- [ ] 3.2 Project ZIP import through `import_feima_design_file`
- [ ] 3.3 `format: "hyperframes"` export with MOTION.md

## 4. Verification

- [ ] 4.1 Old-markup designs export unchanged; identical frames across two exports with a shader transition
- [ ] 4.2 Round trip kit to ZIP to kit; one OpenMotion-made ZIP imported
- [ ] 4.3 Live: a kit ZIP opened in HyperFrames' own studio
