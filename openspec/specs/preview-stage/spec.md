# preview-stage Specification

## Purpose

TBD - created by archiving change improve-preview-stage. Update Purpose after archive.

## Requirements

### Requirement: Fit Device to Window

When a device shell is mounted, every preview (browser, MCP App, VS Code) SHALL scale the shell to fit the stage by default, never above 100%, and SHALL offer a zoom menu with Fit, 50%, 75% and 100%. The iframe's own size SHALL stay the device's content size; only the wrapper SHALL be scaled. Hover boxes, selection guides, comment pins and the rectangles sent for comment crops SHALL account for the scale. The browser preview SHALL remember the choice in local storage and work without it.

#### Scenario: Short laptop window
- **WHEN** an iPhone screen is open in a browser window whose stage is 700 px tall
- **THEN** the whole phone frame SHALL be visible without scrolling, and the zoom menu SHALL show the fitted percentage

#### Scenario: Comment on a scaled design
- **WHEN** the user comments on a button while the shell is scaled to 75%
- **THEN** the pin SHALL sit on the button and the saved crop SHALL show the button

#### Scenario: Actual size
- **WHEN** the user picks 100% on a stage smaller than the device
- **THEN** the stage SHALL scroll to show the whole frame

### Requirement: No Page Scrollbar Inside Device Frames

When the preview mounts a device shell, the bridge SHALL add a preview-only style that hides the page's scrollbars while keeping it scrollable. The style SHALL NOT be saved into the design and SHALL NOT apply in the check or exports.

#### Scenario: Long screen
- **WHEN** an iPhone screen taller than the device is previewed
- **THEN** no scrollbar SHALL be drawn inside the frame and the page SHALL still scroll by wheel, touch and keyboard

### Requirement: Index Thumbnails

The browser preview's index SHALL show each entry as a card with a thumbnail taken from the first image of its latest saved check run, cropped to the card's aspect from the top. An entry without a check run SHALL show its kind's icon on a tinted tile. Showing the index SHALL NOT take new screenshots or run checks. Thumbnails SHALL have empty alt text, since the card's title names the design.

#### Scenario: Checked design
- **WHEN** an entry has two saved check runs
- **THEN** its card SHALL show the newest run's first image

#### Scenario: Never checked
- **WHEN** an entry has no saved check run
- **THEN** its card SHALL show the kind icon, and no browser SHALL be launched

### Requirement: Size Switcher for Pages Without a Device

For an entry that declares no device, the viewer SHALL offer sizes Full width, Desktop 1440, Tablet 768 and Phone 390, framing the page at that width with the device content height from `DEVICE_CONTENT_SIZES` (Desktop: the stage height), scaled to fit like a device shell. Tablet SHALL offer rotate. Full width SHALL render the page at the stage's width with no frame. For an entry that declares a device, the viewer SHALL show that device's name in place of the size list, with rotate for tablets.

#### Scenario: Check the phone layout
- **WHEN** the user picks Phone 390 on a landing page
- **THEN** the page SHALL render at 390 px wide inside a frame, the same width the check uses for phones

#### Scenario: Device screen
- **WHEN** an Android screen is open
- **THEN** the viewer SHALL show "Android" and no Desktop, Tablet or Phone choices
