## ADDED Requirements

### Requirement: Board Rooms

`share_feima_design_board` SHALL create a room on the gateway from the board's current state and return an edit link and a view link on the user-content domain. While shared, the room SHALL be the live copy: board reads and ops SHALL go to the room, and the library SHALL receive the room's state as a new version on every agent read and when sharing stops. Room pages SHALL be `noindex` and set no cookies.

#### Scenario: Sharing from Codex CLI
- **WHEN** a person working in Codex CLI asks to share a board with their team
- **THEN** the agent returns an edit link and a view link, and the board's manifest records the room

#### Scenario: Stop sharing
- **WHEN** the owner asks to stop sharing
- **THEN** the room's latest state is saved to the library as a new version, both links stop working, and the room is deleted

### Requirement: Live Multi-Person Editing

A room page SHALL show the canvas with every participant's cursor, name and selection, and SHALL apply every participant's ops with the board's revision rules, so a stale edit is refused and reconciled rather than overwriting. Changes SHALL reach other participants within one second on a normal connection. Joining SHALL need only a display name.

#### Scenario: Two people edit one note
- **WHEN** two people change the words of the same note at the same moment
- **THEN** one change is applied, the other is refused, and the second person sees the applied words with the first person's name

### Requirement: Agent As Participant

The agent SHALL read and write a shared board through the room with an agent token that is never shown in a page, in both hosted and local mode. The room SHALL show the agent as a participant labelled with its host, and its claims as labelled frames.

#### Scenario: Agent tidies during a session
- **WHEN** three people are on a room and the owner asks their agent to group the notes by theme
- **THEN** the participants see the agent's claim frame and the regrouping appear live

### Requirement: Comments And Votes From Link Holders

Holders of either link SHALL be able to comment and vote; only edit-link holders SHALL change elements. Comments and votes SHALL carry the participant's display name and be returned in board context.

#### Scenario: Stakeholder with a view link
- **WHEN** a stakeholder opens the view link and votes for a direction and comments on it
- **THEN** the vote and comment are stored with their name, and they cannot move any element

### Requirement: Owner Controls

The owner SHALL be able to make sharing view-only, rotate either link, see who joined, and stop sharing. Rotating SHALL disconnect anyone using the old link.

#### Scenario: Link leaked
- **WHEN** the owner rotates the edit link
- **THEN** people on the old edit link are disconnected and a new edit link is returned

### Requirement: Room Limits And Retention

A room SHALL allow up to 20 people at once, 800 elements and 25 MB of assets. An anonymous room SHALL be deleted 7 days after its last activity; a room owned by a signed-in account SHALL follow the account's retention. A board SHALL leave the person's machine only when they share it, and the first share SHALL say where it is stored and for how long.

#### Scenario: First share notice
- **WHEN** a person shares a board for the first time
- **THEN** the reply says the board is stored on the Feima Design server and deleted 7 days after its last activity unless they sign in
