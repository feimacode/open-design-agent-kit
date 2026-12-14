# Interaction moments

A design that only looks right in a screenshot hides half of what matters: the menu that opens, the form that confirms, the tab that switches. **Moments** are the 2 or 3 things worth trying on a design, written down as steps. The check plays them, the export records them as clips, and a [showcase](showcase-your-designs.md) plays them for whoever looks at the design.

## Add moments

Ask for them when the design has something to try:

> Add moments for opening the menu and booking a table.

The agent registers the design with [`moments`](../reference/tools.md#register_feima_design_artifact). Each moment has a title, a viewport (`desktop`, 1440×900, or `phone`, 390×844) and up to 12 steps:

| Action | Needs | Example |
|---|---|---|
| `click`, `hover` | a target | `{ "action": "click", "target": "text=Book a table" }` |
| `type` | a target and the text | `{ "action": "type", "target": "#party", "value": "4" }` |
| `scroll` | a target, or pixels | `{ "action": "scroll", "value": 600 }` |
| `wait` | milliseconds, at most 3000 | `{ "action": "wait", "value": 500 }` |
| `resize` | `desktop`, `phone` or `<w>x<h>` | `{ "action": "resize", "value": "phone" }` |
| `navigate` | a linked page's relative path | `{ "action": "navigate", "value": "menu.html" }` |

A target is a `data-od-id` value, a CSS selector, or `text=<label>` for the control whose visible text or `aria-label` is that label. An optional `expect` says what must be true at the end: an element `visible`, some `text` on the page, or text in the page's `url`.

A screen of a [planned flow](app-screens.md) can name a flow task instead of steps (`"fromTask": "Change plan to Team"`): the steps are the clicks along the task's shortest path, worked out when the moment runs, so they follow the flow as it changes.

## The check plays them

[`check_feima_design_artifact`](../reference/tools.md#check_feima_design_artifact) plays every moment in a fresh page at its viewport and reports:

| Finding | Meaning |
|---|---|
| `moment-target-missing` | A step's target isn't on the page. |
| `moment-no-effect` | A click, hover, type or navigate changed nothing on screen (warning): the control may be dead. |
| `moment-console-error` | The page logged an error while the moment played. |
| `moment-expect-failed` | The moment ended without what `expect` asked for. |
| `moment-step-failed`, `moment-task-unresolved` | A step couldn't run, or a `fromTask` has no path of links. |

A moment that fails is played once more before it is reported.

## Record them as clips

> Make GIFs of the moments.

[`export_feima_design_artifact`](../reference/tools.md#export_feima_design_artifact) with `format` `gif`, `mp4` or `webm` and `moments: "all"` (or `moment: "<id>"`) plays each moment with a visible pointer and writes `exports/moments/<name>-<id>.<ext>` plus a PNG key frame of the moment's end. A moment that fails its check is skipped and named in the reply. GIFs stay under 8 MB by lowering their size and frame rate. On the hosted server, recording counts toward the project's export limit like any other export.
