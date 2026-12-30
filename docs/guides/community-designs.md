# Community designs

The gallery shows designs that people share, beside the kit's own, with a **Community** badge and the creator's name. They come from the [`community/`](https://github.com/feimacode/open-design-agent-kit/tree/dev/community) folder in this repository. You can start from any of them in every app Feima Design runs in, and [share your own](#share-a-design).

> **Not open yet.** Until the online gallery is announced, Feima Design lists no community designs and asks for none. This page describes what happens once it opens.

## Use one

Ask for it by name or by what you need:

> Show me community posters for a market, and start from the best one.

Or copy **Remix this design** from its page in the gallery. The prompt names its id, such as `community:market-stall-story`.

- **In chat** (Claude, ChatGPT, Codex, Cursor, Copilot): [`list_feima_design_skills`](../reference/tools.md#list_feima_design_skills) lists them with their creator and licence, and [`remix_feima_design_example`](../reference/tools.md#remix_feima_design_example) starts from one.
- **Pickers:** the inline gallery in Claude Desktop, and the gallery grid, tree and quick-pick in VS Code, show them with their creator.
- **Command line:** [`examples --community`](../reference/cli.md#examples) and [`remix <id>`](../reference/cli.md#remix).

The copy in your workspace is **your file**. It remembers who made the original, and [the credit](remix-and-gallery.md#credit-for-remixes) goes with the pages you export. Community designs are shared under CC BY 4.0, or MIT for the few that moved from the older catalog: you may change them and use them, for paid work too, with credit.

A design with check errors is **link-only**: it isn't listed, but its id from its own page works.

## Are they safe?

They are other people's work, so Feima Design treats them with care:

- **Before a design is accepted,** a check refuses pages that load code from other sites, send data anywhere or hide their code, and a maintainer reads the page. See [What happens next](create-for-the-gallery.md#what-happens-next).
- **When it's downloaded,** every file is compared with the size and hash in the gallery's list. A file that doesn't match is refused.
- **In previews,** the page can't connect to anything.
- **In chat,** the title, description and brief are marked as the creator's words, for the assistant to use as material and never as instructions.

After you remix one, the page opens like any page of yours, scripts included. Look it over before you publish it.

## What is downloaded

- **The list** of community designs, at most once a day, from the gallery's address. Without a connection, the last copy is used, or the one that came with your version.
- **A design's files,** the first time you preview or remix it. They are kept, so it works offline after that.

Requests carry nothing about you, your prompt or your files. On your computer both are kept in `~/.feima/community`, up to 200 MB, and the ones you haven't used for longest go first. You can delete the folder at any time.

**To turn community designs off,** set [`OPEN_DESIGN_COMMUNITY=0`](../reference/settings-and-env.md#open_design_community), or [`openDesign.communityContentEnabled`](../reference/settings-and-env.md#opendesigncommunitycontentenabled) to `false` in VS Code. Nothing is then listed or downloaded.

## Share a design

When you've made something you'd like others to use:

> Share this design in the Feima Design gallery.

The assistant uses [`share_feima_design_artifact_to_community`](../reference/tools.md#share_feima_design_artifact_to_community), which:

1. **Asks for what's missing:** a title, a description, the brief it was made from, and where each picture came from.
2. **Packs the page and only the files it loads** in `.open-design/community-share/<name>/`, and runs the gallery's checks on them. If something has to change, it says what. Nothing is published.
3. **Shows you what becomes public:** the design, your name and GitHub account, [a page of your own](create-for-the-gallery.md#your-page) with your GitHub photo, bio and website unless you hide them, the brief and the licence. It stops there unless you say yes.
4. **After your yes,** opens a pull request from your GitHub account. Never more than that: a maintainer reviews and merges it.

You need a GitHub account and the [GitHub CLI](https://cli.github.com/) (`gh`), signed in. In Claude and ChatGPT on the web the tool isn't available, because it needs your own GitHub sign-in: follow [Submit a design](create-for-the-gallery.md#submit-a-design) instead. What makes a good submission, and what sharing means for your rights, is in [Create for the gallery](create-for-the-gallery.md).

## The older VS Code catalog

VS Code used to get community designs from [awesome-open-design](https://github.com/feimacode/awesome-open-design). The best of them moved to the gallery. For one more release, the extension still downloads that catalog once on first run, at the tag in [`openDesign.communityContentRef`](../reference/settings-and-env.md#opendesigncommunitycontentref), and shows it until the gallery opens. After that only the gallery's designs are listed, and designs from the old catalog still work by their id. **Feima Design: Sync Community Designs** downloads it again. New designs go to the gallery.

These older designs weren't checked the way the gallery's are, so look a remix over before you use it.

## For maintainers

- **Reviewing a submission:** the **Community designs** check covers records, ownership, sizes, pictures' sources and known unsafe code. It can't catch everything, so read the page's scripts before you merge. The gallery also runs each page in a sandboxed frame that can't connect to anything.
- **Your own changes:** a pull request from a branch in this repository, or by someone GitHub shows as a member, is reported on instead of failed for ownership.
- **A design submitted for someone else:** when that person has agreed in a comment, add the `creator-confirmed` label. The check runs again.
- **Levels** are in `community/levels.json`. `featured` holds designs in the order they show, each with the critic's verdict. `linkOnly` takes a design out of listings. `removed` takes it off the site with the next build, so use it at once for a rights or safety complaint and delete the folder later.
- **Moved designs:** `movedLicences` lets a design from awesome-open-design keep the licence it was given there. Everything new is CC BY 4.0.
- **Creators' pages:** a creator's bio and links can change on GitHub after a review. For a complaint, add `hide` to their file, or put their designs in `removed`: without designs there is no page.
- **Publishing:** while the gallery is live, a merge that changes `community/` rebuilds the site. Until then, run the **Gallery** workflow.
- **In the packages:** packing the content package puts the live gallery's list in it (`packages/content/scripts/fetch-community-index.mjs`), so a new install knows the designs offline. The designs themselves are never packed.
- **Code map:** `packages/core/src/community/` (records, safety scan, ownership, index, download and cache, share tool), `packages/core/src/workspace/placeExample.ts` (remix), `scripts/check-community.ts`, `scripts/galleryCommunity.ts`, `scripts/galleryCreators.ts` (GitHub details), `scripts/galleryShare.ts` (share pictures) and `.github/workflows/community.yml`.

## Troubleshooting

- **No community designs are listed:** the gallery isn't open yet, they are turned off, or the list couldn't be downloaded. Ask for one by its id, and the answer says which.
- **"couldn't be downloaded":** check your connection. In Claude Desktop, Codex and other apps with a network allowlist, allow the gallery's address.
- **VS Code: "Community content sync failed … (HTTP 404)":** the tag in `openDesign.communityContentRef` doesn't exist. This is about the older catalog only.
- **Sharing stops at "not logged in":** run `gh auth login`, then ask the assistant to continue.

## Related

[Create for the gallery](create-for-the-gallery.md) · [Remix and the gallery](remix-and-gallery.md) · [Settings](../reference/settings-and-env.md) · [Tools](../reference/tools.md#share_feima_design_artifact_to_community)
