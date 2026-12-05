## ADDED Requirements

### Requirement: Photo Book Formats
The format catalog SHALL include photo book formats marked `book: true` (square 20 cm, square 30 cm, square 8 in, square 12 in, landscape 11×8.5 in, portrait A4, portrait 8.5×11 in), each with trim, bleed, safe inset, gutter, and page-count defaults of 20 to 100 pages in steps of 2.

#### Scenario: Book format read back
- **WHEN** the format `photobook-square-20` is read
- **THEN** it SHALL give a 200×200 mm trim, a bleed, a safe inset, a gutter, and page-count defaults
