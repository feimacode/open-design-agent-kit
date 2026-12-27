## 1. Deploy

- [ ] 1.1 Maintainer: allow `dev` in the `github-pages` environment's deployment branches (Settings > Environments)
- [x] 1.2 `gallery.yml`: `push` on `dev` with content paths, a first step that stops when `live` is `false`; keep `workflow_dispatch`; drop the `index` input
- [x] 1.3 `build-gallery.ts`: indexing and sitemap follow `live`; `--index` stays for local builds only; tests
- [x] 1.4 Fail a live build when Pages' address and `url` differ; tests

## 2. Pages

- [x] 2.1 Link-preview tags and the 1200×630 picture; tests
- [x] 2.2 First version per design, from the release tags; tests
- [x] 2.3 Report link and `.github/ISSUE_TEMPLATE/gallery-report.yml`

## 3. Creators guide

- [x] 3.1 `docs/guides/create-for-the-gallery.md`; link it from the guides index, `CONTRIBUTING.md` and the site's footer

## 4. Checks

- [ ] 4.1 Deploy once from `dev` with `live: false`; look at both hubs and five pages at desktop and phone width
- [ ] 4.2 `link-public-gallery` checks 7.1 to 7.4
- [x] 4.3 Docs: `gallery/README.md`, `docs/guides/remix-and-gallery.md`, CHANGELOG

## 5. Before going live (maintainer, separate pull request)

- [x] 5.1 Choose the domain, add its DNS record and the Pages setting, set `url`: `gallery.feimacode.com`, 27 December 2026
- [x] 5.2 Decide on the "-inspired" design-system names and confirm the upstream licence notices are on the site: names stay, each brand-named page says it isn't affiliated, and `licences/` lists every source (27 December 2026)
- [ ] 5.3 Release to `main` first, or at least merge the report form there: GitHub reads issue forms from the default branch only
- [ ] 5.4 Set `live: true`
