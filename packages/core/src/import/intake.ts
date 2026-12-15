// Getting a picture or design file into the workspace from any host
// (openspec add-image-intake). An image pasted into a chat, or one ChatGPT
// generated, is only seen by the model: it has no bytes to pass. ChatGPT
// hands app tools a file object instead (`_meta["openai/fileParams"]`), whose
// download_url the server fetches here. Hosts with no such channel get an
// upload page (hosted) or the folder to drop the file into (local).
import { promises as fs } from 'node:fs';
import * as path from 'node:path';

/** The largest file fetched from a ChatGPT file object. */
export const INTAKE_MAX_BYTES = 20 * 1024 * 1024;
/** Folder under the output directory where fetched and dropped files land. */
export const INTAKE_DIR = 'imports/uploads';
/** Where the hosted upload page drops files (the photo intake's staging folder). */
export const HOSTED_UPLOAD_DIR = '.photo-uploads';

/** A ChatGPT file object as tools receive it (snake_case at runtime). */
export interface ChatGptFile {
  download_url?: string;
  file_id?: string;
  mime_type?: string;
  file_name?: string;
}

/** The JSON Schema ChatGPT requires for a file argument: all four properties declared, two required. */
export const CHATGPT_FILE_SCHEMA = {
  type: 'object',
  properties: {
    download_url: { type: 'string', description: 'Temporary download URL (ChatGPT fills this in).' },
    file_id: { type: 'string', description: 'The file id (ChatGPT fills this in).' },
    mime_type: { type: 'string' },
    file_name: { type: 'string' },
  },
  required: ['download_url', 'file_id'],
} as const;

export function isChatGptFile(value: unknown): value is ChatGptFile {
  return Boolean(value) && typeof value === 'object' && typeof (value as ChatGptFile).download_url === 'string';
}

/** A file name safe to store: no folders, no leading dot, ordinary characters. */
export function safeFileName(name: string, fallback = 'file'): string {
  const base = (name.split(/[\\/]/).pop() ?? '').normalize('NFKC').replace(/[^\p{L}\p{N}._ -]+/gu, '_').replace(/^[.\s]+/, '').trim().slice(-120);
  return base || fallback;
}

const EXT_FOR_TYPE: Record<string, string> = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'application/pdf': '.pdf', 'image/svg+xml': '.svg', 'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx' };

/** Refuses URLs the server shouldn't fetch: not HTTPS, or a bare IP or local name (no reaching into the server's own network). */
export function checkDownloadUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('the file link isn\'t a URL');
  }
  if (url.protocol !== 'https:') throw new Error('only HTTPS file links are fetched');
  const host = url.hostname.toLowerCase();
  if (!host.includes('.') || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal') || host.endsWith('.local') || /^[\d.]+$/.test(host) || host.includes(':') || host.startsWith('[')) throw new Error('that file link points at a local or bare-IP address, which isn\'t fetched');
  return url;
}

/**
 * Fetches a ChatGPT file object's bytes (its download_url), refusing local
 * addresses, anything over maxBytes, and, with allowHost, any other host.
 */
export async function downloadChatGptFile(file: ChatGptFile, opts: { fetchImpl?: typeof fetch; maxBytes: number; allowHost?: (host: string) => boolean }): Promise<{ data: Buffer; contentType: string | undefined }> {
  const url = checkDownloadUrl(file.download_url ?? '');
  if (opts.allowHost && !opts.allowHost(url.hostname.toLowerCase())) throw new Error(`files are only taken from ChatGPT's own file host, not ${url.hostname}`);
  const max = opts.maxBytes;
  const res = await (opts.fetchImpl ?? fetch)(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`the file couldn't be downloaded (HTTP ${res.status}); the link may have expired, so ask for the file again`);
  const declared = Number(res.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > max) throw new Error(`the file is ${Math.round(declared / 1048576)} MB; at most ${max / 1048576} MB is taken`);
  const chunks: Buffer[] = [];
  let total = 0;
  const reader = res.body?.getReader();
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > max) {
        await reader.cancel().catch(() => undefined);
        throw new Error(`the file is over ${max / 1048576} MB, the most that is taken`);
      }
      chunks.push(Buffer.from(value));
    }
  } else {
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > max) throw new Error(`the file is over ${max / 1048576} MB, the most that is taken`);
    chunks.push(buf);
  }
  return { data: Buffer.concat(chunks), contentType: res.headers.get('content-type') ?? undefined };
}

/**
 * Downloads a ChatGPT file object into <outputDir>/imports/uploads/ and
 * returns its workspace-relative path.
 */
export async function saveChatGptFile(input: { workspaceRoot: string; outputDir: string; file: ChatGptFile; fetchImpl?: typeof fetch; maxBytes?: number; prefix?: string }): Promise<string> {
  const { data, contentType } = await downloadChatGptFile(input.file, { fetchImpl: input.fetchImpl, maxBytes: input.maxBytes ?? INTAKE_MAX_BYTES });
  const type = (input.file.mime_type ?? contentType ?? '').split(';')[0]!.trim().toLowerCase();
  let name = safeFileName(input.file.file_name ?? '', `${input.prefix ?? 'file'}-${(input.file.file_id ?? 'upload').replace(/[^a-z0-9]/gi, '').slice(-12) || 'upload'}`);
  if (!path.extname(name) && EXT_FOR_TYPE[type]) name += EXT_FOR_TYPE[type];
  const rel = path.posix.join(input.outputDir.split(path.sep).join('/'), INTAKE_DIR, name);
  const abs = path.join(input.workspaceRoot, rel);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, data);
  return rel;
}

/** Files waiting in the upload folders, newest first: workspace-relative paths. */
export async function listUploads(input: { workspaceRoot: string; outputDir: string; hosted?: boolean; limit?: number }): Promise<Array<{ path: string; bytes: number; modified: string }>> {
  const dirs = [path.posix.join(input.outputDir.split(path.sep).join('/'), INTAKE_DIR)];
  if (input.hosted) {
    const staging = path.join(input.workspaceRoot, HOSTED_UPLOAD_DIR);
    for (const set of await fs.readdir(staging).catch(() => [] as string[])) if (set.startsWith('design-')) dirs.push(path.posix.join(HOSTED_UPLOAD_DIR, set));
  }
  const out: Array<{ path: string; bytes: number; modified: string; t: number }> = [];
  for (const dir of dirs) {
    for (const name of await fs.readdir(path.join(input.workspaceRoot, dir)).catch(() => [] as string[])) {
      if (name.startsWith('.') || name.endsWith('.part')) continue;
      const stat = await fs.stat(path.join(input.workspaceRoot, dir, name)).catch(() => undefined);
      if (!stat?.isFile()) continue;
      out.push({ path: path.posix.join(dir, name), bytes: stat.size, modified: stat.mtime.toISOString(), t: stat.mtimeMs });
    }
  }
  return out.sort((a, b) => b.t - a.t).slice(0, input.limit ?? 20).map(({ t: _t, ...rest }) => rest);
}

/** How the person gets a file to the kit on this host. */
export function intakeGuidance(input: { hosted?: boolean; uploadLink?: string; folder?: string; chatgpt?: boolean }): string {
  if (input.uploadLink) return `Give the person this upload page (valid 30 minutes): ${input.uploadLink}\nThey drop the picture there (and its text-free version, if they have one), then come back and say so. Then call list_feima_design_uploads and import the path it lists.`;
  if (input.folder) return `Ask the person to save the picture into this folder (from their downloads, or the app that made it): ${input.folder}\nIf you can read their files (a coding agent such as Claude Code, Codex or Copilot), ask where the picture is and copy it there yourself.\nThen call list_feima_design_uploads and import the path it lists.`;
  return 'This host has no upload page or folder here. In ChatGPT, attach the picture to the import call as file. Elsewhere, open a folder for the designs (use_feima_design_managed_workspace) and save the picture into it.';
}
