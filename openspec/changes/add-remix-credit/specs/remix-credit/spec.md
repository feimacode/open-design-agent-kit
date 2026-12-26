## ADDED Requirements

### Requirement: Credit Chain
Remixing a catalogue design SHALL record `metadata.lineage` in the new artifact's manifest: the source's own chain followed by the source, each with its id, title, licence, page address while the gallery is live and, for a community design, the creator's GitHub id and username. Remixing one of the user's own artifacts SHALL carry its chain over without adding the artifact itself. A chain longer than 20 SHALL keep the first design and the most recent 19.

#### Scenario: Remix of a remix
- **WHEN** a user remixes a community design that was itself remixed from `gallery-poster-gig-night`
- **THEN** the manifest SHALL list `gallery-poster-gig-night` first and the community design second

#### Scenario: Every remix path
- **WHEN** the same design is remixed through the MCP server, the CLI and VS Code
- **THEN** all three manifests SHALL hold the same chain

### Requirement: Chain Survives
Registering the artifact again, restoring an earlier version, exporting and importing a kit export SHALL keep the chain. The kit SHALL remove it only when the user asks.

#### Scenario: Registered after edits
- **WHEN** the agent edits a remix and registers it again without giving a chain
- **THEN** the manifest SHALL still hold the chain

### Requirement: Credit in the Page
A `site` or `standalone` export of an artifact with a chain SHALL carry one `feima:remixed-from` meta tag per ancestor and a readable comment with each one's title, creator and licence, whether or not the badge is on. Titles and names SHALL be escaped.

#### Scenario: Badge off
- **WHEN** a remix is exported as `standalone`, where the badge is off
- **THEN** the file's head SHALL still name the source design, its creator and licence

#### Scenario: Markup in a title
- **WHEN** a source's title contains `<script>`
- **THEN** the exported page SHALL show it as text

### Requirement: Badge Names the Source
When the badge is on for an artifact with a chain, it SHALL read "Remix of <title> by @<username> · Made with Feima Design", or without the creator for a kit example, and SHALL link to the nearest source's gallery page with `?ref=share`. While the gallery isn't live it SHALL link where today's badge does. An artifact without a chain SHALL keep today's badge.

#### Scenario: Remix of a community design
- **WHEN** a user publishes a remix of "Night Market" by `ana`
- **THEN** the badge SHALL read "Remix of Night Market by @ana · Made with Feima Design" and open the design's page

#### Scenario: Original work
- **WHEN** a design made from scratch is published
- **THEN** the badge SHALL be the one used today

### Requirement: Credit Line for Other Formats
Exporting an image, PDF, PowerPoint file or video from an artifact with a community design in its chain SHALL return a credit line: the source's title, creator, licence and page. The agent SHALL offer it for the caption or description. The line SHALL NOT be drawn on the design unless the user asks.

#### Scenario: Poster exported for Instagram
- **WHEN** a remix of a community poster is exported as PNG
- **THEN** the result SHALL include a line such as "Based on Night Market by @ana (CC BY 4.0)", and the picture SHALL be unchanged

### Requirement: Licence Note on Remix
Remixing a community design SHALL return the creator's name and what the licence asks, and the agent SHALL tell the user once. Remixing a kit example SHALL NOT add a note.

#### Scenario: Community remix
- **WHEN** a user remixes a community design
- **THEN** the agent SHALL say who made it and that sharing it needs credit, which the kit adds to web pages

### Requirement: Parents of a Submission
A community design with a chain in its artifact SHALL be submitted with it. CI SHALL fail when a parent's id isn't in the catalogue or the community folder, unless that design was removed. The design's gallery page SHALL show the chain as "Remixed from", with links.

#### Scenario: Unknown parent
- **WHEN** a submission names a parent id that has never existed
- **THEN** CI SHALL fail and name the id

#### Scenario: Parent removed later
- **WHEN** a parent design is removed after its remix was published
- **THEN** the remix's page SHALL still name it and its creator, without a link
