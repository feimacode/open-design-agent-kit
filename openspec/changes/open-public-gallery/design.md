## Context

`scripts/build-gallery.ts` writes a static site that `gallery.yml` deploys to GitHub Pages, only by hand. `packages/content/local/gallery-site.json` holds `url` and `live: false`. The build writes `noindex` unless `--index` is passed. The last successful deploy was from `main` on 30 October 2026, so that pilot is reachable by anyone with the address.

## Goals / Non-Goals

**Goals:** the current gallery can be deployed; one reviewed change makes it public; the address is one we can keep.

**Non-Goals:** deciding when to go live; anything that needs a server.

## Decisions

**1. Publish from `dev`.** New designs land on `dev`, and a gallery that waits for a release would show a contributor's design weeks late. The cost is that the site can show an example an older installed kit doesn't have. The prompt on such a page then fails with "unknown id", so each page says which version first includes the design. Alternative: publish from `main`; simpler to reason about, but slow for contributors.

**2. `live` is the only switch.** With two switches (`live` and the `index` input) the kit could link to a site search engines are told to skip, or the reverse. A file change is also reviewed and visible in history, unlike a workflow input.

**3. Our own domain, before going live.** GitHub Pages redirects its default address to a custom domain, so moving later is possible, but posted previews and `gallery.json` links would show the old one. The name is the maintainer's choice; `gallery.feimacode.com` is the suggestion. If no domain is chosen, going live on `github.io` still works.

**4. Reports are GitHub issues.** No server, and the maintainer already triages issues. A person without a GitHub account can't use it, so the page also gives the support address the privacy page and terms already publish.

**5. Preview pictures reuse the thumbnail's screenshot.** The thumbnail step already renders every page at 1280×800, so link previews (1200×630) need no second visit. A design system's cover is too flat for that shape, so its picture is the cover above its colours. JPEG, because not every social site reads WebP. Budget: 150 KB each.

**6. Source links of unreleased designs point to `dev`.** `main` only has what was released, so a link there would be broken until the next release.

## Risks / Trade-offs

- **"-inspired" names and upstream licences** were left open when gallery links were built. → Section 5 of the tasks makes them an explicit check before `live: true`.
- **A broken merge would go straight to the public site.** → The build fails on a page error, and a failed build leaves the last deployed site up.
- **Turning `live` on changes what the installed kit says**, but only after a release: `gallery-site.json` ships in the content package.
