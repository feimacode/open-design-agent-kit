"""Feima Design for ChatGPT: keep a design as one zip and bring it back.

ChatGPT's sandbox files last only as long as the chat, so each round the
person accepts ends with <design>.zip to download. In a new chat, the person
attaches it and unpack restores the folder, checking every file's SHA-256.
The zip holds the working files in Feima Design's folder layout (the local
kit opens it as is), not exports, checks or previews, which are made again.

    python3 bundle.py pack   /mnt/data/<design> [--out /mnt/data/<design>.zip]
    python3 bundle.py unpack /mnt/data/<design>.zip [--dest /mnt/data] [--overwrite]
"""
import hashlib
import json
import os
import sys
import zipfile

SKIP_DIRS = {"exports", ".checks", ".feima-tools", "__pycache__"}
SKIP_FILES = {"preview.html", ".DS_Store"}
MANIFEST = ".feima/bundle.json"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def pack(folder, out=None):
    folder = os.path.abspath(folder.rstrip("/"))
    name = os.path.basename(folder)
    out = out or folder + ".zip"
    files = []
    for root, dirs, names in os.walk(folder):
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS)
        for n in sorted(names):
            if n in SKIP_FILES:
                continue
            rel = os.path.relpath(os.path.join(root, n), folder).replace(os.sep, "/")
            if rel == MANIFEST:
                continue
            files.append(rel)
    entries = []
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for rel in files:
            with open(os.path.join(folder, rel), "rb") as f:
                data = f.read()
            z.writestr("%s/%s" % (name, rel), data)
            entries.append({"path": rel, "sha256": sha(data), "bytes": len(data)})
        z.writestr("%s/%s" % (name, MANIFEST), json.dumps({"format": "feima-design-bundle", "version": 1, "design": name, "files": entries}, indent=1))
    return {"status": "ok", "out": out, "files": len(entries), "bytes": os.path.getsize(out)}


def safe(rel):
    parts = rel.split("/")
    return rel and not rel.startswith("/") and ".." not in parts and ":" not in parts[0]


def unpack(zip_path, dest="/mnt/data", overwrite=False):
    with zipfile.ZipFile(zip_path) as z:
        names = [n for n in z.namelist() if not n.endswith("/")]
        manifests = [n for n in names if n.endswith("/" + MANIFEST)]
        if not manifests:
            return {"status": "error", "message": "not a Feima Design zip (no %s inside)" % MANIFEST}
        prefix = manifests[0][: -len(MANIFEST)]
        manifest = json.loads(z.read(manifests[0]))
        target = os.path.join(os.path.abspath(dest), manifest["design"])
        bad, conflicts, written = [], [], 0
        for entry in manifest["files"]:
            rel = entry["path"]
            if not safe(rel):
                bad.append({"path": rel, "problem": "unsafe path, skipped"})
                continue
            try:
                data = z.read(prefix + rel)
            except KeyError:
                bad.append({"path": rel, "problem": "missing from the zip"})
                continue
            if sha(data) != entry["sha256"]:
                bad.append({"path": rel, "problem": "changed since it was packed"})
            path = os.path.join(target, rel)
            if os.path.exists(path) and not overwrite:
                with open(path, "rb") as f:
                    if sha(f.read()) != sha(data):
                        conflicts.append(rel)
                continue
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, "wb") as f:
                f.write(data)
            written += 1
    status = "conflicts" if conflicts else "findings" if bad else "ok"
    return {"status": status, "folder": target, "written": written, "problems": bad, "conflicts": conflicts}


if __name__ == "__main__":
    args = sys.argv[1:]
    if len(args) < 2 or args[0] not in ("pack", "unpack"):
        raise SystemExit(__doc__)
    opts = {args[i].lstrip("-"): (args[i + 1] if i + 1 < len(args) and not args[i + 1].startswith("--") else True) for i in range(2, len(args)) if args[i].startswith("--")}
    if args[0] == "pack":
        result = pack(args[1], opts.get("out"))
    else:
        result = unpack(args[1], opts.get("dest", "/mnt/data"), bool(opts.get("overwrite")))
    print(json.dumps(result, indent=2))
    sys.exit(1 if result["status"] == "error" else 0)
