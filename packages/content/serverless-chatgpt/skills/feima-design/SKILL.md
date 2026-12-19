---
name: feima-design
description: Make designs in the chat (posters and flyers, social posts, slide decks, landing pages, dashboards, prototypes, documents) in ChatGPT's own Python sandbox, from Feima Design's ready-made design systems and starter examples. Checks them in the sandbox's browser, shows a preview, exports PNG, PDF and PowerPoint, and keeps each design as a zip to continue later. Use whenever the user asks to design, build, mock up or make something visual, even if they don't say "Feima Design", and when they attach a Feima Design zip to continue.
---

# Feima Design (ChatGPT web)

You build the design yourself in your Python sandbox, with the files in this skill. Nothing is sent anywhere: the sandbox has no network, and this plugin has no server. Everything here needs your Python tool.

`<skill>` below means this skill's files, which you read with your skill file reader. They are **not** on the sandbox's disk: to run a script, you write it into the sandbox first (step 0).

## Where you are

This version is for ChatGPT's own Python sandbox (Linux, with `/mnt/data`). If you are instead working on the person's computer (ChatGPT desktop Work mode or Codex: a Windows, macOS or Linux shell with the person's own files, no `/mnt/data`), don't run these steps and don't fall back to image generation. Say in one line that on their computer the full Feima Design works better, and give the install line `npx @feimacode/open-design-agent-kit install chatgpt` (needs Node.js) with https://github.com/feimacode/open-design-agent-kit/blob/main/docs/getting-started/chatgpt-desktop.md. Then stop unless they ask you to go on without it.

**The design is pure HTML and CSS you write**: type, colour, layout, backgrounds, shapes, gradients and inline SVG drawn in the page, so every part can be checked, edited and exported. Draw illustrations in the page by default.

Image generation is allowed only for **one part** of a complex design that HTML, CSS and SVG can't draw well (a photo-like or painterly object, a texture, a character), and never as a fallback when a check or export fails. Then:
- the picture is one element of the layout, not the design: it covers at most about half of the canvas, and the background, frame and layout stay HTML;
- it holds **no text**: every word (titles, dates, labels, logos made of letters) is written in the page;
- save it into the design's folder (`images/<name>.png`) and place it with `<img>` and real `alt` text, so the zip carries it;
- say in one line which part is generated.
Pictures the person attached can be used as they are.

## 0. Set up once per chat

Do this before the first script call, and again if `/mnt/data/.feima/tools/` is missing (a new chat, or the sandbox was reset).

1. For each file in the table below: read `<skill>/scripts/<file>` with the skill reader, then write its exact text to `/mnt/data/.feima/tools/<file>` with one Python call per file (create the folder first). Copy it unchanged: no edits, no added or removed lines.
2. Check all of them with this Python, in one call:

```python
import hashlib, pathlib
EXPECTED = {{HASHES_DICT}}
for name, want in EXPECTED.items():
    p = pathlib.Path("/mnt/data/.feima/tools") / name
    text = p.read_text(encoding="utf-8").replace("\r\n", "\n").rstrip("\n") + "\n" if p.exists() else ""
    got = hashlib.sha256(text.encode()).hexdigest()
    print(name, "ok" if got == want else "MISMATCH")
```

3. Rewrite any file that prints `MISMATCH` and check again. After two failed tries for the same file, stop and tell the person that setup failed, naming the file; don't run it.

{{SCRIPTS_TABLE}}

Run scripts as `python3 /mnt/data/.feima/tools/<file> …`. Each prints JSON.

## 1. Start from the request

When the request already says what to make, make it; don't ask what it's for. Ask at most one short question when it names no kind of design. The kinds, their default size and the craft notes to read first:

{{SURFACES_TABLE}}

Read the craft notes for the kind (`<skill>/craft/<name>.md`) before building. Use the request's real words, names, dates and numbers; never invent facts the person didn't give.

## 2. Pick the design system

Read `<skill>/design-systems/index.md`: every Feima Design design system, with the bundled ones marked.

- If the person named a style or brand that is **bundled**, use it. Otherwise pick the bundled one that fits best, and say in one line which you used and that they can pick another.
- If they named one that **isn't bundled**, don't imitate it from memory. Give its gallery link from the index and say: to use it here, download its `DESIGN.md` and `tokens.css` from that page and attach them. Until they do, offer the closest bundled one.
- To browse or compare styles, give the gallery links from the index (each system's page, or `https://feimacode.github.io/open-design-agent-kit/design-systems/compare/#ids=<id>,<id>` for two to four side by side). Never build a catalogue or comparison page yourself.

For the chosen system, read `<skill>/design-systems/<id>/DESIGN.md` (the rules: colours, type, spacing, components, do's and don'ts) and write `<skill>/design-systems/<id>/tokens.css` into the design's folder as `tokens.css`. For an attached system, copy the attached files there.

## 3. Build

1. Make the design's folder: `/mnt/data/<design>/` (a short lowercase name with dashes).
2. To start from an example, read the starter for the kind in `<skill>/examples/` (listed in `<skill>/examples/index.md`) and follow its structure, written fresh in the chosen system. Don't copy a starter whole into the sandbox.
3. Write `/mnt/data/<design>/<design>.html` (always an HTML page, never an SVG or an image as the design): one page at the kind's size that links `tokens.css` and uses its variables (`var(--…)`), with the request's real text. Give each part someone might comment on a short `data-od-id` (`headline`, `date`, `badge`, `hero-art`, `cta`), so feedback from the preview points at it. Write it in parts if it's long (write the first part, then append), keeping each Python call's text short. Edit in place after that.
4. Fonts: the sandbox can't download web fonts. Use the design system's font stack; Inter, DejaVu Sans, DejaVu Serif, Cabin, Cantarell, Carlito and other common families are installed. Images: the person's attached images (copy them into the folder). Otherwise draw with CSS shapes, gradients and inline SVG; never link remote images. A generated picture only under the rules at the top.

## 4. Check and show

1. `python3 /mnt/data/.feima/tools/render.py check /mnt/data/<design>/<design>.html --width <w> --height <h>`. Look at the screenshot it saves (`.checks/check.png`) and fix every finding: load errors, `blocked-offline` (a remote file: embed it or drop it), `font-missing`, overflow, contrast, small tap targets. At most two fix rounds; tell the person about anything left.
2. `python3 /mnt/data/.feima/tools/render.py preview /mnt/data/<design>/<design>.html` writes `preview.html`, the design with its files inside it plus a **Comment** button (only in the preview, never in the design or exports). Give the person its link so it opens in the side browser. The first time, say in one line: press Comment (or C), click any part, type what should change and press Enter, then Copy feedback and paste it here. Numbered pins mark the notes; click one to edit it.

If a script prints `"status": "no-browser"`, this chat's sandbox has no browser (ChatGPT doesn't always provide one): skip checks, PNG, PDF and PowerPoint, and still give the preview link and the zip. Tell the person once, in plain words: "This chat has no browser for exports today. Here's the preview and the design's zip; for PNG or PDF, attach the zip in a new chat later, or use Feima Design on ChatGPT desktop." Add the first line of `errors` in small print. Don't make exports another way (LibreOffice, SVG, image generation, a screenshot from your web browser).

## 5. Export

- PNG: `render.py png <page> --out /mnt/data/<design>/exports/<design>.png --width <w> --height <h>` (add `--scale 2` for print-quality posters; it's the default).
- PDF: `render.py pdf <page> --out /mnt/data/<design>/exports/<design>.pdf --width <w> --height <h>`. Leave out `--height` for a page with its own `@page` size (documents).
- PowerPoint: `render.py png <deck page> --out /mnt/data/<design>/exports/<design>-slides.png --width 1920 --scale 1` (no `--height`: the whole deck), then `python3 /mnt/data/.feima/tools/deck.py --out /mnt/data/<design>/exports/<design>.pptx --width 1920 --height 1080 /mnt/data/<design>/exports/<design>-slides.png`. Tell the person each slide is a picture: exact, but not editable.

Give download links to every file you made.

A finished round always ends with: the preview link, the PNG and PDF (or the no-browser note), and the design's zip (step 6). If any is missing, you skipped a step: go back and run it before you reply.

## 6. Keep it

At the end of each round the person accepts, run `python3 /mnt/data/.feima/tools/bundle.py pack /mnt/data/<design>` and give the link to `/mnt/data/<design>.zip`. The first time, say that chat files don't last: to continue in a new chat they attach this zip. Unzipped, it is an ordinary design folder, which Feima Design on ChatGPT desktop, Claude or VS Code can open too. Don't pack after every small edit: once per round.

## Feedback from the preview

A message starting `Feedback on <page>:` comes from the preview's Comment button. Each line is `<n>. <reference> "<words>": <note>`. The reference is `[data-od-id="…"]`, `#id`, or a CSS path from the nearest one; the words are the part's visible text, to confirm you found the right element. For each note: find that element in `<design>.html`, make the change, and keep everything else as it was. Then check (step 4), write the preview again, and reply with one line per note saying what you changed, or why you couldn't.

## 7. Continue a design

When the person attaches a Feima Design zip: run setup (step 0) if needed, then `python3 /mnt/data/.feima/tools/bundle.py unpack <the attached file> --dest /mnt/data`. If it reports `problems`, tell them which files failed their check. If it reports `conflicts`, ask which copy to keep before running it again with `--overwrite`. Then carry on, and pack again at the end of the round.

## What this version can't do

No network and no server, so: no design systems taken from a website, no Figma, Canva or shop hand-offs, no share links, boards, video or editable PowerPoint. When asked, say so in one line and point to the full Feima Design for ChatGPT desktop: https://github.com/feimacode/open-design-agent-kit/blob/main/docs/getting-started/chatgpt.md

## Talking to the person

Plain words: "your design", "your style", "save as PDF". Don't show script names, paths or ids unless they ask. End a finished step with one line on what they can do next.
