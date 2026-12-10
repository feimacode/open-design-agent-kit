## 1. Checks

- [x] 1.1 New preflight checks: hairline, small rich black, printed transparency, double-sided order
- [x] 1.2 Proofreading extraction and comparison (info findings)
- [x] 1.3 Book and menu print checks feed the same finding shape (menus go through the same preflight; photo books keep their own print check, and the proof refuses them with a pointer to it)

## 2. Proof step

- [x] 2.1 `poster/proof.ts`: findings per page and side, proposed fixes, fingerprints, ignore decisions
- [x] 2.2 `proof_feima_design_print` in MCP server, gateway (remote available) and VS Code (language model tool)
- [x] 2.3 Skills: poster (covers card sets) and menu run the proof before print export; overview skill too. Photo book keeps its own check

## 3. Proof view

- [ ] 3.1 Finding pins on the `print-guides` overlay; Fix becomes a comment; Ignore records the decision (NOT DONE: the agent shows findings by page in the chat and records Ignore through the tool; preview pins are open)
- [x] 3.2 Accept proof writes `metadata.proof` (revision, date); print export reports approved or changed since

## 4. Proof PDF

- [x] 4.1 100% pages on A4 or Letter with crop marks, watermark, labels, findings page
- [x] 4.2 Tiling under 4 tiles, else scaled with the scale printed

## 5. Docs and checks

- [x] 5.1 Print guide, tools reference, CHANGELOG, ROADMAP
- [ ] 5.2 Live check: an A3 poster and a tri-fold menu with planted problems; print the proof at home
