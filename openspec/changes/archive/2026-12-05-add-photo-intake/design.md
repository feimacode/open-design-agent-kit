## Context

`import_feima_design_work` (the portfolio's work import) already takes `file`, `data`, `url` and Figma sources, strips metadata and makes WebP copies. It is built for at most 20 screens per call and treats `url` as a live web page to capture, not as an image to download. Photo albums need hundreds of photos, keep the capture date, and download image links. So this change adds a sibling tool that reuses the image helpers, instead of stretching the work import.

## Decisions

**1. The host brings the photos in, and the kit takes paths or links.** The kit never signs in to Google, Dropbox or Microsoft. The recipe asks where the photos are, and the host's tools fetch them (a connector, file access, or the user exporting a folder). The kit only needs bytes it can reach: a workspace path, a link it can download without the user's cookies, or an upload. This keeps the kit the same in Claude Desktop, Claude Code, claude.ai, ChatGPT and VS Code, and follows Iven's direction that the harness arranges access.

**2. Never route full-size photos through the model.** `data` is capped at 4 MB per photo and 10 photos per call. The tool description says to prefer `file`, `folder`, `url` or `upload`. A model-written base64 string of a 6 MB JPEG is both slow and unreliable.

**3. The upload page is the hosted fallback.** On the gateway, `{ kind: "upload" }` returns a link valid for 30 minutes, tied to one project and photo set. The page takes files or a dropped folder, shows progress, and tells the user to go back to the chat when it's done. Later imports into the same set add to it. This is the same short-lived link idea that was parked for local-first hosted mode, used here for one job. Local servers don't offer it. They read the folder.

**4. Facts are read before stripping.** Capture date (EXIF DateTimeOriginal, else file date), orientation (applied so pixels are upright), pixel size, camera, and optional location are read first. The stored original keeps its pixels but loses all metadata. Location is used only for "group by place" when the user allows it, and it is kept in the set's own JSON, never in a design or an export.

**5. Duplicates and quality are hints, not deletions.** A 64-bit difference hash marks near-duplicates as a group. A Laplacian variance score marks likely blur, and the histogram marks too dark or blown-out shots. The agent sees these on the contact sheet and in the list. It may leave photos out, but nothing is deleted.

**6. Contact sheets are for the agent, numbered.** Each sheet is a 6×4 grid of 256 px thumbnails, labelled with the photo number and the date, with a mark on duplicates and blurry shots. Sheets group by day so a trip reads in order. 300 photos makes about 13 sheets, which the agent can view in two or three calls.

## Risks / Trade-offs

- [Connector links need the user's sign-in] → the import fails for that photo with "this link needs sign-in". The recipe then asks the host to download it to a folder, or asks the user to use the upload page or export.
- [Google Photos Picker only] → the user picks the photos, which suits an album. Picker links expire, so the import downloads straight away.
- [Gateway disk and bandwidth] → per-set caps (500 photos, 40 MB each), sets deleted with the project, and the upload page on signed links only.
- [HEIC conversion needs a decoder] → use sharp's HEIF support where it is built. If it isn't, fail with "export as JPEG" instead of shipping a heavy decoder.

## Implementation notes (December 2026)

- **HEIC.** sharp is not a dependency of the kit, and adding it (native builds per platform) for one input type wasn't worth it. HEIC photos are refused with a message to export them as JPEG ("Most Compatible" in Photos). Task 1.3 stays open.
- **Orientation.** The browser decodes each photo with `createImageBitmap({ imageOrientation: 'from-image' })`; a photo the camera turned is re-encoded upright as JPEG, so every later step sees upright pixels.
- **Duplicates and quality.** A 64-bit difference hash per photo; photos within 6 bits share a duplicate group. Sharpness is the variance of a Laplacian on a 256 px grey copy (under 40 is `blurry`); exposure flags come from the share of clipped pixels and mean brightness.
- **Folders** are read two levels down, skipping hidden entries.
- **Hosted links.** The gateway downloads `url` photos (public addresses only, checked again on every redirect, images only, 40 MB). This widens the earlier rule that the hosted server fetches nothing but Canva export links; it is limited to image downloads, and a sign-in page is refused.
- **Upload page.** `GET /upload/<files ref>/<set>?exp&sig` and one `POST /upload/<files ref>/<set>/<name>` per photo, HMAC-signed like download links (a separate `upload` prefix in the signed text), 30 minutes, no project handle in the link. Files and folders can be chosen or dropped. Files wait in `.photo-uploads/<set>/` until an `upload` import takes them in.
