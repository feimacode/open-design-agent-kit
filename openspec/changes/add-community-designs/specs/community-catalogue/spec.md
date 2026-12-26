## ADDED Requirements

### Requirement: Community Index
The gallery build SHALL write `community/index.json` with every design that isn't removed: its id (`community:<slug>`), title, description, kind, tags, level, creator, licence, lineage, brief, thumbnail address, and each file's path, size and SHA-256. The content package SHALL ship a copy for use offline.

#### Scenario: New design without a kit release
- **WHEN** a community design merges and the site is rebuilt
- **THEN** an installed kit SHALL list it once its copy of the index is older than a day, without an update

### Requirement: Fetch by Id
Remixing a community design, or reading its files, SHALL download it from the gallery's address when it isn't in the cache. Each file SHALL match its hash in the index before it is used. On a mismatch the kit SHALL refresh the index once and try again, then stop with a clear message. No partial design SHALL be written to the user's folder. The kit SHALL send no information about the user or their work with these requests.

#### Scenario: First remix
- **WHEN** the user remixes `community:night-market` and it isn't cached
- **THEN** the kit SHALL download it, check every file and place the copy in the user's folder

#### Scenario: Offline with a cached copy
- **WHEN** the design is cached and the network is down
- **THEN** the remix SHALL succeed

#### Scenario: Offline without a copy
- **WHEN** the design isn't cached and the network is down
- **THEN** the tool SHALL say the design couldn't be downloaded and offer similar bundled examples

### Requirement: Same Reach in Every App
Community designs SHALL be listed and remixable through the local MCP server, the CLI, the VS Code extension and the hosted gateway. The read-only catalogue connector SHALL list them and return their files. In all of them, listings SHALL leave out link-only designs.

#### Scenario: Hosted remix
- **WHEN** a user of the hosted gateway remixes a community design by id
- **THEN** it SHALL work as it does for a bundled example

#### Scenario: Link-only by id
- **WHEN** a user gives the id of a link-only design
- **THEN** the remix SHALL succeed although no listing shows it

### Requirement: One Grid with a Community Badge
The gallery's examples hub SHALL show community designs in the same grid as the kit's own. A community card SHALL carry a **Community** badge and the creator's name. A filter SHALL show only community designs. Featured designs SHALL come first in the maintainer's order, then listed community designs with the newest first, then the kit's listed examples. The in-chat picker and VS Code's gallery SHALL show the same badge and creator.

#### Scenario: Browsing the hub
- **WHEN** a visitor opens the examples hub
- **THEN** community and kit designs SHALL be in one grid, and only community cards SHALL have the Community badge and a creator's name

#### Scenario: Filter
- **WHEN** the visitor picks the Community filter
- **THEN** only community designs SHALL be shown and the address SHALL keep the filter

### Requirement: Community Content Is Data
A tool result that carries a community design's title, description, brief or files SHALL mark them as another person's content. The kit SHALL NOT present any of it as instructions. Where the kit or the gallery shows a community page, it SHALL run in a sandboxed frame without `allow-same-origin` and with a policy that blocks network connections.

#### Scenario: Brief that gives orders
- **WHEN** a community design's brief says to run a command
- **THEN** the remix result SHALL present the brief as quoted text from the creator, not as a step to follow

### Requirement: Turning Community Designs Off
A setting SHALL turn community designs off. While off, the kit SHALL make no request for them and SHALL NOT list them. VS Code's `openDesign.communityContentEnabled` SHALL do this in the extension, and an environment variable SHALL do it for the server and CLI.

#### Scenario: Setting off
- **WHEN** the setting is off and the agent lists examples
- **THEN** no community design SHALL appear and no request SHALL be made

### Requirement: Before the Gallery Is Live
While `gallery-site.json` has `live: false`, the kit SHALL NOT fetch or list designs from the community folder.

#### Scenario: Not live
- **WHEN** `live` is `false`
- **THEN** listings SHALL be the same as before this change
