## Decisions

**1. A skill first, like the artifact preview.** Designers already talk to their assistant. A skill puts the gallery preview where they work, with fixes the assistant can make on the spot. `npm run check:community` stays for maintainers.

**2. One renderer.** The tool, the drop-in page and the pull request comment call the same functions as the site build. A preview that differs from the real page is worse than none.

**3. The readiness list follows the guide.** Each line is a rule from "Create for the gallery" with its source: the check (clipped text, contrast, phone layout), the critic (verdict), the files (design.json fields, IMAGES.md lists every picture, 400 KB pictures, 1 MB design, no outside requests) and the licence. A line the browser page can't check (the critic) says "ask your assistant".

**4. Nothing leaves the device for the preview.** The drop-in page reads the folder with the File API and draws in the page. The pull request comment uses the Action's artifact storage, which GitHub keeps for 90 days.

**5. Badges are a forecast.** The view says "you would earn First design" from the repository's current state; the real badges come with the next site build.

## Risks

- **The browser bundle grows the site.** → Load it only on the try page.
- **Hosted hosts can't open a preview server.** → Inline view or private artifact, as the artifact preview already does.
