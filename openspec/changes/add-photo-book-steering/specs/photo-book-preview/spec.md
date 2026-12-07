## ADDED Requirements

### Requirement: Book Anchors on Comments
A comment made on a photo book SHALL store a book anchor of spread and page, and the slot and photo number when a photo or text slot was picked, alongside the CSS selector. Pins SHALL be placed from the book anchor after a re-render. A comment whose spread no longer exists SHALL be listed as detached.

#### Scenario: Pin survives an added spread
- **WHEN** a comment is on photo 7 in spread 4 and a spread is inserted before it
- **THEN** the pin SHALL sit on photo 7 in its new spread

### Requirement: Book Verbs in the Comment Panel
On a photo book, the comment panel SHALL offer Swap photo, Change layout, Move to…, Re-crop, Quieter chapter and Busier chapter, and SHALL NOT offer the HTML or motion steering verbs. Swap photo SHALL offer the set's photos, unused first; Change layout SHALL offer layouts that fit the spread's photo count within one; Move to… SHALL list chapters; Re-crop SHALL take a click on the photo as the focal point. The choice SHALL be stored on the comment.

#### Scenario: Swap from the picker
- **WHEN** the person picks Swap photo on spread 3 and chooses photo 22
- **THEN** the comment SHALL store the verb swap, the anchor and photo 22, and the instruction for the agent SHALL be one swap edit

#### Scenario: HTML designs unchanged
- **WHEN** the person comments on a landing page
- **THEN** the panel SHALL show the HTML steering verbs as before
