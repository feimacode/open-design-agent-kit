## ADDED Requirements

### Requirement: Examples With a Source File
An example MAY carry a source file next to its `example.html`, named in its `open-design.json` as `od.source` with a `kind` (`menu` or `photo-book`), a `file` inside the example folder, and for `photo-book` a `photos` folder inside the example folder. The catalog SHALL expose it on the entry as `exampleSource`, and the entry SHALL keep its `exampleArtifactPath` so galleries, thumbnails and previews show the baked render.

#### Scenario: A menu example lists its source
- **WHEN** the catalog loads an example whose `open-design.json` has `od.source` `{ "kind": "menu", "file": "menu.json" }`
- **THEN** its entry SHALL have `exampleSource` with kind `menu` and the path to `menu.json`, and a non-empty `exampleArtifactPath`

#### Scenario: A source outside the example folder is refused
- **WHEN** `od.source.file` or `od.source.photos` points outside the example folder
- **THEN** the catalog SHALL ignore the source and log a warning, and the entry SHALL remix as an ordinary example

### Requirement: Remix Renders From the Source
Remixing an example that has `exampleSource` SHALL copy its source, data files and photos into the workspace, import the photos as a photo set, render with the kind's render tool and register the result with that kind's metadata. The instructions SHALL name the kind's edit tool and SHALL NOT direct the agent to modify the HTML. Examples without a source SHALL remix as before.

#### Scenario: Remix a menu example
- **WHEN** the agent remixes the trattoria menu example
- **THEN** a `menu.json` SHALL be written to the workspace, the menu SHALL be rendered with the outputs the example lists (print, web, board), the artifact SHALL be registered as a menu, and the instructions SHALL name `edit_feima_design_menu`

#### Scenario: Remix a photo book example
- **WHEN** the agent remixes the photo book example
- **THEN** its photos SHALL be imported as a new photo set, `album.json` SHALL name that set, the book SHALL be rendered and registered as a photo book, and the instructions SHALL name `edit_feima_design_photo_book`

#### Scenario: Remixed menu checks like a new one
- **WHEN** `check_feima_design_artifact` runs on a remixed menu
- **THEN** it SHALL run the menu checks (fitting, marks, cross-output consistency), not only the page checks

#### Scenario: Render unavailable
- **WHEN** the render step fails on a host that can't render
- **THEN** the remix SHALL keep the copied source and photos and return the render call for the agent to run, with the error, rather than registering a dead HTML copy

#### Scenario: Remix keeps its origin
- **WHEN** a source-file example is remixed
- **THEN** `metadata.remixedFrom` SHALL name the example, as for other examples

#### Scenario: Every entry point uses the same path
- **WHEN** a source-file example is remixed from VS Code's gallery, the inline gallery or an MCP prompt
- **THEN** the same core remix SHALL run and give the same result as `remix_feima_design_example`

### Requirement: Official Menu and Photo Book Examples
The kit SHALL ship three menu examples (a trattoria tri-fold with web menu and board, a café page from a Square CSV, a wine list with a specials tent variant), all source-file examples made with the kit's tools, passing their checks, with fictional restaurants. The official photo book example, of 16 to 20 CC0 or public-domain photos with recorded licences, SHALL be kept in the awesome-open-design catalog and SHALL NOT be in the kit's packages, so its photos don't make every install bigger.

#### Scenario: Examples are listed everywhere
- **WHEN** the remixable-examples reference, MCP prompts and the online gallery are generated
- **THEN** the three menu examples SHALL appear with a thumbnail and their brief

#### Scenario: Photo licences are recorded
- **WHEN** the photo book example is built
- **THEN** every photo in its folder SHALL have an entry in `NOTICES.md` with a CC0 or public-domain licence and a source URL, and a test SHALL fail if a photo has none

#### Scenario: Size budget
- **WHEN** the content package is tested
- **THEN** each menu example SHALL be under 1 MB, a photo book example under 6 MB, and no photo book example SHALL be among the built-in ones

#### Scenario: Baked render matches the source
- **WHEN** the example tests run
- **THEN** each source-file example's `example.html` SHALL show the same item names and prices (menus) or page count (book) as a fresh render of its source

### Requirement: Gallery Offers the Source
The online gallery page of a source-file example SHALL offer its source file for download alongside the HTML, and for a photo book its photos and `NOTICES.md`.

#### Scenario: Download the menu source
- **WHEN** someone opens the café menu example in the online gallery
- **THEN** the downloads SHALL include `menu.json` and the item-library CSV
