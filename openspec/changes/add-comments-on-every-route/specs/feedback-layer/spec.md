## ADDED Requirements

### Requirement: One Comment Layer
The kit SHALL keep one comment layer source, `packages/core/src/preview/feedback/comments.js`. Every page that offers it (the ChatGPT web plugin's preview, the local commentable copy, the hosted viewer's entry pages) SHALL use that source unchanged. The layer SHALL NOT be added to a design file, an export or a library copy.

#### Scenario: Web plugin build
- **WHEN** the ChatGPT web plugin is built and its `comments.js` differs from the shared source
- **THEN** the build SHALL fail

#### Scenario: Export stays clean
- **WHEN** a design with a commentable copy is exported to PNG and PDF
- **THEN** neither export SHALL contain the comment bar

### Requirement: Feedback Text Format
Copy feedback SHALL produce `Feedback on <page file name>:` followed by one numbered line per note: the part's reference (`[data-od-id="…"]`, else `#id`, else a CSS path), the part's words in quotes when it has any, a colon, and the note. Every skill that handles previews SHALL apply text in this format: change each referenced part as the note asks, check, refresh the preview and answer one line per note.

#### Scenario: Pasted feedback
- **WHEN** the person pastes `Feedback on poster.html:\n1. [data-od-id="day"] "Saturday": make it Sunday`
- **THEN** the agent SHALL change only that part's text to Sunday, check the design and refresh the preview

### Requirement: Commentable Copy Beside Local Designs
The local server SHALL keep `<design folder>/.preview/<entry file>` for each design it registers, checks, exports or shows: the design's HTML with `<base href="../">`, `data-feima-page` on `<html>` and the comment layer before the last `</body>`. The design file SHALL NOT change.

#### Scenario: Side browser opens the copy
- **WHEN** the preview server is not running and the person opens `.preview/poster.html` from the Files list
- **THEN** the design SHALL show with its images and fonts, and Comment and Copy feedback SHALL work

### Requirement: Preview First on ChatGPT and Codex Desktop
For a ChatGPT or Codex client, the Files list for a finished design SHALL start with a "Preview (click to comment)" link: the live preview address while the preview server runs, otherwise the commentable copy. The design file and exports SHALL follow it.

#### Scenario: Finished poster in ChatGPT desktop
- **WHEN** the local plugin finishes a poster for a client named `openai-mcp`
- **THEN** the closing Files list SHALL start with the preview link, and the agent SHALL open that link in the built-in browser

### Requirement: Comments on the Hosted Viewer
The hosted viewer SHALL add the comment layer to every `.html` entry response it serves, and to no other file.

#### Scenario: Viewer link
- **WHEN** a viewer link's entry page is requested
- **THEN** the response SHALL contain the comment bar, and the design's stylesheet and images SHALL be served unchanged

### Requirement: Host-Neutral In-Chat View
The in-chat view's labels and messages SHALL name no host. When sending to the chat is refused or not offered, the view SHALL copy the feedback text and tell the person to paste it; after a send it SHALL still offer Copy feedback.

#### Scenario: Send refused
- **WHEN** the host rejects the view's send call
- **THEN** the view SHALL copy the feedback text and show "Copied. Paste it into the chat."
