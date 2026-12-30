"""Feima Design for ChatGPT: one self-contained HTML string from a design folder.

ChatGPT's sandbox browser refuses every navigation (file://, data:, localhost),
so render.py hands the page over with Playwright's set_content(). A page set
that way can't load its own files, so this module puts them inside it first:
local stylesheets become <style> blocks, local scripts become inline scripts,
and images, fonts and other files become data: URIs. Remote URLs (http, https,
//) are left as they are and listed: the sandbox has no network, so they won't
load there.

Standard library only. Reads nothing outside the page's own folder.

    from inline import inline_page
    html, remote = inline_page("/mnt/data/seed-swap/seed-swap.html")
"""
import base64
import mimetypes
import os
import re
from urllib.parse import unquote

REMOTE = re.compile(r"^(?:[a-z][a-z0-9+.-]*:|//)", re.I)
CSS_URL = re.compile(r"url\(\s*(['\"]?)([^'\")]+)\1\s*\)", re.I)
CSS_IMPORT = re.compile(r"@import\s+(?:url\(\s*)?(['\"])([^'\"]+)\1\s*\)?\s*;", re.I)
LINK_TAG = re.compile(r"<link\b[^>]*>", re.I)
SCRIPT_SRC = re.compile(r"<script\b([^>]*)\bsrc\s*=\s*(['\"])([^'\"]+)\2([^>]*)>\s*</script>", re.I)
SRC_ATTR = re.compile(r"\b(src|poster|xlink:href)\s*=\s*(['\"])([^'\"]+)\2", re.I)
# href is a file only on SVG <image>, <use> and <feImage>; on <a> it's a link and stays as it is.
SVG_HREF_TAG = re.compile(r"<(?:image|use|feImage)\b[^>]*>", re.I)
HREF_ATTR = re.compile(r"\b(href)\s*=\s*(['\"])([^'\"]+)\2", re.I)
SRCSET_ATTR = re.compile(r"\bsrcset\s*=\s*(['\"])([^'\"]+)\1", re.I)
STYLE_BLOCK = re.compile(r"(<style\b[^>]*>)(.*?)(</style>)", re.I | re.S)
STYLE_ATTR = re.compile(r"\bstyle\s*=\s*(['\"])(.*?)\1", re.I | re.S)
ATTR = re.compile(r"([a-z:-]+)\s*=\s*(['\"])(.*?)\2", re.I | re.S)
EXTRA_TYPES = {".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".otf": "font/otf", ".svg": "image/svg+xml", ".webp": "image/webp", ".avif": "image/avif"}


class Inliner:
    def __init__(self, root):
        self.root = os.path.realpath(root)
        self.remote = []

    def _local(self, base_dir, ref):
        """The file a local reference points at, or None (remote, data:, anchors, outside the folder)."""
        ref = ref.strip()
        if not ref or ref.startswith(("#", "data:", "blob:", "about:", "javascript:")):
            return None
        if REMOTE.match(ref):
            if ref not in self.remote:
                self.remote.append(ref)
            return None
        path = os.path.realpath(os.path.join(base_dir, unquote(ref.split("#")[0].split("?")[0])))
        if not path.startswith(self.root + os.sep) or not os.path.isfile(path):
            return None
        return path

    def data_uri(self, path):
        ext = os.path.splitext(path)[1].lower()
        mime = EXTRA_TYPES.get(ext) or mimetypes.guess_type(path)[0] or "application/octet-stream"
        if ext == ".css":
            return "data:text/css;base64," + base64.b64encode(self.css(path).encode()).decode()
        with open(path, "rb") as f:
            return "data:%s;base64,%s" % (mime, base64.b64encode(f.read()).decode())

    def css_text(self, text, base_dir):
        def imp(m):
            path = self._local(base_dir, m.group(2))
            return self.css(path) if path else m.group(0)

        def url(m):
            path = self._local(base_dir, m.group(2))
            return 'url("%s")' % self.data_uri(path) if path else m.group(0)

        return CSS_URL.sub(url, CSS_IMPORT.sub(imp, text))

    def css(self, path):
        with open(path, encoding="utf-8", errors="replace") as f:
            return self.css_text(f.read(), os.path.dirname(path))

    def html(self, text, base_dir):
        def link(m):
            tag = m.group(0)
            attrs = {k.lower(): v for k, _, v in ATTR.findall(tag)}
            rel = attrs.get("rel", "").lower()
            href = attrs.get("href", "")
            if "stylesheet" in rel:
                path = self._local(base_dir, href)
                return "<style>\n%s\n</style>" % self.css(path) if path else tag
            path = self._local(base_dir, href) if href else None
            return tag.replace(href, self.data_uri(path), 1) if path else tag

        def script(m):
            path = self._local(base_dir, m.group(3))
            if not path:
                return m.group(0)
            with open(path, encoding="utf-8", errors="replace") as f:
                code = f.read().replace("</script", "<\\/script")
            return "<script%s%s>\n%s\n</script>" % (m.group(1), m.group(4), code)

        def attr(m):
            path = self._local(base_dir, m.group(3))
            return '%s=%s%s%s' % (m.group(1), m.group(2), self.data_uri(path), m.group(2)) if path else m.group(0)

        def srcset(m):
            parts = []
            for item in m.group(2).split(","):
                bits = item.strip().split()
                if not bits:
                    continue
                path = self._local(base_dir, bits[0])
                parts.append(" ".join([self.data_uri(path) if path else bits[0]] + bits[1:]))
            return "srcset=%s%s%s" % (m.group(1), ", ".join(parts), m.group(1))

        text = LINK_TAG.sub(link, text)
        text = SCRIPT_SRC.sub(script, text)
        text = STYLE_BLOCK.sub(lambda m: m.group(1) + self.css_text(m.group(2), base_dir) + m.group(3), text)
        text = STYLE_ATTR.sub(lambda m: "style=%s%s%s" % (m.group(1), self.css_text(m.group(2), base_dir), m.group(1)), text)
        text = SRCSET_ATTR.sub(srcset, text)
        text = SRC_ATTR.sub(attr, text)
        text = SVG_HREF_TAG.sub(lambda m: HREF_ATTR.sub(attr, m.group(0)), text)
        return re.sub(r"<base\b[^>]*>", "", text, flags=re.I)


def inline_page(page):
    """(html, remote_urls) for a page file, with every local file it uses inside it."""
    page = os.path.realpath(page)
    inliner = Inliner(os.path.dirname(page))
    with open(page, encoding="utf-8", errors="replace") as f:
        html = inliner.html(f.read(), os.path.dirname(page))
    return html, inliner.remote
