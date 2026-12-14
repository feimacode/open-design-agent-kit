## Context

The gateway signs download links (`/files/<ref>/<path>?exp&sig`, 24 hours, `Content-Disposition: attachment`) since add-mcp-gateway. Until now only `export_feima_design_artifact` used them, and only for a fixed list of file types.

## Decisions

1. **Snapshot, don't ask each exporter.** The link step stays generic: a before/after snapshot of the project (hidden folders skipped) around each tool in `HOSTED_FILE_TOOLS`. Any file in an `exports/` folder counts, so new export kinds get links without touching this code. Files outside `exports/` still need a downloadable type, so an export never hands out a link to a design's sources.
2. **Zip folder exports beside the folder.** `exports/site/` becomes `exports/site.zip`, rebuilt on every export, so it counts toward the project's size limit like other exports and is swept with the project. The per-file links for that folder are dropped.
3. **Plain Markdown links.** No `resource_link` content and no `_meta` file targets: ChatGPT ignores the first for server files, and Claude's file targets need the files extension (not available to us yet). A Markdown link named by its file name renders as a link in every host we list in.
4. **Hosted text in the voice, not per prompt.** One `hosted-only` alternative in `voice.md` reaches every hosted skill. VS Code's instructions are local, so they get the local render of the voice.

## Risks

- A model may still paraphrase the links away. The block says to pass every link on as it is; live runs in ChatGPT and Claude web check it.
- Links last 24 hours, files 7 days: the voice says exporting again makes new links.
