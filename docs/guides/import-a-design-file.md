# Rebuild a design from a file

Have a finished design as a file, such as a flyer PDF, a PowerPoint deck, an SVG from Illustrator or Figma, or a photo of a poster? The agent can rebuild it as a Feima Design design that keeps its layout. You can then check it, steer it, resize it and export it like any other design ([`import_feima_design_file`](../reference/tools.md#import_feima_design_file)).

> Here's our flyer PDF. Make it A3 and add a QR code to the sign-up page.

> Rebuild `deck.pptx` so I can restyle it in our design system.

## What comes back

The agent reads the file's content, so a misnamed file still works. How exact the rebuild is depends on the format:

| File | How exact | What you get |
|---|---|---|
| PowerPoint (`.pptx`, `.potx`) | Exact positions | Every shape where it sits on the slide (groups, rotation, flips), text with its fonts, sizes, colours and bullets, the layout's and master's placeholders and theme, picture crops, tables and speaker notes. Several slides become one deck. |
| PDF | Close | Text regrouped into lines and paragraphs, and pictures as files, all at their positions. The rest of the drawing stays as a picture beneath them. At most 20 pages at a time. |
| SVG | Exact | The drawing as it is, cleaned of scripts and outside links. Its text stays editable and its top-level groups become named parts. |
| PNG, JPEG, WebP, or a scanned PDF page | Approximate | The agent rebuilds the page by eye, cutting photos and art from the original. The design is marked as a reconstruction. |

Each page becomes a fixed-size design under `imports/file-<name>/` in your designs folder. The agent compares the rebuild with the original and tells you where they differ. For PowerPoint, give it a PNG of each slide (**File › Export** in PowerPoint) so it can check those too.

Fonts the kit can't link to get a close Google Fonts stand-in, and the reply lists them. Calibri becomes Carlito and Times New Roman becomes Tinos, which have the same widths. If you own a font, add its files to the design.

Next, the agent sorts each page into named parts (headline, details, picture, footer) without changing how it looks, so steering and resizing work.

## A Canva design without the Canva connector

In Canva, use **Share › Download** and pick **PowerPoint** (best, because its text stays editable) or **PDF**, then give the agent the file. The agent asks you once whether the design uses photos or graphics from Canva's library. If it does, it gets the same licence guards as a [connector import](integrations.md#remix-a-canva-design). With the connector, the agent reads the design exactly instead.

## Files that aren't yours

Every design records the file it came from. Before a design from a file goes on a public link, into a shop or into a template, the agent asks you once whether you own it or have the right to reuse it, and records your answer.

## In a chat without a folder

In Claude Desktop Chat, ChatGPT or the hosted connector, the agent first saves the attached file to the workspace with `write_feima_design_file` (PDF and PowerPoint up to 5 MB), then imports it.

## Not covered

- Word and Excel layouts: save them as PDF first.
- Keynote and Google Slides: export as PowerPoint or PDF first.
- Illustrator (`.ai`) and Photoshop (`.psd`): export as PDF, SVG or PNG.
- Making a new deck from a document's content: see [Turn a document into a deck](deck-from-a-document.md).
- Taking only the brand (colours and fonts) from a file: see [Design systems](design-systems.md).
