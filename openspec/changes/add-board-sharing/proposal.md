Roadmap area: Artifact management (second: Professional workflows)

## Why

A whiteboard is for a team. Claude Whiteboards gives a share link, live cursors and comments to people in the same Claude organisation. With add-board-format and add-board-canvas, a kit board is live for one person and their agent; the rest of the team cannot join. People in ChatGPT, Codex and Copilot have no shared board at all unless they bring Miro. The kit already runs a hosted gateway with a user-content domain for viewer links (add-hosted-design-viewer), so it can host a live board room that anyone with the link joins in a browser, whatever agent the owner uses. Depends on add-board-format and add-board-canvas.

## What Changes

- **Board rooms on the gateway.** "Share this board" uploads the board to a room on the gateway and returns two links: an edit link and a view link (comment and vote included). Links are capability links on the user-content domain, `noindex`, with no cookies. From then on the room is the live copy; the person's library keeps the board with `metadata.room` and pulls the room's state back into the library on every agent read and when sharing stops.
- **Live editing for several people.** The canvas in a room shows other people's cursors with their names, their selections, and their edits as they happen. The server applies ops with the same revisions and refusals as add-board-format, so two people editing one note never silently overwrite each other. Updates flow over an event stream; edits are posted. No account is needed to join: a person gives a display name, kept in their browser.
- **The agent is a participant.** In hosted mode (ChatGPT, Claude directory install) the room is the board's home already. In local mode the kit's server reads and writes the room over HTTPS with the room's agent token, so the agent's ops, claims and reads work the same, and the canvas shows "Agent (via ChatGPT)" as a participant.
- **Comments and votes from anyone with the link,** stored in the board and returned in board context with the person's display name.
- **Owner controls:** stop sharing (links stop working, the latest state is pulled back), make a link view-only, rotate links, and a list of who joined.
- **Limits and retention:** up to 20 people at once, 800 elements, 25 MB of assets per room. An anonymous room lasts 7 days after its last activity, as hosted projects do; with sign-in (add-gateway-sign-in) it lasts as long as the account keeps it. Content leaves the person's machine only when they share.
- **Tools:** `share_feima_design_board` (create or update a room, return links), `stop_sharing_feima_design_board`. The existing `get_` and `update_feima_design_board` follow `metadata.room` transparently.

Not in this change: video or voice, private rooms limited to named accounts (after sign-in), or sharing through other services (add-board-bridge sends a board to Miro or Claude Whiteboards for teams that live there).

## Capabilities

### New Capabilities
- `board-sharing`: board rooms, links, presence, multi-person ops, the agent as a participant, owner controls, limits and retention.

### Modified Capabilities
None. The hosted viewer keeps serving read-only design copies; rooms are a new route on the same domain, stated in the new capability.

## Impact

- `packages/mcp-gateway`: room store (board, assets, op log, participants), room routes on the user-content domain (page, event stream, ops, presence), agent token, retention sweeper, rate limits.
- `packages/core`: room transport for the board ops engine; presence layer in the canvas (cursors, selections, names); `metadata.room`.
- `packages/mcp-server`: the two tools; local mode reaches the gateway over HTTPS (one more allowed host in the docs for locked-down networks).
- Deploy: room storage on the gateway volume, event-stream timeouts at the proxy, one more DNS route if rooms get their own host name.
- Privacy: a short notice on first share, the privacy page updated, and the Claude and ChatGPT listings re-checked since boards hold user content.
- Docs: Boards guide (sharing), privacy, deploy README, CHANGELOG, roadmap.
- Effort: about 2.5 weeks plus deployment.
