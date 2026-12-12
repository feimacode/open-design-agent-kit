## ADDED Requirements

### Requirement: ChatGPT File Arguments

`import_feima_design_file` SHALL accept `file` and `cleanPlate` as ChatGPT file objects declaring `download_url`, `file_id`, `mime_type` and `file_name`, with `download_url` and `file_id` required, and SHALL list both in `_meta["openai/fileParams"]` on the local server and the hosted gateway. The server SHALL download the file over HTTPS only, refuse files over 20 MiB, detect the type from the bytes, save it under the import's `source/` folder, and import it as if given by `path`.

#### Scenario: Image generated in ChatGPT
- **WHEN** the person asks ChatGPT to refine an image it generated earlier in the chat
- **THEN** ChatGPT passes the image as `file`, the server saves it to the workspace, and the picture route starts

#### Scenario: Oversized file
- **WHEN** the downloaded file is larger than 20 MiB
- **THEN** nothing is saved and the reply gives the limit

### Requirement: Upload Link

`request_feima_design_upload` SHALL return a single-use link, valid for 15 minutes, to a drop page that accepts only the import formats (PNG, JPEG, WebP, PDF, PPTX, SVG) and saves the file under the designs folder. A used or expired link SHALL be refused. The page SHALL show the saved path, and `list_feima_design_uploads` SHALL list recent uploads.

#### Scenario: Claude chat without a folder
- **WHEN** the person pastes a poster image in a Claude chat with only the hosted connector
- **THEN** the agent offers the upload link, the person drops the file, and the agent imports the saved path

#### Scenario: Link reused
- **WHEN** a second file is sent to a link that was already used
- **THEN** the page refuses it and nothing is saved

### Requirement: Host-Aware Intake Guidance

The skills SHALL NOT ask the agent to base64-encode an image it can only see. When an import call has no readable `path`, `data` or `file`, the reply SHALL name the way in for the host: the file argument in ChatGPT, a folder path where a folder is open, otherwise the upload link.

#### Scenario: No bytes available
- **WHEN** the agent calls the import with only a description of a pasted image
- **THEN** the reply explains how to bring the file in on this host and imports nothing
