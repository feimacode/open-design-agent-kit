## ADDED Requirements

### Requirement: Gallery Link in List Results
While the gallery is live, `list_feima_design_design_systems` and `list_feima_design_skills` SHALL return a `gallery` object with the `url` of the matching hub (`design-systems/` or `examples/`), carrying the call's `query` as the hub's filter hash (`#q=<encoded query>`) when there was one. While it is not live, they SHALL return no `gallery`.

#### Scenario: List with a query
- **WHEN** the gallery is live and the agent calls `list_feima_design_design_systems` with `query: "education"`
- **THEN** the result SHALL include `gallery.url` equal to `<gallery url>design-systems/#q=education`

#### Scenario: Gallery not live
- **WHEN** `gallery-site.json` has `live: false`
- **THEN** neither tool SHALL return `gallery`

### Requirement: Design System Page Link in Recommendations
While the gallery is live, `recommend_feima_design_design_systems` SHALL return `galleryUrl` (`<gallery url>design-systems/<id>/`) on each ranked bundled (`built-in`) system, and none on any other system.

#### Scenario: Recommendation shortlist
- **WHEN** the gallery is live and the recommendation ranks `duolingo` and a custom `user:acme`
- **THEN** `duolingo` SHALL carry `galleryUrl` ending in `design-systems/duolingo/` and `user:acme` SHALL carry none

### Requirement: Picker Tools in Every Host
`show_feima_design_examples` and `show_feima_design_design_systems` SHALL be listed to every client, whether or not it advertises MCP Apps. A client without MCP Apps SHALL get the tool's short text list and, while the gallery is live, its `gallery.url`. `show_feima_design_questions` SHALL stay listed only to clients that advertise MCP Apps.

#### Scenario: Codex asks to see design systems
- **WHEN** a client without MCP Apps calls `show_feima_design_design_systems` with `query: "calm"` while the gallery is live
- **THEN** the result SHALL be a text list of matching systems followed by the gallery link `<gallery url>design-systems/#q=calm`, with no `structuredContent` view

#### Scenario: Questions card stays apps-only
- **WHEN** a client without MCP Apps lists tools
- **THEN** `show_feima_design_questions` SHALL NOT be listed

### Requirement: Link, Don't Build
The overview skill SHALL tell the agent that, on a request to browse or see the design systems or examples, it answers with the picker tool and its gallery link, or opens the gallery in a browser it controls (such as ChatGPT desktop's built-in browser or Claude Desktop's Browser pane), and never writes its own catalogue or gallery page from the design systems' token files or the examples' sources.

#### Scenario: Browsing request in ChatGPT desktop
- **WHEN** a user in a ChatGPT desktop Work thread with the local plugin asks "show me other design systems that Feima Design supports" while the gallery is live
- **THEN** the agent SHALL answer with the gallery link or open it in the built-in browser, and SHALL NOT write an HTML file listing design systems

#### Scenario: Gallery not live
- **WHEN** the same request comes while the gallery is not live
- **THEN** the agent SHALL answer with the picker tool's text list and SHALL NOT write an HTML file listing design systems
