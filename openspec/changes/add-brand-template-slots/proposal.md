Roadmap area: Design systems (second: Professional workflows)

## Why

A design system keeps colours, type and spacing on brand, but a team also reuses whole designs: the weekly event poster, the new-hire announcement, the product-launch post. Today the agent can remix an example or adapt a design, and nothing stops it from also moving the logo, changing the layout or recolouring the background while it fills in new words. People who aren't designers can't tell what they are allowed to change.

Canva's Brand Templates solve this with locks: a designer publishes a template where the logo, layout and colours are locked and only some text and photos can be edited ([template locks](https://www.canva.com/help/brand-template-locks/), [brand compliance](https://www.canva.com/resources/brand-compliance/)). The Canva survey (8 December 2026) ranked this fourth. The kit already has most of the parts: `data-od-field` slots filled per spreadsheet row, recurring jobs that refill a design on a schedule, and the steering edit guard that proves nothing outside a scope changed.

## What Changes

- **Make a template from a design.** `save_feima_design_template` turns a registered design into a template: the agent proposes the slots (headline, date, photo, price, call to action) from the design's `data-od-field` elements and visible text, the person confirms, and everything else is locked. Slots carry a type (text, image, link, QR, date), a length range and, for images, an aspect ratio and crop focus.
- **Fill a template.** `fill_feima_design_template` makes a new design from a template with values for its slots, from the conversation, a spreadsheet row or a recurring job. The new design records which template and template version it came from.
- **Locks are enforced by checks.** After a fill or any edit to a design made from a template, the check runs the edit guard with the slots as the allowed scope: markup and pixels outside the slots must match the template, and each slot's value must fit its range. A change outside the slots is an error naming the element, with "detach from template" as the explicit way out.
- **Templates live in the library.** Templates are designs with `metadata.template` in a library, listed in a Templates group in the preview and in `find_feima_design_designs`. Updating a template offers to refill the designs made from it.
- **Preview shows slots.** In the preview a template's slots are outlined and labelled; locked parts can be commented on but the comment panel says they are locked.

Not in this change: per-person permissions (the kit has no accounts), locking individual design tokens, Canva brand template import (Canva's API returns brand templates' datasets; a follow-up could map them to slots).

## Capabilities

### New Capabilities
- `brand-templates`: templates, slots, locks, fills, refills.

### Modified Capabilities
None.

## Impact

- **packages/core**: new `templates/` (slot inference, fill, refill), `export/editGuard.ts` reused with a slot scope, manifest `metadata.template` and `metadata.fromTemplate`, library index Templates group.
- **packages/mcp-server**, **mcp-gateway**, **vscode**: `save_feima_design_template`, `fill_feima_design_template`; check reports lock findings.
- **packages/content**: poster, social post, campaign and recurring skills offer templates when a design is made again.
- **docs**: templates guide, tools reference, CHANGELOG, ROADMAP.
