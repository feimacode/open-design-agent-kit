## Context

The gallery is static HTML written by `scripts/build-gallery.ts`, with no framework and a few small inline scripts. Links to its hubs, pages and hash filters are given out by the kit (`gallerySite.ts`), so addresses can't change.

## Decisions

**Rows of one height, not cropped tiles or columns.** Each card's width follows its design's shape (`flex: a 1 a*height`), so a whole A4 poster and a whole slide sit in one row with nothing cropped. It needs no script, and unlike a column layout it keeps the order from left to right, which is also the keyboard's order. Shapes narrower than 1:2 or wider than 12:5 are held at those limits with space around the picture.

**The home page and `examples/` are the same grid.** The home page adds the design-system row and starts with 48 cards. `examples/` stays because the kit, `gallery.json` and shared links point to it.

**Types are derived, not authored.** The catalog's `mode` and `category` can't be shown to people as they are: 44 examples are only "page", and `poster` also holds invoices, tickets and invitations. `designType` maps the folder name first and the category second. A new example whose name fits nothing lands in Documents.

**Pictures for cards, live pages for the rest.** A card design has a fixed size, so its cards are pictured at build time and shown side by side; that loads fast and works on phones. Slides, films and web pages stay live in the sandboxed frame. Slides and films are scaled as a whole, and a web page gets the full width so it lays itself out as it would for real.

**Panels use the browser's popover.** It opens without script, closes on Escape or a click outside, and returns the focus.

**A browser per lane.** A browser draws only its front tab, so parallel tabs in one browser time out. Four browsers build the pictures in parallel, and one that crashes on a heavy 3D page is replaced.

## Alternatives not taken

- A narrower sidebar: it would still leave the space under the design empty.
- A design that opens in a panel over the grid: every design needs its own address and link preview anyway.
- Pictures of every slide: about ten times the pictures, so slides stay live for now.
