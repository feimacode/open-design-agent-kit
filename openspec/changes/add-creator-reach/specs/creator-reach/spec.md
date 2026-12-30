## ADDED Requirements

### Requirement: Remixes of a Design
A design page SHALL list the listed community designs whose lineage includes it, with their creators, and SHALL say none when there are none.

#### Scenario: Remix of a remix
- **WHEN** design C is a remix of B, which is a remix of A
- **THEN** A's page SHALL list B and C in its family tree, with C under B

### Requirement: Feeds
The gallery SHALL publish an Atom feed for each creator, each collection and new designs, with an entry per listed design and its updated date.

#### Scenario: Following a creator
- **WHEN** a creator's new design is listed
- **THEN** their feed SHALL have a new entry for it after the next build

### Requirement: Credit on GitHub
Each gallery build SHALL propose an updated "Made by the community" strip for the README, and each release's notes SHALL name the creators whose designs were listed since the last release.

#### Scenario: First design listed
- **WHEN** a new creator's first design is listed
- **THEN** the next README pull request SHALL include them in the strip
