Roadmap area: Artifact management

## Why

The browser preview works, but it shows the workspace the way the code stores it, not the way a designer thinks about it. The index is a flat list of every registered entry, sorted by file path, each row showing its raw path (`Open Design/atlas-mobile/browse.html`). Screens of one flow, the directions of one exploration and the web and app versions of one product appear as unrelated rows, and the titles fake the grouping with prefixes ("Atlas — Browse"). In the viewer, moving from one screen of a flow to the next means going back to the list. The toolbar puts the View/Comment toggle before the back button, "Live" only means the event stream is connected, nothing explains how to comment, and the Checks button gives no hint of the result.

The data this needs already exists: manifests carry `collectionId`, `screenIndex` and `metadata.flow` for linked screens and `explorationId` for directions, the flow map draws every screen of a collection, and every check run is saved with its findings.

This is items 1 to 7 of the preview UX audit (4 December 2026) plus two use cases reviewed with the visual design: a flow with many screens needs an overview, and a product designed for web and app needs one place to switch between the two.

## What Changes

- **Grouped index (audit 1).** The index groups entries by product, then collection (ordered by `screenIndex`), then exploration (comparison first, then directions); anything else stands alone. Each group has a header: kind, platform, screen count, last edited, and an action (Overview for a flow, Compare for an exploration). Group titles drop the repeated prefix from screen titles.
- **Plain rows, newest first (audit 2).** Rows show title, kind, device, check status and open comment count; the path moves to a tooltip and a Copy path item. Groups sort by the newest edit among their entries. `/api/artifacts` returns these fields.
- **Screen switcher (audit 3).** For an entry in a collection or exploration, the viewer title becomes a switcher: previous, "Saved · 3 of 3" with a list of all screens, next; `[` and `]` move between screens.
- **Toolbar order (audit 4).** Back ("All designs") first, then the design's name and switcher, then on the right Overview/Screen, View/Comment, Checks and Send to agent.
- **Auto-update status (audit 5).** "Live" becomes "Auto-updates" with a tooltip; a reload shows "changed just now"; a dropped connection shows "Not updating" with a Reload button.
- **Comment discoverability (audit 6).** A dismissible first-time hint in Comment mode; the open-comment count on the Comment button in both modes; a comments list beside the design (jump to pin, resolve, steering verbs); `V` and `C` shortcuts shown in tooltips.
- **Checks result on the button (audit 7).** The button reads "Checks passed" or "Checks · 2 errors"; the panel leads with the counts, the critic's verdict and the findings, then before and after; runs are labelled "Latest" and by time.
- **Flow overview.** An Overview mode for a collection shows every screen as a live thumbnail laid out like the flow map, in rows by shared-navigation tab when the plan has one, with arrows for links and each screen's check status and comment count. Clicking a screen opens it; `O` switches between Overview and Screen.
- **Web and app of one product.** `register_feima_design_artifact` accepts an optional `product` (`{ id, name }`), stored on the manifest. Collections that share a product id group together on the index with Web and App tabs, and the viewer gets a Web / App toggle that opens the screen with the same flow screen id on the other platform (or that platform's first screen, with a note). The platform comes from the screen's device (`data-od-device` iphone/android/tablet = App; none or desktop-app = Web). The flow skills tell the agent to give both flows the same product id and the same screen ids when the user asks for web and app.
- **Keyboard and focus.** Escape closes any open panel; panels move focus in and back; a `?` sheet lists the shortcuts; the viewer title is a heading; reloads are announced politely.

Not in this change: fit-to-window zoom, thumbnails on the index, the size switcher (improve-preview-stage); version history of one design and listing designs from other folders (left for cloud artifact management); the MCP App, VS Code and hosted viewer toolbars (a follow-up aligns them once this lands).

## Capabilities

### New Capabilities
- `preview-navigation`: how the browser preview's index groups and lists designs, how the viewer moves between screens, directions and platforms, the toolbar order, the auto-update status, comment discoverability, the Checks button and keyboard access.

### Modified Capabilities
None in the main specs. The browser preview's own requirements are still in the unarchived add-browser-preview change, so its changed behaviour is stated in the new capability; the `product` input is stated there too until archive.

## Impact

- **packages/core**: `preview/shell/main.ts` and `shellCss.ts` (index, toolbar, switcher, overview, comments list, Checks button, shortcuts); `preview/server/previewServer.ts` (`/api/artifacts` with groups, kind, device, platform, edited time, check summary, open comments; `/api/group` for a group's members and flow links); `workspace/collectionScan.ts` (group by product); manifest validation for `product`.
- **packages/mcp-server**, **packages/vscode**: `product` in the register tool schema.
- **content**: the flow and app-screens skills (web + app guidance).
- **docs**: browser preview guide, artifact manifest reference, tools reference, CHANGELOG.
- No new dependencies.
