## 1. ChatGPT file parameters

- [x] 1.1 `file` and `plateFile` arguments with the four-property file schema; `_meta["openai/fileParams"]` on `import_feima_design_file` (local server and gateway)
- [x] 1.2 Download with guards: HTTPS only, 20 MiB cap, timeout, type sniffed from the bytes; saved under `imports/uploads/`
- [x] 1.3 Unit tests with a fake download URL; schema test against the Scan Tools rules

## 2. Upload link

- [x] 2.1 `request_feima_design_upload`: hosted: the signed photo upload page (30 minutes, pictures only) under `.photo-uploads/design-<name>/`; local: the upload folder (spec amended)
- [x] 2.2 Gateway upload page worded for designs when the set is `design-*`; no local drop page (the person saves into the folder)
- [x] 2.3 `list_feima_design_uploads` (recent uploads in this workspace, newest first)
- [x] 2.4 Tests: link guards are the existing photo upload tests; listing and file-name guards in `cleanPlate.test.ts`

## 3. Skills and docs

- [x] 3.1 Main, poster and social-post skills: how the image gets in, per host; no base64 of images the model only sees
- [x] 3.2 Import guide, tools reference, CHANGELOG, ROADMAP

## 4. Verification

- [ ] 4.1 Live in ChatGPT web (hosted): a generated image and an uploaded image reach the import
- [ ] 4.2 Live in Claude chat without a folder: the upload link round trip
