## 1. Links for every hosted file

- [x] 1.1 `HOSTED_FILE_TOOLS` (artifact and board exports) run the snapshot and link step; files in `exports/` folders count; `.excalidraw`, `.tldr`, `.mmd` are downloadable
- [x] 1.2 Folder exports (`site`, `claude-design`, `claude-slides`) zipped beside the folder (`zipFolder` in core) and linked once
- [x] 1.3 The link block: Markdown links named by file name, "never a path", new export makes new links; tests in `remote.test.ts`

## 2. No paths or hidden tools in hosted text

- [x] 2.1 `prepareShow` takes `hosted`: points to the viewer link, not `open_feima_design_preview`
- [x] 2.2 No cloud-sandbox note when `ctx.hosted`
- [x] 2.3 `voice.md`: hosted-only alternative for the file location and **Files** list lines; `npm run sync-content`
- [x] 2.4 Gateway server instructions: links as Markdown links named by file name

## 3. Builds

- [x] 3.1 Copilot plugin copies skills and agents from `packages/claude-plugin-local` (it had the hosted render since add-hosted-skill-sets)
- [x] 3.2 VS Code instructions get the local render of the voice; the voice check compares each rendered overview with its variant

## 4. Checks

- [x] 4.1 Gateway end-to-end test: PNG link downloads as an attachment, site export gives one `site.zip`, board Excalidraw export gives a link, show names no hidden tool, no server path in any reply
- [ ] 4.2 Live: in ChatGPT web (developer mode, hosted connector) make a poster, export PDF and PNG, and click both links (needs the gateway redeployed)
- [ ] 4.3 Live: the same in Claude web with the hosted connector
- [ ] 4.4 Live: a PowerPoint export through the job status tool in one of them
