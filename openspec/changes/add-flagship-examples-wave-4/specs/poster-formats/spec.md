## ADDED Requirements

### Requirement: Tickets And Bookmarks
The format list SHALL include an event ticket (2×5.5 in) and a bookmark (2×6 in), both with bleed. The ticket SHALL mark where its stub tears off, and the check SHALL keep text the safe inset away from that line.

#### Scenario: Ticket stub
- **WHEN** a design uses the event ticket format
- **THEN** the check SHALL warn about text that crosses the stub line, and the print PDF SHALL mark it
