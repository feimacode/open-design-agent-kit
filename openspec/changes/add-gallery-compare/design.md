## Context

The gallery is a static site built by `scripts/build-gallery.ts`. Each design system spoke (`design-systems/<id>/`) holds `preview.html`, the kit's **Visualize** page for that system (`buildDesignSystemPreview` → `renderDesignSystemPreviewTab(detail, 'visualize')`). The same renderer has a `'showcase'` tab: a full product page (navigation, hero, features, pricing, FAQ) in the system's tokens, used by VS Code's preview. Hubs filter by `#tag=` and `#q=`. Frames use `sandbox="allow-scripts"`.

## Goals / Non-Goals

**Goals:** a person or an agent can open a link that shows two to four bundled systems side by side on the same sample pages, in under a second, from any host.

**Non-Goals:** the person's own design, custom systems, editing, choosing a system from the page (the page hands back a prompt; the agent sets the active system).

## Decisions

1. **Ids in the hash, not the path.** `compare/#ids=a,b,c` is one static page for every combination, like the hubs' filters. Alternative: pre-built pages per pair. Rejected: 198 systems give about 19,500 pairs.
2. **Reuse the spokes' files.** Columns frame `../<id>/preview.html` or `../<id>/showcase.html`. Nothing is duplicated; the browser caches each system's page across compares.
3. **Showcase is the default view.** It answers "what would my product look like", which is what people compare. Visualize is one click away for type and colour detail.
4. **Two to four columns.** Fewer than two isn't a comparison; more than four makes each column too narrow to judge on a laptop. Below 900 px wide, columns stack and the switch stays at the top.
5. **The page never acts.** As with the rest of the gallery, it can't reach the kit. Each column's **Copy prompt** is the spoke's existing "Use it with Feima Design" prompt.
6. **`compareUrl` only for built-in systems.** Custom and extracted systems have no gallery page; if the shortlist has fewer than two built-in systems, no `compareUrl` is returned.
7. **The compare page's own slug.** `compare` isn't a bundled design system id today; the content sync check fails if one is ever added, so the page can't be shadowed.

## Risks / Trade-offs

- Four live frames of the showcase page are heavier than thumbnails. Frames load lazily and the showcase page has no remote requests beyond fonts.
- Font fallbacks: the gallery uses the same font loading as the spokes, so a system whose fonts aren't freely served looks the same here as on its page.
