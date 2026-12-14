## Context

`data-od-field="<column>"` already marks fillable text, image `src`, link `href` and QR fields for bulk export (`poster/data.ts`). Recurring jobs refill a design and check for empty fields and leftover placeholders (`jobs/jobChecks.ts`). The steering edit guard (`export/editGuard.ts`) compares markup and pixels outside a scope before and after an edit.

## Decisions

### Slots are `data-od-field` with a sidecar

The template keeps using `data-od-field` in its HTML, so bulk export and jobs work on it unchanged. Slot metadata (type, label, length range, aspect, focus, required) lives in `metadata.template.slots` in the manifest, keyed by field name, not in attributes, so the HTML stays readable and older tools ignore it.

### Locks by comparison, not by blocking writes

| Option | Why not (or why) |
|---|---|
| Refuse `write_feima_design_file` outside slots | The agent writes whole files; telling which bytes are a slot before rendering is fragile, and hosts with their own write tools bypass it. |
| **Check the result with the edit guard** (chosen) | Works whatever wrote the file; already proven for steering edits; gives a clear finding with the element. |

A fill writes the template's HTML with slot values substituted (text escaped, images copied in), so a correct fill passes by construction. The guard catches later hand edits.

### Template versions

A template's revision comes from library versions. A design made from it records `{ templateId, version }`. When the template changes, `find_feima_design_designs` reports designs on older versions and the agent can refill them with their own slot values.

## Open questions

1. Should lock findings block export (error) or warn? Proposed: error for print and upload presets, warning otherwise.
2. Should a designer be able to lock only some styles of a slot (font and colour fixed, words free)? Proposed: yes, as the default: a slot's own styles are locked and only its content changes.
