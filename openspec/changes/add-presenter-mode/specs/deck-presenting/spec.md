## ADDED Requirements

### Requirement: Present Any Deck

Every `deck` design SHALL have a Present action in the browser preview, the MCP App's fullscreen view and VS Code that shows one slide at a time, full screen, with keyboard, click and touch navigation, whatever template the deck uses.

#### Scenario: Plain kit deck
- **WHEN** the person presses Present on a deck with no runtime of its own
- **THEN** the first slide fills the screen and the right arrow moves to the next slide

### Requirement: Presenter View

Present mode SHALL offer a presenter view with the current slide, the next slide, the slide's notes, elapsed time, an estimate per slide and in total, and a clock. Notes SHALL never appear on the audience's screen.

#### Scenario: Notes stay private
- **WHEN** a slide has an `aside.notes` element and the presenter view is open
- **THEN** the notes show in the presenter view and not in the audience window

### Requirement: Phone Remote

The presenter SHALL be able to control the deck from a phone by scanning a QR code, through a short-lived room that holds only slide position, timer and reactions, and never the deck's files.

#### Scenario: Remote on mobile data
- **WHEN** the presenter scans the QR code with a phone on a different network
- **THEN** next and back on the phone move the slides on the laptop

### Requirement: Rehearsal Timings

A rehearse mode SHALL record time per slide into the deck's manifest, and later estimates SHALL use the recorded times.

#### Scenario: Long slide reported
- **WHEN** a rehearsal spends 4 minutes on slide 6 of a 10-minute deck
- **THEN** `get_feima_design_artifact` reports slide 6 as running long
