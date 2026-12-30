"""Feima sandbox probe: reports tools available in this sandbox. Reads nothing private."""
import importlib, os, platform, shutil, subprocess, sys

def run(cmd):
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, timeout=15)
        return (out.stdout or out.stderr).strip().splitlines()[0] if (out.stdout or out.stderr) else f"exit {out.returncode}"
    except Exception as e:
        return f"error: {e}"

print("python", sys.version.split()[0], platform.platform())
print("script dir", os.path.dirname(os.path.abspath(__file__)))
for b in ["node", "google-chrome", "chromium", "chromium-browser", "headless_shell", "soffice", "ffmpeg", "fc-list"]:
    p = shutil.which(b)
    print(b, p or "missing", run([p, "--version"]) if p and b != "fc-list" else "")
if shutil.which("fc-list"):
    print("fonts", len(subprocess.run(["fc-list"], capture_output=True, text=True).stdout.splitlines()))
for m in ["playwright", "pptx", "PIL", "reportlab", "bs4"]:
    try:
        importlib.import_module(m); print("module", m, "ok")
    except Exception as e:
        print("module", m, "missing", type(e).__name__)
pw = os.path.expanduser("~/.cache/ms-playwright")
print("ms-playwright", os.listdir(pw) if os.path.isdir(pw) else "none")
print("mnt/data writable", os.access("/mnt/data", os.W_OK))
