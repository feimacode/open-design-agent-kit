# Feima Design for Claude (serverless)

Make posters, social posts, slides, landing pages, dashboards, prototypes and documents in Claude. Claude builds each design in its own code-execution sandbox, checks it in a browser that is already there, exports PNG and PDF, and keeps it as your own Claude artifact. Nothing you make is sent to Feima Design.

Needs code execution turned on in Claude (Settings → Capabilities).

## What is in this plugin

- `skills/feima-design/SKILL.md`: the steps Claude follows.
- `skills/feima-design/scripts/`: five readable Node scripts, each kept as a Markdown file with one code block. They use Node's built-in modules only, read no environment variables and reach no network; nothing is installed or downloaded. Before first use, the skill's setup step copies each code block, unchanged, to `~/feima/.tools/<name>.mjs` in Claude's sandbox and runs it from there.
  - `render` starts the Chrome or Chromium that is already in the sandbox (headless) and drives it over the DevTools protocol to check a page (load errors, fonts that didn't load, overflow, contrast, tap targets, a screenshot) and to save PNG and PDF files. It reads the page you name and writes the files you name. Without a browser it says so and does nothing.
  - `pack` and `unpack` put a design's working files into its own page (an `application/od-sync+json` block) and take them out again, checking each file's SHA-256. They read and write only the design folder you name.
  - `brief` writes a design brief from the request, a design system and the craft notes in this folder.
  - `design-systems` lists, shows and recommends design systems from `design-systems/index.json`.
- `skills/feima-design/design-systems/`: five design systems (`DESIGN.md`, and `tokens.md` holding their CSS tokens) and an index of all of Feima Design's design systems.
- `skills/feima-design/examples/index.json`: which remixable example to start from for each kind of design. The example pages themselves come from the catalogue connector.
- `skills/feima-design/craft/`: notes on typography, colour, accessibility and layout used in briefs.
- `.mcp.json`: one remote connector, the **Feima Design catalogue** (`https://open-design.feimacode.com/catalogue/mcp`).

## What it can do on your behalf

**Publishes (saves) to your Claude artifacts.** At the end of each round you accept, the skill has Claude save the design as an artifact in your own Claude account, with Claude's own artifact tool, and later rounds update that same artifact. Artifacts start private; the skill never shares, sends, emails or posts anything, and never deletes, pays or changes who can see anything.

**Reads from the catalogue connector.** Its tools are all read-only. None of them sends, publishes, deletes, pays or changes access; it keeps no projects and takes no files.

| Tool | What it does |
| --- | --- |
| `list_feima_design_design_systems` | Lists design systems (saved styles) |
| `recommend_feima_design_design_systems` | Suggests design systems for a request |
| `get_feima_design_design_system_files` | Returns one design system's DESIGN.md and tokens.css as text |
| `list_feima_design_skills` | Lists recipes and remixable examples |
| `get_feima_design_example_files` | Returns one example's page and text assets |
| `get_feima_design_icons` | Returns icons as SVG |
| `show_feima_design_design_systems` | Shows design systems as a visual picker, where the host can |
| `show_feima_design_examples` | Shows examples as a visual picker, where the host can |

**Writes files only in Claude's sandbox:** the design folder (`~/feima/<design>/`), its checks and its PNG or PDF exports.

## What goes into your designs

No Feima Design branding, credit line, link, tracking or promotion is added to anything you make or publish. The saved artifact holds your design plus one hidden data block, `<script type="application/od-sync+json" id="od-sync">`, with your design's own working files (its HTML, CSS, brief and design system files), so Claude can restore the design in a new chat. It shows nothing on the page, and it holds no ads, links or identifiers.

## Privacy

Your designs stay in Claude's sandbox and your Claude artifacts. The catalogue connector receives only what you look up (a design system or example id, search words). See the [privacy policy](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/legal/privacy.md).

## License

MIT. Design systems and examples come from the Open Design project and keep their credits.
