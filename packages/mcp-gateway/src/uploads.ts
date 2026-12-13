// The photo upload page (openspec add-photo-intake): a signed, short-lived
// page where the user drops photos for a set, so full-size photos reach the
// hosted server without passing through the chat. The page names the project
// by its files ref (like download links), never by its handle. Files land in
// <project files>/.photo-uploads/<set>/, which the next
// import_feima_design_photos call with { kind: "upload" } takes in.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { createWriteStream, promises as fs } from 'node:fs';
import type { IncomingMessage } from 'node:http';
import * as path from 'node:path';
import { FILES_REF } from './links';

/** Minutes an upload page link stays valid. */
export const UPLOAD_LINK_MINUTES = 30;
export const MAX_UPLOAD_BYTES = 40 * 1024 * 1024;
export const MAX_UPLOAD_FILES = 500;
export const UPLOAD_DIR = '.photo-uploads';
const SET_SLUG = /^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/;
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif']);

export function signUpload(secret: string, ref: string, set: string, expires: number): string {
  return createHmac('sha256', secret).update(`upload\n${ref}\n${set}\n${expires}`).digest('base64url');
}

/** `<base>/upload/<ref>/<set>?exp=<unix s>&sig=<hmac>` */
export function uploadUrl(baseUrl: string, secret: string, ref: string, set: string, expires: number): string {
  return `${baseUrl.replace(/\/+$/, '')}/upload/${ref}/${set}?exp=${expires}&sig=${signUpload(secret, ref, set, expires)}`;
}

export type UploadCheck = { ok: true; ref: string; set: string; name?: string } | { ok: false; status: number; message: string };

/** Checks an /upload/ request's path, signature and expiry. The optional last segment is the file name of a POST. */
export function verifyUpload(secret: string, pathname: string, search: URLSearchParams, nowSeconds = Math.floor(Date.now() / 1000)): UploadCheck {
  const match = /^\/upload\/([^/]+)\/([^/]+)(?:\/([^/]+))?$/.exec(pathname);
  if (!match) return { ok: false, status: 404, message: 'Not found' };
  const [, ref, set, rawName] = match;
  if (!FILES_REF.test(ref) || !SET_SLUG.test(set)) return { ok: false, status: 400, message: 'Bad path' };
  let name: string | undefined;
  if (rawName !== undefined) {
    try {
      name = safeUploadName(decodeURIComponent(rawName));
    } catch {
      return { ok: false, status: 400, message: 'Bad file name' };
    }
    if (!name) return { ok: false, status: 400, message: 'Bad file name' };
  }
  const expires = Number(search.get('exp'));
  if (!Number.isFinite(expires)) return { ok: false, status: 403, message: 'Missing expiry' };
  const expected = Buffer.from(signUpload(secret, ref, set, expires));
  const given = Buffer.from(search.get('sig') ?? '');
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return { ok: false, status: 403, message: 'Bad signature' };
  if (expires < nowSeconds) return { ok: false, status: 410, message: 'This upload page has expired. Ask Claude for a new one.' };
  return { ok: true, ref, set, ...(name ? { name } : {}) };
}

/** A file name safe to store: no folders, no leading dot, ordinary characters, an image extension kept. */
export function safeUploadName(name: string): string | undefined {
  const base = name.split(/[\\/]/).pop() ?? '';
  const cleaned = base
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}._ -]+/gu, '_')
    .replace(/^[.\s]+/, '')
    .trim()
    .slice(-120);
  if (!cleaned || cleaned.endsWith('.part')) return undefined;
  return cleaned;
}

/** Stores one uploaded photo's body under the set's staging folder. */
export async function storeUpload(
  req: IncomingMessage,
  filesRoot: string,
  set: string,
  name: string,
  limits: { maxBytes?: number; maxFiles?: number; projectBytesLeft?: number } = {},
): Promise<{ ok: true; name: string; bytes: number } | { ok: false; status: number; message: string }> {
  const type = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
  if (type && type !== 'application/octet-stream' && !IMAGE_TYPES.has(type)) return { ok: false, status: 415, message: 'Only photos (JPEG, PNG, WebP, GIF) can be uploaded here.' };
  const maxBytes = Math.min(limits.maxBytes ?? MAX_UPLOAD_BYTES, limits.projectBytesLeft ?? Infinity);
  const declared = Number(req.headers['content-length']);
  if (Number.isFinite(declared) && declared > maxBytes) return { ok: false, status: 413, message: tooBig(maxBytes, limits) };
  const dir = path.join(filesRoot, UPLOAD_DIR, set);
  await fs.mkdir(dir, { recursive: true });
  const existing = (await fs.readdir(dir)).filter((f) => !f.endsWith('.part'));
  if (existing.length >= (limits.maxFiles ?? MAX_UPLOAD_FILES)) return { ok: false, status: 409, message: `This set already has ${existing.length} uploaded photos waiting, the most it takes.` };
  let finalName = name;
  for (let i = 2; existing.includes(finalName); i++) {
    const ext = path.extname(name);
    finalName = `${path.basename(name, ext)}-${i}${ext}`;
  }
  const part = path.join(dir, `${finalName}.${process.pid}.${Date.now()}.part`);
  const out = createWriteStream(part, { flags: 'wx' });
  let bytes = 0;
  const outcome = await new Promise<'ok' | 'big' | 'error'>((resolve) => {
    req.on('data', (chunk: Buffer) => {
      bytes += chunk.length;
      if (bytes > maxBytes) {
        req.unpipe(out);
        req.resume();
        resolve('big');
        return;
      }
    });
    req.on('error', () => resolve('error'));
    out.on('error', () => resolve('error'));
    out.on('finish', () => resolve(bytes > maxBytes ? 'big' : 'ok'));
    req.pipe(out);
  });
  if (outcome !== 'ok' || bytes === 0) {
    out.destroy();
    await fs.rm(part, { force: true });
    if (outcome === 'big') return { ok: false, status: 413, message: tooBig(maxBytes, limits) };
    return { ok: false, status: 400, message: bytes === 0 ? 'The file was empty.' : 'The upload was cut off. Try again.' };
  }
  await fs.rename(part, path.join(dir, finalName));
  return { ok: true, name: finalName, bytes };
}

function tooBig(maxBytes: number, limits: { projectBytesLeft?: number }): string {
  return limits.projectBytesLeft !== undefined && maxBytes === limits.projectBytesLeft
    ? 'This project is out of space for more photos. Start a new project, or import fewer photos.'
    : `A photo can be at most ${Math.round(maxBytes / 1024 / 1024)} MB.`;
}

/** The upload page: picks photos and sends each one as its own POST to the same signed path. */
export function uploadPage(set: string, search: string, expires: number): string {
  const until = new Date(expires * 1000).toISOString();
  // A design import (openspec add-image-intake) uses sets named design-<name>: one picture, not an album.
  const design = set.startsWith('design-');
  const heading = design ? 'Upload a picture' : 'Upload photos';
  const lead = design ? 'For the design you want to refine (a poster or graphic, and its text-free version if you have one).' : `For the album set <strong>${escapeHtml(set)}</strong>.`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${heading} · Feima Design</title>
<style>
  :root { color-scheme: light dark; --bg: #faf8f5; --fg: #1d1b19; --muted: #6b655e; --line: #ddd6cc; --accent: #b4532a; }
  @media (prefers-color-scheme: dark) { :root { --bg: #171513; --fg: #f2eee8; --muted: #a59d93; --line: #3a352f; --accent: #e3875b; } }
  body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.5 system-ui, sans-serif; }
  main { max-width: 640px; margin: 0 auto; padding: 32px 16px 64px; }
  h1 { font-size: 1.6rem; margin: 0 0 4px; }
  p { color: var(--muted); margin: 0 0 20px; }
  label.drop { display: block; border: 2px dashed var(--line); border-radius: 12px; padding: 40px 16px; text-align: center; cursor: pointer; }
  label.drop.over { border-color: var(--accent); }
  label.link { color: var(--accent); text-decoration: underline; cursor: pointer; }
  input[type=file] { position: absolute; width: 1px; height: 1px; opacity: 0; }
  .btn { display: inline-block; margin-top: 8px; padding: 10px 18px; border-radius: 8px; background: var(--accent); color: #fff; font-weight: 600; }
  ul { list-style: none; padding: 0; margin: 20px 0 0; }
  li { display: flex; justify-content: space-between; gap: 12px; padding: 6px 0; border-bottom: 1px solid var(--line); font-size: .92rem; }
  li span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ok { color: #3f8f4f; } .err { color: #c0392b; }
  #done { margin-top: 20px; font-weight: 600; }
</style>
</head>
<body>
<main>
  <h1>${heading}</h1>
  <p>${lead} JPEG, PNG, WebP or GIF, up to 40 MB each (export HEIC photos as JPEG first). This page works until <span id="until">${escapeHtml(until)}</span>. When you're done, go back to the chat and say so.</p>
  <label class="drop" id="drop">
    <input type="file" id="files" accept="image/jpeg,image/png,image/webp,image/gif" multiple>
    Drop photos or a folder here<br><span class="btn">Choose photos</span>
  </label>
  <p style="margin-top:12px"><label class="link"><input type="file" id="folder" webkitdirectory multiple> or choose a whole folder</label></p>
  <ul id="list"></ul>
  <div id="done" aria-live="polite"></div>
</main>
<script>
(function () {
  var query = ${JSON.stringify(search)};
  try { document.getElementById('until').textContent = new Date(${expires * 1000}).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) {}
  var base = location.pathname.replace(/\\/+$/, '');
  var list = document.getElementById('list');
  var done = document.getElementById('done');
  var drop = document.getElementById('drop');
  var sent = 0, failed = 0, queue = [], running = 0;
  function row(name) { var li = document.createElement('li'); var a = document.createElement('span'); a.textContent = name; var b = document.createElement('span'); b.textContent = 'waiting'; li.appendChild(a); li.appendChild(b); list.appendChild(li); return b; }
  function next() {
    while (running < 3 && queue.length) {
      var job = queue.shift(); running++;
      (function (job) {
        job.status.textContent = 'uploading';
        fetch(base + '/' + encodeURIComponent(job.file.name) + query, { method: 'POST', body: job.file, headers: { 'content-type': job.file.type || 'application/octet-stream' } })
          .then(function (r) { return r.text().then(function (t) { if (!r.ok) throw new Error(t || r.statusText); }); })
          .then(function () { sent++; job.status.textContent = 'done'; job.status.className = 'ok'; }, function (e) { failed++; job.status.textContent = e.message; job.status.className = 'err'; })
          .then(function () { running--; report(); next(); });
      })(job);
    }
  }
  function report() { done.textContent = sent + ' uploaded' + (failed ? ', ' + failed + ' failed' : '') + (queue.length || running ? '…' : '. Go back to the chat and say you are done.'); }
  var PHOTO = /\\.(jpe?g|png|webp|gif|heic|heif)$/i;
  function add(files) { for (var i = 0; i < files.length; i++) if (PHOTO.test(files[i].name) || /^image\\//.test(files[i].type)) queue.push({ file: files[i], status: row(files[i].name) }); report(); next(); }
  // A dropped folder: walk its entries (two levels down, like a folder import).
  function walk(entry, depth) {
    if (entry.isFile) entry.file(function (f) { add([f]); });
    else if (entry.isDirectory && depth < 3) { var r = entry.createReader(); var read = function () { r.readEntries(function (es) { if (!es.length) return; for (var i = 0; i < es.length; i++) walk(es[i], depth + 1); read(); }); }; read(); }
  }
  document.getElementById('files').addEventListener('change', function (e) { add(e.target.files); e.target.value = ''; });
  document.getElementById('folder').addEventListener('change', function (e) { add(e.target.files); e.target.value = ''; });
  drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', function () { drop.classList.remove('over'); });
  drop.addEventListener('drop', function (e) {
    e.preventDefault(); drop.classList.remove('over');
    var items = e.dataTransfer.items;
    if (items && items.length && items[0].webkitGetAsEntry) { for (var i = 0; i < items.length; i++) { var en = items[i].webkitGetAsEntry(); if (en) walk(en, 0); } }
    else add(e.dataTransfer.files);
  });
})();
</script>
</body>
</html>`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
