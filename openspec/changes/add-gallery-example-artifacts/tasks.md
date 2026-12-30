## 1. Build

- [x] 1.1 Gallery build writes `examples/<slug>/artifact.html` from the standalone export, with the artifact preflight; lists examples left out and why
- [x] 1.2 Measure: how many fit, total size of the deployed gallery, how many fall under the copy budget. Measured 24 December 2026 (`--all`): 186 of 195 examples fit, 8.6 MB of artifact pages in all, 150 under the copy budget; left out: 8 load from blocked hosts (orbit-*, github and social dashboards' avatars, 3d-scene's Poly Haven files), open-design-landing-deck misses a file
- [x] 1.3 `gallery.json`: `artifact: { url, bytes, routes }` per example

## 2. Example page

- [x] 2.1 "Put it in Claude" section: Claude Code / Desktop prompt (publish the downloaded file unchanged), download, and Open in Claude under the copy budget
- [x] 2.2 Unit tests for the routes per size and for the left-out list

## 3. Try it

- [ ] 3.1 One small example through Open in Claude in claude.ai: the artifact matches the gallery preview
- [ ] 3.2 One example with photos through Claude Code: published from the file, matches the preview
- [ ] 3.3 Tune the copy budget from 3.1

## 4. Docs

- [x] 4.1 Remix and gallery guide, CHANGELOG, ROADMAP
