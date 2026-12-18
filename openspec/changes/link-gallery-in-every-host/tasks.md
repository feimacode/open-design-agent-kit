## 1. Site

- [ ] 1.1 Run the Gallery workflow from `dev` with `all` on; check the landing page, both hubs and three spokes say "Feima Design gallery" and every bundled design system and example has a page
- [ ] 1.2 Set `live: true` in `packages/content/local/gallery-site.json` (own commit); content sync check passes

## 2. Server

- [x] 2.1 `listDesignSystems`, `listSkills`: add `gallery` (hub URL with `#q=` from `query`) while live; unit tests for live, not live, with and without query
- [x] 2.2 `recommendDesignSystems`: add `galleryUrl` to each ranked built-in system while live; none for custom systems; unit tests
- [x] 2.3 Drop `appsHostOnly` from `show_feima_design_examples` and `show_feima_design_design_systems`; keep it on `show_feima_design_questions`; check the hosted ChatGPT tool list and keep the two hidden there if the deferred-tool cut-off would push out a core tool (listed everywhere for now: ChatGPT already defers the hosted tool list to tool search (seen 16 Dec), and the hosted skill tells the agent to search by name before calling a tool missing)
- [x] 2.4 Session test: a client without MCP Apps lists both picker tools and gets the text list plus `gallery.url`
- [x] 2.5 VS Code tools that wrap the same handlers return the same fields

## 3. Skills and docs

- [x] 3.1 Overview skill: browsing → picker or gallery link; never write a catalogue or gallery page from token files; may open the gallery in a browser it controls. Routing test checks the rule
- [x] 3.2 `docs/guides/design-systems.md`: "Browse them all" with the gallery link; ChatGPT desktop and Codex getting-started pages: one line on asking to see design systems
- [ ] 3.3 ROADMAP: area 1, move to Shipped when merged

## 4. Live checks

- [ ] 4.1 ChatGPT desktop, local plugin: "show me other design systems that Feima Design supports" answers with the gallery link (or opens it in the built-in browser) in under 30 s, and writes no HTML file
- [ ] 4.2 Codex CLI: the same request gives the link
- [ ] 4.3 Claude Desktop Chat: the inline picker still shows, with one gallery line
