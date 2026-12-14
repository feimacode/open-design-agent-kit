# preview-navigation Specification

## Purpose

TBD - created by archiving change improve-preview-navigation. Update Purpose after archive.

## Requirements

### Requirement: Grouped Design Index

The browser preview's index SHALL group registered entries: entries sharing a `product` id form one product group with one tab per platform; entries sharing a `collectionId` form one flow group ordered by `screenIndex`; entries sharing an `explorationId` form one exploration group with the comparison page first, then the directions in plan order; every other entry stands alone.

#### Scenario: Three screens of one flow
- **WHEN** the workspace has three registered screens with the same `collectionId` and screen indexes 0, 1 and 2, and four unrelated designs
- **THEN** the index SHALL show one group with the three screens in index order, and the four other designs outside it

#### Scenario: Exploration
- **WHEN** an exploration has a comparison page and three directions
- **THEN** the index SHALL show one group with the comparison page first

### Requirement: Group Headers and Order

Each group on the index SHALL have a header with its name, kind, platform or device, member count and last-edited time, and an Overview action for a flow or a Compare action for an exploration. Groups SHALL be sorted newest first by the newest edit among their members, where an entry's edit time is the later of its entry file's and its manifest's modification times.

#### Scenario: Exploration header
- **WHEN** an exploration group is shown
- **THEN** its header SHALL offer Compare

#### Scenario: Most recent first
- **WHEN** one design in an older group is edited
- **THEN** that group SHALL move to the top of the index on the next load

### Requirement: Plain-Language Rows

Each entry on the index SHALL show its title, kind, device or platform, check status from its latest saved check run (passed, or the error count, or no check yet) and its open comment count. It SHALL NOT show the entry path in the row; the path SHALL be available as a tooltip and a Copy path action. Inside a group, the row title SHALL drop a leading group name followed by a dash or colon.

#### Scenario: Prefix dropped
- **WHEN** a screen titled "Atlas — Saved" is in the group "Atlas"
- **THEN** its row SHALL read "Saved"

#### Scenario: Path on request
- **WHEN** the user opens a row's Copy path action
- **THEN** the workspace-relative entry path SHALL be copied

### Requirement: Index Search and Filters

When the workspace has more than 8 registered entries, the index SHALL show a search box matching titles and group names, and kind filters with counts. `/` SHALL focus the search box. With 8 or fewer entries neither SHALL be shown.

#### Scenario: Few designs
- **WHEN** the workspace has 5 registered entries
- **THEN** the index SHALL show no search box and no filters

### Requirement: Empty and Stopped States

With no registered entries, the index SHALL explain what appears there and offer two or three example requests with a Copy action. When the preview server can no longer be reached, the page SHALL say that the preview stopped and that the agent can open it again, rather than show a raw error.

#### Scenario: Server stopped
- **WHEN** the MCP process that served the preview exits and the user reloads the index
- **THEN** the page SHALL say the preview stopped, without an HTTP error code

### Requirement: Screen Switcher

When the open entry belongs to a flow or exploration group, the viewer SHALL show a switcher with previous and next buttons and the current member's name and position ("Saved · 3 of 3"); opening the switcher SHALL list every member. `[` and `]` SHALL open the previous and next member. Previous SHALL be disabled on the first member and next on the last.

#### Scenario: Next screen
- **WHEN** the user presses `]` on the second of three screens
- **THEN** the viewer SHALL open the third screen in the same mode

### Requirement: Toolbar Order

The viewer toolbar SHALL be ordered: the back action labelled "All designs" (icon only below 640 px), the group or design name, the platform toggle and switcher when present; then, at the end, the Overview/Screen toggle when present, the View/Comment toggle, the Checks button and Send to agent.

#### Scenario: Back comes first
- **WHEN** a single standalone design is open
- **THEN** the first control in the toolbar SHALL be "All designs"

### Requirement: Auto-Update Status

The viewer SHALL label the live-reload state "Auto-updates" with a tooltip saying the preview reloads when the design changes. After a reload caused by a change it SHALL show "changed just now", then the relative time. When the event stream is closed it SHALL show "Not updating" with a Reload action that reconnects and reloads.

#### Scenario: Connection lost
- **WHEN** the event stream errors and does not reconnect
- **THEN** the status SHALL read "Not updating" and offer Reload

### Requirement: Comment Count and First-Time Hint

The Comment toggle SHALL show the open comment count in both modes. The first time Comment mode is turned on in a browser profile, the viewer SHALL show a dismissible hint that clicking any part of the design leaves a comment and Escape stops; dismissal SHALL be remembered in local storage, and the viewer SHALL work when storage is unavailable. `V` and `C` SHALL switch modes when focus is not in a text field.

#### Scenario: Comments visible in View mode
- **WHEN** an entry has two open comments and the viewer is in View mode
- **THEN** the Comment toggle SHALL show 2

#### Scenario: Hint shown once
- **WHEN** the user dismisses the hint and turns Comment mode on again later
- **THEN** the hint SHALL NOT be shown

### Requirement: Comments List

In Comment mode the viewer SHALL show a comments list beside the design with each open comment's number, element label and text, and actions to jump to its pin, resolve it and use the steering verbs.

#### Scenario: Jump to a pin
- **WHEN** the user selects a comment in the list whose element is below the fold
- **THEN** the design SHALL scroll the element into view and highlight its pin

### Requirement: Checks Result on the Button

The Checks button SHALL show the latest run's result: "Checks passed" with a success mark, "Checks · N errors" with the error colour, or "Checks" with no mark when there is no run. The Checks panel SHALL show, in order: error and warning counts and the critic's verdict when present, the findings with errors first, an action that copies a fix request for the agent, then the before and after images. Runs SHALL be labelled "Latest" and by time.

#### Scenario: New run with errors
- **WHEN** a check with 2 errors finishes for the open entry
- **THEN** the button SHALL read "Checks · 2 errors" without the panel being opened

### Requirement: Flow Overview

For an entry in a flow group, the viewer SHALL offer an Overview mode showing every screen of the collection as a live thumbnail, laid out from the flow map: in rows by shared-navigation tab when the flow plan names tabs, otherwise in plan order, with arrows for links between screens. Each thumbnail SHALL show the screen's name, check status and open comment count, and the last opened screen SHALL be marked.

#### Scenario: Tabbed app
- **WHEN** a nine-screen flow plan has a shared tab bar with Browse, Saved and Profile
- **THEN** the overview SHALL show three rows labelled Browse, Saved and Profile, each with that tab's screens

### Requirement: Overview Navigation

Clicking a thumbnail in the overview SHALL open that screen in Screen mode, and `O` SHALL switch between Overview and Screen. The overview SHALL fit the window and scroll when it cannot.

#### Scenario: Open from the overview
- **WHEN** the user clicks the Saved thumbnail
- **THEN** the viewer SHALL show the Saved screen in Screen mode with the switcher at its position

### Requirement: Product on the Manifest

`register_feima_design_artifact` SHALL accept an optional `product` object with `id` (1 to 64 characters of letters, digits, `-` and `_`) and `name`, and store it on the manifest. An entry's platform SHALL be App when its device is `iphone`, `android` or `tablet`, and Web otherwise. On the index, entries sharing a product id SHALL form one group with a tab per platform present.

#### Scenario: Invalid product id
- **WHEN** an artifact is registered with `product.id` containing a space
- **THEN** registration SHALL fail with a message naming the allowed characters

### Requirement: Web and App Guidance

The flow and app-screens skills SHALL tell the agent, when the user asks for a web and an app version, to register both flows with the same product id and to give matching screens the same flow screen id.

#### Scenario: Web and app request
- **WHEN** the user asks for the same three screens on web and in an app
- **THEN** the skill SHALL tell the agent to use one product id and the same three screen ids in both flows

### Requirement: Web and App Toggle

In the viewer, an entry with a product SHALL show a Web / App toggle when both platforms exist. Switching SHALL open the entry on the other platform with the same flow screen id, or that platform's first screen with a short note when none matches.

#### Scenario: Matching screen
- **WHEN** the user switches from the app's Saved screen to Web and the web flow has a screen with the same id
- **THEN** the viewer SHALL open the web Saved screen

#### Scenario: No matching screen
- **WHEN** the app's Settings screen has no web counterpart
- **THEN** the viewer SHALL open the web flow's first screen and say that Settings has no web version

### Requirement: Keyboard Access in the Preview

Escape SHALL close the open panel (comment input, comments list, Checks, copy panel) and return focus to the control that opened it; opening a panel SHALL move focus into it. `?` SHALL open a sheet listing the shortcuts. Shortcuts SHALL be ignored while focus is in a text field. The viewer SHALL expose the design's name as a heading and announce reloads through a polite live region.

#### Scenario: Escape from Checks
- **WHEN** the Checks panel is open and the user presses Escape
- **THEN** the panel SHALL close and focus SHALL return to the Checks button
