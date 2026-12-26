Roadmap area: Community and growth

## Why

Creators who aren't paid contribute for credit, and the kit loses it. A remix records only the id of the example it came from. The badge on a published page says "Made with Feima Design" and links to a repository. It never names the design or its creator. When the remix is remixed again, the first creator is gone.

Community designs are CC BY 4.0, which requires credit. The kit should give it by default, so users keep to the licence without having to think about it, and each shared remix leads people back to the creator.

This is phase 1 of the user-generated designs plan, with `add-community-designs` and `add-creator-profiles`.

## What Changes

- **A credit chain on every remix.** The artifact's manifest records each design it descends from: id, title, creator, licence and page. It grows by one with each remix and survives re-registering, exporting and importing.
- **Credit in the file.** Published pages and standalone files carry the chain in the page's head, whether or not the badge is on.
- **A badge that names the creator.** "Remix of Night Market by @ana · Made with Feima Design", linking to the design's page. For a remix of our own example it names the example.
- **Credit where a badge can't go.** After exporting an image, PDF, PowerPoint or video from a remix of a community design, the reply includes a short credit line to paste into the caption.
- **The user is told.** Remixing a community design says once who made it and that the licence asks for credit.
- **Submitting a remix keeps the chain.** A community design made from another one names it, CI checks that the parent exists, and the design's page shows "Remixed from".

Not in this change: counting remixes or shares (phase 3).

## Capabilities

### New Capabilities
- `remix-credit`: the chain, where it is kept, the badge, credit lines and the parent check on submissions.

### Modified Capabilities
None.

## Impact

- `packages/core/src/workspace/sourceRemix.ts`, `packages/core/src/workspace/` manifest writing, `packages/core/src/export/shareDecorations.ts` and `packageArtifact.ts`.
- `packages/mcp-server/src/tools.ts` (`remixExample`, `registerArtifact`, exports), `packages/vscode/src/workspace/remixOrchestrator.ts`, the CLI and gateway through core.
- `scripts/build-gallery.ts` and `scripts/check-community.ts` for the parent check and "Remixed from".
- `docs/guides/share-and-publish.md`, `docs/guides/remix-and-gallery.md`, the creators guide.
- Useful before `add-community-designs` too: remixes of our own examples get the chain and the clearer badge.
