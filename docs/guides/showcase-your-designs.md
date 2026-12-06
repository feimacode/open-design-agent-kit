# Show your designs

A **showcase** is one page that presents up to six designs to the people who look at them: teammates in a review, a room watching a demo, or a client choosing a direction. Each design is live in a frame, switchable between desktop and phone, and its [interaction moments](interaction-moments.md) play with a pointer at the press of a button, so viewers see cause and effect, not only screenshots.

## Build one

> Make a showcase of the three directions for the team.

> Put the two redesign concepts in a pitch for Rosa's Cafe, from Studio North.

The agent calls [`showcase_feima_design`](../reference/tools.md#showcase_feima_design) with the designs (their paths, an exploration or a flow) and a preset:

| Preset | For | Shows |
|---|---|---|
| `team-review` (default) | Teammates | Each design's latest check, its version, and what changed since the last showcase of the same name. |
| `demo` | A meeting or a recording | A full-screen button per design and "Play all moments". No check details or file names. |
| `client-pitch` | A client | Your header (name, logo, contact), "Concept 1, 2, 3", the site's top audit findings and the ones each concept fixes (when you [audited the site](site-audit.md) and made a before/after page), and one closing question. No badge unless you ask. |

The designs are copied into `.open-design/showcase/<name>/`, so the page shows them as they were when it was built, with the build time and each design's version printed. After you change a design, ask for the showcase again: the same name keeps the same folder (and link).

Designs without moments still show live; the agent offers to add 2 or 3 so the page has something to play.

## Designs from Claude Design

A Claude Design canvas has its own share link and comments. To check its artboards, play their interactions, or put them in a showcase, PDF or pitch, bring them in first (Claude Code and Claude Desktop, where the agent has an Artifact tool):

> Showcase my canvas https://claude.ai/artifact/… for the client.

The agent reads the canvas with its Artifact tool, saves the files in your folder, and calls [`import_feima_design_canvas`](../reference/tools.md#import_feima_design_canvas). Each artboard becomes a design with its content filled in, its uploads saved and its prototype links still clickable, and the reply suggests moments along those links. Only your own canvases (or ones you can edit) can be read this way. Import again after you change the canvas: the same designs update and the reply says which artboards changed. The canvas itself is never changed; the agent can add a link card to the showcase on it through Claude Design's own flow.

## Pages from Claude

A page you made in a Claude chat (a landing page, a dashboard, a React prototype) or exported from Claude Design can become a design here, so you can check it, resize it, restyle it with your design system, or export it:

> Check this artifact on a phone: https://claude.ai/artifact/…
>
> Here's my Claude Design export (attached). Make a print PDF of it.

In Claude Code and Claude Desktop the agent reads the artifact with its Artifact tool and saves it in your folder. In any other host (ChatGPT, Copilot, Codex, VS Code), use Claude Design's **Export → HTML** ZIP: attach it or put it in your folder. The agent then calls [`import_feima_design_claude_artifact`](../reference/tools.md#import_feima_design_claude_artifact) and goes on with what you asked.

- An HTML page stays as it is; images embedded in it become files.
- An export with several pages (say a desktop and a phone version) is looked through first: the agent tells you what it found, and every page comes in as its own design, kept together in one collection.
- A React component is wrapped so it runs as a page (React, Babel and Tailwind load from CDNs when it renders). shadcn/ui components aren't on a CDN: they show as plain boxes and the agent replaces them with plain elements in your design system's style.
- Ask for a "flat" version for print or email: the page is rendered once and saved without scripts.
- Features that only work inside Claude (asking Claude for text, files uploaded to the chat, artifact storage) are named in the reply.

Each design remembers where it came from. Import the same link or ZIP again after changing it in Claude: the same design updates and keeps its comments. Only your own artifacts (or ones you can edit) can be read this way. When no design system is active, the agent offers to take one from the imported page, so your next designs match it.

## Share it

Ask to share or publish it. The channel depends on where you work:

| Where | What you get |
|---|---|
| Claude (claude.ai, ChatGPT web) through the hosted server | A read-only viewer link with every design live; the PDF and clips as download links (24 hours). The link lasts as long as the project. |
| Claude Code, Claude Desktop | A private Claude artifact with every design inlined, when it fits the 16 MB limit; otherwise a temporary or own-hosted link. In the artifact, links between a design's pages don't open. |
| VS Code, ChatGPT desktop, other hosts | The PDF and clips in your folder first, then a temporary or own-hosted link if you want one ([Share and publish](share-and-publish.md)). |

A showcase of concepts for someone else's site keeps the warning: send it to the business, don't post it publicly.

## Without a link

- **PDF:** "export the showcase as a PDF" writes a landscape A4 file: a cover, one section per design with desktop and phone pictures and each moment's key frame, and the closing question.
- **Clips:** "make GIFs of the moments" records every design's moments ([how](interaction-moments.md#record-them-as-clips)).
- **Cover note:** "write the email" (format `email`) writes a short text with a subject, two or three lines, the link or a note that the PDF is attached, and your question. Paste it into your own email; Feima Design never sends email.

Opened straight from the folder as a file, the page still shows every design, but moments play only when it is served (the preview, a link or the viewer). The play buttons say so and link the clip when there is one.
