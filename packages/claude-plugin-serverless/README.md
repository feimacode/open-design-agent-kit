# Feima Design for Claude (serverless)

Make posters, social posts, slides, landing pages, dashboards, prototypes and documents in Claude. Claude builds each design in its own code-execution sandbox, checks it in a browser that is already there, exports PNG and PDF, and keeps it as your own Claude artifact. Nothing you make is sent to Feima Design.

Needs code execution turned on in Claude (Settings → Capabilities).

## What is in this plugin

- `skills/feima-design/SKILL.md`: the steps Claude follows.
- `skills/feima-design/scripts/`: readable Node scripts that use Node's built-in modules only. Nothing is installed or downloaded when they run.
  - `render.mjs` starts the Chrome or Chromium that is already in the sandbox (headless) and drives it over the DevTools protocol to check a page (load errors, fonts that didn't load, overflow, contrast, tap targets, a screenshot) and to save PNG and PDF files. It reads the page you name and writes the files you name. Without a browser it says so and does nothing.
  - `pack.mjs` and `unpack.mjs` put a design's working files into its own page (an `application/od-sync+json` block) and take them out again, checking each file's SHA-256. They read and write only the design folder you name.
  - `brief.mjs` writes a design brief from the request, a design system and the craft notes in this folder.
  - `design-systems.mjs` lists, shows and recommends design systems from `design-systems/index.json`.
- `skills/feima-design/design-systems/`: five design systems (`DESIGN.md`, `tokens.css`) and an index of all of Feima Design's design systems.
- `skills/feima-design/examples/`: one remixable example page per kind of design.
- `skills/feima-design/craft/`: notes on typography, colour, accessibility and layout used in briefs.
- `.mcp.json`: one remote connector, the **Feima Design catalogue** (`https://open-design.feimacode.com/catalogue/mcp`). It is read-only: it lists and returns design systems, examples and icons. It keeps no projects and takes no files.

## Privacy

Your designs stay in Claude's sandbox and your Claude artifacts. The catalogue connector receives only what you look up (a design system or example id, search words). See the [privacy policy](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/legal/privacy.md).

## License

MIT. Design systems and examples come from the Open Design project and keep their credits.
