## 1. Probes

- [ ] 1.1 Claude side panel: which kit route ran in Iven's 23 December run (serverless skills, hosted connector or local), and what the client sends in `initialize` on the hosted route
- [ ] 1.2 Claude side panel: can the artifact tools take a remote picture by link (Canva export link), so the serverless route gets full-size pictures
- [ ] 1.3 ChatGPT extension side chat: are the hosted plugin's tools offered, and can the agent read and click the tab
- [ ] 1.4 Canva template click in the Claude side panel on a free template: button found, new design address read, nothing else changed

## 2. Canva import

- [ ] 2.1 `exportUrls` input on `import_feima_design_canva_design`, reusing `isAllowedExportUrl` and the Canva export host list; hosted download
- [ ] 2.2 Template reply (`canvaDesign.ts`, `canvaLink.ts`) gives the template link as a Markdown link and what to paste back
- [ ] 2.3 Unit tests: export link allowed and refused, template reply link

## 3. Skills

- [ ] 3.1 "In a browser side panel" section in `packages/content/local/overview/SKILL.md`: open tab first, routes, template click with consent, no page captures when an export link exists, results in a tab, short replies
- [ ] 3.2 Hosted and serverless renders (`npm run sync-content`); ChatGPT wording follows probe 1.3
- [ ] 3.3 Routing test for the side panel section

## 4. Views

- [ ] 4.1 MCP App views in one column below 480 px (pickers, preview, review panel); test at 400 px

## 5. Docs

- [ ] 5.1 "Browser side panel" rows in `docs/getting-started/claude.md` and `chatgpt.md`
- [ ] 5.2 Side-panel template flow in `docs/guides/import-a-design-file.md`; `exportUrls` in `docs/reference/tools.md`
- [ ] 5.3 ROADMAP, CHANGELOG

## 6. Live checks

- [ ] 6.1 Iven's poster again in the Claude side panel: pictures full size, no page captures
- [ ] 6.2 A public template from its page to an imported design in one ask
