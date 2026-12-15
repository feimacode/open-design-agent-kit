#!/usr/bin/env bash
# Feima Design: what a claude.ai code-execution sandbox offers a serverless plugin
# (openspec add-claude-serverless-plugin, task 1.1). Read-only except for a
# scratch folder in /tmp and the package installs it tries. Prints one report.
set -u
say() { printf '%s\n' "$*"; }
try() { local label="$1"; shift; local out; out=$( { "$@"; } 2>&1 | head -c 400 | tr '\n' ' ' ); say "$label: ${out:-<nothing>}"; }
code() { local label="$1"; shift; "$@" >/dev/null 2>&1; say "$label: exit $?"; }

say "== Feima Design sandbox probe =="
try "date" date -u +%FT%TZ
try "os" uname -srm
try "cpus" nproc
try "memory" sh -c "free -m | awk '/Mem:/{print \$2\" MB\"}'"
try "disk /tmp" sh -c "df -h /tmp | tail -1"
try "home" sh -c 'echo $HOME; ls -a $HOME | head -20'
try "workdir" pwd

say "-- runtimes"
try "node" node -v
try "npm" npm -v
try "python" python3 -V
try "pip" sh -c "pip -V || pip3 -V"

say "-- browsers already present"
for b in chromium chromium-browser google-chrome google-chrome-stable chrome headless_shell firefox; do
  p=$(command -v "$b" 2>/dev/null); [ -n "$p" ] && say "browser $b: $p"
done
try "playwright caches" sh -c 'ls -d ~/.cache/ms-playwright/* /ms-playwright/* /opt/pw-browsers/* 2>/dev/null'
try "python playwright" python3 -c "import playwright, importlib.metadata as m; print(m.version('playwright'))"
try "python pyppeteer/selenium" python3 -c "import importlib.util as u; print([n for n in ('pyppeteer','selenium','weasyprint','reportlab','pptx','fitz','PIL','cairosvg') if u.find_spec(n)])"
try "node global modules" sh -c 'ls "$(npm root -g)" 2>/dev/null | head -30'
try "libreoffice" sh -c "command -v soffice libreoffice"
try "ffmpeg" sh -c "ffmpeg -version | head -1"
try "fonts" sh -c "fc-list 2>/dev/null | wc -l"

say "-- network (expect package registries to work, other hosts blocked)"
for u in https://registry.npmjs.org/playwright https://pypi.org/simple/playwright/ https://github.com \
         https://cdn.playwright.dev https://playwright.azureedge.net https://storage.googleapis.com \
         https://design.feimacode.com/health https://design-dev.feimacode.com/health https://fonts.gstatic.com; do
  c=$(curl -s -o /dev/null -m 10 -w '%{http_code}' "$u" 2>&1); say "reach $u: $c"
done

say "-- installs (in /tmp/od-probe only)"
mkdir -p /tmp/od-probe && cd /tmp/od-probe || exit 0
code "npm install playwright-core" npm install --no-audit --no-fund --silent playwright-core
code "npx playwright install chromium" timeout 180 npx --yes playwright install chromium
try "chromium after install" sh -c 'ls -d ~/.cache/ms-playwright/* 2>/dev/null'
code "pip install playwright" timeout 120 pip install -q playwright
code "python -m playwright install chromium" timeout 180 python3 -m playwright install chromium

say "-- render test (any browser found)"
cat > render.mjs <<'JS'
import { chromium } from 'playwright-core';
const paths = [process.env.B].filter(Boolean);
let browser;
for (const executablePath of [undefined, ...paths]) {
  try { browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] }); break; } catch (e) { console.log('launch', executablePath ?? 'bundled', String(e.message).split('\n')[0]); }
}
if (!browser) { console.log('render: no browser'); process.exit(0); }
const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
await page.setContent('<h1 style="font:40px sans-serif">Feima</h1>');
await page.screenshot({ path: 'shot.png' });
await page.pdf({ path: 'page.pdf' }).catch((e) => console.log('pdf', e.message));
console.log('render: ok', (await import('node:fs')).statSync('shot.png').size, 'bytes png');
await browser.close();
JS
B=$(command -v google-chrome chromium chromium-browser 2>/dev/null | head -1)
[ -z "$B" ] && B=$(find / -maxdepth 6 -type f \( -name chrome -o -name chrome-headless-shell -o -name chromium \) 2>/dev/null | head -1)
say "browser picked: ${B:-none}"
B="$B" try "render" timeout 120 node render.mjs
say "== end =="
