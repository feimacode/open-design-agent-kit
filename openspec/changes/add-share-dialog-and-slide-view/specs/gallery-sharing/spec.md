## ADDED Requirements

### Requirement: Share On Every Design
Every design page, creator page, collection page and slide view SHALL have a Share button, and every design's card SHALL have one that opens the same dialog without leaving the page. The dialog SHALL offer the link to copy, a QR code of it, and email, X, Instagram, Xiaohongshu, WeChat, Reddit, LinkedIn and YouTube, in that order.

#### Scenario: Sharing from the grid
- **WHEN** a visitor presses Share on a card
- **THEN** the dialog SHALL open over the grid for that design

#### Scenario: No script, or the design can't be read
- **WHEN** the card's Share can't open the dialog
- **THEN** it SHALL lead to the design's page

### Requirement: Content For Each App
Choosing an app SHALL show the pictures and the words for it before anything is posted, and the words SHALL be editable. The pictures SHALL have the app's own size, show every page up to its limit, and never crop a design. The first picture SHALL carry the title, the creator's name and, except for Xiaohongshu, the address or a QR code. An app that takes a link SHALL open with it filled in. For the others the pictures SHALL be handed to the phone's own share list where there is one, or saved.

#### Scenario: Seven cards on Instagram
- **WHEN** a creator chooses Instagram for a design of seven cards
- **THEN** seven pictures of 1080×1350 SHALL be offered, the first with the design's title, their name and the address

#### Scenario: Xiaohongshu
- **WHEN** someone chooses Xiaohongshu
- **THEN** neither the pictures nor the words SHALL contain a web address or a QR code

#### Scenario: Hidden photo
- **WHEN** the creator hides their photo
- **THEN** no share picture SHALL contain it

#### Scenario: Nothing leaves the browser
- **WHEN** a visitor makes pictures or edits the words
- **THEN** neither SHALL be sent to any server until they post them

### Requirement: Slide View
Each design, creator with a listed design and collection SHALL have a page at `view/` that shows the work with only its title, its creator and the controls. A design made of cards, sides or slides SHALL show them one at a time, and a creator's or a collection's view SHALL show one design per slide with a link to it. `#<n>` SHALL open slide n, and the address SHALL follow the slide on show. Other designs SHALL be shown live. Swiping, the arrow keys, buttons and full screen SHALL work.

#### Scenario: A link to the second slide
- **WHEN** someone opens `community/<slug>/view/#2`
- **THEN** the second slide SHALL show, and Share there SHALL give a link to that slide

#### Scenario: Search engines
- **WHEN** a search engine reads a slide view
- **THEN** it SHALL be told not to list it, and which page to list instead

### Requirement: Slides Of Decks
The build SHALL picture every slide of a deck, up to 40.

#### Scenario: Twelve slides
- **WHEN** a deck has twelve slides
- **THEN** its slide view SHALL have twelve, and its card SHALL say how many
