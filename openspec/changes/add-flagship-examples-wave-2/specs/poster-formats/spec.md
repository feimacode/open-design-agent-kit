## ADDED Requirements

### Requirement: Landscape Sheets, Cards And Brochures
The format list SHALL include A4 landscape (297×210 mm) and US Letter landscape (11×8.5 in), a 5×7 in card, and A4 and US Letter tri-fold brochures. The brochures SHALL fold like the menu tri-folds (two sides, three panels each, the inside flap narrower) and SHALL carry the same cover, flow and back panel roles, without the menu-only planning.

#### Scenario: Certificate on A4 landscape
- **WHEN** a design uses the A4 landscape format
- **THEN** it SHALL export as a 297×210 mm PDF with bleed

#### Scenario: Brochure panels
- **WHEN** a design uses the A4 tri-fold brochure format
- **THEN** the check SHALL test each panel's safe area and the export SHALL print both sides in folding order
