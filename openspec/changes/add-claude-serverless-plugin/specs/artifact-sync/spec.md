## ADDED Requirements

### Requirement: Bundle Written and Read Without the Server

The sync bundle SHALL also be written by the serverless plugin's `pack.mjs` and read by its `unpack.mjs`, in the same `application/od-sync+json` format, size budget and integrity rules as `publish_feima_design_artifact` with `sync: true` and `restore_feima_design_artifact`.

#### Scenario: Packed by the serverless plugin, restored locally
- **WHEN** a page packed by `pack.mjs` is restored with `restore_feima_design_artifact`
- **THEN** every file SHALL restore with a matching hash
