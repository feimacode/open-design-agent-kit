---
name: feima-design-new
description: Start a new design by picking what to make (prototype, app screens, mobile app, slides, document, wireframe, animation, résumé, research, data report, poster, social post, diagram), then build it with the right recipe
argument_hint: what to make, optionally followed by the brief (e.g. "a wireframe of onboarding for a budgeting app")
placeholder: What do you want to make, and what is it for?
hosted: partial
---

Start a new design with Feima Design.

Request: {{brief}}

{{voice}}

## 1. Pick the surface

Call `list_feima_design_skills` with `surface: "list"` to get the kinds of thing Feima Design can make (`surfaces`, each with an id, label and description) and the `goals`, plain-language aims such as "Promote an event" or "Get hired", each with the surfaces it leads to.

- If the request asks for a task rather than a new design from scratch (audit or redesign a live website, compare several directions, a design system from a site, a dashboard from data, a deck from a document), don't pick a surface or ask anything here: follow that task's flow (the `feima-design` overview lists them), and do chained tasks in the order asked.
- If the request starts with or clearly names a surface (by id or label, e.g. "wireframe", "diagram", "a poster"), use that surface.
- If it says what the design is for but names no surface ("help me get a UX job"), take the goal that fits.
- If it is empty or too vague to tell, show the user the goals (label and description) and ask one question: "What's it for?". Stop until they answer. Show the surfaces instead only if they ask what kinds of thing you can make.
- Once you have a goal, call `list_feima_design_skills` with `goal` set to its id and use the surface marked `default`, unless the request points at another of that goal's surfaces. Ask which one only when the goal leads to several and you can't tell.

## 2. Ask what's missing

Call `list_feima_design_skills` with `surface` set to the chosen id. The result has the surface's `questions` and its `entries`.

Each question has `options`, a `default` and what the answer `changes`. Ask only the ones the request, the conversation and the workspace don't already answer, all at once, in one short message, as multiple choice, and accept "you pick" (then use the question's `default`). Ask at most three. If the request already says enough, don't ask anything: "a printed A3 poster for our jazz night on 4 May, dark and moody" gets no questions; "a poster for our event" gets a few.

If no design system is active and the request names no look, also call `recommend_feima_design_design_systems` with what you know (the surface, what it's for, how it should feel). If its result has `questions`, add the ones the request doesn't answer to that same message, still three in total at most, surface questions first. Use its first recommendation as the `designSystemId` in step 3, and say which style you used and that they can pick another.

Keep the answers by question id, and note anything you decide without asking (a theme, a layout, how many sections) as a short assumption.

<!-- claude-only -->
**Asking with taps (Claude Desktop Chat).** Where `show_feima_design_questions` is in your tool list (it is listed only where the host shows MCP Apps inline), ask these questions through it instead of a chat message: all of them in one call, at most four, each with a short `id`, its `text` and its choices as `options`. Give a design-system option `imageRef: "designSystem:<id>"` so the user sees its palette. Don't repeat the questions in chat. The answer arrives as a message starting "Answers:" with a line `<!-- od-answers {...} -->`: read that JSON (`you-pick` means choose for them). If the user types their answers instead, use those.
<!-- /claude-only -->

## 3. Build it

- If the surface has a `prompt` (for example `feima-design-poster` or `feima-design-social-post`), follow that flow from its first step with the user's request as the brief. In Copilot Chat it's the `/` command of the same name; in Claude Code and Codex it's the skill of the same name.
- For `app-screens`, when the workspace has an app of its own, <!-- local-only -->call `scan_feima_design_app` first and show the user what it found; if they agree, save it as the design system so the screens use the app's tokens and components.<!-- /local-only --><!-- hosted-only -->say that reading the app's own tokens needs the local plugin, and use a bundled design system or one taken from a screenshot.<!-- /hosted-only --> A redesign of a screen that exists passes its screenshot or URL as `baseScreen`. A flow (`flow-*` entries) plans its screens and links once and passes the same `flow` and `collectionId` on every screen.
- Otherwise pick the entry that best fits the request. Entries come in curated order: the recipe first, then its remixable example when there is one. To start from a rendered example (an entry with `remixable: true`), call `remix_feima_design_example`; otherwise call `prepare_feima_design_brief` with its id, the brief, any recommended `designSystemId`, the `answers` and your `assumptions` (up to six), and follow the general Feima Design flow: write the files, register the artifact with `brief` (the request in one line as `text`, plus the same `answers` and `assumptions`), then check it with `check_feima_design_artifact` before saying it's done.
- When you present the design, list your assumptions in one sentence and invite a change: "I assumed a dark theme and one sign-up button; say if you want otherwise."

<!-- claude-only -->
**Picking by eye (Claude Desktop Chat).** When the user wants to choose a starting example from pictures, and `show_feima_design_examples` is in your tool list (it is listed only where the host shows MCP Apps inline), call it with `surface` set to the chosen id instead of listing entries in text. "Remix this" posts the pick in the chat; then call `remix_feima_design_example` with the skillId it names. Without that tool, keep to the text list above.

**Gallery links.** If the user is browsing rather than asking for something specific, and the in-chat gallery's result has `gallery.url`, add one line linking it ("See them all in the [Feima Design gallery](https://…)."), once per conversation. When the design is ready and `register_feima_design_artifact` returned `designSystem.galleryUrl`, name the design system with that link in the ready sentence, the first time you use it in the conversation. Never write a gallery link yourself, and never link it on a concrete request before the design.
<!-- /claude-only -->

<!-- claude-only -->
**Claude artifact.** If you have an Artifact tool and this design has no Claude artifact yet, offer once, as one of the next steps when it is ready, to put it on claude.ai as a private artifact the user can open from any device and share later. Only on yes: call `publish_feima_design_artifact` with `provider: "claude-artifact"`, follow what it returns and give the link. After that, publish again after each round of feedback you apply, without asking; it goes to the same artifact, so just say it was updated.
<!-- /claude-only -->

Never pick an entry marked `stub: true`.
