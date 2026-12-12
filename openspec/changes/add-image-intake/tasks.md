## 1. ChatGPT file parameters

- [ ] 1.1 `file` and `cleanPlate` arguments with the four-property file schema; `_meta["openai/fileParams"]` on `import_feima_design_file` (local server and gateway)
- [ ] 1.2 Download with guards: HTTPS only, 20 MiB cap, timeout, type sniffed from the bytes; saved under `imports/<name>/source/`
- [ ] 1.3 Unit tests with a fake download URL; schema test against the Scan Tools rules

## 2. Upload link

- [ ] 2.1 `request_feima_design_upload`: single-use token, 15-minute expiry, import formats only, size cap
- [ ] 2.2 Drop page on the local preview server and on the gateway (project-scoped); shows the saved path
- [ ] 2.3 `list_feima_design_uploads` (recent uploads in this workspace, newest first)
- [ ] 2.4 Tests: expired and reused tokens refused, wrong types refused, path stays under the designs folder

## 3. Skills and docs

- [ ] 3.1 Main, poster and social-post skills: how the image gets in, per host; no base64 of images the model only sees
- [ ] 3.2 Import guide, tools reference, CHANGELOG, ROADMAP

## 4. Verification

- [ ] 4.1 Live in ChatGPT web (hosted): a generated image and an uploaded image reach the import
- [ ] 4.2 Live in Claude chat without a folder: the upload link round trip
