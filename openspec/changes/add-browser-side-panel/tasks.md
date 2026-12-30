## 1. Probes

- [ ] 1.1 Claude side panel: which kit route ran in Iven's 23 December run (serverless skills, hosted connector or local), and what the client sends in `initialize` on the hosted route
- [ ] 1.2 Claude side panel: can the artifact tools take a remote picture by link (Canva export link), so the serverless route gets full-size pictures
- [ ] 1.3 ChatGPT extension side chat: are the hosted plugin's tools offered, and can the agent read and click the tab
- [ ] 1.4 Canva template click in the Claude side panel on a free template: button found, new design address read, nothing else changed

## 2. Canva import

- [x] 2.1 Export links: already there (`pptx.fileUrl`, `pngs[].fileUrl`, downloaded on the hosted route from Canva's export host only); no new input
- [x] 2.2 Template reply (`canvaDesign.ts`, `canvaLink.ts`) gives the template link as a Markdown link and what to paste back
- [x] 2.3 Unit test: template reply link and side-panel click (export link allow/refuse already covered in canvaSource tests)

## 3. Skills

- [x] 3.1 "In a browser side panel" section in `packages/content/local/overview/SKILL.md`: open tab first, routes, template click with consent, no page captures when an export link exists, results in a tab, short replies
- [x] 3.2 Hosted and local renders (`npm run sync-content`); serverless skill unchanged (it has no Canva import), ChatGPT wording to revisit after probe 1.3
- [x] 3.3 Skill renders checked by `npm run lint` (no hidden tool named)

## 4. Views

- [x] 4.1 MCP App views in one column below 480 px (pickers, preview, review panel); test at 400 px

## 5. Docs

- [x] 5.1 "Browser side panel" rows in `docs/getting-started/claude.md` and `chatgpt.md`
- [x] 5.2 Side-panel template flow in `docs/guides/import-a-design-file.md`; `exportUrls` in `docs/reference/tools.md`
- [x] 5.3 ROADMAP, CHANGELOG

## 6. Live checks

- [ ] 6.1 Iven's poster again in the Claude side panel: pictures full size, no page captures
- [ ] 6.2 A public template from its page to an imported design in one ask
