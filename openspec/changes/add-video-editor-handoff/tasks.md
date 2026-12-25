## 1. Package

- [x] 1.1 `export/videoPackage.ts`: MP4, `.vtt`, `.srt`, WAV stems, layer MOVs, MOTION.md, README with cue list
- [x] 1.2 MCP server, gateway download link, CLI, VS Code export menu

## 2. Editors and Canva

- [x] 2.1 README import notes for five editors; integrations list entry
- [ ] 2.2 Probe the Canva connector with a kit MP4 (`upload-asset-from-url`, `create-video`); record the result; skill offer if it works. Not run: it needs the MP4 at a public HTTPS URL and writes to the user's Canva account; the Canva entry's caveat and the craft doc say not to offer it until it passes (the connector also lists `import-claude-motion-from-url`, worth trying first).

## 3. Verification

- [x] 3.1 Unit tests: package contents with and without captions, sound and layers
- [ ] 3.2 Live: open the package in two editors and place the captions and logo layer
