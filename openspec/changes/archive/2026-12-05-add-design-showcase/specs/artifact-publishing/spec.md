## ADDED Requirements

### Requirement: Showcase Viewer Folders

The hosted viewer SHALL serve a showcase as one view: the showcase page and the copied files of every design in it, under one view id, read-only, with the viewer's existing headers.

#### Scenario: Linked designs load
- **WHEN** a viewer opens a showcase link with three designs
- **THEN** all three frames load from the same view id and no request reaches the project's other files
