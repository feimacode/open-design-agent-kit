Roadmap area: Portfolios

## Why

The work library (`portfolio/` in the designs folder) was built before libraries existed. With add-artifact-library, a library already holds designs and their index, so the portfolio should live inside the same library and point at its designs instead of keeping a second, unconnected list. Two names also clash: "work library" next to "library", and `portfolio/library.json` next to the library's files. Once a library can be pushed to GitHub (add-github-library), NDA and internal screenshots under `portfolio/` need protecting from a public push.

## What Changes

- **The portfolio is part of a library.** A library has zero or one portfolio, kept in its reserved `portfolio/` folder with the same files as today (`library.json`, `projects/<slug>/project.json`, `assets/`). No file moves for existing users.
- **Projects in the library index.** `.feima/index.json` lists each portfolio project as a record of kind `portfolio-project` (title, role, privacy, tags, updated), so find and Recent can show them beside designs.
- **Projects link designs by id.** A project MAY list `designs`: ids of designs in the same library. Portfolio sites and decks MAY use a linked design's latest version or export as an image. A design in another library has to be copied in first (copy with origin), so a portfolio never points outside its library.
- **Name.** Docs, skills and tool text say "portfolio" instead of "work library". Tool ids stay (`get_feima_design_portfolio` keeps its name and says "portfolio" in its description), and so does `portfolio/library.json`.
- **Privacy with git.** When the library is stored in git, a default `.gitignore` keeps `internal` assets' originals out of commits, and the kit warns before a push to a public repository when any `unlisted` or `internal` asset would be pushed.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `work-library`: Library Files adds linked designs; new requirements One Portfolio Per Library, Linked Designs, Projects In The Library Index, and Private Assets And Git.

## Impact

- `packages/core/src/portfolio/library.ts` (design links, index records), `packages/core/library` index builder.
- `packages/mcp-server`: `save_feima_design_project` accepts `designs`; `get_feima_design_portfolio` returns linked designs and their status.
- Content: portfolio prompt and skills wording ("portfolio"), regenerated plugin and CLI skills.
- Docs: portfolio guide, Libraries guide.
- Depends on add-artifact-library; the git rule takes effect with add-github-library.
