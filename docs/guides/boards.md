# Boards

A board is an open canvas you and your agent build together: sticky notes, shapes, sections, arrows, tables, images, rough screens, link cards and votes. Use one to brainstorm, sort ideas, map a journey or a flow, run a retro or plan before designing. Then turn it into real designs, a deck or a brief.

Boards work the same in ChatGPT, Codex, Copilot, VS Code, Cursor and Claude. Ask for one in plain words:

- "Brainstorm onboarding ideas on a board, then group them."
- "Map the checkout flow as a board with rough screens."
- "Set up a retro board for the launch: went well, to change, actions."

> **In Claude:** Claude has its own Whiteboard, and the agent uses it for an ordinary whiteboard. It uses a Feima Design board when you name Feima Design, or when the board is a step toward design work (screens to prototype, directions to vote on, a mood board for a design system). It says which one it used, and you can ask for the other.

## How a board works

A board lives in its own folder, `boards/<name>/` in your designs folder:

- `board.json` is the board itself. Never edit it by hand; ask the agent, or use the canvas.
- `index.html` is drawn from it after every change, so the preview, comments, checks, exports and your [library](libraries.md) treat the board like any design.

The agent changes a board in batches of small steps ("add a note near this one", "put these in a section", "lay this section out as a grid"). The server sizes and places things so nothing overlaps, and an arrow's label always has room. Every step on something that is already there names the version the agent read. If you changed that note in the meantime, nothing is applied, and the agent sees your version and tries again. Your edit is never lost.

When the agent works on a big job (sorting fifty notes), it marks the area it is working in, so you can see where it is busy.

## Edit it yourself

Open the board in the preview ("show me the board"). The board is a canvas there:

- **Add** a note (N, or double-click the empty board), a shape, text (T) or a section (G puts the selection in one).
- **Move** things by dragging, or with the arrow keys (Shift for bigger steps). Resize from the corner handle; drag from the dot on the right edge to another element to connect them.
- **Edit** words with Enter or a double-click. **Recolour** with the colour button or keys 1 to 8. **Vote** with V. In a narrow window, Shape, Text, Section, Vote, Delete and Redo are under **More**.
- **Undo** and **redo** your own changes (Ctrl+Z, Ctrl+Shift+Z). Undo leaves alone anything someone else changed since.
- **List** (L) shows everything on the board as a list you can move through with a screen reader or the keyboard; `?` lists the shortcuts.
- **Ask** at the bottom sends your words, and what you selected, to your agent: into the chat where the host allows it (the inline preview, VS Code), otherwise as a comment the agent reads next.

The agent sees your changes, your selection and the part of the board you are looking at the next time it reads the board.

### Comment on a board

Switch the preview to **Comment** and click a note, a shape, a section's title, an arrow or a table to comment on it, or click an empty spot to leave a comment there ("put the risks here"). Drag to move around and zoom as usual; the board's own tools are put away until you switch back to View. A note you had selected in View opens its comment box straight away. Pins stay on their element as you pan and zoom, and a comment whose element was deleted is marked as gone.

**Send to agent** asks your agent to make each change with board edits (by the element's id), never by editing the page, and to mark the comments done. Ask comments are listed with the others.

> **In VS Code:** the board opens in the Feima Design preview beside the chat.

> **In Claude Desktop and ChatGPT:** the board opens inline in the chat and is editable there.

## From the board to designs

- **Screens:** rough screens (sketches) and a flow of arrows become a linked prototype; ask "build the flow from this board".
- **A deck or a brief:** "turn this board into a deck" uses the board's outline (sections as headings, notes as bullets, votes and open questions) as the source.
- **Directions to vote on:** after exploring directions, the agent can put a card per direction on a board and ask everyone to vote.

A design made from a board remembers which elements it came from. If the board changes later, the agent tells you when it next opens that design and offers to update it. It never updates it on its own.

## Bring boards in and take them out

| From or to | In | Out |
|---|---|---|
| Excalidraw | A `.excalidraw` file | A `.excalidraw` file that opens at excalidraw.com |
| tldraw | A `.tldr` file | A `.tldr` file that opens at tldraw.com |
| Mermaid | A flowchart or mind map (laid out for you) | A flowchart |
| Miro | What the agent read with the Miro connector | An SVG for the Miro connector to place |
| Claude Whiteboards | What Claude read from a Whiteboard | Elements for Claude to add to one |
| FigJam | What the agent read with the Figma connector | Mermaid for Figma's diagram tool |

Colours map to the nearest board colours, and frames become sections. Anything the board can't hold, such as freehand strokes, embeds or custom fonts, is listed when you import, never dropped silently. Bring the same board in again and the elements that came from it update in place, while your other edits stay. Send a board back to where it came from and only what changed since goes.

Feima Design never signs in to Miro, Figma or Claude. Your agent's own connectors carry the content. Without the connector, the agent says which one is needed and offers an Excalidraw or tldraw file instead.

## Share a board live

Ask "share this board with the team". The agent makes a live room on the Feima Design server and gives you two links:

- **Edit link:** anyone with it can change the board.
- **View link:** anyone with it can look, vote and comment, but not move or change anything.

People open the links in any browser with no account and give a display name. Everyone sees each other's cursors, names and selections, and changes as they happen. Two people changing the same note never overwrite each other: the second change is refused and that person sees the first.

While the board is shared, the room is the live copy. Your agent keeps working on it as a participant, shown as "Agent", and every time it reads the board, the room's state (with votes and comments, named by who wrote them) comes back into your library.

You stay in control:

- "Make the edit link view-only" (and "let people edit again").
- "Give me new links" drops anyone using the old ones.
- "Who joined the board?"
- "Stop sharing the board" brings back the last state as a new version, and the links stop working at once.

What to know:

- The board leaves your computer only when you share it. A shared board is kept on the server while it is shared, and for 7 days after its last activity.
- Limits: 20 people at once, 800 elements, 25 MB of images.
- On a network that blocks the Feima Design server, sharing says so and the board stays on your computer.

> **In ChatGPT and the Claude directory connector:** your boards already live on the Feima Design server, so sharing only adds the links.

> **In Claude:** Claude Whiteboards share within your organisation. Share a Feima Design board when people outside it need to join, or when the board is headed for design work.

## Export

- **PNG or PDF** of the whole board, **SVG** of one page or section, or the **Markdown outline**: "export the board as a PDF".
- A read-only snapshot link: "publish the board" (the page as it is now; see [Share and publish](share-and-publish.md)).

See the [tools reference](../reference/tools.md#boards) for every argument and the [board format](../reference/board-format.md) for every file and field.
