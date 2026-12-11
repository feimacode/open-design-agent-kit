Roadmap area: Import and export

## Why

People bring finished designs as files: a PowerPoint deck, a PDF flyer, an SVG from Illustrator or Figma, a PNG of a poster, or a Canva download made without the Canva connector. Today the kit can rebuild a design only from a Canva connector read (`import_feima_design_canva_design`), a Claude page (`import_feima_design_claude_artifact`), a Claude Design canvas (`import_feima_design_canvas`) or a Figma frame (`pull_feima_design_figma_frame`). Every other file reaches the kit only as content or as style, never as a design that keeps its layout. So a user can't say "here's our flyer PDF, make it A3 and add a QR code" and get the flyer back, editable, with the kit's checks, steering, sizes and exports.

### What the kit already has (checked 9 December 2026, on dev)

| Existing piece | What it does with these files | Reuse here |
|---|---|---|
| `read_feima_design_source` (`vendored/documentExtract.ts`) | DOCX, PPTX, XLSX, PDF → Markdown and embedded images, for content. PDF text via `pdftotext` (poppler, optional). Layout is dropped. | PPTX unzip and media extraction; PDF stays content-only there. |
| `extract_feima_design_design_system` sources `screenshot`, `template`, `html`, `css`, `brandGuide`, `figma` (`sourceDraft.ts`, `templateExtraction.ts`, `screenshotPalette.ts`) | A PNG or PPTX/POTX → colours, fonts, theme, master sizes, for a design system. Layout is dropped. | Theme colours and fonts from `ppt/theme`, slide master background and text sizes, the palette of an image. |
| `import_feima_design_work` | Images, MP4, live pages and Figma frames → portfolio assets (pictures, WebP copies, privacy). | EXIF stripping and size checks for image input. |
| `import_feima_design_canva_design` (`canvaDesign.ts`) | Canva page JSON → fixed-size HTML; `readCanvaPptx` reads runs, typefaces and pictures (no text positions); font stand-ins (`chooseFont`, `googleFontLinks`); origin, re-import by hash, collection or deck, `import-flattened`, the structure-pass reply, licence guards. | The rebuild model, fonts, origin and re-import, the reply. Canva without a connector becomes one source of this tool. |
| `canvaFidelity.ts` | Grid comparison of a rebuild with a reference PNG, naming the element boxes that differ. | The fidelity check for every format. |
| `import_feima_design_claude_artifact` kind `html` | An HTML file → a design, `data:` assets to files. | HTML stays there; this tool sends HTML to it. |
| Editable PPTX export (`export/deck/slideScene.ts`, `assembleEditable.ts`) | Kit deck → `SlideScene` (texts with runs, boxes, pictures, background) → PPTX. | `SlideScene` is already the plain layout model a PPTX holds; the reader fills the same shape in reverse. |
| `write_feima_design_file` (managed and hosted folders) | Accepts `.png .jpg .jpeg .webp .gif .woff .woff2 .zip` as base64 and `.svg` as text. | Needs `.pdf` and `.pptx` added so hosted and folderless chats can import them. |
| Browser rendering (`openArtifactPage`, `findBrowser`) | Renders kit pages. | Renders a PDF page with pdf.js for its reference image and text positions. |

Nothing reads text positions from a PPTX, reads layout from a PDF, or turns an SVG or a picture into an editable design. That is the gap.

## What Changes

- **New tool `import_feima_design_file`.** Takes a workspace file (`path`), base64 `data` with a `name`, or a Canva export link (`fileUrl`, Canva's export host only), plus optional `pages`, `name`, `asDeck`, `reference` (a PNG to check against) and `check`. The format is detected from the file's bytes, not its name: `pptx` (also `potx` and Canva's PowerPoint download), `pdf`, `svg`, `png`/`jpeg`/`webp`. HTML is sent to `import_feima_design_claude_artifact`; Canva links with a connector to `import_feima_design_canva_design`.
- **One layout model.** Each reader produces pages of positioned elements (text with runs, boxes, lines, paths, pictures, a background), the same shape as the Canva page model. One shared writer turns them into fixed-size HTML designs, so fonts, pictures, origin, re-import, collections and decks, `import-flattened`, the fidelity check and the structure-pass reply are the Canva import's code, moved into a shared module.
- **PPTX reader (exact where the file is).** Slide size; each shape's position and size from `a:off`/`a:ext`, with group transforms, rotation and flips applied; text frames with paragraphs, runs, fonts, sizes, colours, alignment, line spacing, bullets and insets; placeholder text and styles inherited from the slide layout and master; theme colours and fonts; preset shapes (rectangle, rounded rectangle, ellipse, line, arrow, triangle) as CSS or SVG, others as SVG from their geometry or a picture from the reference; pictures with their crop; tables; speaker notes. Several slides become a deck.
- **PDF reader (good for born-digital PDFs).** Runs pdf.js (Apache-2.0, bundled) in the kit's browser to get each page's size, text items with font, size, colour and position, and pictures. Text items are regrouped into lines and paragraphs; the rest of the drawing becomes one picture layer per page beneath the pictures and text (pdf.js no longer draws SVG, so the page is rendered with text and pictures left out). A page with no text layer (a scan) goes the picture route. Embedded fonts are never extracted for reuse; names map to stand-ins like Canva's. Several pages become a collection (or a deck with `asDeck`).
- **SVG reader (exact).** The SVG is cleaned (no scripts, event handlers, `foreignObject`, outside references), embedded pictures move to `assets/`, `<text>` stays text, and top-level groups become named parts. Text turned into outlines stays a drawing and is reported (`import-outlined-text`).
- **Picture route (approximate, two stages).** A PNG, JPEG, WebP or scanned page can't be read as structure. Called with one, the tool returns `needs-visual-rebuild` steps: the page size, the image's palette, and instructions for the agent to look at the image and write the page at that size (real text for what it can read, regions cropped from the original for photos and art, which the tool writes to `assets/` on request), then call back with the HTML. The kit checks it against the image like every other route. The design is marked `metadata.origin.approximate: true`, and the reply says it is a reconstruction.
- **Canva without the connector.** A Canva PowerPoint or PDF download goes through the same readers with `origin.kind: "canva-file"`. Stock media can't be told apart without the connector, so the reply asks once whether the design uses Canva photos and records the answer for the licence guards.
- **Ownership.** Every import records `metadata.origin = { kind: "file", format, file, sha256, pages, importedAt, approximate? }`. Before a design from a file is published publicly, sold or saved as a template, the kit asks once whether the user owns it or has the right to reuse it, and records the answer (`origin.ownership`).
- **Hosted and folderless chats.** `write_feima_design_file` accepts `.pdf` and `.pptx` as base64 (5 MiB cap as today), so an attached file can be imported there too.
- **Skills and docs.** The main skill routes "rebuild/edit/resize this PDF, PowerPoint, SVG, image as a design" here, separate from "make a deck from this document" (`feima-design-deck-from-source`) and "take the brand from this file" (design system sources). An "Import a design file" guide section and the tools reference.

Not in this change: Word and Excel layouts, Keynote and Google Slides files (export them as PPTX or PDF first), Illustrator `.ai` and Photoshop `.psd`, multi-page scans with OCR beyond what the agent reads, writing back to the original file format (editable PPTX export already exists), extracting embedded font files.

## Capabilities

### New Capabilities
- `design-file-import`: rebuilding a PPTX, PDF, SVG or picture as kit designs that keep their layout.

### Modified Capabilities
None. The Canva import's rebuild, fidelity check and reply move into a shared module without changing behaviour; `write_feima_design_file` accepts two more extensions.

## Impact

- Core: `import/layoutModel.ts` and `import/layoutWriter.ts` (moved from `canvaDesign.ts`), `import/pptxLayout.ts`, `import/pdfLayout.ts`, `import/svgLayout.ts`, `import/pictureRebuild.ts`, `import/designFile.ts`; `canvaFidelity.ts` renamed to a shared fidelity module.
- Dependency: `pdfjs-dist` (Apache-2.0), loaded in the browser page only.
- MCP server, gateway (`REMOTE_AVAILABLE_TOOLS`), VS Code (files in the workspace); `write_feima_design_file` extensions.
- Skills: main, edit, poster, deck-from-source (routing line), integrations guide, tools reference, CHANGELOG, ROADMAP.
