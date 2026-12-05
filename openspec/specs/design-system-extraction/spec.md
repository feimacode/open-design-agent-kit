# design-system-extraction Specification

## Purpose
Draft design systems from Figma files and frames, using connector-provided variables or token-based published styles while preserving role mapping, mode provenance, source metadata, and export follow-up.

## Requirements

### Requirement: Figma Link Extraction

When `extract_open_design_design_system` is given a Figma file or frame link as `url`, it SHALL NOT contact Figma. It SHALL return `status: "needs-figma-read"` with instructions to check the Figma connector, load Figma's required guidance, find token frames, logo frames and the primary button with `get_metadata`, call `get_variable_defs` on each, call `search_design_system` for variable names, collections, scopes and descriptions, and call the tool again with the results as a `figma` source.

#### Scenario: File link
- **WHEN** the tool is called with `https://www.figma.com/design/AbC123/Brand`
- **THEN** it returns `needs-figma-read` with file key `AbC123` and the steps, and fetches nothing

#### Scenario: Figma not connected and no token
- **WHEN** the agent finds no Figma tools and no Figma token is configured
- **THEN** the instructions offer Figma setup once and otherwise suggest a screenshot of the foundations page as a `screenshot` source

### Requirement: Figma Source

A `figma` source SHALL take a file link, frames with node id, name and a variable map, and optional design-system items. Its values SHALL be `declared`. Names SHALL be normalised by stripping `var(--…)` and turning `/` into `-`, keeping the original Figma name for the review. Keys that aren't names SHALL be skipped and listed.

#### Scenario: Variable map
- **WHEN** a frame's map has `{"color/bg/default": "#FFFFFF", "color/text/primary": "#111111"}`
- **THEN** the draft has `--bg` `#ffffff` and `--fg` `#111111`, both `declared`, with their Figma names

### Requirement: Roles From Figma Scopes

The tool SHALL assign roles from Figma variable names and scopes: fill scopes with background names to `--bg` or `--surface`, text fill scope to text tiers, stroke scope to `--border`, corner radius scope to radius steps, gap and size scopes to spacing, and font variables to the type scale. The primary button's fill and text variables SHALL give `--accent` and its foreground when no name says primary. Other values SHALL stay candidates.

#### Scenario: Accent from the button
- **WHEN** no variable is named primary or accent, and the button's fill variable is `brand/500` `#5B3DF5`
- **THEN** `--accent` is `#5b3df5` with a note that it came from the button

### Requirement: One Mode Reported

The draft SHALL use the resolved values of the mode the frames show. It SHALL list the file's other collections and modes, when the design-system search names them, as not read, and SHALL note that aliases arrive as resolved values.

#### Scenario: Light and dark modes in the file
- **WHEN** the design-system search shows a "Theme" collection with Light and Dark modes
- **THEN** the draft has one theme and lists Dark as not read

### Requirement: Figma Styles Fallback

When Figma isn't connected and a Figma token is configured on the local server, the tool SHALL read the file's published fill, text and effect styles through Figma's REST API and draft from them as `declared`. It SHALL NOT call the variables REST API.

#### Scenario: Token only
- **WHEN** a token is configured and the file publishes `Primary/500` as a fill style
- **THEN** the draft takes it as an accent candidate named from the style

### Requirement: Figma Source Recorded and Claude Export Offered

A draft built from Figma SHALL record `source: "figma"` with the file link, frame links and date. After saving, the skill SHALL offer `export_open_design_design_system` to make the same system in Claude Design's format.

#### Scenario: Saved from Figma
- **WHEN** the person saves a Figma-drafted system
- **THEN** the agent offers once to export it for Claude Design

### Requirement: Rendered Site Extraction Tool
The system SHALL provide an `extract_open_design_design_system` tool that takes `url`, optional `extraUrls` (at most 3, same registrable domain) and optional `theme` (`light` | `dark` | `both`, default `light`). It SHALL render each page at a desktop and a mobile viewport in an installed browser found by the existing browser discovery, and SHALL NOT download a browser. It SHALL return an evidence summary and a draft token set, and SHALL NOT write a `DESIGN.md` or `tokens.css`.

#### Scenario: Draft returned
- **WHEN** the tool is called with `url: "https://example.com"` and a browser is installed
- **THEN** the result SHALL include draft values for `--bg`, `--fg`, `--accent`, `--font-body` and `--text-base`, and no `DESIGN.md` or `tokens.css` SHALL be written

#### Scenario: Extra page on another domain refused
- **WHEN** `extraUrls` contains a URL on a different registrable domain from `url`
- **THEN** the tool SHALL return an invalid-args error naming that URL and render nothing

### Requirement: Evidence Bundle
The tool SHALL write an evidence bundle under `.open-design/.extract/<slug>/` holding `evidence.json`, a screenshot per page and viewport, and one crop per sampled role.

#### Scenario: Bundle written
- **WHEN** the tool extracts `https://example.com`
- **THEN** `.open-design/.extract/example-com/evidence.json` and at least one screenshot SHALL exist

### Requirement: Colour Roles From Elements
For each contract colour role (`--bg`, `--surface`, `--fg`, `--muted`, `--border`, `--accent`, `--accent-on`, `--accent-hover`, `--accent-active`), the evidence SHALL record the measured computed value, the selector of the element it came from, how many sampled elements share it, and its crop file. Hover and active values SHALL be measured by forcing the pseudo-state on the sampled primary control.

#### Scenario: Accent from the primary button
- **WHEN** a page's most prominent button has computed `background-color: rgb(88, 204, 2)` and links are blue
- **THEN** the draft `--accent` SHALL be `#58cc02` and its evidence SHALL name the button's selector

#### Scenario: Hover state measured
- **WHEN** that button's `:hover` rule changes its background to `rgb(70, 163, 2)`
- **THEN** the draft `--accent-hover` SHALL be `#46a302`

### Requirement: Type, Shape and Variable Evidence
The evidence SHALL record the declared `:root` and theme-scoped custom properties; the fonts `document.fonts` reports as loaded, with family, weight and source; the computed size, line-height, weight and letter-spacing of each sampled text role; border radii; common spacing values snapped to a 2px grid; the container max width; and transition durations and easing.

#### Scenario: Loaded font wins over declared stack
- **WHEN** the body's `font-family` is `"Nunito", Arial, sans-serif` and `document.fonts` reports Nunito loaded
- **THEN** the draft `--font-body` SHALL start with `"Nunito"` and the evidence SHALL record Nunito's source

### Requirement: Dark Theme Only When Present
With `theme` `dark` or `both`, the tool SHALL measure dark values only when the site changes under `prefers-color-scheme: dark` emulation or under a detected theme toggle on the root element. It SHALL return them as a `[data-theme="dark"]` override set. Otherwise it SHALL say that no dark theme was found and return no dark values.

#### Scenario: Light-only site
- **WHEN** the tool is called with `theme: "both"` on a site that doesn't change under dark emulation and has no theme toggle
- **THEN** the result SHALL contain no dark values and SHALL note that no dark theme was found

### Requirement: Draft Tokens Follow the Contract
The draft SHALL use only token-contract names plus the brand extensions the contract allows. It SHALL map the sampled text roles onto `--text-xs` … `--text-4xl` by size order, with the body role as `--text-base`. Every value SHALL be measured, never invented. A contract token with no measurement SHALL be omitted, so its contract fallback applies, and SHALL be listed as unmeasured.

#### Scenario: Unmeasured token omitted
- **WHEN** a page has no element with a transition
- **THEN** the draft SHALL contain no `--motion-fast` and the result SHALL list it as unmeasured

#### Scenario: Body anchors the scale
- **WHEN** the sampled body text is 15px and headings are 22px, 32px and 48px
- **THEN** the draft `--text-base` SHALL be `15px` and `--text-4xl` SHALL be `48px`

### Requirement: Fallback and Blocked Pages
With no browser found, the tool SHALL fall back to the existing fetch-based brand extraction and mark the result `partial`. When a page shows an anti-bot challenge, redirects to a login, or renders an empty body, the tool SHALL return `blocked` with its screenshot and SHALL NOT retry with other user agents, cookies or challenge solving.

#### Scenario: No browser
- **WHEN** the tool is called and browser discovery finds nothing
- **THEN** the result SHALL be marked `partial`, SHALL include the fetch-based candidates, and SHALL NOT be an error

#### Scenario: Challenge page
- **WHEN** the rendered page is a bot-check interstitial
- **THEN** the result SHALL be `blocked` with a screenshot path, and no evidence for that page SHALL be recorded

### Requirement: URL Safety
The tool SHALL accept only `http:` and `https:` URLs whose host does not resolve to a loopback, private, link-local or unique-local address. It SHALL render at most 4 pages, at most 20 seconds each. It SHALL NOT submit forms, accept cookie banners, or follow links beyond the requested pages.

#### Scenario: Private address refused
- **WHEN** the tool is called with `url: "http://192.168.1.10/"`
- **THEN** it SHALL return an invalid-args error and render nothing

### Requirement: Guided Extraction Skill
The kit SHALL ship an `open-design-design-system-from-url` skill. It SHALL ask at most three questions, and only those the request leaves open: the URL or URLs, light/dark/both, and own brand or reference. It SHALL then call the extraction tool and write `DESIGN.md` and `tokens.css` together from the same draft, keeping every measured value as measured.

#### Scenario: Consistent files
- **WHEN** the skill finishes for a site whose draft `--accent` is `#58cc02` and `--font-body` starts with `"Nunito"`
- **THEN** the written `DESIGN.md` SHALL name `#58cc02` as the primary colour and Nunito as the body font, and `tokens.css` SHALL declare the same values

#### Scenario: Questions skipped when answered
- **WHEN** the request is "make a dark design system from https://example.com, it's our brand"
- **THEN** the skill SHALL ask no questions before extracting

### Requirement: Review Before Saving
Before saving, the skill SHALL build a review artifact that shows the site screenshot beside a sample page in the new tokens. It SHALL check it with `check_open_design_artifact` and ask the person whether it matches, applying at most two rounds of fixes. It SHALL then save the result as a `user:` design system and offer to set it active and to export it to Claude Design.

#### Scenario: Fix applied before saving
- **WHEN** the person answers the review with "the buttons are rounder on the site"
- **THEN** the skill SHALL update the radius tokens, rebuild the review, and save only after the person accepts or the second round ends

### Requirement: Reference Sites Are Not Copied
For a reference site, the skill SHALL name the system "<Name>-inspired", SHALL NOT copy logos or images, and SHALL say in `DESIGN.md` that it is inspired by the site. For the person's own brand, it SHALL copy the extracted marks into the design system's `assets/` folder.

#### Scenario: Reference site
- **WHEN** the person says the site is a reference, not their brand
- **THEN** the design system's name SHALL end in "-inspired", no logo file SHALL be written, and `DESIGN.md` SHALL state that it is inspired by the site

### Requirement: Optional Content Pass

`extract_open_design_design_system` SHALL accept `content: true`. With it, the same browser session SHALL also write the content inventory (see `site-redesign`), loading no extra pages beyond the extraction's own.

#### Scenario: Brand and content in one visit
- **WHEN** the agent extracts a site with `content: true` and 2 extra pages
- **THEN** 3 pages are loaded once each, and both the evidence bundle and `content.json` are written

### Requirement: Extraction Sources

`extract_open_design_design_system` SHALL accept `sources`, up to 6 entries of kind `screenshot` (a workspace image path, or image data up to 4 MB), `css` (a workspace file or text: CSS, a Tailwind config or a W3C design tokens file), `html` (page source text up to 2 MB), `brandGuide` (a workspace document path) or `template` (a `.pptx` or `.potx` path, or file data up to 20 MB), with or without `url`, and SHALL return the same draft shape as a URL extraction.

#### Scenario: Screenshot only
- **WHEN** the tool is called with only a screenshot of a landing page
- **THEN** it returns a draft with `--bg`, `--fg` and `--accent`, each sourced as `sampled` with a crop, and a note that fonts need confirming

#### Scenario: Blocked page then CSS
- **WHEN** a URL extraction returned `blocked` and the person pastes the site's CSS
- **THEN** a call with that `css` source returns a draft whose roles come from the declarations

### Requirement: Source Confidence

Each drafted token SHALL record how it was found: `measured`, `declared`, `stated` or `sampled`; when sources give different values for a token, the draft SHALL take the value in that order of preference and SHALL list the others under `conflicts` with their source.

#### Scenario: Guide and site disagree
- **WHEN** the brand guide states Primary `#0052cc` and the rendered site's primary button measures `#0747a6`
- **THEN** the draft `--accent` is `#0747a6` (measured) and `conflicts` lists `#0052cc` from the brand guide

### Requirement: Roles From Names Only

For `css`, `html` and token-file sources, the tool SHALL assign a contract role only when a selector (`body`, `a`, `button`, a primary button class) or a token name (`primary`, `background`, `foreground`, `muted`, `border`, `success`, `danger`, `warning`) says what it is, and SHALL return other values as candidates without a role.

#### Scenario: Unnamed colour stays a candidate
- **WHEN** a stylesheet declares `--blue-600: #2563eb` and nothing uses a role name for it
- **THEN** `#2563eb` is a candidate and no role is drafted from it

### Requirement: Brand Guide Reading

For a `brandGuide` source, the tool SHALL read colour codes (hex, RGB, CMYK converted to sRGB and labelled as converted, Pantone names as given) and font names with their nearby labels, map "Primary", "Secondary", "Background" and "Text" labels to roles, and return the rest as candidates.

#### Scenario: Guide with a CMYK primary
- **WHEN** a guide lists "Primary — CMYK 100 80 0 30" with no hex value
- **THEN** `--accent` is drafted from the converted value and its source says it was converted from CMYK

### Requirement: PowerPoint Template Reading

For a `template` source, the tool SHALL read the theme's colour scheme and fonts without a browser or network, map light 1, dark 1, light 2, dark 2 and accent 1 to `--bg`, `--fg`, `--surface`, `--fg-2` and `--accent`, record accents 1 to 6 as the chart palette, map the major and minor fonts to `--font-display` and `--font-body`, take title and body sizes from the slide master as a type scale, and save images placed on the master as marks; all its values SHALL be sourced as `declared`.

#### Scenario: Branded template
- **WHEN** a `.potx` has accent 1 `#E4002B`, light 1 white, dark 1 `#1A1A1A`, heading font "Montserrat" and body font "Open Sans", and a logo on its master
- **THEN** the draft has `--accent: #e4002b`, `--bg: #ffffff`, `--fg: #1a1a1a`, the two font stacks, and the logo in the evidence bundle's marks

#### Scenario: Stock Office theme
- **WHEN** the template uses the default Office theme colours and fonts
- **THEN** the tool reports that the template has no brand theme and drafts no colour or font tokens from it

#### Scenario: Legacy binary file
- **WHEN** the `template` path ends in `.ppt`
- **THEN** the tool refuses it and asks for the file saved as `.pptx`

### Requirement: Sources-Only Mode on the Hosted Gateway

The hosted gateway SHALL offer `extract_open_design_design_system` with `sources` and SHALL refuse `url` with a message telling the agent to fetch the page and stylesheets itself and pass them as `html` and `css`; the gateway SHALL NOT fetch any address while handling the call.

#### Scenario: ChatGPT with the hosted connector
- **WHEN** the agent on the hosted gateway calls the tool with `url`
- **THEN** the call is refused with that message, and a call with the fetched `html` and `css` returns a draft

### Requirement: Overlays Quieted Before Measuring

Before taking screenshots and measuring, the tool SHALL hide, without clicking, fixed or sticky elements that match known consent-manager, cookie, chat-launcher or promo markers, and any fixed element covering more than 30% of the viewport whose text asks for consent; it SHALL record each hidden element's selector in the evidence and SHALL exclude elements inside a matched overlay from role scoring.

#### Scenario: Consent button is not the accent
- **WHEN** a page shows a OneTrust banner whose "Accept all" button is a large saturated green and the site's own primary button is blue
- **THEN** the draft `--accent` is the blue, the banner is not in the screenshot, and the evidence lists the banner as hidden

#### Scenario: No cookie set
- **WHEN** a consent banner is hidden
- **THEN** no element on the page is clicked and no form is submitted

### Requirement: Scrolled Measurement

The tool SHALL scroll each page from top to bottom in viewport-height steps, at most 12 steps or 8 seconds, before measuring, SHALL measure with animations and transitions disabled so reveal effects show their final state, and SHALL save a full-page screenshot capped at 6,000 px tall beside the viewport screenshot.

#### Scenario: Lazy section counted
- **WHEN** a page's card grid only renders after it scrolls into view
- **THEN** the cards contribute to `--surface`, `--radius-md` and spacing

### Requirement: Structure Tokens From Two Widths

The tool SHALL measure each page at both the desktop and the mobile viewport and SHALL draft `--container-gutter-desktop`, `--container-gutter-phone`, `--section-y-desktop` and `--section-y-phone` from the main container's inline padding and the most common vertical padding of top-level sections at each width; tablet values SHALL be left unmeasured unless measured at a tablet width.

#### Scenario: Gutters measured
- **WHEN** the main container has 32 px inline padding at 1440 px and 20 px at 390 px
- **THEN** the draft has `--container-gutter-desktop: 32px` and `--container-gutter-phone: 20px`

### Requirement: Radius Mapping Follows The Contract

The draft SHALL map the button radius (else the input radius) to `--radius-sm`, the card or modal radius to `--radius-md`, and the largest featured container or hero media radius to `--radius-lg`, and SHALL note the input radius when it differs from the button radius.

#### Scenario: Button and card radii
- **WHEN** buttons measure 6 px and cards 12 px
- **THEN** the draft has `--radius-sm: 6px` and `--radius-md: 12px`

### Requirement: Additional Contract Roles

The tool SHALL attempt `--focus-ring` (from the primary control with `:focus-visible` forced), `--success`, `--warn` and `--danger` (from elements whose role, ARIA state or class names that status, or from declared properties named for it), `--fg-2` and `--meta` (the next readable text colours by weight), `--border-soft` (row and list separators) and `--elev-ring` (a 1 px shadow ring on cards); a role with no such evidence SHALL stay unmeasured.

#### Scenario: Error colour from a form
- **WHEN** the page has an input with `aria-invalid="true"` and red error text
- **THEN** the draft `--danger` is that red and its source names the error element

#### Scenario: No status evidence
- **WHEN** nothing on the page shows or declares a success state
- **THEN** `--success` is listed as unmeasured

### Requirement: Declared Property Matching

For each drafted colour, the tool SHALL record the site's own custom property whose computed value is identical, if any, and SHALL fill unmeasured status and focus roles from declared properties whose names map unambiguously onto them, naming the property as the source.

#### Scenario: Brand variable named
- **WHEN** the site declares `--color-brand-500: #635bff` on `:root` and the primary button measures `#635bff`
- **THEN** the source of `--accent` names `--color-brand-500`

### Requirement: Gradient Backgrounds Recorded

When the primary control, the hero or the main surface paints a gradient `background-image`, the evidence SHALL record the gradient, the draft SHALL use its dominant colour stop for the role, and the result SHALL include a note with the full gradient.

#### Scenario: Gradient button
- **WHEN** the primary button's background is `linear-gradient(90deg, #ff512f, #dd2476)`
- **THEN** `--accent` is drafted from one of its stops and a note gives the full gradient for DESIGN.md

### Requirement: Page Conflicts Reported

The tool SHALL measure every requested page fully, including the dark theme when asked, and when pages give different values for a role, SHALL keep the first page's value and list every other value with its page and crop under `conflicts`.

#### Scenario: Two accents
- **WHEN** the home page's primary button is blue and the pricing page's is orange
- **THEN** the draft `--accent` is blue and `conflicts` lists orange from the pricing page

### Requirement: Tokens Elected By Coverage

With more than one page measured, the extraction SHALL draft each role from the value used on the most pages. Colours within ΔE 2000 of 3 SHALL count as one value, drafted as the most-used exact value. Ties SHALL go to the earlier page. Each drafted token's source SHALL record its coverage and its scope: `site-wide` at 80% of pages or more, `section` at 40% or more, otherwise `page-local`.

#### Scenario: Dark home page
- **WHEN** the home page's background is `#0b0b0f` and the other three pages' backgrounds are `#ffffff`
- **THEN** `--bg` is `#ffffff` with coverage 3 of 4, `conflicts` lists `#0b0b0f` with coverage 1 of 4, and a note says the home page differs

#### Scenario: Even split
- **WHEN** two pages are measured and their accents differ
- **THEN** the home page's accent is drafted and the other is listed in `conflicts`

### Requirement: Page Discovery

When `extraUrls` is not given and `discover` is not `false`, the extraction SHALL add up to three same-site pages linked from the home page's header or footer navigation, preferring pricing, product or features, about, and docs or blog pages in that order. It SHALL skip log-in, sign-up, legal and careers pages and pages `robots.txt` disallows, and SHALL list the pages it added in the result.

#### Scenario: Pages found
- **WHEN** the nav links to `/pricing`, `/login`, `/about` and `/privacy`
- **THEN** `/pricing` and `/about` are measured and `/login` and `/privacy` are not

### Requirement: Consistency Summary

The result SHALL include, for colours, radii, fonts and spacing, the share of measured values that fall on drafted tokens, and the page-local outliers with their page and crop.

#### Scenario: One-off radius
- **WHEN** one page's cards use a 20 px radius and every other card uses 12 px
- **THEN** the consistency summary lists the 20 px radius as page-local, with its page and crop

### Requirement: Nearest Systems And Distinctive Features

An extraction result whose draft yields at least 8 style-vector features SHALL include `nearest`: the three closest bundled design systems, each with its distance, the number of features compared and the axes where it differs most, in plain words. It SHALL also include the three features furthest from the middle of the bundled set. With fewer features, `nearest` SHALL be omitted, and the result SHALL say why.

#### Scenario: Thin draft
- **WHEN** a screenshot-only draft has 5 features
- **THEN** the result has no `nearest`, and a note says too little was measured to compare

### Requirement: Motion Tokens From Observed Animations

Before disabling animations for measuring, the extraction SHALL record the animations that actually run on the first page during load, hover and focus of the primary control and the first card, and scrolling. It SHALL draft `--motion-fast` from hover and focus durations, `--motion-base` from other observed state changes and `--ease-standard` from the most common observed easing. It SHALL use declared transitions only when no animation was observed, and the token's source SHALL say which was used.

#### Scenario: Blanket transition, nothing moves
- **WHEN** every element declares `transition: all 150ms` but only the primary button animates on hover, over 200ms with `ease-out`
- **THEN** `--motion-fast` is `200ms`, `--ease-standard` is `ease-out`, and the source says observed

#### Scenario: Script-driven motion
- **WHEN** cards are animated by a JavaScript library with no CSS transitions declared
- **THEN** their observed duration and easing are used

### Requirement: All CSS Colour Formats Measured

The extraction SHALL read colours in every format Chrome reports from `getComputedStyle`, including `oklch()`, `oklab()`, `lab()`, `lch()`, `color(srgb …)` and `color(display-p3 …)`. It SHALL draft each as sRGB hex, clipped to the sRGB gamut, and SHALL record the original value in the token's source whenever it was outside sRGB.

#### Scenario: Tailwind v4 site
- **WHEN** a page's background, text, card surface and primary button are all declared in `oklch()`
- **THEN** the draft has `--bg`, `--fg`, `--surface` and `--accent` as hex values matching the rendered colours within ΔE 1

#### Scenario: Wide-gamut accent
- **WHEN** the primary button is `color(display-p3 1 0.2 0.1)`
- **THEN** `--accent` is its sRGB clip and `sources['--accent']` records `color(display-p3 1 0.2 0.1)`

### Requirement: Unread Colours Reported

When a role element's colour can't be read, the extraction SHALL add a note naming the value, and SHALL NOT report the role as simply unmeasured without that note.

#### Scenario: Unknown colour function
- **WHEN** a future colour syntax can't be converted
- **THEN** the result's notes name the value and the element it came from

### Requirement: Accent Ranked By Evidence

The extraction SHALL choose `--accent` by ranking colours, not single buttons. A colour's score SHALL combine: the area and fold position of its largest filled control; the number of controls and links that use it; its OKLCH chroma; a vote when a declared custom property named for brand, primary or accent has that value; and a vote when it matches the logo's dominant non-neutral colour. A colour SHALL be eligible only when at least one filled control or one such declaration backs it.

#### Scenario: Dark sign-in button
- **WHEN** the largest button above the fold is a near-black "Sign in", and three green buttons and the declared `--brand` are `#3ecf8e`
- **THEN** `--accent` is `#3ecf8e`

#### Scenario: Near-black is not colourful
- **WHEN** a button is `#002533`
- **THEN** its chroma counts as near zero in the ranking

### Requirement: Accent Confidence And Candidates

The draft's source for `--accent` SHALL include a `choiceConfidence` between 0 and 1 (named so as not to clash with the existing `confidence` level of a source) and up to four `candidates`, each with its colour, score, chroma, control count, any declaring property name and a crop. The design-system skill SHALL ask the user to choose among the candidates when confidence is below 0.5.

#### Scenario: Close call
- **WHEN** the top two colours score within 10% of each other
- **THEN** `choiceConfidence` is below 0.5, and the agent shows both colours with their crops and asks which is the brand's

#### Scenario: Clear winner
- **WHEN** one colour backs every filled control and the declared `--primary`
- **THEN** `choiceConfidence` is above 0.8 and the agent does not ask

### Requirement: Canva Link Extraction

When `extract_open_design_design_system` is given a Canva design, template or short link as `url`, it SHALL NOT contact Canva. It SHALL return `status: "needs-canva-export"` with instructions to check the Canva connector through `list_open_design_integrations`, resolve a short link, check the design's export formats, export it as PPTX and as PNG for at most 4 pages, and call the tool again with those exports as `template` and `screenshot` sources.

#### Scenario: Design link
- **WHEN** the tool is called with `https://www.canva.com/design/DAF1234abcd/view`
- **THEN** it returns `needs-canva-export` with design id `DAF1234abcd` and the export steps, and fetches nothing

#### Scenario: Canva not connected
- **WHEN** the agent finds no Canva tools
- **THEN** the instructions offer Canva setup once and otherwise ask the person to export PPTX and PNG from Canva and attach them

### Requirement: Canva Export URLs as Sources

A `template` or `screenshot` source SHALL accept `fileUrl` only when its host, before and after redirects, is in the Canva export host allowlist in `integrations.json`. The server SHALL download it without credentials, within 20 MB and 30 seconds, on both the local server and the hosted gateway, and SHALL refuse any other host with a message naming it.

#### Scenario: Export link on the hosted gateway
- **WHEN** the hosted gateway receives a `template` source whose `fileUrl` is a Canva export download link
- **THEN** it downloads the PPTX and drafts from it

#### Scenario: Other host refused
- **WHEN** a source's `fileUrl` points at any other host
- **THEN** the call is refused and nothing is fetched

### Requirement: Canva Export Template Reading

For a PPTX exported from Canva, the template reader SHALL take fonts from the text runs on the slides, ranked by characters set, with the largest sizes as display and the most-used as body. A stock Office theme SHALL become candidates instead of roles. An image placed on most pages SHALL become a mark in the evidence bundle.

#### Scenario: Branded slides on a stock theme
- **WHEN** a Canva export has the default Office theme but every slide sets headings in "Playfair Display" and body in "Lato"
- **THEN** the draft has `--font-display` Playfair Display and `--font-body` Lato as `declared`, and the theme's colours are candidates, so the sampled slide colours fill the colour roles

### Requirement: Canva Brand Kit Guidance

When the person names a Canva Brand Kit, the instructions SHALL say that Canva's connector does not expose kit colours, fonts or logos. They SHALL ask once for a design or brand template made with the kit, and SHALL accept a brand guide or pasted values instead. The tool SHALL NOT sample the kit's thumbnail.

#### Scenario: Only a kit name
- **WHEN** the person says "use my Canva brand kit" and gives no design
- **THEN** the agent asks for one design or template made with it, explaining why

### Requirement: Canva Source Recorded

A draft built from Canva exports SHALL record `source: "canva"` with the design link, the export date and the exported page numbers, and the saved design system SHALL keep that record.

#### Scenario: Review shows the source
- **WHEN** the person opens the review page for a Canva-drafted system
- **THEN** it names the Canva design and the pages sampled

### Requirement: Measured Motion Fills the Vocabulary

When an extracted brand has `brandKit.motion` with an observed entrance, the extraction SHALL set `--motion-distance`, `--motion-slow` and `--motion-stagger` from that entrance's distance, duration and sibling delay, with each source marked `observed`. When the site showed no motion, the drafted tokens SHALL set `--motion-bounce: 0` and the result SHALL say that the site is still.

#### Scenario: Staggered card reveal
- **WHEN** the extraction observed cards rising 24 px over 600 ms with 80 ms between siblings
- **THEN** the brand SHALL have `--motion-distance: 24px`, `--motion-slow: 600ms` and `--motion-stagger: 80ms`, each with an `observed` source

#### Scenario: Still site
- **WHEN** no animations were observed on load, hover or scroll
- **THEN** the drafted tokens SHALL set `--motion-bounce: 0` and the result SHALL note that the site has no motion

### Requirement: Measurement In The Agent's Browser

When the hosted server refuses a `url` for `extract_open_design_design_system`, its refusal SHALL include a `browserMeasure` block. The block SHALL hold a versioned loader for the kit's page measurement script, the script inline (at most 60 KB), and the call to make with the result. The block SHALL say to use it only when the agent has a browser tool that can run JavaScript in a page. The script SHALL be one self-contained function that returns JSON stamped with its `scriptVersion`.

#### Scenario: Agent with Claude in Chrome on the hosted server
- **WHEN** the agent calls the hosted tool with `url: "https://example.com"` and has a browser tool
- **THEN** the refusal includes `browserMeasure`, and the agent opens the page, runs the script, and calls again with a `measured` source

#### Scenario: Agent without a browser tool
- **WHEN** the agent has no browser tool
- **THEN** the refusal's text tells it to pass `html` and `css` sources, or ask the user for a screenshot, and not to estimate values

### Requirement: Measured Source

`extract_open_design_design_system` SHALL accept up to 4 `{ kind: "measured", url, data, screenshot? }` sources, and SHALL refuse `data` whose `scriptVersion` it doesn't serve. Accepted data SHALL go through the same draft path as a local URL extraction, with confidence `measured`.

#### Scenario: Pseudo-states from stylesheets
- **WHEN** the button's hover colour comes from a same-origin `:hover` rule rather than a forced state
- **THEN** its source is marked `declared`

#### Scenario: Crops from the screenshot
- **WHEN** the source includes a viewport screenshot
- **THEN** role and component crops are cut from it using the element boxes in `data`

#### Scenario: Same draft as a local extraction
- **WHEN** a fixture page is measured by the local extraction, and separately by the bundled script under `page.evaluate`
- **THEN** the drafted tokens agree within ΔE 2000 of 2 for colours and 1 px for sizes

#### Scenario: Stale script
- **WHEN** a `measured` source carries a `scriptVersion` the server no longer serves
- **THEN** the call is refused with the current loader, and nothing is drafted

### Requirement: Unmeasured Tokens Are Not Estimated

Instructions for writing a design system from an extraction, on every route (local, hosted, sources, or a page the agent read itself), SHALL tell the agent to leave a token nobody measured to the token contract's fallback, and SHALL allow only values that were measured, derived from measured values, or stated by the user or a source. DESIGN.md SHALL include a "Not measured" line naming each fallback token and its default.

#### Scenario: Status colours absent from the site
- **WHEN** the draft lists `--success`, `--warning` and `--danger` as unmeasured
- **THEN** tokens.css leaves them out, and DESIGN.md names them under "Not measured" with the defaults they take

### Requirement: Invented Values Flagged In The Review

When a design system is saved with an extraction's evidence, the review's check SHALL report an info finding `brand-unmeasured` for each token the draft listed as unmeasured that tokens.css sets to a literal value. A value using `var()`, `color-mix()` or `calc()`, or one taken from a stated source, SHALL NOT raise it.

#### Scenario: Guessed radius
- **WHEN** the draft lists `--radius-lg` as unmeasured and tokens.css sets `--radius-lg: 24px`
- **THEN** the check reports `brand-unmeasured` naming `--radius-lg` and suggesting removing it or confirming it

#### Scenario: Derived hover
- **WHEN** `--accent-hover` is unmeasured and set to `color-mix(in oklch, var(--accent), black 12%)`
- **THEN** no finding is raised

### Requirement: Hosted Results Give Links

On the hosted server, the results of `create_open_design_design_system` and `export_open_design_design_system` SHALL carry no server file paths in their user-facing fields. They SHALL give the brand page as a viewer link and the Claude Design export as a download link, and the review as a viewer link once its files are written, with a `next` line telling the agent to share links and never paths.

#### Scenario: Saved on the hosted server
- **WHEN** a design system is saved in a hosted project
- **THEN** the result has no path starting with the server's data folder, and its `next` line says to show the review once both files are written, which gives the user a viewer link (a link minted at save time would copy the folder before tokens.css exists)
