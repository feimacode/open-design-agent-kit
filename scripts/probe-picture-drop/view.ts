/// <reference lib="dom" />
// The picture drop probe's view: one drop zone that takes a picture by file
// picker, drag and drop (from the desktop or from the chat itself) or paste,
// and sends it to the server in base64 chunks through app-only tools. In
// ChatGPT it also tries window.openai.uploadFile + getFileDownloadUrl. Every
// event and outcome goes into a report the person saves with one button.
import { App } from '@modelcontextprotocol/ext-apps';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const out = $<HTMLPreElement>('out');
const zone = $<HTMLDivElement>('zone');
const input = $<HTMLInputElement>('file');
const lines: string[] = [];
const say = (t: string) => {
  lines.push(t);
  out.textContent = lines.join('\n');
};

type Attempt = Record<string, unknown>;
const report: { startedAt: string; userAgent: string; attempts: Attempt[]; events: Attempt[]; [k: string]: unknown } = { startedAt: new Date().toISOString(), userAgent: navigator.userAgent, attempts: [], events: [] };
const openai = (window as unknown as { openai?: Record<string, any> }).openai;
report.windowOpenai = openai ? Object.keys(openai).sort() : null;
report.sandbox = { inIframe: window.top !== window, origin: location.origin, protocol: location.protocol };

const app = new App({ name: 'Feima Design picture drop probe', version: '0.1.0' });

async function sha256(buf: ArrayBuffer): Promise<string> {
  try {
    const d = await crypto.subtle.digest('SHA-256', buf);
    return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return '';
  }
}

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

const textOf = (r: { content?: unknown[] }) => (r.content ?? []).map((c) => ((c as { text?: string }).text ?? '')).join('');

/** Sends bytes through the bridge in chunks; finds the largest chunk the host takes by halving on failure. */
async function sendBytes(file: File, via: string): Promise<void> {
  const t0 = performance.now();
  const attempt: Attempt = { via, name: file.name, type: file.type, size: file.size };
  report.attempts.push(attempt);
  say(`${via}: ${file.name || '(no name)'} ${file.type || '(no type)'} ${file.size.toLocaleString()} bytes`);
  let buf: ArrayBuffer;
  try {
    buf = await file.arrayBuffer();
  } catch (err) {
    attempt.readError = String(err);
    say(`  couldn't read the file: ${attempt.readError}`);
    return;
  }
  const hash = await sha256(buf);
  const b64 = toBase64(new Uint8Array(buf));
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let chunk = Number(($<HTMLSelectElement>('chunk')).value);
  attempt.firstChunkChars = chunk;
  let sent = 0;
  let index = 0;
  const pieces: string[] = [];
  // Cut lazily so a smaller chunk size can be tried after a failure.
  while (sent < b64.length) {
    const piece = b64.slice(sent, sent + chunk);
    try {
      await app.callServerTool({ name: 'probe_drop_chunk', arguments: { id, index, total: -1, data: piece } });
      pieces.push(piece);
      sent += piece.length;
      index++;
    } catch (err) {
      attempt.chunkFailures = [...((attempt.chunkFailures as unknown[]) ?? []), { chars: piece.length, error: err instanceof Error ? err.message : String(err) }];
      if (chunk <= 16_384) {
        attempt.error = 'chunks failed down to 16k';
        say(`  failed: ${err instanceof Error ? err.message : String(err)}`);
        return;
      }
      chunk = Math.floor(chunk / 2);
      say(`  a ${piece.length.toLocaleString()}-character chunk failed; trying ${chunk.toLocaleString()}`);
    }
  }
  attempt.chunks = index;
  attempt.workingChunkChars = chunk;
  try {
    const r = await app.callServerTool({ name: 'probe_drop_finish', arguments: { id, name: file.name, mime: file.type, size: file.size, sha256: hash, via } });
    attempt.result = r.structuredContent ?? textOf(r);
    attempt.ms = Math.round(performance.now() - t0);
    say(`  ${textOf(r)} (${index} chunk${index === 1 ? '' : 's'}, ${attempt.ms} ms)`);
  } catch (err) {
    attempt.error = err instanceof Error ? err.message : String(err);
    say(`  finish failed: ${attempt.error}`);
  }
}

/** ChatGPT's own route: uploadFile gives a fileId, getFileDownloadUrl a link the server downloads. */
async function sendViaOpenai(file: File): Promise<void> {
  if (!openai?.uploadFile) return;
  const attempt: Attempt = { via: 'openai-uploadFile', name: file.name, size: file.size };
  report.attempts.push(attempt);
  try {
    const up = await openai.uploadFile(file);
    attempt.upload = up;
    const fileId = up?.fileId ?? up?.file_id ?? up?.id;
    const dl = openai.getFileDownloadUrl ? await openai.getFileDownloadUrl({ fileId }) : undefined;
    attempt.download = dl ? { keys: Object.keys(dl) } : 'no getFileDownloadUrl';
    const url = dl?.downloadUrl ?? dl?.download_url ?? dl?.url;
    if (!url) throw new Error('no download URL');
    const hash = await sha256(await file.arrayBuffer());
    const r = await app.callServerTool({ name: 'probe_drop_url', arguments: { url, name: file.name, sha256: hash, size: file.size } });
    attempt.result = r.structuredContent ?? textOf(r);
    say(`  openai.uploadFile: ${textOf(r)}`);
  } catch (err) {
    attempt.error = err instanceof Error ? err.message : String(err);
    say(`  openai.uploadFile failed: ${attempt.error}`);
  }
}

async function take(files: File[], via: string): Promise<void> {
  if (!files.length) {
    say(`${via}: no file came through`);
    return;
  }
  for (const f of files) {
    await sendBytes(f, via);
    await sendViaOpenai(f);
  }
}

function describe(dt: DataTransfer | null): Attempt {
  if (!dt) return { dataTransfer: null };
  const d: Attempt = { types: [...dt.types], files: dt.files.length, items: [...dt.items].map((i) => ({ kind: i.kind, type: i.type })) };
  for (const t of ['text/uri-list', 'text/plain', 'text/html']) {
    try {
      const v = dt.getData(t);
      if (v) d[t] = v.slice(0, 300);
    } catch {
      /* not readable */
    }
  }
  return d;
}

// Picker.
input.addEventListener('change', () => {
  report.events.push({ event: 'picker-change', count: input.files?.length ?? 0 });
  void take([...(input.files ?? [])], 'picker');
  input.value = '';
});
$('pick').addEventListener('click', () => {
  report.events.push({ event: 'picker-click' });
  input.click();
});

// Drag and drop.
for (const ev of ['dragenter', 'dragover']) {
  zone.addEventListener(ev, (e) => {
    e.preventDefault();
    zone.classList.add('over');
  });
}
zone.addEventListener('dragleave', () => zone.classList.remove('over'));
let sawDragEnter = false;
document.addEventListener('dragenter', (e) => {
  if (!sawDragEnter) report.events.push({ event: 'first-dragenter', ...describe((e as DragEvent).dataTransfer) });
  sawDragEnter = true;
});
zone.addEventListener('drop', async (e) => {
  e.preventDefault();
  zone.classList.remove('over');
  const dt = (e as DragEvent).dataTransfer;
  const d = describe(dt);
  report.events.push({ event: 'drop', ...d });
  say(`drop: types ${JSON.stringify(d.types)}, ${d.files} file(s)`);
  const files = [...(dt?.files ?? [])];
  if (!files.length) {
    // A picture dragged from a web page (the chat) may carry only a URL.
    const url = (d['text/uri-list'] as string | undefined)?.split('\n').find((l) => l && !l.startsWith('#'));
    if (url) {
      say(`  only a link came through: ${url.slice(0, 120)}`);
      try {
        const res = await fetch(url);
        report.events.push({ event: 'fetch-dropped-url', ok: res.ok, status: res.status });
        if (res.ok) files.push(new File([await res.blob()], 'dragged-from-page', { type: res.headers.get('content-type') ?? '' }));
      } catch (err) {
        report.events.push({ event: 'fetch-dropped-url', error: String(err) });
        say(`  the view can't fetch it (${String(err)})`);
      }
    }
  }
  await take(files, 'drop');
});

// Paste.
document.addEventListener('paste', (e) => {
  const dt = (e as ClipboardEvent).clipboardData;
  const d = describe(dt);
  report.events.push({ event: 'paste', ...d });
  const files = [...(dt?.files ?? [])];
  say(`paste: ${files.length} file(s)`);
  void take(files, 'paste');
});

// A synthetic picture, so bridge limits can be measured without a real file.
$('synthetic').addEventListener('click', async () => {
  const mb = Number(($<HTMLSelectElement>('size')).value);
  const bytes = new Uint8Array(mb * 1024 * 1024);
  crypto.getRandomValues(bytes.subarray(0, Math.min(bytes.length, 65536)));
  for (let i = 65536; i < bytes.length; i += 65536) bytes.copyWithin(i, 0, Math.min(65536, bytes.length - i));
  await take([new File([bytes], `synthetic-${mb}mb.bin`, { type: 'application/octet-stream' })], `synthetic-${mb}mb`);
});

$('save').addEventListener('click', async () => {
  report.savedAt = new Date().toISOString();
  try {
    const r = await app.callServerTool({ name: 'probe_drop_report', arguments: { report } });
    say(textOf(r));
  } catch (err) {
    say(`Couldn't save the report: ${err instanceof Error ? err.message : String(err)}`);
  }
  $<HTMLTextAreaElement>('json').value = JSON.stringify(report, null, 1);
  $('jsonWrap').style.display = 'block';
});

async function start(): Promise<void> {
  try {
    await app.connect();
    report.connected = true;
    report.hostVersion = app.getHostVersion();
    report.hostCapabilities = app.getHostCapabilities();
    say(`Connected to ${JSON.stringify(report.hostVersion)}. Drop, paste or pick a picture.`);
  } catch (err) {
    report.connected = false;
    say(`Couldn't connect: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (openai) say(`window.openai: ${(report.windowOpenai as string[]).join(', ')}`);
}

void start();
