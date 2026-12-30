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

## Review an import against the original

An import is a reconstruction, not the original file. Small drifts like a font stand-in, a little letter-spacing, an off-centre caption or a near-right colour don't matter on a social post, but they do on brand or print work. Ask for a review:

> Review this import against the original before we print it.

The agent calls `review_feima_design_import`. It measures every part of the rebuild in the browser and compares it with what the file said (kept in `import-source.json` beside the design) and with the original's picture. Each difference comes back with its number, the part, what changed, the original value and the rebuilt value, for example *#3 "Summer Market" · letter-spacing: original 0.12em, rebuilt 0.08em*. Font stand-ins are listed first.

You see the differences two ways:

- **A side-by-side picture** for each page in the design's `.checks/` folder: the original, the rebuild, and the differences with numbered marks. On the hosted connector it comes as a download link.
- **The Original view** in the preview's View menu: side by side, onion skin (a slider fades the original over the rebuild), swipe (a line you drag between them) and differences (the heatmap, numbered marks and a list). None of them change the design.

For each difference, tell the agent what you want:

| Choice | What happens |
|---|---|
| Snap | The part goes back to the original's position, size, font size, letter-spacing, line height, alignment or colour. |
| Fix | The agent changes it another way you describe, then reviews again. |
| Use the real font | Save your own font file (`.ttf`, `.otf`, `.woff` or `.woff2`) in the design's folder. The design loads it and the stand-in goes. |
| Accept | Keep it as it is. The agent never accepts a difference for you. |

Decisions are kept on the design (`metadata.importReview`). If you accept a 2 px offset on a logo and the logo is moved later, the next review shows it again.

**Loose and strict.** Print formats and designs marked as brand work use the strict profile: font stand-ins count, and so do 1 px drifts. Under strict, print exports (print presets, the proof PDF and the shop hand-off) wait until every difference is snapped, fixed or accepted, and say which ones are open. Everything else uses the loose profile, which leaves out small drifts such as a 3 px offset. You can ask for either. A print PDF export and the design's history list the differences you accepted, so the print shop knows what you signed off.

For a picture import, the original values are estimates read off the picture. For exact work, start from the original file (PDF, PowerPoint, SVG or the Canva design) if you have it.

## Refine a picture of a design

Have a design only as a picture? A poster you made with Gemini (Nano Banana), ChatGPT, Midjourney or another image model, maybe months ago; a screenshot; a photo of a printed flyer; a PNG someone exported. Bring it to whichever agent you use now, Claude, ChatGPT, Codex, Copilot or VS Code, to fix the words, try your brand, or get it ready to print:

> Here's a gig poster I made with Nano Banana last year. Fix the date, put it in our design system and make a print-ready A2.

> This is a photo of our old café flyer. Rebuild it so I can change the prices.

In a picture the words are part of the pixels. Where they sit on a plain box the agent simply redraws the box, but where they sit on art or a photo the agent needs a **clean plate**: the same picture with all its text removed. It asks for one, and there are three ways to get it:

1. **Your image editor** (best). In the tool that made it, or any image editor (Gemini, ChatGPT; a new chat is fine), ask: *"Remove all text from this image. Change nothing else: keep the size, the layout, the colours and every other detail."* Then give the agent both pictures. Claude can't edit pictures itself, so in Claude this step happens in the other app.
2. **Canva**. Canva's *separate image layers* splits the picture into text, objects and background. The agent can do this with the Canva connector and import the result.
3. **The kit fills it**. The agent marks each line of text and the kit fills it from its surroundings. This works on plain backgrounds (skies, flat colour, soft gradients); text over detailed art is left alone and the agent tells you which.

The kit lines the plate up with your picture and measures each line of text that was removed: where it sat, its colour and how heavy it was. The plate becomes the background and the words become real text in the same places. If the editor changed more than the words (a moved face, a redrawn sky), the kit says so, and refuses a plate that was redrawn.

The agent also:

- notes where the picture came from (an image model, read from its content credentials when it has them, or asked once; or a photo, scan or screenshot);
- keeps any visible watermark, such as Gemini's sparkle;
- tells you how big it prints sharply (a 1024 px picture is about 17 cm at 150 ppi);
- checks that text over the picture is readable everywhere, not only on average;
- offers a refine round once the rebuild matches (skip it if you only want a faithful copy): your design system's fonts and colours, a clearer hierarchy, and before and after side by side.

## A Canva design without the Canva connector

In Canva, use **Share › Download** and pick **PowerPoint** (best, because its text stays editable) or **PDF**, then give the agent the file. The agent asks you once whether the design uses photos or graphics from Canva's library. If it does, it gets the same licence guards as a [connector import](integrations.md#remix-a-canva-design). With the connector, the agent reads the design exactly instead.

## Canva templates

Canva's connector reads designs in your account, never Canva's public templates, free or Pro. A template becomes a design of yours when you click **Customize this template** on its page. Paste a template link and the agent links the template back to you and asks for the new design's link. In a browser side panel (Claude in Chrome), it offers to click the button on your tab instead and goes on with the new design once you say yes.

## Files that aren't yours

Every design records the file it came from. Before a design from a file goes on a public link, into a shop or into a template, the agent asks you once whether you own it or have the right to reuse it, and records your answer.

## In a chat without a folder

In Claude Desktop Chat or the hosted connector, the agent first saves the attached file to the workspace with `write_feima_design_file` (PDF and PowerPoint up to 5 MB), then imports it.

A picture you pasted, or one the chat made, is often something the agent can only see, not read as a file. Then:

- **Claude Code, Codex, Copilot, VS Code, or Claude Desktop with a folder**: tell the agent where the picture is (your Downloads, say) and it copies it into the designs folder.
- **ChatGPT** passes the file to the kit directly, both your own uploads and pictures made in the chat.
- **Hosted connector** (Claude on the web or phone, and other chats without a folder): the agent gives you an upload page link, valid 30 minutes. Drop the picture there (and its clean plate), then tell the agent.
- **A folder on your computer**: the agent tells you which folder to save the picture into.

The agent never describes the picture in words or pastes it as text instead; it waits for the file.

## Not covered

- Word and Excel layouts: save them as PDF first.
- Keynote and Google Slides: export as PowerPoint or PDF first.
- Illustrator (`.ai`) and Photoshop (`.psd`): export as PDF, SVG or PNG.
- Making a new deck from a document's content: see [Turn a document into a deck](deck-from-a-document.md).
- Taking only the brand (colours and fonts) from a file: see [Design systems](design-systems.md).
