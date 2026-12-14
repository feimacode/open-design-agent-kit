## ADDED Requirements

### Requirement: Templates With Slots

The kit SHALL turn a registered design into a template whose editable parts are named slots with a type and limits, and whose other parts are locked. Slots SHALL be proposed by the agent and confirmed by the person before the template is saved.

#### Scenario: Event poster template
- **WHEN** the person asks to make their gig poster a template
- **THEN** the agent proposes slots for band name, date, venue and photo, and after confirmation the logo, layout and colours are locked

### Requirement: Filling A Template

The kit SHALL make a new design from a template and values for its slots, from the conversation, a spreadsheet row or a recurring job. The new design SHALL record the template and the template version it came from.

#### Scenario: Fill from a spreadsheet
- **WHEN** the agent fills the gig poster template from a five-row spreadsheet
- **THEN** five designs are made, each recording the template id and version

### Requirement: Locks Enforced By The Check

For a design made from a template, the check SHALL report an error for any change outside the slots, naming the element, and SHALL check each slot's value against its limits. Detaching the design from its template SHALL be the explicit way to change locked parts.

#### Scenario: Logo moved
- **WHEN** an edit moves the logo on a design made from a template
- **THEN** the check reports a lock error naming the logo

#### Scenario: Headline too long
- **WHEN** a headline slot limited to 40 characters gets 70
- **THEN** the check reports the slot value as too long

### Requirement: Template Updates

When a template changes, the kit SHALL report which designs were made from an older version and SHALL be able to refill them with their own slot values.

#### Scenario: New logo
- **WHEN** the template's logo is replaced
- **THEN** `find_feima_design_designs` lists the designs on the older version and the agent can refill them
