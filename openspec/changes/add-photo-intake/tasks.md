## 1. Photo sets

- [ ] 1.1 `packages/core/src/photos/photoSet.ts`: set store under the project (photos/, set.json), add/list, limits (500 photos, 40 MB each); tests
- [ ] 1.2 Metadata read before stripping: EXIF DateTimeOriginal, orientation (apply to pixels), size, optional GPS kept only in set.json; reuse `portfolio/images.ts` sniff and strip; tests with fixture JPEGs
- [ ] 1.3 HEIC to JPEG through sharp when available, clear error otherwise
- [ ] 1.4 Difference hash for duplicate groups, Laplacian variance for blur, histogram for exposure; tests

## 2. Sources

- [ ] 2.1 `file` and `folder` (local only) sources; `url` download with type and size checks and a sign-in page detector; `data` with the 4 MB / 10 per call caps; tests
- [ ] 2.2 Gateway upload page: signed 30-minute link per project and set, multi-file and folder drop, progress, caps; tests in mcp-gateway
- [ ] 2.3 Check what each host gives a tool for attached files (ChatGPT file params, claude.ai attachments) and wire any link it gives into `url`; record findings in design.md

## 3. Tools

- [ ] 3.1 `import_feima_design_photos` and `get_feima_design_photo_set` in the MCP server and VS Code schemas; CLI `photos import` and `photos show`
- [ ] 3.2 Contact sheets: 6×4 numbered thumbnails grouped by day, marks for duplicates and quality flags; returned as images
- [ ] 3.3 `small` flag and preview note for `url` photos

## 4. Docs

- [ ] 4.1 "Photos for albums" guide: local folder, Dropbox/OneDrive/Google Drive connectors, Google Photos picker, iCloud export, upload page; docs check passes
