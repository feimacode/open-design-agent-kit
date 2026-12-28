## Why

Creators want to show their work where their audience is. The gallery gave them a link, a caption and two pictures, only on their own designs, and left the rest to them: which size each app takes, how to post seven cards, what to do in an app that has no "share a link" address. The link opened a page full of the gallery's own buttons.

Two references: the share dialog of Windows (a link, a QR code and a grid of apps) and Canva's view link (the design alone, one page at a time, with the page number in the address).

## What Changes

- **A Share dialog on every design**, the kit's own too, and on creators' pages and collections: the link, a QR code, and eight apps (email, X, Instagram, Xiaohongshu, WeChat, Reddit, LinkedIn and YouTube). Every card in the grid has a Share button that opens the same dialog in place.
- **What each app gets fits it:** its size, its limit of pictures, and words to edit before posting. All cards or slides go, not just the first. A creator's page or a collection makes a set that opens with several designs together.
- **A slide view** for each design, creator and collection: the work alone, one slide at a time, by swipe, keys or buttons, in full screen, with `#2` for the second slide. It is the page a design's shared link opens.
- Decks get a picture of every slide, so they can be shared and flipped through like cards.

## Capabilities

### New Capabilities

- `gallery-sharing`: the Share dialog, what it gives each app, and the slide view.

### Modified Capabilities

None. The share pictures of `add-creator-profiles` are replaced by the ones here.

## Impact

- `scripts/gallery/share.js` (new: the dialog and the pictures), `scripts/galleryShare.ts`, `scripts/galleryView.ts` (new), `scripts/build-gallery.ts`
- A collection can't have the slug `view`
- The site grows by about 40 MB, mostly the pictures of slides
