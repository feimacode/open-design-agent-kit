## 1. Record

- [x] 1.1 Optional fields in the creator schema and `check-community.ts`: limits, own designs only, `https` links, unique slugs; tests

## 2. Profile data

- [x] 2.1 Lookup by account number, photo copy, record over GitHub, `hide`, fallback to the last build, missing account; tests with recorded responses
- [x] 2.2 `creators/profiles.json` without hidden details; tests

## 3. Pages

- [x] 3.1 Profile, collection and creators pages, with the one-design layout; links from cards and design pages; Report link; tests
- [x] 3.2 Check at 320, 768 and 1280 px and with long names and no photo

## 4. Share pictures

- [x] 4.1 One drawing function at three sizes, link preview at build and the others in the browser; caption to copy; `profile.json`; tests
- [x] 4.2 Report the site's total size in the build log and warn at 700 MB

## 5. Workflow, docs, live check

- [x] 5.1 Weekly run while live (starts once the workflow is on `main`)
- [x] 5.2 Creators guide, share tool confirmation, pull request template, CHANGELOG
- [ ] 5.3 With the first invited creators: build their pages, and ask whether they would post them
- [ ] 5.4 First deploy: the build log shows each GitHub profile was read (this can't be tried in the development container)
