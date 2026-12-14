# design-surfaces Specification

## Purpose
An extension-owned "what can I make" layer over the catalog: a surface catalog mapping kinds of things (wireframe, poster, diagram…) to curated non-stub entries, guarded at build time; a surface filter and stub flag on skill listing; and New design entry points (Gallery tiles and the open-design-new command) on every host.

## Requirements

### Requirement: Surface Catalog
The extension SHALL ship an extension-owned surface catalog (`packages/content/local/surfaces.json`) in which each surface has an `id`, `label`, `description`, `icon`, `status` (`ready` or `planned`), an ordered list of entry ids, an optional `prompt` naming a local prompt that owns the flow, and at most two clarifying `questions`. Only `ready` surfaces SHALL be shown or returned.

#### Scenario: Planned surface hidden
- **WHEN** the Diagram surface has `status: "planned"`
- **THEN** it SHALL NOT appear in the New design grid, the `/open-design-new` list or `surface: "list"` results

### Requirement: Surface Build Guard
The content sync check SHALL fail when a `ready` surface lists an entry id that doesn't exist, lists an entry that is a catalog stub, or names a prompt that doesn't exist, and SHALL name the surface and the offending id.

#### Scenario: Stub entry in a surface
- **WHEN** the Animation surface lists `remotion`, whose SKILL.md is a catalog stub
- **THEN** the check SHALL fail naming `animation` and `remotion`

### Requirement: Surface Filter on Skill Listing
`list_open_design_skills` SHALL accept an optional `surface`. With a surface id it SHALL return only that surface's entries, in catalog order, excluding stubs, plus the surface's `prompt` and `questions`. With `"list"` it SHALL return the ready surfaces (id, label, description, entry count) and the goals (id, label, description, surface ids). An unknown surface SHALL return an error listing the valid ids. It SHALL also accept an optional `goal`; with a goal id it SHALL return that goal's ready surfaces in order, the first marked `default: true`, and an unknown goal SHALL return an error listing the valid goal ids.

#### Scenario: Email surface
- **WHEN** the agent calls `list_open_design_skills` with `surface: "email"`
- **THEN** the result SHALL list the email entries in catalog order, and no entry SHALL be a stub

#### Scenario: List includes goals
- **WHEN** the agent calls `list_open_design_skills` with `surface: "list"`
- **THEN** the result SHALL include a `goals` array next to `surfaces`

#### Scenario: Goal lookup
- **WHEN** the agent calls `list_open_design_skills` with `goal: "get-hired"`
- **THEN** the result SHALL list `resume`, `document` and `social` in that order, with `resume` marked as the default

### Requirement: Stub Flag
Every `list_open_design_skills` result entry SHALL carry `stub: true` when it is a catalog stub (its body advertises an upstream skill and it ships no other file), and `stub` SHALL be absent otherwise.

#### Scenario: Free query hits a stub
- **WHEN** a free-text query matches `threejs`
- **THEN** the `threejs` entry SHALL be returned with `stub: true`

### Requirement: New Design Entry Points
VS Code SHALL show a "New design" grid of ready surfaces at the top of the Gallery; clicking a surface SHALL open chat with `/open-design-new <surface-id>`. Every host SHALL provide an `open-design-new` command or skill that, with an argument naming a surface, asks that surface's questions (when the brief doesn't answer them) and continues with its prompt or its first fitting entry. Without an argument, or with a request that names no surface, it SHALL list the goals (label and description) and ask what the design is for; after the user picks a goal it SHALL continue with that goal's default surface, asking which surface only when the goal leads to several and the request doesn't settle it.

#### Scenario: Click a surface in the Gallery
- **WHEN** the user clicks "Wireframe" in the New design grid
- **THEN** chat SHALL open with `/open-design-new wireframe` ready to send

#### Scenario: Claude Code without an argument
- **WHEN** the user runs `/open-design:open-design-new` (Claude Code plugin) with no argument
- **THEN** the agent SHALL list the goals and ask what the design is for

#### Scenario: Vague request
- **WHEN** the user asks for "something to help me get a UX job"
- **THEN** the agent SHALL take the `get-hired` goal and continue with the résumé surface without listing surfaces

#### Scenario: Named surface skips goals
- **WHEN** the request is "a poster for our seed swap"
- **THEN** the agent SHALL go straight to the poster surface without asking about goals

### Requirement: Shop and Card Surfaces
The surface catalog SHALL include a ready `shop` surface whose entries include `shop-pack`, and a ready `cards` surface whose entries include `card-set`, each with questions that ask what the user sells or makes, where they sell or print, and what material they already have.

#### Scenario: Cards surface
- **WHEN** the agent calls `list_open_design_skills` with `surface: "cards"`
- **THEN** the result SHALL list `card-set` and the surface's questions

### Requirement: Seller Goals
The goal catalog SHALL include `sell-online` leading to `shop`, `social`, `email` and `campaign`, and `make-cards` leading to `cards` and `social`, in that order.

#### Scenario: Make cards goal
- **WHEN** the agent calls `list_open_design_skills` with `goal: "make-cards"`
- **THEN** the result SHALL list `cards` then `social`, with `cards` marked as the default

### Requirement: Goal Catalog
The surface catalog (`packages/content/local/surfaces.json`) SHALL include a `goals` list. Each goal SHALL have an `id`, a plain-language `label`, a one-line `description`, an `icon`, and an ordered, non-empty list of surface ids it leads to. Only `ready` surfaces SHALL be returned for a goal.

#### Scenario: Goal leads to surfaces in order
- **WHEN** the catalog defines `promote-event` with surfaces `poster`, `social`, `campaign`
- **THEN** the goal SHALL resolve to those three surfaces in that order

### Requirement: Goal Build Guard
The content sync check SHALL fail when a goal names a surface that doesn't exist or isn't `ready`, has an empty surface list, or repeats another goal's id, and SHALL name the goal and the offending value.

#### Scenario: Goal names a planned surface
- **WHEN** a goal lists a surface whose `status` is `planned`
- **THEN** the check SHALL fail naming the goal and that surface
