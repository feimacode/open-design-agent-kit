# Photo albums

Make a printed photo book from your own photos. You say what it's for and where the photos are; the agent picks the photos, orders them into chapters and writes the words; the kit lays out every page from tested layouts, checks it for print, and exports print-ready PDFs or your photos in book order.

## Before you start

- An installed Chrome, Edge or Chromium, for thumbnails, checks and PDFs ([why](export-images.md#before-you-start)). The hosted server has its own.
- Your photos as JPEG, PNG, WebP or GIF. iPhone photos in HEIC need exporting as JPEG first (in Photos, export as JPEG or "Most Compatible").

## Start

> **In VS Code:** `/feima-design-photo-book Our Japan trip, the photos are in ./Japan, a 30 cm square book`

> **In Claude Code / Codex:** just ask ("make a photo book of our wedding, the photos are in Dropbox"). The `feima-design-photo-book` skill loads by itself for photo album and photo book requests, or invoke it: `/feima-design:feima-design-photo-book` (plugin) or `/feima-design-photo-book` (`init`).

The agent asks, once, only what you didn't say: the occasion and who it's for, where the photos are, the size or printer, about how many pages, and a style. For a book over 24 pages it shows you a short story outline (chapters, roughly how many pages each, the cover photo) before laying anything out.

In VS Code, you can also start from the photo book example in the [older VS Code catalog](community-designs.md#the-older-vs-code-catalog): "remix the travel photo book example with my photos". The remix is a working book with its own `album.json`, changed like any other.

## Where your photos are

The kit never signs in to your photo accounts. The agent brings the photos in with what your app gives it:

| Your photos are | What happens |
|---|---|
| In a folder on your computer | The agent imports the folder. Best for hundreds of photos. |
| In Google Drive, Dropbox, OneDrive or Box | The agent finds the album with that service's connector and imports each photo's download link. Connect the service in your app first ([Connect other services](integrations.md)). |
| In Google Photos | You pick the photos in Google's picker (a connector or tool that offers it); the agent imports the links it returns. |
| In iCloud Photos | There is no connector: select the photos in Photos, export them as JPEG to a folder, and point the agent at that folder. |
| Anywhere, with the hosted server | The agent gives you an **upload page** link (it works for 30 minutes): open it, drop in your photos or a whole folder, and tell the agent when it says done. |
| Attached in the chat | Fine for a handful; larger sets should come another way. |

A link that needs signing in is refused with a message saying so; download it through the connector or use the upload page instead.

Every stored copy has its camera and location data removed. The capture date and orientation are read first, so photos are put in time order and turned the right way up. Location is kept only if you agree, for grouping by place, and never appears in the book or its files.

## What the agent sees

The agent never looks at full-size photos. It chooses from **contact sheets**: 24 numbered thumbnails each, with a divider at each new day. Each photo also comes with its date, size, which near-duplicates it has, and flags: `small` (under 1500 px), `blurry`, `dark` or `blown` (too bright). The agent picks one photo from each group of near-duplicates and keeps flagged photos out of big slots.

## Sizes and printers

| Book | Format id | Trim size |
|---|---|---|
| Square, 20 or 30 cm | `photobook-square-20`, `photobook-square-30` | 200×200, 300×300 mm |
| Square, 8, 8.5 or 12 in | `photobook-square-8in`, `photobook-square-8.5in`, `photobook-square-12in` | 203.2, 215.9, 304.8 mm square |
| Landscape 11×8.5 in or A4 | `photobook-landscape-11x8.5`, `photobook-landscape-a4` | 279.4×215.9, 297×210 mm |
| Portrait A4, 8×10 or 8.5×11 in | `photobook-portrait-a4`, `photobook-portrait-8x10`, `photobook-portrait-8.5x11` | 210×297, 203.2×254, 215.9×279.4 mm |

Lulu has two profiles, from Lulu's own book creation guide: `lulu-hardcover` (from 24 pages) and `lulu-paperback` (from 32 pages), for the 8.5 in square, 11×8.5 landscape and 8.5×11 portrait books. They set the page counts Lulu accepts, its 12.7 mm safe margin, and the spine width for the cover from the page count. For another printer, the agent asks for its spine width in mm, or leaves the cover out.

## How the book is built

The book is a plan the agent writes (`album.json`, saved beside the book): an opening page, chapters of facing pages (spreads), and a closing page, each using one of 26 layouts: title and closing pages, chapter openers, full-bleed heroes, framed singles, pairs, three-photo strips with room for text, grids of 4, 6 and 8, a panorama band, quotes and date pages. A slot holds a photo number, optionally with the point to keep in view when it's cropped, or a few words. Pages = 2 × spreads + 2: page 1 is a right-hand page, as in a printed book.

The kit places every photo to fill its slot around that point, runs edge-to-edge photos into the print edge, keeps text inside the safe margin and away from the fold, and shows the book as facing pages with the fold shaded. A photo across the fold continues onto the next page, as it will in print. The book uses your style's colours and fonts when you have one.

## The check

The agent checks the book before showing it and fixes errors by changing the plan:

| Finding | Means |
|---|---|
| `resolution` | A photo is too small for its slot: under 150 dpi is an error, under 250 dpi a warning. |
| `fold` | Text, or the point to keep in view of a photo across the fold, would sit where the binding hides it. |
| `crop` | More than 40% of a photo is cropped away. |
| `pages` | The page count isn't one the printer accepts; the nearest ones are named. |
| `safe-area`, `type-size`, `text-overflow` | Text too close to the trim, too small to print, or not fitting its slot. |
| `repeat-photo`, `repeat-twin` | The same photo, or a near-duplicate, used twice. |
| `repeat-layout`, `pacing`, `weak-hero` | Three spreads in a row with one layout, a chapter with no hero, or a flagged photo in a hero slot. |
| `broken-image`, `cover-spine` | A photo that didn't load, or spine text on a spine too narrow for it. |

It also attaches up to six spread screenshots, and the agent gets a second opinion from the critic on them.

## Look through it

The book opens on one spread, fitted to the window, in the browser preview, the inline preview in Claude Desktop and ChatGPT, and VS Code. Turn pages with ‹ › or the `[` `]` and arrow keys; the strip below shows every spread, **Overview** (`O`) shows them all grouped by chapter, and **Play** turns the pages for you. **All pages** (or `#pages` at the end of the link) shows every page one under another, as the check and the PDF see them. Screens show lighter copies of your photos; the PDF always uses the originals.

## Change it

Ask in plain words: "swap the photo on page 9 for the one of the temple", "use a grid for the Kyoto market", "make the second chapter quieter", "move the sunset to the end". The agent changes the plan with `edit_feima_design_photo_book`, not the pages, and renders again; only the spreads that changed are checked again. "Undo that" restores the plan from before the last change (the last 20 are kept).

<details>
<summary>What a plan looks like</summary>

A 30 cm square book with a title page, two chapters and a closing page. It is cut to 12 pages to keep it short; the check asks for at least 20.

```json
{
  "format": "photobook-square-30",
  "photoSet": "japan",
  "title": "Japan, April 2026",
  "opening": { "layout": "title-photo-page", "slots": { "photo": 1, "title": "Japan", "subtitle": "April 2026" } },
  "chapters": [
    {
      "title": "Tokyo",
      "spreads": [
        { "layout": "opener-right-text", "slots": { "photo": 2, "title": "Tokyo" } },
        { "layout": "hero-plus-two", "slots": { "hero": { "photo": 3, "focus": [0.4, 0.3] }, "p1": 4, "p2": 5 } },
        { "layout": "grid-4", "slots": { "p1": 6, "p2": 7, "p3": 8, "p4": 9 } }
      ]
    },
    {
      "title": "Kyoto",
      "spreads": [
        { "layout": "opener-left-text", "slots": { "title": "Kyoto", "photo": 10 } },
        { "layout": "caption-pair", "slots": { "left": 11, "leftCaption": "Fushimi Inari at 7 am", "right": 12 } }
      ]
    }
  ],
  "closing": { "layout": "closing-page", "slots": { "text": "Thanks for coming along." } }
}
```

Page 1 is the opening and each spread is two pages, so page 9 is the right-hand page of Kyoto's first spread. "Swap the photo on page 9 for the one of the temple" changes `"photo": 10` there to the temple photo's number.

</details>

Or comment in the preview: switch to **Comment** and click a photo. Besides writing a note, you can pick a change:

| Button | What you pick |
|---|---|
| Swap photo | Another photo from the set; ones not in the book yet come first. |
| Change layout | Another layout for the spread with the same number of photos. |
| Move to… | The chapter the photo should go to. |
| Re-crop here | Where you clicked becomes the part of the photo kept in view. |
| Quieter chapter, Busier chapter | Nothing: the agent picks fewer or more photos per spread. |

**Let the agent choose** leaves the pick to the agent. The request for your agent names the exact change when you picked everything. A comment stays with its photo even when spreads are added before it; if its spread is removed, the Comments list says so.

## Print a photo book

- **Printers that take a PDF** (Lulu, a local lab): save as PDF. You get the interior (`<name>-interior.pdf`: one PDF page per printed page, with the print edge, photos at 300 dpi) and, when the spine is known, the cover (`<name>-cover.pdf`: back, spine and front on one sheet). Upload them in the printer's form as its interior and cover files. The export stops if the page count, a photo's resolution or text in the margin would be a problem in print.
- **Sites that only take photos in their own editor** (Mixbook, Shutterfly, Chatbooks and the like): save the photo order. You get `<name>-photos.zip`: the photos renamed in book order (`001-tokyo-12.jpg`: position, chapter, photo number) with the captions in `captions.txt`, so you can rebuild the book there quickly.

> **From the CLI:** `photos import <set> <folder>`, `photos show <set>`, `photobook <album.json>`, then `check` and `export --format pdf` or `--format photo-order` on the book. See the [CLI reference](../reference/cli.md#photos).

The tools are [`import_feima_design_photos`](../reference/tools.md#import_feima_design_photos), [`get_feima_design_photo_set`](../reference/tools.md#get_feima_design_photo_set) and [`render_feima_design_photo_book`](../reference/tools.md#render_feima_design_photo_book).
