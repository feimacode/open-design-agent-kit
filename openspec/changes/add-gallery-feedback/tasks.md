## 1. Comments

- [ ] 1.1 Maintainer: create `feimacode/gallery-discussions`, turn on Discussions with a "Gallery" category, install giscus, and put its ids in `gallery/comments.json`
- [x] 1.2 "Show comments" on design and creator pages, mapped by id, off until live (`scripts/galleryComments.ts`)
- [x] 1.3 Privacy note on the gallery (the licences page, and beside the button)

## 2. Critique

- [x] 2.1 `critique` in `design.json`, the share tool and the issue form
- [x] 2.2 Action posts the critic's verdict to the design's discussion (`gallery-critique.yml`, `scripts/critique-discussions.ts`)
- [ ] 2.3 Maintainer: the secret `GALLERY_DISCUSSIONS_TOKEN`, allowed to write Discussions in that repository only
- [x] 2.4 Tests, guide, roadmap and CHANGELOG

## Deviations from the proposal

- The verdict in the discussion is the one the kit's design critic gave the creator, sent with the submission as `critic` in `design.json`; the gallery's own checks run no model. A design shared without one says so, and others critique it.
- The discussion is opened after the design is merged into `dev`, by its own workflow (`gallery-critique.yml`), not by the pull request's check: the check has no secrets.
- Example pages get comments too, by their catalogue id.
- Discussions are found by the id in their title and its SHA-1 in their body (giscus's strict mode), so `community:a` never shows the discussion of `community:ab`.
