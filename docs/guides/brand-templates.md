# Brand templates

A brand template is a design that other people (or the agent, from a spreadsheet) fill in without changing the rest. The parts that change from one use to the next are **slots**; everything else (layout, logo, colours, type, and the slots' own styles) is **locked**. Use one for anything you make again and again: gig posters, event flyers, weekly social posts, name cards, menus of the day.

## Make a template

Ask the agent to make a design a template ("make this gig poster a template"). It:

1. Marks each part that changes with `data-od-field="<name>"`: text, an `img` for a photo, an `a` for a link, or `data-od-qr-field="<name>"` for a QR code. These are the same fields a [spreadsheet export](posters.md#one-per-row-from-a-spreadsheet) fills.
2. Calls `save_feima_design_template` and shows you the proposed slots: each with a type, a label and, for text, a length limit taken from the words that are there now ("Band name, up to 30 characters"), or an aspect ratio for a photo.
3. Saves them when you agree (`confirm: true`), into the design's `metadata.template`.

Change a label or a limit by saying so; the agent passes `slots` with the new values. Slots are required unless marked optional.

## Make designs from it

`fill_feima_design_template` makes a new design from the template:

- **From values:** "a poster for Southpaw on Saturday 3 January". A photo can be a link or a file in the workspace, which is copied in beside the design.
- **From a spreadsheet:** one design per row of a CSV, XLSX or JSON file whose columns are named like the slots; `nameField` names each design's folder.

Each design gets its own folder beside the template's, with the template's assets, and records the template and the template version it came from (`metadata.fromTemplate`). It is an ordinary registered design: preview, check, export and publish it as usual.

## Locks

A design made from a template is checked against it. `check_feima_design_artifact` compares the design with the version of the template it was filled from, outside the slots, and reports:

| Check | Finds |
|---|---|
| `template-lock` | A change outside the slots, naming the element ("img.logo "Club logo" changed (style)"). An error for designs with a print or upload size, a warning otherwise |
| `slot-too-long`, `slot-too-short` | A slot value longer (an error) or shorter (a warning) than the template allows |
| `slot-empty` | A required slot with no value |
| `template-outdated` | The template changed since the design was filled (information) |

Locks work by comparison, not by blocking edits, so they hold whatever tool wrote the file. To let a design go its own way, ask the agent to **detach** it (`fill_feima_design_template` with `detach`): its locks stop applying and refills skip it.

## Update a template

Edit the template like any design, then save it again (`save_feima_design_template` with `confirm: true`) if its slots changed. `find_feima_design_designs` with `templates: true` lists each template with the designs made from it, split into current, outdated and detached. `fill_feima_design_template` with `refill: <design>` fills an outdated design again from the template's current version, keeping its own slot values.

## Related

- [Posters and print](posters.md): one design per spreadsheet row, without a template
- [Design libraries](../reference/tools.md#find_feima_design_designs)
- [Tools reference](../reference/tools.md#save_feima_design_template)
