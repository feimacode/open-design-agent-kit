---
name: feima-render-probe
description: Use when the user says "run the Feima render probe". Tries every way to render an HTML page to PNG and PDF in ChatGPT's own sandbox Chromium and reports which work.
---

# Feima render probe

Use your Python tool. Run every case even if earlier ones fail; a failure is an answer. Reply with one table: case, result (PASS/FAIL), details (exact error, file size, time taken). Then give download links to every PNG and PDF made.

## Setup
Read `assets/probe.html` with the skill reader and write it to `/mnt/data/probe.html`. Note whether the page should show "JS ran".

## Cases (Playwright for Python, `executable_path="/usr/bin/chromium"`, `args=["--no-sandbox","--disable-gpu","--disable-dev-shm-usage"]`, headless)
1. **set_content:** new page at 1200x800, `page.set_content(html, wait_until="load")`, screenshot to `/mnt/data/r1.png`. Read back `#js` text.
2. **set_content + PDF:** same page, `page.pdf(path="/mnt/data/r2.pdf", format="A4", print_background=True)`.
3. **data: URL:** `page.goto("data:text/html;base64,...")`, screenshot `/mnt/data/r3.png`.
4. **file:// URL:** `page.goto("file:///mnt/data/probe.html")`, screenshot `/mnt/data/r4.png`.
5. **localhost:** start `python3 -m http.server 8765 --directory /mnt/data` in the background, `page.goto("http://127.0.0.1:8765/probe.html")`, screenshot `/mnt/data/r5.png`. Stop the server after.
6. **Route interception:** `page.route("https://feima.local/**", ...)` that fulfils with the HTML, then `goto("https://feima.local/probe.html")`, screenshot `/mnt/data/r6.png`.
7. **Images inside the page:** `set_content` with the HTML plus `<img src="data:image/png;base64,...">` of a small PNG you make with Pillow; screenshot `/mnt/data/r7.png`; report whether the image appears (check a pixel).
8. **Chromium CLI:** `chromium --headless=new --no-sandbox --disable-gpu --use-gl=swiftshader --screenshot=/mnt/data/r8.png --window-size=1200,800 file:///mnt/data/probe.html` with a 30 s timeout.
9. **CLI PDF:** same flags with `--print-to-pdf=/mnt/data/r9.pdf`.
10. **Fonts:** in a set_content page, report `document.fonts.check('16px Inter')` and the computed font family of `h1`; list 10 font families from `fc-list : family` that look useful for design (sans, serif, mono, display).
11. **PPTX:** with python-pptx make a 1-slide deck with r1.png on it, save `/mnt/data/r11.pptx`; then convert it to PDF with `soffice --headless --convert-to pdf --outdir /mnt/data /mnt/data/r11.pptx` (60 s timeout).

## Skill reader limits
12. Read `assets/big.md` (about 120 KB) with the skill reader. Report whether you got the whole file: the last line should contain `END-OF-BIG-FILE marker 7f3a`. Report how many lines you received and whether it was cut or paged.
13. Then write the full big.md you received to `/mnt/data/big.md` and report its byte size.

## Last
14. Say how long the whole probe took and whether any step needed you to ask me something.
