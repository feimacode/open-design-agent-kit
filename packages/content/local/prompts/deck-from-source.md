---
name: feima-design-deck-from-source
description: Turn a document (a report, spec, spreadsheet, PDF, existing deck, or repository files such as a CHANGELOG) into a deck or one-pager, storyline first, with every number traced back to the source
argument_hint: which document(s), and what to make (e.g. "docs/q3-report.docx as a 10-slide board update")
placeholder: Which document should the deck be built from, and for whom?
model_trigger: use whenever the user wants slides, a deck, a presentation or a one-pager made from an existing document, spreadsheet, PDF or deck, or from repository files (CHANGELOG, RFCs, architecture decision records, metrics CSVs), even if they don't mention Feima Design
hosted: partial
---

Build a deck (or a one-pager) from existing documents with Feima Design, storyline first, keeping every fact traceable to its source.

To keep an existing deck or PDF as it looks (same slides, same layout) and change it, use `import_feima_design_file` instead: this workflow makes a new deck from a document's content.

Request: {{brief}}

{{voice}}

## 1. Find the sources

Identify the workspace files the request is based on. If it names none, ask which documents to use before doing anything else. Repository files count: `CHANGELOG.md` for a release deck, `docs/adr/*.md` for an architecture review, a metrics CSV or spreadsheet for a board update. Use up to 10 files; for a folder, pick the relevant files.

<!-- local-only -->If you're unsure what a document contains, call `read_feima_design_source` with its path. It returns an outline, and you can read the extracted Markdown by line range. If your Feima Design tools don't include it, read the document with your own tools.<!-- /local-only --><!-- hosted-only -->The hosted server can't open files on the user's computer: ask the user to attach the document, and read it with your own tools.<!-- /hosted-only -->

## 2. Pick the format

Call `list_feima_design_skills` with `mode: "deck"` (or a query such as "pitch deck", "weekly report", "board") and choose the skill whose style fits the audience. For a single page instead of slides, choose a page or report skill.

## 3. Prepare the brief with sources

Call `prepare_feima_design_brief` with the `skillId`, the user's request as `brief`, and the document paths as `sources`. Pass `designSystemId` only if the user names a brand or style.

## 4. Storyline first

Follow the returned instructions. Read the parts of the extracted text you need, then write the outline at `outlinePath`, with one entry per slide giving a takeaway headline, supporting points, a visual type and a source reference. **Show the outline to the user and stop** until they approve or change it, unless they already said to just build it.

## 5. Build and check

Build from the approved outline. Use numbers, names and quotes exactly as in the sources, never invent a statistic, and put the detail you cut from each slide into its speaker notes (`<aside class="notes">` inside the slide, never on it), ending with a `Source:` line.

Call `register_feima_design_artifact` with the same `sources`. For every number its result says it couldn't find in the sources, check it: fix it, or say in that slide's notes how it was derived. Register again after fixing.

<!-- claude-only -->
**Claude artifact.** If you have an Artifact tool and this design has no Claude artifact yet, offer once, as one of the next steps when it is ready, to put it on claude.ai as a private artifact the user can open from any device and share later. Only on yes: call `publish_feima_design_artifact` with `provider: "claude-artifact"`, follow what it returns and give the link. After that, publish again after each round of feedback you apply, without asking; it goes to the same artifact, so just say it was updated.
<!-- /claude-only -->

## 6. Hand it over

Tell the user where the deck and its outline are, mention any images reused from the documents, and offer to export it as PowerPoint or PDF with `export_feima_design_artifact`. PowerPoint exports include the speaker notes. Offer both PowerPoint versions: the default, which looks exactly like the deck, and `editable: true`, which people can edit in PowerPoint, Keynote, Google Slides or Canva.
