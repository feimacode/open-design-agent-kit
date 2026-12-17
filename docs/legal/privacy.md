# Privacy policy

Last updated: 18 December 2026

This policy covers Feima Design (“Feima Design”): the ChatGPT plugin, the Claude plugin and desktop extension, the VS Code extension, the npm packages and the CLI, and the hosted Feima Design server at `open-design.feimacode.com` (used by the Feima Design connector in Claude's directory and the Feima Design plugin in ChatGPT's directory), published by Feng Xu, an individual developer who publishes as feimacode, at [github.com/feimacode/open-design-agent-kit](https://github.com/feimacode/open-design-agent-kit). “We” and “us” in this policy mean Feng Xu.

## The short version

When you install Feima Design yourself (the Claude plugin or desktop extension, Claude Code, Codex, VS Code, the ChatGPT desktop zip or the npm packages), it runs on your own computer. We don't receive your designs, prompts or files, and we don't collect analytics or telemetry.

When you add Feima Design from Claude's connector directory or ChatGPT's plugin directory, it runs on our hosted server instead, which keeps your designs for a limited time (see [The hosted server](#the-hosted-server)). An account is optional.

## What stays on your computer

- The designs Feima Design makes, the files it reads (for example a document you turn into a deck) and the settings you choose are kept in folders on your computer, such as `Documents/Open Design` or your project folder.
- Your conversation with ChatGPT, Claude or another assistant is handled by that assistant's provider under its own privacy policy. Feima Design only sees the requests the assistant sends to its tools.

## When Feima Design connects to the internet

Feima Design sends data to another service only when you, through your assistant, ask for something that needs it:

- **Websites you name**, for example to take a design system from a website. Feima Design loads that page the way a browser does.
- **Fonts, images and libraries** that a design refers to, when the design is checked, exported or bundled into one file.
- **Publishing a link.** When you ask for a temporary or hosted link, the design's files are uploaded to the service you choose (Netlify, Cloudflare Pages, Vercel or GitHub Pages) under that service's terms and privacy policy.
- **Services you connect**, such as Figma or Canva, with a token or connector you provide. Feima Design sends them only the design or frame you asked to send.
- **A phone remote for a presentation.** When you start the phone remote while presenting, the slide number, slide count, timer start, the current slide's title and its speaker notes go to our hosted server, held in memory only, so your phone and the follow-along link can show them (the follow-along link gets the slide number only). The deck's files are not sent. The room is gone when you end the presentation, or after 4 hours.
- **Sharing a board live.** When you ask to share a board, that board (with its images) goes to our hosted server as a live room, so the people you give the links to can join. It is kept as described in [The hosted server](#the-hosted-server). Nothing else on your computer is sent.
- **Open content catalogues**, such as the community design catalogue and free 3D asset libraries, when you browse or use them.
- **Updates.** Installing or updating Feima Design downloads it from npm or GitHub.

Each of these services handles the data under its own policy.

## The hosted server

The connector in Claude's directory and the plugin in ChatGPT's directory use our hosted server, `open-design.feimacode.com`. It runs in Australia (Australia East), on Microsoft Azure, behind Cloudflare.

**What it stores.** The tool requests your assistant sends it, and what they create: design files, the notes and comments saved with them, exports (PDFs, images, slides), the read-only copies behind share links, and boards you share live (from the hosted server or from a copy on your own computer), with the display names, comments and votes of the people who join. Cursor positions are passed on to the others in the room and not stored. Your conversation itself stays with your assistant's provider; the server sees only the tool requests.

**Accounts.** You can use it without an account. If you sign in (through Feima's sign-in service, `auth.feimacode.com`, with GitHub, email or another listed provider), we store an account identifier so your projects are kept for you; your sign-in details are handled by that service and the provider you choose.

**How long.**
- Projects without an account are deleted 7 days after their last use.
- Projects in an account are deleted 180 days after their last use, or when you delete them.
- Download links stop working after 24 hours; share links when their project is deleted.
- A shared board's room is deleted when you stop sharing it, or 7 days after its last activity.
- Backups are kept for 7 days.

**Logs.** The server keeps technical logs (time, the tool called, errors and the network address used for rate limits) for up to 30 days to run and protect the service. They don't contain your designs.

**Sharing.** We don't sell your data or use it for advertising or to train AI models. Cloudflare and Microsoft process it as our hosting providers. A share link shows that design to anyone who has the link; a shared board's edit link lets anyone who has it change the board.

**Deleting your data.** Ask your assistant to delete a project, or email support@feimacode.com with the project or account to delete. We delete it within 30 days, including from backups as they expire.

## Data we receive

From a copy of Feima Design that runs on your own computer: none. If you open an issue or a pull request on GitHub, or email us, we receive what you send, and GitHub's privacy policy applies to GitHub.

## Children

Feima Design is not directed at children under 13.

## Changes

We'll update this page when how Feima Design handles data changes, and change the date above.

## Contact

Feima Design is run by Feng Xu. Email support@feimacode.com, or open an issue at [github.com/feimacode/open-design-agent-kit/issues](https://github.com/feimacode/open-design-agent-kit/issues).
