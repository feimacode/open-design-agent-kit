---
name: feima-copy-budget-probe
description: Run when the user says "Run the Feima copy budget probe". Copies skill files of growing size into the Python sandbox and reports which arrive byte-exact.
---

# Feima copy budget probe

This measures how large a script the Feima Design ChatGPT web plugin can ask you to copy from this skill into your Python sandbox. Follow the steps exactly and report the table at the end.

The files are `assets/copy-8k.py`, `assets/copy-16k.py`, `assets/copy-32k.py` and `assets/copy-64k.py`. Each is plain Python. Its first line is a comment with its expected SHA-256 (of the text from line 2 on, LF line ends, one final newline).

For each file, smallest first, do this **three times** (three separate tries, fresh each time):

1. Read the file with your skill file reader.
2. Write its exact text to `/mnt/data/copy/<file>` with Python. Copy it unchanged.
3. Run this check in Python and note the result:

```python
import hashlib, pathlib, sys
p = pathlib.Path("/mnt/data/copy/<file>")
lines = p.read_text(encoding="utf-8").replace("\r\n", "\n").split("\n")
want = lines[0].split()[-1]
body = "\n".join(lines[1:]).rstrip("\n") + "\n"
print(p.name, len(body.encode()), "ok" if hashlib.sha256(body.encode()).hexdigest() == want else "MISMATCH")
```

Stop at the first size where any of the three tries prints `MISMATCH` or you can't finish the copy.

Report a table: file, try 1, try 2, try 3 (ok / MISMATCH / couldn't copy), and how you wrote each one (one Python call, or in parts). Then say the largest size that passed all three tries.
