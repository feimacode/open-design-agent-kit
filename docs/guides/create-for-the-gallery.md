# Create for the gallery

The gallery shows finished designs that anyone can open, copy and make their own. This guide is for people who make designs and would like theirs in it. You don't need to write code or know git to read it.

> **Where things stand.** You can submit a design with your assistant, with a form on GitHub, or with a pull request, and it shows in the gallery with your name and a [page of your own](#your-page). You need a GitHub account for each.

## What makes a gallery design

The question we ask is: *would you show this to a client as it is?*

- **It's one finished piece** for a real kind of use: a poster, a menu, a set of social posts, a website, a deck, a dashboard, a film. Not a style sheet, a component or a half-done idea.
- **It has a believable, made-up client.** A bakery, a jazz night, a fintech app. Not Feima Design itself, and not a real company.
- **It looks designed.** One clear idea, a palette that belongs together, light and dark used on purpose, real pictures where the kind calls for them, and type that was chosen. Purple gradients, emoji as icons and rows of identical cards are the usual signs of a design nobody decided on.
- **It's complete.** A website has at least five sections and works on a phone. A deck has at least eight slides. A set of social posts covers the post, the story and the banner.
- **It's honest.** No made-up statistics or quotes presented as real, and no placeholder text.
- **Someone else can use it.** Another person should be able to change the words, colours and pictures and still have a good design.

**Let visitors try it.** Mark the words people would change with `data-od-field` and a name, such as `<h1 data-od-field="headline">` or `<img data-od-field="photo">`, the way [brand templates](brand-templates.md) mark their slots. Your page in the gallery then gets a **Try it** panel: visitors change those words, the main colours your page declares (`--accent`, `--bg`, `--fg`) and the photo, see the design change, and remix their version. Nothing they type leaves their browser. Mark whole words only, not parts that hold other styled elements, so the layout survives any value.

Looking for an idea? The [Wanted page](https://gallery.feimacode.com/wanted/) lists the designs the gallery would love to have, each with a prompt to start from. Several takes on one brief are welcome, and you don't need to ask first.

You can make it any way you like: with Feima Design in your own chat or editor, by hand, or both. The result has to be a web page (HTML) that works when opened from a folder, with its pictures beside it.

## Check it first

Ask your assistant, with Feima Design on:

> How will this look in the gallery?

It runs the design check and gets a second opinion, then shows your design the way the gallery would: its card with its type and the Community badge, its page, your creator page and what **Share** gives. Beside them is a list of each rule on this page, passed or with what to fix. It offers to fix what it can and asks you only what it can't know, such as where a picture came from. Nothing is shared until you say so.

The check finds clipped text, weak contrast and layouts that break on a phone. The second opinion is a critic that hasn't seen your conversation. A design that comes back as "ship" is in good shape.

**Without an assistant,** open [Try your design](https://gallery.feimacode.com/try/) and drop your design's folder on it. It shows the card and the page and checks the files, details, sizes, picture sources and outside requests in your browser. Nothing is uploaded. It can't run the design check or the second opinion; your pull request gets those.

**On your pull request,** a comment lists the same rules for each design, and updates with each push.

## Pictures, fonts and names

Only include what you have the right to share.

- **Pictures** can be your own, public domain or CC0, or made with an AI image tool. Keep a list of where each came from: the link and licence, or the tool, the prompt and the date.
- **Photos from Unsplash, Pexels, stock sites or a web search are not fine**, even free ones. Their own terms apply to the picture, so neither you nor the gallery can pass it on under the gallery's licence.
- **Fonts** should be free to share, such as those on Google Fonts.
- **No real logos, brands or products**, and no photos of real people who haven't agreed, including AI pictures that look like someone real.
- **No copies.** Being inspired by a design is fine. Rebuilding someone's design isn't. If you started from another gallery design, say which one.
- **Nothing private.** Check for real names, addresses, phone numbers and client data.

Keep all pictures together under 400 KB (WebP works best), and the whole design under 1 MB. The page mustn't collect anything from the people who open it or send data anywhere.

## Design systems

You can share a design system too: the colours, fonts and spacing your designs use. It gets a page in the gallery with a preview, its files and a prompt to use it, and anyone can start a design in it by its id, `community-ds:<name>`, in every app.

A design system is a folder `community/design-systems/<name>/` with:

- **`DESIGN.md`**, which describes the system in words, and **`tokens.css`**, which holds its values. They must agree: every colour `DESIGN.md` names must be in `tokens.css`, and `tokens.css` needs at least `--bg`, `--fg` and `--accent`.
- **`design-system.json`** with its title, description, tags, your GitHub number and the licence, like `design.json`. The share tool writes it for you.
- Optionally **`NOTICES.md`** for fonts or anything else that needs a credit.

The check also wants text that reads: `--fg` on `--bg` and every pair `tokens.css` declares must have enough contrast. A design system holds no font files, pictures or links to outside files (no `@import`, `@font-face` or `url()`); name fonts that are free to use, such as those on Google Fonts. The whole folder must stay under 200 KB.

**Not named after a real company.** A design system that copies a company's brand describes that brand, so it can't be shared under CC BY 4.0. The check refuses a name, title or heading that names one of the brands the kit's own brand-inspired systems are based on. Make your own style, and name it after the mood or the place.

To share one, ask your assistant to share the design system's `DESIGN.md`, or run `share_feima_design_artifact_to_community` with it. A design made in it says so with `"designSystem": "community-ds:<name>"` in `design.json`, and the design system's page lists it under **Made with it**.

## What sharing means

**Others can use it.** Community designs in this gallery are shared under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/) (CC BY 4.0). Anyone may copy it, change it and use it, for paid work too, as long as they credit you. Feima Design helps with that: a remix keeps your name with it, puts it on the web pages it exports, and gives a credit line for captions. The page behind that link is a short summary.

**You keep your copyright.** You can still sell the design, use it for clients or put it in your portfolio.

**You can't take the permission back** for copies people already have. You can ask for the design to be removed from the gallery at any time, without a reason. Open a pull request that deletes it, or [an issue](https://github.com/feimacode/open-design-agent-kit/issues/new/choose). The history of a public GitHub repository keeps older files, so treat anything you share as public for good.

**You get a public page** with your name, your designs and, from your GitHub profile, your photo, bio and website. You can [change or hide any of those](#your-page).

**Don't share client work** unless the client agreed to these terms. If you were paid to make it, it may not be yours to share.

## Submit a design

You need a GitHub account. The quickest way is to ask your assistant, with Feima Design on and the [GitHub CLI](https://cli.github.com/) signed in:

> Share this design in the Feima Design gallery.

It collects the details, checks the files, shows you what becomes public, and opens the pull request after you say yes. See [Share a design](community-designs.md#share-a-design).

**Without git,** use the [Submit a design](https://github.com/feimacode/open-design-agent-kit/issues/new?template=submit-design.yml) form. Zip your design's folder, drag the zip into the form, and fill in the title, description, kind, brief and where each picture came from. A bot checks it and opens the pull request for you, credited to your GitHub account, and answers on the issue. If something needs fixing, it says what; fix it, then edit the issue (attach a new zip if the design changed) or comment `/retry`.

To do it by hand:

1. **Fork** [the repository](https://github.com/feimacode/open-design-agent-kit) and start a branch from `dev`.
2. **Add your design** in `community/designs/<name>/`, where the name is short, in lower case, with dashes: `night-market-poster`.

   ```
   community/designs/night-market-poster/
   ├── design.json
   ├── index.html
   ├── IMAGES.md      only if it has pictures
   └── assets/        pictures and fonts
   ```

3. **Describe it** in `design.json`:

   ```json
   {
     "title": "Night market poster",
     "description": "A poster for a street food market by the river, with lanterns drawn in two colours.",
     "kind": "poster",
     "tags": ["market", "food"],
     "creatorId": 12345,
     "licence": "CC-BY-4.0",
     "brief": "A poster for a weekly night market: lanterns, food stalls, the opening hours and the place.",
     "submitted": "2027-01-15"
   }
   ```

   - `kind` is one of `slides`, `poster`, `social`, `web`, `app`, `card`, `document`, `dashboard`, `menu`, `motion`, `brand` or `effect`.
   - `brief` is what you asked for, in up to 500 characters. People see it as your words.
   - `creatorId` is the number of your GitHub account. Open `https://api.github.com/users/<your username>` and copy the `id`. It stays the same if you change your username.
   - Made it for one of the gallery's briefs? Add `"answers": 401`, the brief's issue number, and it shows under that brief on the [Wanted page](https://gallery.feimacode.com/wanted/). The check makes sure the number is a brief.
   - Started from another gallery design? Add `"lineage": [{ "id": "community:lantern-poster", "title": "Lantern poster" }]`. A remix made with Feima Design already has this list in its metadata.

4. **List the pictures** in `IMAGES.md`, one part each:

   ```markdown
   ## assets/lanterns.webp

   - Source: my own photo
   - Licence: CC BY 4.0
   ```

   For a picture from an AI tool, give `Model`, `Prompt` and `Date` instead.

5. **The first time, add yourself** in `community/creators/<your number>.json`. The `slug` is your address in the gallery, so choose one you'll keep:

   ```json
   { "slug": "ana-lopez", "login": "ana-lopez", "name": "Ana Lopez" }
   ```

   `name` is the credit on your designs and on every remix. If you don't want your real name there, use your username. What else can go in this file is in [Your page](#your-page).

6. **Check it** with `npm ci`, then `npm run check:community -- --only night-market-poster`.
7. **Open a pull request into `dev`** with only these files, one design each.

### What happens next

A check runs on your pull request and says what to fix, with the file and line. It looks at:

- **whose design it is:** the number in `creatorId` has to be yours. To submit for someone else, ask them to comment on the pull request that they agree.
- **safety:** the page loads nothing from other sites except Google Fonts, sends nothing, opens nothing, and has no hidden or generated code. Links people can click are fine.
- **pictures and size,** as above.
- **the design:** the same check Feima Design runs. Errors here don't stop a merge, but they decide where people see it.

Then a maintainer reads the code and looks at the design. Once it's merged, it is:

| Level | Where people see it | How it gets there |
|---|---|---|
| Featured | First in the gallery | A maintainer picks it, and the design critic says "ship" |
| Listed | In the gallery, with a **Community** badge and your name | The design check finds no errors |
| Link-only | Only on its own page, for people with the link | The design check finds errors, or a maintainer decides so |

### Your page

Your first design makes a page at `creators/<your slug>/` with all your listed designs, and a **Share** button (see [Share your work](#share-your-work)). It shows your name and, from your public GitHub profile, your photo, bio, website and current username. Nothing else is read from GitHub. A change there shows at the next site build, within a week once the gallery is open.

To arrange the page, change your file in `community/creators/` with a pull request. Every field here is optional:

```json
{
  "slug": "ana-lopez",
  "login": "ana-lopez",
  "name": "Ana Lopez",
  "bio": "Posters and menus for small places.",
  "website": "https://ana.example/",
  "links": [{ "label": "Shop", "url": "https://shop.example/" }],
  "availableForWork": true,
  "pinned": ["night-market-poster"],
  "collections": [
    { "slug": "food", "title": "Food and markets", "about": "For stalls and cafés.", "designs": ["night-market-poster", "soup-menu"] }
  ],
  "hide": ["photo"]
}
```

- **`bio` and `website`** replace the ones on GitHub. A bio has at most 200 characters.
- **`links`:** up to five, for a portfolio, a shop or a social account. Addresses start with `https://`.
- **`availableForWork`** shows a label people can hire you by.
- **`pinned`:** up to six designs to show first, by folder name. The rest follow, newest first.
- **`collections`:** up to six groups of 2 to 24 of your designs. Each gets its own page to share.
- **`hide`** leaves out your GitHub `photo`, `bio` or `website`.

**Your portfolio.** Projects from your [portfolio](portfolio.md) can go on your page too, beside your designs, each with a page of its own: the problem, your decisions, the outcomes and the pictures. Ask your assistant to share a project to the gallery. Only a project marked public goes, with its public pictures and their confirmed alt text, and only with the client's or employer's agreement. Projects are shown, not shared: they stay yours, all rights reserved, and have no remix prompt. They live in `community/portfolios/<your GitHub number>/<project>/`, which only you can change.

**How it was made.** When you share a design that Feima Design helped make, the kit offers to show how: the directions you explored and the one you chose, the edits it checked, the review comments you addressed, the versions saved and the critic's last verdict, with a picture of the directions and a few words of your own. Only what the kit recorded goes in, nothing written from memory, and only if you say yes. It shows as **How it was made** on the design's page, from `making-of.json` beside `design.json`.

To have the page removed, ask for your designs to be removed, as [above](#what-sharing-means).

### Your badges

Your page shows the badges you have earned:

| Badge | Earned by |
|---|---|
| First design | Your first design in the gallery |
| 10 designs | Ten of your designs in the gallery |
| Featured | A design of yours that a maintainer features |
| Remixed | Someone else publishes a remix of one of your designs |

Only designs the gallery lists count, not link-only ones, and a badge goes away if its designs do. There is nothing to apply for: badges are worked out at each site build.

To show one on GitHub, open your page, choose the badge and press **Copy for GitHub**. Paste the line into the README of your [profile repository](https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-github-profile/customizing-your-profile/managing-your-profile-readme). It shows the badge with its name and links to your page. GitHub's own achievements are separate: only GitHub gives those.

### Share your work

**Share** is on your page, your collections and each of your designs. It gives you the link, a QR code, and the pictures and words for each app:

| App | What you get |
|---|---|
| Email, X, Reddit, LinkedIn | The app opens with your link in it. The link shows a preview picture by itself. |
| Instagram | Every card or slide as a set of 1080×1350 pictures, or a 1080×1920 story |
| Xiaohongshu | A set of 1080×1440 pictures with no web address on them, and text in Chinese |
| WeChat | A QR code to open the page in WeChat, a set for Moments with the code on the first picture, and text in Chinese |
| YouTube | A set of square pictures for a post |
| LinkedIn, for a design with several pages | Also a PDF, for a post people can page through |

The first picture has your name on it. Change the words as you like before you post. On a phone, the pictures go straight to the app you choose. On a computer, save them and add them to your post; more than one comes as a zip.

A design's link opens its **slide view**: your work and nothing else, one slide at a time, with buttons to remix it and share it on. Add `#2` to open the second slide. Your page and your collections have a slide view too, with one design per slide.

### Followers, remixes and credit

- **Followers.** Your page, each of your collections and the gallery itself have a feed (`feed.xml`, an Atom feed). People can follow you in a feed reader, Feedly, Slack or IFTTT and see each new design you share. A design shows **Shared** and, when you change its files later, **Updated**.
- **Remixes.** Each design's page lists its **published remixes**: the gallery designs that started from it, with a remix of a remix shown under the design it came from. Remixes people keep in their own folders can't be seen, so only shared ones count.
- **Comments and critique.** Once the gallery is public, your page and each design have comments and reactions, kept as GitHub Discussions in [feimacode/gallery-discussions](https://github.com/feimacode/gallery-discussions). Anyone can read them; commenting needs a GitHub account. Want critique? Add `"critique": true` to `design.json`, tick the box in the form, or tell your assistant when you share. The page then says you ask for critique, and its discussion opens with the design critic's verdict for others to add to. Critique is only ever given when you ask.
- **Credit on GitHub.** The kit's README shows the newest creators' pictures, linked to their pages, and CONTRIBUTING.md lists everyone who shared a design, with 🎨. The release notes thank the creators whose designs were listed since the last release, by their GitHub name.

### Other ways to share

Post it in [Show and tell](https://github.com/feimacode/open-design-agent-kit/discussions/categories/show-and-tell) with the prompt you used. The form asks whether we may feature it. Posting there doesn't give others permission to reuse it.

## If something is wrong

Every design's page in the gallery has a **Report this design** link, and every creator's page a **Report this page** link. Use it if something uses your work without permission, is harmful or doesn't work. Reports are public. To keep one private, email support@feimacode.com.

## Related

[Community designs](community-designs.md) · [How Feima Design keeps designs good](design-quality.md) · [Remix and the gallery](remix-and-gallery.md) · for contributors adding a built-in example: [Adding a gallery example](../contributing/examples.md)
