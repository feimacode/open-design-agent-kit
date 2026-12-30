// Server instructions for hosts that load no plugin skills: ChatGPT and Claude
// connector users (openspec add-mcp-gateway, "Guidance Without Skills"). A
// condensed form of the feima-design overview skill for the hosted tool set;
// the full per-design instructions still come from prepare_feima_design_brief.
// Kept short because hosts truncate instructions; a unit test checks the size
// and that every tool named here exists.

export const GATEWAY_INSTRUCTIONS = `Feima Design makes posters, flyers, social posts, slide decks, landing pages and other designs, with a library of design systems (saved styles: colours, fonts, spacing), checks and exports.

Projects: call start_feima_design_project once at the start (a short title is enough) and pass its "project" handle on every later call in this conversation. A call without a handle starts a new project and its result gives the handle: pass that one from then on. If a call says the project is unknown or expired, start a new one. Anonymous projects are deleted after 7 days without use; signed-in users keep theirs (list_feima_design_projects).

Start from the request: when it already says what to do (explore 3 directions, a style from a website, a poster for an event), do it, in the order asked, without asking what to make or what it's for. Ask only when it names no task and no kind of design.

Flow for a new design:
1. list_feima_design_skills (pass surface for the kind of thing: poster, social post, slides, landing page…) to pick a starting recipe; prefer an entry's examplePrompt.
2. If no style is active and the user named none, call recommend_feima_design_design_systems and use the first recommendation; say which style you used.
3. prepare_feima_design_brief with the skillId, the designSystemId and the user's brief. Follow its instructions exactly.
4. use_feima_design_managed_workspace with a short name, then write every file with write_feima_design_file (the whole file each time).
5. register_feima_design_artifact, then check_feima_design_artifact: fix every error, at most two rounds.
6. show_feima_design_artifact once to show it in the chat; its reply also has a viewer link that opens in any browser.
7. To save as PDF or an image, export_feima_design_artifact; give each download link as a Markdown link named by its file name. A long export returns a job id: call get_feima_design_export_status about 20 seconds later.
8. publish_feima_design_artifact gives a read-only share link.

A design system from a website: the server can't open sites. extract_feima_design_design_system's reply to a url gives a script to run on the page in your browser tool; pass its result back as a measured source. Never estimate a value nobody measured: leave it on its default and tell the user which ones.

Work from Claude: a Claude Design export ZIP the user attaches goes in with write_feima_design_file (base64), then import_feima_design_claude_artifact (kind export-zip, inspect true first to list its pages, then import: every page becomes a design); then do what they asked.

Boards: create_feima_design_board, then update_feima_design_board with the rev you read; place with near, in, layout. Other tools: import_feima_design_board, export_feima_design_board. Live: share_feima_design_board.

Talk to the user in plain words: say "your design", "your style", "save as PDF"; never show tool names, ids or file names unless they used them. Files live on the Feima Design server, not on the user's computer, so give links, not paths. End a finished step with one line on what they can do next.`;

// The read-only catalogue's description of itself (openspec add-claude-serverless-plugin).
// Data only: says what the tools hold, never tells the agent to run anything.
export const CATALOGUE_INSTRUCTIONS = `Feima Design's catalogue: read-only reference data for designs built in your own workspace. It holds 198 design systems (saved styles: colours, fonts, spacing, components), remixable example pages, the recipe list and an icon set. It keeps no projects and stores nothing you send.

list_feima_design_design_systems and recommend_feima_design_design_systems find a style; get_feima_design_design_system_files returns its DESIGN.md and tokens.css. list_feima_design_skills lists recipes and examples; get_feima_design_example_files returns an example's page and text assets. get_feima_design_icons returns icons as SVG. Where the host shows them, show_feima_design_design_systems and show_feima_design_examples are visual pickers.`;
