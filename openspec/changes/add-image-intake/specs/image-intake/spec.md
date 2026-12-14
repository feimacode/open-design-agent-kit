## ADDED Requirements

### Requirement: ChatGPT File Arguments

`import_feima_design_file` SHALL accept `file` and `plateFile` (the clean plate) as ChatGPT file objects (`download_url`, `file_id`, `mime_type`, `file_name`; the first two required), listed in `_meta["openai/fileParams"]` on the local server and the gateway. The server SHALL download over HTTPS only, refuse files over 20 MiB, save the file under `<outputDir>/imports/uploads/`, and import it as if given by `path`.

#### Scenario: Image generated in ChatGPT
- **WHEN** the person asks ChatGPT to refine an image it generated earlier in the chat
- **THEN** ChatGPT passes the image as `file`, the server saves it to the workspace, and the picture route starts

#### Scenario: Oversized file
- **WHEN** the downloaded file is larger than 20 MiB
- **THEN** nothing is saved and the reply gives the limit

### Requirement: Upload Link

On the hosted server, `request_feima_design_upload` SHALL return a signed link, valid for 30 minutes, to the gateway's upload page, which accepts pictures only and saves them under `.photo-uploads/design-<name>/`. An expired or tampered link SHALL be refused. `list_feima_design_uploads` SHALL list recent uploads, newest first, with their workspace paths.

#### Scenario: Claude chat without a folder
- **WHEN** the person pastes a poster image in a Claude chat with only the hosted connector
- **THEN** the agent offers the upload link, the person drops the file, and the agent imports the saved path

#### Scenario: Link expired
- **WHEN** a file is sent to a link older than 30 minutes
- **THEN** the page refuses it and nothing is saved

### Requirement: Local Upload Folder

Where the person can save files themselves, `request_feima_design_upload` SHALL create and return the upload folder (`<outputDir>/imports/uploads/`) instead of a link.

#### Scenario: Claude Desktop with a folder
- **WHEN** the person pastes a picture in a chat with a folder open
- **THEN** the reply names the folder to save it into, and the agent imports the saved path after `list_feima_design_uploads`

### Requirement: Host-Aware Intake Guidance

The skills SHALL NOT ask the agent to base64-encode an image it can only see. When an import call has no readable `path`, `data` or `file`, the reply SHALL name the way in for the host: the file argument in ChatGPT, a folder path where a folder is open, otherwise the upload link.

#### Scenario: No bytes available
- **WHEN** the agent calls the import with only a description of a pasted image
- **THEN** the reply explains how to bring the file in on this host and imports nothing
