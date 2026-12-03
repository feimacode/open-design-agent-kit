## Context

- Designs are HTML entries with manifests in the workspace (local) or a gateway project folder (hosted).
- `compare.html` (explorations) and `before-after.html` (redesigns) are one-file pages made by core and registered as artifacts.
- Publish providers: temporary Netlify and Cloudflare, own Netlify / Vercel / Cloudflare Pages / GitHub Pages, `claude-artifact` (one page, 16 MB, allowed script hosts only). The gateway's viewer copies one design folder per view id and serves it from a separate cookie-free domain.
- The site audit and before/after tools are hidden on the gateway (it doesn't render arbitrary websites).

## Goals / Non-Goals

**Goals:** one page that presents any set of designs to a viewer, live and clickable, with guided moments; the same page in every runtime; a fallback that keeps cause and effect (clips) when no link is possible; no new long-term storage on our side.

**Non-Goals:** a review backend, accounts, voting, co-editing; replacing Claude Design's own share and comments for canvases.

## Decisions

### 1. Live frames, not screenshots

Each design is loaded in an `<iframe>` pointing at its copied files in the showcase folder (`designs/<slug>/…`), so its scripts, linked screens and motion work. Phone view resizes the frame to 390 px inside the platform shell when one applies. Stills are made only for the PDF and for runtimes where the page can't be served whole.

### 2. One folder, copied designs

The showcase copies each design's folder (without `exports/` and hidden files, the viewer's rule) into `showcase/<name>/designs/`. A later edit to a design doesn't change the showcase until it is rebuilt; the page prints the build time and each design's revision. This keeps links stable while people look at them, and it is what lets "changed since" work for `team-review`.

### 3. Hotspots drive the same steps as the check

The page embeds each design's moments as data and plays them with a small runtime that posts steps into the frame (same-origin in every channel: the designs are in the same folder). The steps are exactly those the check replays and the clips record, so a moment that passes the check plays on the page.

### 4. Claude artifact = inlined variant

A Claude artifact is one page and can't hold a folder. For `claude-artifact` the showcase is built with each design inlined (`srcdoc` frames, assets inlined as for the standalone export). If the result is over the preflight budget, the publish says so and offers the PDF plus temporary or own hosting. No silent quality drop.

### 5. Default channel by profile

| Profile | Link | Always made |
|---|---|---|
| Hosted gateway (Claude, ChatGPT web) | Viewer link | PDF and clips as download links (24 hours) |
| Claude local (Code, Cowork, Desktop with Artifact tool) | Claude artifact if it fits, else temporary or own hosting | PDF and clips in the folder |
| ChatGPT desktop, VS Code, other local | Temporary or own hosting, offered | PDF and clips in the folder (default) |

### 6. Cost

The gateway serves static files read-only and keeps them only as long as the project. Recording moments is opt-in and capped. No database, no long-term share store. A paid tier with longer retention is out of scope until there is demand.

## Risks / Trade-offs

- **Frame sandboxing differs per host** (MCP App previews nest frames; ChatGPT's view may not render subframes) → the in-chat preview of a showcase falls back to the contact sheet with a link; the showcase is for viewers, not the maker's preview.
- **Size** → 6 designs × assets can be large; copying skips files over 50 MB (viewer rule) and the page warns when the folder passes 100 MB.
- **White label vs credit** → no kit badge on `client-pitch`; `team-review` and `demo` keep the existing badge setting.
