<picture>
<source media="(prefers-reduced-motion: reduce)" srcset="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/hero/hero-still.jpg">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/hero/hero.gif" alt="Feima Design: pro-grade design, in the coding agent you already use. Four requests are typed one after another, and each becomes a finished design: a poster, a website, a trip planner app and a lesson slide." width="100%">
</picture>

# @feimacode/open-design-agent-kit

**Give Claude Code and Codex the skills to design, not just code.**

Run one command in your project and your agent can build decks, landing pages, dashboards, prototypes, social posts, and videos that look designed rather than generated. It works by writing [Open Design](https://github.com/nexu-io/open-design)'s skills straight into your repo, in each agent's own native skill format, plus the MCP server that goes with them — drawing on 200 skills, 114 design templates, 198 brand design systems, and 300+ remixable examples so your agent has real design taste to work from instead of guessing.

- **No desktop app, no daemon, no account.** Nothing runs in the background — the skills are plain files in your repo.
- **No API keys or model settings.** Your agent's own model does all the generation.
- **No marketplace add or manual copying.** Modeled on `openspec init`: pick your agents, and it writes the files.
- **Shareable.** Commit the generated `.claude/skills/`, `.agents/skills/`, and MCP config, and everyone who clones the repo gets the same design skills.

## See what it builds

Flagship examples from the library, rendered as they ship (click one to open it in the [online gallery](https://gallery.feimacode.com/)), then four more design types: photo books, boards, restaurant menus and logos.

<table>
<tr>
<td colspan="2" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-poster-ocean-pool/"><img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/flagships/posters.jpg" alt="Three posters: a turquoise ocean pool reopening with a swimmer between lane ropes, a red theatre poster whose title forms a lighthouse, and a blue winter sale with stacked knitwear" width="100%"/></a><br/>
<sub><b>"A poster for our ocean pool reopening, seen from above." "A two-hander set in a lighthouse." "Our winter clearance, loud and colourful."</b></sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-site-lodge/"><img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/flagships/lodge-website.jpg" alt="Website for six cabins: a lit timber cabin under a starry sky, with a night picker below" width="100%"/></a><br/>
<sub><b>"A website for our six cabins under the stars, with a night picker."</b></sub>
</td>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-app-trip-planner/"><img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/flagships/trip-planner-app.jpg" alt="Trip planner app on three phones: dated stops, a hand-drawn route map and a shared-costs receipt" width="100%"/></a><br/>
<sub><b>"A trip planner for three friends: days, a map and who owes whom."</b></sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-dashboard-home-budget/"><img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/flagships/budget-dashboard.jpg" alt="Household budget dashboard with a spending wheel, upcoming bills and a savings goal" width="100%"/></a><br/>
<sub><b>"A household budget that shows what is left to spend."</b></sub>
</td>
<td width="50%" valign="top">
<a href="https://gallery.feimacode.com/examples/gallery-deck-lesson-water/"><img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/flagships/lesson-deck.jpg" alt="Four slides from a water cycle lesson: cover, diagram, full-photo slide and experiment steps" width="100%"/></a><br/>
<sub><b>"A Year 5 lesson on the water cycle, with a diagram and an activity."</b></sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/features/photo-book.jpg" alt="A photo book open on a spread of sunflower photos in the preview" width="100%"/><br/>
<sub><b>"A photo book of our spring garden, a chapter per flower."</b></sub>
</td>
<td width="50%" valign="top">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/features/board.png" alt="A board with sections of sticky notes, votes and three rough screens joined by arrows" width="100%"/><br/>
<sub><b>"Brainstorm onboarding ideas on a board, then sketch the flow."</b></sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/features/menu.png" alt="A restaurant menu in print, on a phone and on a menu board, from one menu file" width="100%"/><br/>
<sub><b>"Our menu for print, a QR code menu and the screen by the counter."</b></sub>
</td>
<td width="50%" valign="top">
<img src="https://raw.githubusercontent.com/feimacode/open-design-agent-kit/main/docs/screenshots/features/logo-pack.png" alt="A logo usage sheet with primary, stacked, mark, one-colour, reversed and favicon versions" width="100%"/><br/>
<sub><b>"A logo for Luma, a lighting studio, with the whole pack as SVG."</b></sub>
</td>
</tr>
</table>

## Install

Nothing to install ahead of time — run it with `npx` (requires Node.js 18+):

```bash
npx @feimacode/open-design-agent-kit init
```

That's the whole setup: it prompts you to pick Claude Code, Codex, or both (both are pre-selected), then writes the skills and registers the MCP server.

## Use it

### 1. Set up your project

```bash
npx @feimacode/open-design-agent-kit init
```

For scripted or CI use, skip the interactive prompt:

```bash
npx @feimacode/open-design-agent-kit init --tools all
# or a specific subset:
npx @feimacode/open-design-agent-kit init --tools claude
npx @feimacode/open-design-agent-kit init --tools codex
```

`init [path]` defaults to the current directory; pass a path to target a different project.

What it writes:

- **Claude Code:** skills in `.claude/skills/`, and a `feima-design` entry merged into `.mcp.json`. Other servers are kept.
- **Codex:** the same skills in `.agents/skills/`, and `.codex/config.toml` if you don't have one yet. If you do, the snippet to add is printed instead.

Both point at [`@feimacode/open-design-agent-kit-mcp`](https://www.npmjs.com/package/@feimacode/open-design-agent-kit-mcp). Full details are in the [`init` reference](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/reference/cli.md#init).

It's safe to re-run: generated skill files are always fully refreshed, with no stale entries left behind from a previous run. A skill directory *you* created by hand under the same location is never touched or deleted — only directories this tool generated itself get replaced. `.mcp.json` only ever has its own `feima-design` entry updated; an existing `.codex/config.toml` is never rewritten at all.

### 2. Ask your agent to design something

Once `init` has run, just talk to your agent — no further CLI commands needed. Try prompts like:

- "Build a landing page for [product]"
- "Make a pitch deck for [idea]"
- "Design a dashboard for [data]"
- "Create a social card announcing [thing]"

The agent picks a matching skill and produces a real design, saved into your project as plain HTML/JSX/CSS you can keep editing.

### 3. Export, check or render from a script (optional)

Once an artifact exists, export it (image, PDF, PowerPoint, animation, standalone HTML…), check how it renders, or render a HyperFrames composition to video — no agent needed:

```bash
npx @feimacode/open-design-agent-kit export .open-design/launch/launch.html --max-bytes 5000000
npx @feimacode/open-design-agent-kit export .open-design/pitch/pitch.html --format pptx
npx @feimacode/open-design-agent-kit check .open-design/landing/landing.html --fail-on error
npx @feimacode/open-design-agent-kit render-video .open-design/promo --output .open-design/promo/exports/promo.mp4
```

Every option is in the [CLI reference](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/reference/cli.md), and a full scripted setup is in [Social media pipeline](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/automation/social-pipeline.md).

## Learn more

[Documentation](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/README.md): getting started for [Claude Code](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/getting-started/claude-code.md) and [Codex](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/getting-started/codex.md), guides, and [troubleshooting](https://github.com/feimacode/open-design-agent-kit/blob/main/docs/troubleshooting.md).

## License

MIT — see [LICENSE](https://github.com/feimacode/open-design-agent-kit/blob/main/LICENSE). Skill/design-system/example content is vendored from [open-design](https://github.com/nexu-io/open-design), licensed Apache-2.0.
