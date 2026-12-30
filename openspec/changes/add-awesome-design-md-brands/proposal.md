Roadmap area: Design systems

## Why

awesome-design-md has 134 brands; 55 of them aren't in our catalogue, most added on 3 December 2026 (checked 24 December 2026): 1win, Algolia, Al Jazeera, Anthropic, Basecamp, Bitbucket, Character.AI, Chase, CircleCI, Databricks, DeepSeek, Dell 1996, Deloitte, DJI, Docker, Dribbble, Gamma, Gemini, Ghost, GitBook, GitLab, HP, Jenkins, Jobright, LangChain, McKinsey, Mercury, Midjourney, Mixpanel, monday.com, mydealz, NerdWallet, Netlify, Nintendo 2001, Nuxt, Oracle, Oura (web), Palantir, PayPal, PlanetScale, Prisma, Ramp, Replit, Retool, SAP, Snowflake, Storybook, Suno, Svelte, Tailwind CSS, Threads, Todoist (web), v0, Vite and Saint Laurent. "Make it look like Tailwind's site" or "like Ramp" is a common ask, and `recommend_feima_design_design_systems` can only offer what we ship.

They are MIT-licensed spec-format files, so they can be converted with the same reader and pipeline as the refresh. Adding all 55 at once would add 55 review rows and some brands nobody asks for, so this adds a first wave and leaves the rest as a list.

From the awesome-design-md comparison, 24 December 2026, recommendation 4.

## What Changes

- **A first wave of 20**, picked for the kit's audience (developer tools, AI products and fintech, which is what people ask for in hosts like Claude Code, Copilot and Codex): Anthropic, Databricks, DeepSeek, Docker, Gemini, GitLab, Mercury, Midjourney, Netlify, PayPal, PlanetScale, Prisma, Ramp, Retool, Snowflake, Storybook, Svelte, Tailwind CSS, Threads, Vite. Iven can swap names before implementation.
- **Converted to full kit packages** in `packages/content/local/design-systems/<id>/`: `tokens.css` in our contract (from the spec reader in [read-design-md-spec](../read-design-md-spec/), with `--accent` / `--accent-ink` from the refresh's rule in [refresh-brands-from-awesome-design-md](../refresh-brands-from-awesome-design-md/)), `DESIGN.md` (their prose, our naming "Design System Inspired by <Brand>", real brand names, generated front matter with their components), and `manifest.json` with the source commit.
- **Same gates as every bundled system.** Each new system gets a descriptors row (moods, industries, surfaces), passes the readable-pairs and dark-scheme derivation, gets a Claude Design build, appears in the gallery and compare page, and has its showcase screenshot checked before it ships.
- **Review before shipping.** The converter's review table gets a "new" section for these brands (accent, ink, fonts, background, components), decided the same way as refreshed brands.
- **Overlap with iOS systems.** Oura and Todoist web aren't in the first wave; if added later they are named `oura-web` and `todoist-web` so the existing `oura-ios` and `todoist-ios` keep their ids.
- **The other 35** are listed in `local/awesome-design-md.json` as `available`, so a later batch is a list edit plus review.

## Capabilities

### New Capabilities
- `imported-brand-systems`: new bundled brand systems converted from awesome-design-md and held to the same gates as existing ones.

### Modified Capabilities
None.

## Impact

- 20 new packages under `packages/content/local/design-systems/`, 20 descriptor rows, 20 Claude Design builds, gallery pages. Catalogue grows from 198 to 218 systems; docs and tool descriptions that state the count are updated.
- Depends on `read-design-md-spec` and the converter from `refresh-brands-from-awesome-design-md`.
