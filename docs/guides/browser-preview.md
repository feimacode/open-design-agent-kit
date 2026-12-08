# Browser preview and comments (Claude Code, Codex, Cursor)

Agents in a terminal can't show you a design, so Feima Design opens one for you: a **browser preview** of the artifact that reloads whenever the agent changes it. In it you can click any element to leave a comment for the agent, and compare the agent's check screenshots before and after. It works with any host that runs the [MCP server](../getting-started/claude-code.md): Claude Code, Codex, Cursor and others. In VS Code, the [Artifact Preview](preview-comments-edit.md) does this inside the editor. In Claude Desktop Chat, the design shows [inline in the conversation](inline-preview.md) instead.

## Open it

The `feima-design` skill asks the agent to open the preview once, after the first design it makes in a session. After that the same window follows along. You can also ask for it at any time:

> Show me the landing page.

Or use the prompt: `/feima-design:feima-design-preview` in Claude Code (`/feima-design-preview` after `init`), or the `feima-design-preview` skill in Codex. Without an agent, run the [CLI](../reference/cli.md#preview):

```bash
npx @feimacode/open-design-agent-kit preview .open-design/landing/landing.html
```

The preview opens like this:

1. **An app window** of your installed Chrome, Edge or Chromium, with its own profile, never your everyday one. It closes when the agent's session ends.
2. If there's no such browser, or it can't open a window, **your default browser**. On WSL that's the Windows browser.
3. If nothing can be opened (an SSH session, a container), the agent gives you **the URL**. Open it on the same machine, or forward the port first.

To always use your default browser, set [`OPEN_DESIGN_PREVIEW_BROWSER`](../reference/settings-and-env.md#open_design_preview_browser) to `default`. To stop the agent from opening it, set [`OPEN_DESIGN_PREVIEW`](../reference/settings-and-env.md#open_design_preview) to `off`; set it to `auto` to have it open as soon as the first design is registered.

## Your designs

**All designs** in the toolbar opens the list of every design in the workspace, newest first, as cards with the latest check screenshot, whether its checks passed and how many comments are open. Designs that belong together are grouped:

- **Flows** (the screens of an [app flow](app-screens.md#linked-flows) or a collection), numbered in order, with an **Overview** button.
- **Products**: the web and app flows of the same product, with a **Web / App** switch (see [Web and app](#web-and-app)).
- **Explorations**: the comparison and its directions, with a **Compare** button.

Each card's copy button copies the design's path, to paste into your agent. Above eight designs, a search box (press `/`) and filters by kind appear.

When the folder is a [library](libraries.md), the list starts with its name and where it is kept (a folder, or a GitHub repository with how many commits aren't pushed yet and any `conflict/…` branch), and designs placed under a product are grouped by product, then group. A card says where a copied design came from (**from old-repo/.open-design**) and how many versions it has. A folder that isn't a library says **Not in a library**, and **Set up a library** copies that request for your agent. Below the designs, **Recent** lists the newest designs across your libraries (a design from another library names it and opens from its own folder), and **Your other libraries** lists the rest.

**History**, in a design's toolbar when it has more than one version, lists its versions newest first: what made each one (saved, checked, exported, restored), how many files changed, the check result and where it was made. **Compare** shows that version beside the design as it is now; **Restore** copies the request for your agent, because the preview never writes versions. To show an earlier version, the preview copies its files into `.feima/cache/preview/` in the library, which stays out of git.

## Moving around

The toolbar names the group and the screen you're on. For a flow or an exploration, **‹ 2 of 9 ›** moves to the previous or next screen (`[` and `]`); click the number for the list of screens.

**Overview** (`O`) shows every screen of a flow at once, live and scaled down, in one row per tab of the shared navigation, with arrows for the links between screens and each screen's check status and open comments. Click a screen to open it; **Screen** or `O` goes back.

The status next to the stage says **Auto-updates** while the preview follows the agent's changes, and when the design last changed. **Not updating** means the preview lost its connection: click **Reload**, or ask your agent to open the preview again.

### Web and app

When you ask for the same product on the web and as an app, the agent registers both flows with one [product](../reference/artifact-manifest.md#metadataproduct). The preview then groups them, and **Web / App** opens the same screen on the other platform (by its flow screen id). When that screen has no counterpart yet, the other platform's first screen opens with a note saying so.

## Views: frames, guides and mockups

The **View** menu shows the design the way it will be seen, without changing it. Each kind of design opens in its own frame:

| Design | Opens in | Also offered |
|---|---|---|
| Poster, flyer, card or menu (print size) | **Paper**: the sheet with a shadow, the bleed shown faintly outside the trim | **Guides** button: trim (red), bleed edge (dashed red), safe area (dashed blue) and folds |
| Social post or carousel | **Feed post**: a neutral, grey feed card (no platform look-alikes) | Paper |
| Banner or email header | **Paper** | |
| Slide deck | **Slide**: a dark slide frame with its ratio | |
| HTML email | **Inbox**: a mail window showing the sender, subject and preheader from the email's head | |
| Phone, tablet or desktop app screen | **Device** frame | Screen only |

**Mockups** put the design into a picture: a poster on a wall, a framed print, a flyer on a desk, a phone or a laptop. The kit draws these scenes itself, so they carry no third-party licence. Only scenes that suit the design's shape are offered. Comments are off in mockups, because a pin can't follow a design drawn in perspective: switch back to a frame or **Plain** to comment.

**Your own photo** can be a mockup too. Put the photo in a `views/mockups/` folder beside the design, with a JSON file of the same name that says where the design goes:

```json
{ "label": "Café wall", "image": "cafe.jpg", "width": 3000, "height": 2000,
  "corners": [[812, 410], [1630, 440], [1610, 1580], [830, 1560]] }
```

`width` and `height` are the photo's size in pixels, and `corners` are the four corners of the surface, clockwise from top left. Ask your agent to set this up: it can mark the corners with you. The photo then shows in the View menu as **Mockup: Café wall**.

Your choice is remembered for each kind of design. Frames, guides and mockups never go into the design's files or its print and upload exports. To get a picture of a view, ask for one: the agent exports it with [`view`](export-images.md#presentation-images).

## Fitting the screen

Phone, tablet and desktop app screens are drawn in their [device frame](app-screens.md#device-frames), scaled to fit the window (**Fit**, the default) so the whole frame shows on a laptop. Pick **50%**, **75%** or **100%** to change it; the choice is remembered. The device's name shows next to it, and a tablet can be rotated.

Pages without a device fill the window. To see one at another width, pick **Desktop 1440**, **Tablet 768** (with rotate) or **Phone 390**. Comments, pins and screenshots work at every size and zoom.

## Keyboard

| Key | Does |
|---|---|
| `V` / `C` | View / Comment |
| `[` / `]` | Previous / next screen |
| `O` | Overview and back |
| `Esc` | Close the open panel, then leave Comment |
| `?` | The list of shortcuts |

## Comments

1. Click **Comment** in the toolbar.
2. Hover to highlight an element, click it, type what should change, and click **Add** (or press Ctrl/⌘-Enter). A pin marks the element.
3. When you're done, click **Send to agent**. It copies a short instruction to your clipboard; paste it into your agent's chat.

The first time you comment, a short note says what happens to comments. The number on **Comment** counts the open ones, and **Comments** lists them: **Show** scrolls to the element and flashes its pin, **Resolve** closes one yourself, and a comment made with a [steering verb](steer-a-design.md) can be sent on its own.

The agent reads your comments with [`get_feima_design_artifact`](../reference/tools.md#get_feima_design_artifact), changes only those elements, and marks the comments resolved, so their pins disappear from the preview. Click a pin to see its comment, resolve it yourself, or delete it.

Each comment records:

- **Which element:** a CSS selector built from the element's id, its stable attributes (`data-testid`, `aria-label`, …) or its meaningful class names, before falling back to its position in the page; plus a snippet of its text.
- **Where it was:** its position and size on the page, and the window size.
- **What it looked like:** a screenshot of the element with some context around it, taken from the window you're looking at. In your default browser, or after you set `OPEN_DESIGN_PREVIEW_BROWSER=default`, the screenshot is taken by re-rendering the page, so a state you clicked into (an open tab, a menu) may not show. Without Chrome, Edge or Chromium, comments are saved without a screenshot.

Comments are saved next to the artifact in `<entry>.comments.json`, the same file the VS Code preview uses, and their screenshots in `<entry>.comments/`. Commit them or add them to `.gitignore`, as you prefer.

## Checks

The agent checks its work with [`check_feima_design_artifact`](../reference/tools.md#check_feima_design_artifact), which renders the design and returns screenshots to the agent. Terminal agents don't show you those images, so every run is also saved, and the preview's **Checks** button shows them. The button itself says whether the latest run passed (**Checks passed**, or **Checks · 2 errors**), and a dot on it means a new run arrived. The panel starts with the counts, then the findings with errors first and a **Copy fix request** button that copies an instruction for your agent, then the screenshots: the selected run next to the one before it, image by image. The runs are kept under `.open-design/.checks/`, the last 5 per design. When the design has had a [second opinion](generate-a-design.md#second-opinion), the panel starts with it: "Second look", the verdict and each suggested fix.

App screens with [state frames](app-screens.md) get a states bar above the design: one button per state, and **All states** side by side. Links between the screens of a [flow](app-screens.md#linked-flows) open the next screen, and the shared navigation (`_shared/nav.html`) is filled in.

## What it doesn't do (yet)

The browser preview has View and Comment. **Edit** and **Tweaks** are only in the [VS Code preview](preview-comments-edit.md) for now.

## Security

The preview listens on `127.0.0.1` only, behind random URL tokens, and serves only files inside your workspace. The design runs on a different origin from the preview's own controls, so a design's scripts can't write comments or read anything outside the workspace.
