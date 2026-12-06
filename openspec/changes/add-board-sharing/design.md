## Context

The gateway (`packages/mcp-gateway`) holds anonymous projects for 7 days and serves read-only viewer copies from a separate user-content domain with no cookies (add-hosted-design-viewer). Sign-in is proposed (add-gateway-sign-in) but not live. The board ops engine applies op batches with per-element revisions (add-board-format), and the canvas already sends ops and reconciles refusals (add-board-canvas).

## Decisions

### The room is the live copy while shared

| Option | Why not (or why) |
|---|---|
| Peer-to-peer sync between people's machines | Needs every participant to run the kit; browsers alone can't. |
| Keep the library copy as the source and push snapshots to the room | Two writers on two copies; edits made in the room would conflict on every push. |
| CRDT document (Yjs, Automerge) | Strong for text co-editing, but boards are small elements with whole-field edits; revisions with refusal are simpler, and the agent already speaks them. |
| **Room on the gateway is the source while shared; library pulls back** (chosen) | One writer path for people and the agent, the same op rules everywhere, and the library stays the long-term home. |

When sharing starts, the room is created from the library's board. While shared, the local server forwards board reads and ops to the room. Each agent read and the stop-sharing step write the room's state back into the library as a new version.

### Event stream plus posts, no WebSockets

The gateway already serves event streams for long tool calls, and the preview uses an EventSource. A room page holds one event stream (ops, presence, claims) and posts ops and cursor positions. Cursor posts are throttled to ten a second per person and are not stored.

### Capability links, two tokens

An edit token and a view token, each 128-bit random, in the link path, on the user-content domain. View links can comment and vote; they cannot move or change elements. The agent has a third token held by the owner's server, never shown in a page. Rotating replaces a token and drops anyone using the old one.

### Retention follows projects

Anonymous rooms follow hosted project retention (7 days after last activity). With sign-in, a room belongs to the account. Stopping sharing deletes the room after pulling its state back.

## Risks / Trade-offs

- **Abuse of open edit links** (spam, offensive content). Rate limits per token and per address, a report link on the page, and owner rotation. Anonymous rooms are short-lived.
- **Local mode needs network access** to the gateway, which some company networks block. The tool says so and the board stays local.
- **Directory reviews.** Claude and ChatGPT reviewers treat stored user content carefully; the listings and privacy page must say boards are stored only when shared and for how long.
- **Cost.** Event streams hold connections; a room with no viewers holds none. Limits cap the worst case.

## Open Questions

- Should rooms wait for sign-in, so every room has an owner account? Proposed: no, ship anonymous rooms with 7-day retention, like hosted projects, and attach them to accounts when sign-in lands.
