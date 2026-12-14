## ADDED Requirements

### Requirement: Book Printer Profiles
Print-house profiles SHALL support `kind: "book"` with book formats, page rules (minimum, maximum, step), bleed, a spine formula per paper, and a colour note. The content guard SHALL fail on a book profile with no source or check date, an unknown or non-book format, or missing page rules. Exporting a book with `printHouse` SHALL apply the profile's page rules, bleed and spine, and SHALL warn when the profile's colour note asks for something the kit can't produce.

#### Scenario: Printer needs PDF/X
- **WHEN** a book is exported to a profile whose colour note requires PDF/X
- **THEN** the export SHALL succeed with a warning naming the requirement and linking the printer's guidance
