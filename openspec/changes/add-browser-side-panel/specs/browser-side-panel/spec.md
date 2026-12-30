## ADDED Requirements

### Requirement: Start From The Open Tab

In a browser side panel (tab tools, no file tools) the skills SHALL have the agent read the open tab's address before asking for a link, and route by what the tab shows (Canva design, Canva template page, Figma file, other website). The agent SHALL NOT read layout or text from canva.com pages; the Canva connector reads the design.

#### Scenario: Canva design open in the tab
- **WHEN** the person asks to import "the selected design" with a Canva editor tab open
- **THEN** the agent calls `import_feima_design_canva_design` with that tab's design link without asking for it

#### Scenario: A website open in the tab
- **WHEN** the person asks for "our brand from this site" with their site open
- **THEN** the agent starts the design system from that site's address

### Requirement: Template Click With Consent

When the open tab is a public Canva template page, the agent SHALL ask once whether to click **Customize this template**, saying it adds a design to their Canva account. Only after a yes SHALL it click the button on that tab, wait for the editor address and import the new design. After a no, or outside a side panel, the reply SHALL give the template link as a clickable link and say to paste back the new design's link.

#### Scenario: Person agrees
- **WHEN** the person says yes to the click
- **THEN** the agent clicks Customize this template, reads the new design address and imports it, with no link pasted by the person

#### Scenario: Chat without a browser
- **WHEN** a template link is pasted in a chat with no tab tools
- **THEN** the reply links the template and says to click Customize this template and paste the new link

### Requirement: Full-Size Pictures Without Page Captures

The Canva import SHALL take the export links (PPTX, PNG) the agent passes back and, on the hosted route, download them from the allowed Canva export hosts only. The skills SHALL NOT have the agent capture pictures from the page one by one when an export link exists. Where no route can download the export, the reply SHALL say the pictures are screen size and how to swap in the originals.

#### Scenario: Hosted side panel import
- **WHEN** the agent passes the Canva PPTX export link on the hosted route
- **THEN** the gateway downloads it and the rebuilt design uses the full-size pictures

#### Scenario: A link to another host
- **WHEN** an export link points outside the allowed Canva export hosts
- **THEN** the tool refuses it and names the allowed hosts

### Requirement: Results Fit The Panel

In a side panel the skills SHALL open results in a tab (canvas, viewer link or artifact) rather than an in-chat view, and keep replies short with a link. The MCP App views SHALL lay out in one column below 480 px wide.

#### Scenario: Narrow view
- **WHEN** the examples picker renders 400 px wide
- **THEN** cards sit in one column with no sideways scrolling
