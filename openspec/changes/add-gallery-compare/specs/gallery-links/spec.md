## ADDED Requirements

### Requirement: Compare Link for a Shortlist
While the gallery is live, `recommend_feima_design_design_systems` SHALL return `compareUrl` (`<gallery url>design-systems/compare/#ids=<id>,…`) from its top-ranked bundled systems, and `show_feima_design_design_systems` called with `ids` SHALL return `compareUrl` from the bundled systems among those ids, at most four in both. Neither SHALL return it with fewer than two bundled systems or while the gallery is not live.

#### Scenario: Recommendation with custom system
- **WHEN** the gallery is live and the recommendation ranks `duolingo`, `user:acme`, `kami` and `notion`
- **THEN** `compareUrl` SHALL end in `design-systems/compare/#ids=duolingo,kami,notion`

#### Scenario: Only one bundled system
- **WHEN** `show_feima_design_design_systems` is called with `ids: ["kami", "user:acme"]`
- **THEN** the result SHALL have no `compareUrl`

### Requirement: Agent Gives the Compare Link
The overview skill SHALL tell the agent, when the person wants to compare design systems, to give `compareUrl` or open it in a browser it controls, and never to write its own comparison page from the systems' token files.

#### Scenario: Person asks to compare
- **WHEN** a user in Codex asks "compare Duolingo and Kami for my language app" while the gallery is live
- **THEN** the agent SHALL reply with the `compareUrl` for `duolingo,kami` and SHALL NOT write an HTML file comparing them
