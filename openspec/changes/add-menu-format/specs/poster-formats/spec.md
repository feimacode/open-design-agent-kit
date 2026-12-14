## ADDED Requirements

### Requirement: Menu Formats
The format catalog SHALL include menu formats: A4 and US Letter single page, A3 and tabloid, DL and 4×9 in, A4 and Letter tri-fold, A3 and tabloid bi-fold, and A6 and 4×6 in table tents. Folded formats SHALL carry `panels`: each panel's width, the fold positions, and the order a reader sees the panels in, with the source of the panel sizes.

#### Scenario: Tri-fold panels read back
- **WHEN** the format `menu-a4-trifold` is read
- **THEN** it SHALL give an A4 landscape trim, a bleed, two fold positions per side, six panels with the inside flap narrower than the others, and the panel reading order
