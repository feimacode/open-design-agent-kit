Roadmap area: Design systems

## Why

People rarely pick a design system from one page. They narrow to two or three and want to see them next to each other. In Iven's ChatGPT desktop test on 17 December 2026 the agent did exactly that by hand: it built a page that drew the same screen in 12 systems and offered "Select two to compare", taking almost two minutes. Today the kit has no prebuilt way to do this:

- The gallery shows one system per page.
- VS Code's **Preview Design System** shows one system at a time, and only in VS Code.
- Explore directions (`compare.html`) compares directions the agent builds from scratch, so it is as slow as the hand-built page.

Every bundled system already renders the kit's own sample pages through the same code (`renderDesignSystemPreviewTab`): **Visualize** (type, palette, components) and **Showcase** (a full product page). Putting two to four of those side by side in the gallery is a static page, built once, that any host can link.

## What Changes

- **Compare page in the gallery.** `design-systems/compare/#ids=duolingo,kami,notion` shows two to four systems in columns, each column the system's name, swatches and its sample page in a frame, with a **Visualize / Showcase** switch that changes every column at once. Unknown ids are dropped with a note; more than four keeps the first four. Each column links to the system's own page and has a **Copy prompt** for using it with Feima Design.
- **Showcase per system.** The gallery build writes `showcase.html` next to `preview.html` for every system, from the same renderer VS Code uses.
- **Pick to compare on the hub and spokes.** Each hub card gets a **Compare** toggle; a bar at the bottom shows the picks and opens the compare page. A system's own page has **Compare with…**, which opens the hub in pick mode with that system already picked.
- **Compare link from the kit.** While the gallery is live, `recommend_feima_design_design_systems` returns `compareUrl` for its top built-in systems (up to four), and `show_feima_design_design_systems` called with `ids` returns `compareUrl` for those ids. The overview skill tells the agent to give `compareUrl` when the person wants to compare styles, instead of building a comparison page.
- **`gallery.json`** documents the compare URL pattern for agents.

Not in this change: comparing on the person's own design (a later change, see the 17 December review), examples redrawn in a chosen system, comparing custom systems (they have no gallery page).

## Capabilities

gallery-compare (new), gallery-links

## Impact

- `scripts/build-gallery.ts` (compare page, `showcase.html`, hub pick mode, spoke button, `gallery.json`), its unit tests.
- `packages/core/src/content/gallerySite.ts` (`galleryCompareUrl`), `packages/mcp-server/src/tools.ts` (`recommendDesignSystems`, `showDesignSystems`), overview skill.
- Site size: one more HTML file per system (198 files, about 40 KB each before compression).
- Depends on `link-gallery-in-every-host` for the gallery being live and the picker tools being listed everywhere.
