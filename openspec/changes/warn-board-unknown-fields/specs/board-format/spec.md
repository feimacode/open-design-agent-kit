## ADDED Requirements

### Requirement: Notes For Unknown Fields

When an op sets a field the element's type doesn't use, the reply SHALL include a note naming the field and, when there is a likely match, the field the agent probably meant. The field SHALL still be kept as written.

#### Scenario: Guessed colour field
- **WHEN** the agent adds a note with `fill: "pink"`
- **THEN** the note is added and the reply says that notes take `color`, not `fill`

#### Scenario: Guessed section field
- **WHEN** the agent adds a note with `parent: "$s1"`
- **THEN** the reply says to use `section` to place an element in a section

### Requirement: Arrows Clear Of Section Titles

Arrows SHALL NOT be routed through the title band of a section that is not itself one of their ends, and arrow labels SHALL NOT sit on a section border.

#### Scenario: Arrow between two sections
- **WHEN** the agent connects a note in one section to a note in the section beside it
- **THEN** the arrow runs between the sections below their titles, with its label in open space
