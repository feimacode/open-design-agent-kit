## Why

A designer finds out how their design looks in the gallery, and whether it passes, only after opening a pull request. The checks we have for that run from `npm`, which most designers never use ("`npm` command is a very high bar", Iven, 29 December 2026). Iven asked for a skill that drives the agent to give the gallery preview, like the artifact preview.

## What Changes

- **A `feima-design-gallery-preview` skill.** It runs when someone asks "how will this look in the gallery?", "is this ready to share?", and before the share tool opens a pull request. It runs the design check and the critic, then shows the design as the gallery would.
- **A Gallery view in the kit's preview:** the card with its type label and community badge, the design page and slide view, the creator's page with this design added, the badges it would earn, and the share pictures for each app. Beside them, a **readiness list**: each rule of "Create for the gallery" passed or failed, with the fix.
- **One tool, `preview_feima_design_for_gallery`,** that builds those views from the same code as the gallery build, so the preview and the site can't drift.
- **Hosts without a browser preview** (hosted ChatGPT and Claude) get the views as an inline view or a private Claude artifact.
- **Two fallbacks that need no assistant:** a "Try your design" page on the gallery where a person drops a folder or zip and sees the same views in the browser (nothing is uploaded), and a comment with a preview and the readiness list on every community pull request.

## Capabilities

### New Capabilities

- `gallery-preview`: the skill, the Gallery view, the readiness list, the drop-in page and the pull request comment.

### Modified Capabilities

None.

## Impact

- New curated skill `feima-design-gallery-preview`, generated into every plugin by `npm run sync-content`; the share skill calls it before sharing
- `packages/mcp-server`: new tool `preview_feima_design_for_gallery`; preview server gets a Gallery view
- `scripts/build-gallery.ts`, `scripts/gallery*.ts`: card, page, creator and share rendering moved into functions the tool and the browser page can call
- Gallery site: `try/` page with a browser bundle of those functions
- `.github/workflows/community.yml`: build the preview for the changed design and comment on the pull request
- No server: everything runs in the kit, in the visitor's browser or in GitHub Actions
