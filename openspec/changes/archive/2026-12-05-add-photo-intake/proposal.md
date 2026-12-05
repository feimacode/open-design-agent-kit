## Why

Iven asked (3 December 2026) for photo album design: printed photo books made from a person's own photos. The assessment found that the kit has print sizes, bleed and print PDFs, but no way to take in a set of personal photos. Photo albums are a mixed job, half AI and half template. The AI should do the choosing (which photos, in what order, with what words). A fixed set of layouts should do the placing. This change covers the first step that both sides need: getting the photos in.

People keep their photos in many places: a folder on their computer, Google Photos, Google Drive, Dropbox, OneDrive, iCloud or photos attached in the chat. The kit should not tie itself to any one of these. It should ask the user where the photos are, let the host's own tools bring them in (connectors, file access, uploads), and accept whatever arrives. Iven's direction: photos must also come from the cloud through connectors, not only from a local folder.

Three things make this harder than the portfolio's image import:

- **Volume.** An album uses 40 to 300 photos. The agent can't pass that many full-size photos as base64. That costs too many tokens, and a model can't write back megabytes of binary. The bytes have to reach the kit by path or by link.
- **Previews instead of originals.** Connectors often return a thumbnail or a web-size copy. A 512 px preview prints at about 40 mm wide at 300 dpi. The kit has to know each photo's real pixel size and ask for the original when it is too small for its place.
- **The agent can't look at 200 photos one by one.** To choose photos, it needs contact sheets (numbered thumbnails in a grid) plus facts per photo: date, orientation, size, and likely duplicates or blurry shots.

## What Changes

- **New tool `import_feima_design_photos`.** It adds photos to a named photo set in the project. Each photo can come from:
  - `{ kind: "file", path }`: a workspace file. On local servers, `{ kind: "folder", path }` brings in every image in a folder, up to the set limit.
  - `{ kind: "url", url }`: a download link that works without the user's sign-in, such as a Dropbox temporary link, a shared link, or a link the host gives to a tool.
  - `{ kind: "data", data, name }`: base64, for a few small photos only. The import result says to use a file or link for anything over 4 MB.
  - `{ kind: "upload" }`: on hosted servers, a short-lived upload page on the gateway where the user drags in photos or a whole folder. The tool returns the link and the agent asks the user to open it.

  Each photo keeps its source, and its own sizes are read from its bytes.
- **Facts per photo.** Before anything is stripped, the import reads the capture date, camera orientation and size from the photo's metadata. It also finds near-duplicates with a perceptual hash, and scores sharpness and exposure. Location data is read only to group photos by place, which the user can turn off. It is never written into any output. Every copy the kit makes has its camera and location data stripped, as the portfolio import already does.
- **Contact sheets.** `get_feima_design_photo_set` returns the set as a list of facts per photo, plus contact sheet images: 24 numbered thumbnails per sheet, grouped by day. The agent can see the photos and refer to each one by number.
- **Ask where the photos are.** The photo book recipe (see add-photo-book-layout) opens by asking where the photos are. It lists the sources this host can reach, using `list_feima_design_integrations` and the host's connectors. It then says how each source gets in:
  - **Local folder:** the agent passes the path.
  - **Connector with download links** (Dropbox, OneDrive, Google Drive): the agent passes each link.
  - **Google Photos:** since 2025, apps can only reach photos the user picks in Google's picker, so the agent asks the user to pick the album's photos there.
  - **iCloud and any source with no connector:** the user exports the photos to a folder, or uses the upload page.
- **Resolution check per photo.** Each photo records its pixel size. The layout step (add-photo-book-layout) checks the size each photo is printed at. When a photo came from a preview link, the import result says so and names a way to get the original.
- **Limits.** At most 500 photos per set, 40 MB per photo. JPEG, PNG, WebP and HEIC are accepted, and HEIC is converted to JPEG on import. Hosted sets expire with the project.

Not in this change: the kit signing in to photo services itself, video clips, face recognition or naming people, and editing photos (colour fixes, retouching).

## Capabilities

### New Capabilities
- `photo-intake`: photo sets brought in from any source, with facts per photo and contact sheets.

## Impact

- `packages/core/src/photos/` (new): photo set store, metadata reading before stripping (reusing `portfolio/images.ts` for sniffing, sizes and stripping), perceptual hash, sharpness, HEIC conversion, contact sheets (browser render, as for the portfolio's WebP copies).
- MCP server: `import_feima_design_photos` and `get_feima_design_photo_set` tools in `session.ts` and `tools.ts`, plus the VS Code tool schemas and CLI `photos import` / `photos show`.
- MCP gateway: an upload page with a short-lived signed link per project and limits on size and count. Link fetches go through the gateway's existing egress rules, with size and type limits.
- Docs: a "Photos for albums" guide with one section per source.
