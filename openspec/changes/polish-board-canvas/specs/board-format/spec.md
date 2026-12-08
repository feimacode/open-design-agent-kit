## ADDED Requirements

### Requirement: Link Card Render

A link card SHALL show the page title, or the host name when there is no title, with the domain under it. It SHALL NOT show an empty image box.

#### Scenario: Link without a preview image
- **WHEN** the agent adds a link card for `https://example.com/research` with the title "Research notes"
- **THEN** the card shows "Research notes" and "example.com", with no grey box
