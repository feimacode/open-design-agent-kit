## Why

Posters, social posts and web prototypes are what people ask the kit for most, in Claude Desktop and in ChatGPT, and they are where the example catalogue is weakest. The audit of 23 December 2026 ([plan](https://claude.ai/artifact/WvGD14TpNYkLKyxugHRNJN)) found nine poster and social examples in all, mostly in Chinese, none with a photo, one a grey placeholder figure, and the three we feature clip their own headlines. The 13 landing pages and web prototypes are one hero and three cards, about a screen tall, with no imagery.

Iven decided the rebuild starts with posters, social posts and prototypes. This is the first wave of phase 3 of the overhaul plan: 17 flagship examples built to the gallery-grade bar, each replacing the weak upstream examples of its kind.

## What Changes

- **Six poster flagships**, each at print size with bleed plus a social crop, each on a different bundled design system and a believable made-up client: a gig night at a small venue, a café opening, a seasonal sale, a gallery exhibition, a conference, and a community event or fun run.
- **Six social sets**, each a post, a story and a banner in one style (and a carousel where the kind calls for it): an Instagram product launch, a LinkedIn hiring post with carousel, an X announcement with link card, a Xiaohongshu note set in Chinese, a YouTube thumbnail with channel banner, and a restaurant's weekly specials.
- **Five prototype flagships**, each at desktop and phone with five sections or more: a SaaS product landing page, a café or restaurant site, a clinic or studio booking site, a portfolio for a photographer or designer, and an event site with schedule and tickets.
- **Built with the kit, to the bar.** Each flagship is made with the kit's own skills from a written brief, passes the three gallery-grade gates (check, critic `ship` with appeal 4 or more, Iven's panel score 4 or more), carries `gallery-grade.json` and `IMAGES.md`, and uses images from both sources Iven chose: public-domain or CC0 photos for real scenes and AI-generated images for on-brand specifics, under the design system's image treatment.
- **Replacements.** Each flagship lists the upstream examples it replaces in `example-tiers.json`; per Iven's decision those are hidden once the flagship is listed. Planned: posters replace `poster-hero`, `image-poster` and `magazine-poster`; social sets replace `card-twitter`, `social-carousel`, `social-x-post-card`, `social-reddit-card`, `social-spotify-card` and `card-xiaohongshu` (the Chinese set replaces the last); prototypes replace `saas-landing`, `web-prototype`, `waitlist-page`, `pricing-page` and `dating-web`.
- **Featured row.** Up to eight of the seventeen become featured, chosen by panel score and spread across kinds; the gallery leads with them.
- **Proof in the gallery.** Each flagship's gallery page shows the brief it was made from, so visitors see the kit made it.

Not in this change: decks, print and business pieces, dashboards (later waves), gallery presentation work (set strips, thumbnails), and the Reddit reply, which follows once the first flagships are listed.

## Capabilities

### New Capabilities
- `flagship-examples`: the first wave of gallery-grade poster, social and prototype examples, their sets, images and the examples they replace.

### Modified Capabilities
- None.

## Impact

- `packages/content/local/examples/<id>/` for 17 new examples, each with `example.html` (and set pages), `open-design.json`, `SKILL.md`, images, `IMAGES.md` and `gallery-grade.json`.
- `packages/content/local/example-tiers.json`: featured picks and `replaces` lists.
- Design systems: `--image-treatment` on the systems the flagships use, where missing.
- Package size: at most 400 KB of images per example, about 7 MB for the wave.
- Depends on add-example-gallery-tiers and add-gallery-grade-bar.
