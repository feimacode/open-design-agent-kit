"""Feima Design for ChatGPT: a PowerPoint file from a slide deck's picture.

Takes the deck's full-page PNG from render.py (slides stacked top to bottom,
each --height tall at --width) or one PNG per slide, and makes one slide per
picture. The slides are pictures, exact but not editable; say so. Needs
python-pptx and Pillow, which ChatGPT's sandbox has.

    python3 deck.py --out deck.pptx --width 1920 --height 1080 deck.png
    python3 deck.py --out deck.pptx slide-1.png slide-2.png slide-3.png
"""
import json
import os
import sys
import tempfile

from PIL import Image
from pptx import Presentation
from pptx.util import Emu

EMU_PER_PX = 9525


def slices(png, width, height):
    """One PNG per slide cut from a tall picture (rendered at any scale)."""
    img = Image.open(png)
    scale = img.width / width
    step = round(height * scale)
    out = []
    tmp = tempfile.mkdtemp(prefix="feima-deck-")
    for i, top in enumerate(range(0, img.height - step // 2, step)):
        part = img.crop((0, top, img.width, min(top + step, img.height)))
        path = os.path.join(tmp, "slide-%02d.png" % (i + 1))
        part.save(path)
        out.append(path)
    return out


def build(pngs, out, width, height):
    prs = Presentation()
    prs.slide_width, prs.slide_height = Emu(width * EMU_PER_PX), Emu(height * EMU_PER_PX)
    blank = prs.slide_layouts[6]
    for png in pngs:
        slide = prs.slides.add_slide(blank)
        slide.shapes.add_picture(png, 0, 0, width=prs.slide_width, height=prs.slide_height)
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    prs.save(out)
    return {"status": "ok", "out": out, "slides": len(pngs), "editable": False}


def main(argv):
    opts, files, i = {}, [], 0
    while i < len(argv):
        if argv[i].startswith("--"):
            opts[argv[i][2:]] = argv[i + 1]
            i += 2
        else:
            files.append(argv[i])
            i += 1
    if not files or "out" not in opts:
        raise SystemExit(__doc__)
    width = int(opts.get("width", 1920))
    height = int(opts.get("height", 1080))
    pngs = slices(files[0], width, height) if len(files) == 1 else files
    return build(pngs, opts["out"], width, height)


if __name__ == "__main__":
    print(json.dumps(main(sys.argv[1:]), indent=2))
