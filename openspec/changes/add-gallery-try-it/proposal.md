## Why

The gallery's promise is that designs are remixable, but a visitor sees a finished page and has to take that on trust until they open it in their assistant.

## What Changes

- **A "Try it" panel on design pages** for designs with template slots: change the main words, colours and photo in the browser and see the design change.
- **Carry it on:** "Open in Claude" and "Remix" take the changed values with them, so the assistant starts from the visitor's version.
- Nothing is uploaded; a chosen photo stays in the browser.

## Capabilities

### New Capabilities

- `gallery-try-it`: the panel and passing the values on.

### Modified Capabilities

None.

## Impact

- `scripts/build-gallery.ts`: read slots (`data-od-slot`, from add-brand-template-slots) and emit the panel
- Design page script; Open in Claude prompt and remix links carry values
- `remix_feima_design_example`: accept slot values
- No server
