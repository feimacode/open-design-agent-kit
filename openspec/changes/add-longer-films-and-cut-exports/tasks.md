## 1. Length

- [x] 1.1 Film length cap from `OPEN_DESIGN_MAX_FILM_SECONDS` and the VS Code setting; remote profile default 60; messages name the cap
- [x] 1.2 Segmented capture and encode (30 s), concat without re-encoding, per-segment retry and progress

## 2. Cuts and alpha

- [x] 2.1 `scene` and `range`, with soundtrack and caption trimming
- [x] 2.2 `transparent` for MOV (ProRes 4444) and WebM (VP9 alpha); encoder probe; refusals for MP4 and GIF

## 3. Hosts

- [x] 3.1 MCP server, gateway, CLI and VS Code export menu take `scene`, `range`, `transparent` and `mov`
- [ ] 3.2 Tools reference, export guide, CHANGELOG, ROADMAP

## 4. Verification

- [x] 4.1 Unit tests: cap sources, remote default, scene and range trimming, refusals
- [ ] 4.2 Frame-identical check of a 90 s film rendered in one pass and in segments
- [ ] 4.3 Live: a transparent MOV placed over footage in a video editor; a 1 minute hosted export
