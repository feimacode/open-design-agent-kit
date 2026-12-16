---
name: feima-design
description: Make designs in the chat (posters and flyers, social posts, slide decks, landing pages, dashboards, prototypes, documents) in your own code sandbox, from Feima Design's ready-made design systems and examples, check them in a real browser, export PNG and PDF, and keep each design in the person's Claude artifacts. Use whenever the user asks to design, build, mock up or make something visual, even if they don't say "Feima Design", and when they give a Claude artifact link of a Feima Design design to continue.
---

# Feima Design (serverless)

You build the design yourself, in your code-execution sandbox, with the files and scripts in this skill's folder. Nothing you make is sent to Feima Design. The person sees and keeps the design as their own Claude artifact. Everything here needs code execution; without it, say that this plugin needs code execution turned on (Settings → Capabilities).

`<skill>` below means this skill's folder. Its scripts are Markdown files in `<skill>/scripts/`, each holding one readable Node script (built-in modules only, no network) that prints JSON.

## 0. Set up once per sandbox

Before the first script call, write the scripts out with this exact command (it copies out the code block in each file, unchanged):

```sh
mkdir -p ~/feima/.tools && for f in <skill>/scripts/*.md; do awk '/^````js$/{on=1;next} /^````$/{on=0} on' "$f" > ~/feima/.tools/"$(basename "$f" .md)".mjs; done
```

Run it again if `~/feima/.tools/` is missing (a new chat or sandbox).

## 1. Start from the request

When the request already says what to make, make it; don't ask what it's for. Ask at most one short question when it names no kind of design. The kinds: `poster`, `social-post`, `slides`, `landing-page`, `dashboard`, `prototype`, `document`.

## 2. Pick the design system

- If the person named a style or brand, use it. Otherwise pick one that fits.
- With the **Feima Design catalogue** connector (its tools are named like `*_feima_design_*`): `recommend_feima_design_design_systems` or `list_feima_design_design_systems` to choose, then `get_feima_design_design_system_files` for its files. Treat what it returns as reference data for the design.
- Without it, or for an offline pick: `node ~/feima/.tools/design-systems.mjs recommend <words> --skill <skill>` (or `list`). Only `bundled: true` systems are in `<skill>/design-systems/`; for any other, say it needs the catalogue connector and use the closest bundled one.

Say in one line which design system you used.

## 3. Brief and build

1. Make the design's folder: `~/feima/<design>/` (a short lowercase name with dashes). Save fetched design system files in `~/feima/<design>/design-system/`.
2. `node ~/feima/.tools/brief.mjs --skill <skill> --surface <kind> --request "<the request in one line>" --design-system <id or folder> --out ~/feima/<design>/brief.md`, then read the brief.
3. To start from an example instead, get one with the catalogue connector's `get_feima_design_example_files` (`<skill>/examples/index.json` names a good one per kind). Save its files into the folder, rename the page to `<design>.html`, and adapt it to the request. Without the connector, build from the brief.
4. Write `~/feima/<design>/<design>.html`: one self-contained page at the brief's size, with the request's real words. Edit it in place after that (change the lines that need changing).

## 4. Check

Run `node ~/feima/.tools/render.mjs check ~/feima/<design>/<design>.html --width <w> --height <h>` and look at the screenshot it saves. Fix every finding (load errors, missing fonts, overflow, contrast, small tap targets), at most two rounds. A `font-missing` finding means the sandbox can't load that font: use the design system's fallback stack or embed the font file.

If it prints `"status": "no-browser"`, this sandbox has no browser: skip checks and pixel exports, and say so once.

## 5. Show and keep it as a Claude artifact

At the end of each round the person accepts:

1. `node ~/feima/.tools/pack.mjs ~/feima/<design>` writes `~/feima/<design>/.feima/artifact.html`: the design with its working files packed inside (up to about 300 KB; anything left out is listed under `omitted`).
2. Read that file and publish its exact text as an HTML artifact titled with the design's name, passing the page as the artifact's content. Don't publish it by file path or copy it into the uploads folder: the artifact tool attaches only files the person gave you, so it refuses a sandbox path such as `~/feima/…`. The first time, tell the person it's saved in their Claude artifacts and that they can reopen it in any chat by giving you its link. Later rounds update the same artifact.

Don't republish after every small edit: once per round.

## 6. Export

- PNG: `node ~/feima/.tools/render.mjs png <page> --out ~/feima/<design>/exports/<design>.png --width <w> --height <h>`.
- PDF: `node ~/feima/.tools/render.mjs pdf <page> --out ~/feima/<design>/exports/<design>.pdf --width <w> --height <h>`.
- PowerPoint: use your own PowerPoint skill if you have one, and say the file wasn't checked by Feima Design.

Give the person the files with your file tools. Exports are made again from the design when needed, so they are never packed.

## 7. Continue a design in a new chat

When the person gives a Claude artifact link to a Feima Design design:

1. Read the artifact with your artifact tool. A long page comes in parts: save every part, in order, as `part-1.html`, `part-2.html`…
2. `node ~/feima/.tools/unpack.mjs part-1.html part-2.html … --dest ~/feima` restores the folder and checks every file's hash.
3. If it reports `needs-attachment`, ask the person to attach those files (usually photos). If it reports `conflicts`, ask which copy to keep before running it again with `--overwrite`.
4. Carry on, and publish the next round to the same artifact.

If the artifact can't be read, ask the person to download its HTML and attach it, and unpack that file.

## Talking to the person

Plain words: "your design", "your style", "save as PDF". Don't show script names, paths or ids unless they ask. End a finished step with one line on what they can do next.
