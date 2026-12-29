## Why

The `gallery designs wanted` issues (#398 to #407) are briefs for designers, but they live in the issue list where designers don't look, and nobody can see the takes already submitted.

## What Changes

- **A Wanted page in the gallery** with each open `gallery designs wanted` issue as a brief card: title, the brief, the kind of design, and the takes already in the gallery.
- **A design answers a brief** with `"answers": <issue number>` in its `design.json`; the share tool and the issue form fill it in when the person starts from a brief.
- **Each brief links** to "Make this with your assistant" (a ready prompt) and to the issue.
- The design page of a take says "Made for the brief …".

## Capabilities

### New Capabilities

- `gallery-wanted`: the Wanted page, briefs and takes.

### Modified Capabilities

None.

## Impact

- `scripts/build-gallery.ts`: read issues with the label at build (GitHub API in Actions, 1,000 requests an hour) into `wanted.json`; render the page
- `community/designs/*/design.json`: optional `answers`
- Share tool and issue form: ask which brief, if any
- GitHub only: issues are the store
