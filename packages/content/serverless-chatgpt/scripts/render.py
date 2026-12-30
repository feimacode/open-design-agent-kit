"""Feima Design for ChatGPT: check, preview and export a design in the sandbox.

ChatGPT's sandbox has Chromium and Playwright for Python but refuses every
navigation, so the page is never opened by URL: inline.py puts its files
inside it and Playwright's set_content() renders it. Prints one JSON object.
Without a browser it prints {"status": "no-browser"} and exits 3; never guess
check results or make exports another way then.

    python3 render.py check   <page.html> [--width 1080 --height 1350]
    python3 render.py png     <page.html> --out <file.png> [--width --height --scale 2]
    python3 render.py pdf     <page.html> --out <file.pdf> [--width --height]
    python3 render.py preview <page.html>     # writes preview.html beside the page

check saves a full-page screenshot to .checks/check.png beside the page and
reports load errors, fonts that failed, overflow, low contrast and small tap
targets (the same in-page checks as Feima Design's Claude plugin), plus any
remote file the page asks for (it can't load here: no network).
"""
import json
import glob
import os
import re
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from inline import inline_page  # noqa: E402

BROWSERS = ["/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable"]
ARGS = ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"]


def parse(argv):
    if len(argv) < 2:
        raise SystemExit(__doc__)
    opts = {"command": argv[0], "page": argv[1]}
    rest = argv[2:]
    for i in range(0, len(rest) - 1, 2):
        opts[rest[i].lstrip("-")] = rest[i + 1]
    return opts


def find_browser():
    # Work chats run in a Codex-style sandbox where /usr/bin/chromium can point at an empty /opt/codex/browsers.
    found = BROWSERS + sorted(glob.glob("/opt/codex/browsers/*/chrome*")) + sorted(glob.glob(os.path.expanduser("~/.cache/ms-playwright/chromium*/chrome-linux*/chrome")))
    for path in found:
        real = os.path.realpath(path)
        if os.path.isfile(real) and os.access(real, os.X_OK) and not broken_wrapper(real):
            return path
    for name in ("chromium", "chromium-browser", "google-chrome"):
        if shutil.which(name):
            return shutil.which(name)
    return None


def launch(p, browser_path):
    """(browser, errors): tries the system Chromium, then Playwright's own, each with the plain flags and then with software GL."""
    errors = []
    paths = [browser_path] if browser_path else []
    paths.append(None)
    for path in paths:
        for extra in ([], ["--use-gl=swiftshader", "--single-process"]):
            try:
                kwargs = {"headless": True, "args": ARGS + extra, "timeout": 30000}
                if path:
                    kwargs["executable_path"] = path
                return p.chromium.launch(**kwargs), errors
            except Exception as err:
                errors.append("%s %s: %s" % (path or "playwright-chromium", " ".join(extra) or "default flags", " ".join(str(err).split())[:300]))
    return None, errors


def broken_wrapper(path):
    """True for a launcher script (Debian's /usr/bin/chromium) whose browser binary isn't installed."""
    try:
        with open(path, "rb") as f:
            head = f.read(8192)
    except OSError:
        return True
    if not head.startswith(b"#!"):
        return False
    targets = re.findall(rb"(/usr/lib/[\w.-]+/[\w.-]+)", head)
    return bool(targets) and not any(os.path.isfile(t.decode()) for t in targets)


def page_checks():
    path = os.path.join(HERE, "page_checks.js")
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as f:
        return f.read()


def with_comments(html, page):
    """The preview with the comment layer (comments.js) added; the design file itself is never changed."""
    path = os.path.join(HERE, "comments.js")
    if not os.path.exists(path):
        return html, False
    with open(path, encoding="utf-8") as f:
        script = f.read().replace("</script", "<\\/script")
    name = os.path.basename(page).replace('"', "")
    html = re.sub(r"<html\b", '<html data-feima-page="%s"' % name, html, count=1, flags=re.I) if re.search(r"<html\b", html, re.I) else '<html data-feima-page="%s">' % name + html
    tag = "<script>\n%s\n</script>\n" % script
    m = list(re.finditer(r"</body\s*>", html, re.I))
    return (html[: m[-1].start()] + tag + html[m[-1].start():] if m else html + tag), True


def write_preview(page):
    html, remote = inline_page(page)
    html, comments = with_comments(html, page)
    out = os.path.join(os.path.dirname(os.path.abspath(page)), "preview.html")
    with open(out, "w", encoding="utf-8") as f:
        f.write(html)
    return {"status": "ok", "out": out, "remote": remote, "comments": comments}


def run(opts):
    command, page = opts["command"], opts["page"]
    if command not in ("check", "png", "pdf", "preview"):
        raise SystemExit("usage: render.py check|png|pdf|preview <page.html> [--out path] [--width n --height n] [--scale n]")
    if not os.path.isfile(page):
        return {"status": "error", "message": "no such file: %s" % page}
    if command == "preview":
        return write_preview(page)
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        return {"status": "no-browser", "message": "Playwright isn't installed in this sandbox, so checks and exports are skipped."}
    browser_path = find_browser()
    width = int(opts.get("width", 1280))
    height = int(opts.get("height", 800))
    html, remote = inline_page(page)
    findings = [{"rule": "blocked-offline", "message": "%s can't load here (no network); embed the file or use a local font or image." % url} for url in remote]
    with sync_playwright() as p:
        browser, errors = launch(p, browser_path)
        if browser is None:
            return {"status": "no-browser", "message": "No browser starts in this sandbox, so checks and exports are skipped. Tell the person these errors word for word.", "errors": errors or ["Chromium isn't installed in this chat's sandbox (no browser binary found)."]}
        try:
            scale = float(opts.get("scale", 2 if command == "png" else 1))
            pg = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=scale)
            pg.on("pageerror", lambda e: findings.append({"rule": "script-error", "message": str(e).splitlines()[0]}))
            pg.set_content(html, wait_until="load", timeout=20000)
            pg.evaluate("document.fonts.ready.then(() => true)")
            pg.wait_for_timeout(200)
            if command == "check":
                checks = page_checks()
                report = pg.evaluate(checks) if checks else {"findings": [{"rule": "checks-missing", "message": "page_checks.js isn't in the tools folder; run setup again."}]}
                out = os.path.join(os.path.dirname(os.path.abspath(page)), ".checks", "check.png")
                os.makedirs(os.path.dirname(out), exist_ok=True)
                pg.screenshot(path=out, full_page=True)
                findings.extend(report.get("findings", []))
                return {"status": "findings" if findings else "ok", "title": report.get("title"), "size": {"width": report.get("width"), "height": report.get("height")}, "screenshot": out, "findings": findings}
            out = opts.get("out")
            if not out:
                return {"status": "error", "message": "pass --out <file>"}
            os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
            if command == "png":
                pg.screenshot(path=out, full_page="height" not in opts)
            else:
                size = {"width": "%dpx" % width, "height": "%dpx" % height} if "height" in opts else {"prefer_css_page_size": True}
                pg.pdf(path=out, print_background=True, margin={"top": "0", "right": "0", "bottom": "0", "left": "0"}, **size)
            return {"status": "ok", "out": out, "bytes": os.path.getsize(out), "findings": findings}
        finally:
            browser.close()


if __name__ == "__main__":
    result = run(parse(sys.argv[1:]))
    print(json.dumps(result, indent=2))
    sys.exit(3 if result.get("status") == "no-browser" else 1 if result.get("status") == "error" else 0)
