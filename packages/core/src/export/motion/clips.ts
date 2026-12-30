// Video clips in motion designs (openspec add-video-clips): a frame can hold a screen recording or footage as
// <video data-od-clip src data-in data-out data-rate>. A <video> element plays on real time, so the export
// never plays it: ffmpeg cuts the used part into still frames at the film's frame rate, and each captured frame
// shows the clip frame that belongs to that moment on the virtual clock. Two exports give identical frames, and
// browsers without H.264 still export MP4 clips. The clip's own sound is mixed like any track unless `muted`.
import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import type { Finding } from '../../poster/preflight';
import type { AudioTrack } from './soundtrack';

export const MAX_CLIPS = 12;
export const MAX_CLIP_SECONDS = 60;
export const CLIP_EXTENSIONS = new Set(['.mp4', '.mov', '.webm', '.m4v']);
const TIMING_TOLERANCE_S = 0.1;

export interface ClipMarkup {
  src: string;
  inS: number;
  outS?: number;
  rate: number;
  muted: boolean;
  volume: number;
  /** The film time the clip starts at (seconds): its own data-start, else its frame's start. */
  startS: number;
  /** The enclosing data-duration frame's length (seconds), when there is one. */
  frameS?: number;
}

const num = (v: string | null | undefined, fallback: number): number => {
  const n = v === null || v === undefined || v.trim() === '' ? NaN : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

/**
 * Clips as the page source declares them, with the frame each sits in: the last `data-duration` element opened
 * before the clip (frames are siblings in page order, starting where the previous one ended).
 */
export function clipsInHtml(html: string): ClipMarkup[] {
  const out: ClipMarkup[] = [];
  let at = 0;
  let frame: { startS: number; lengthS: number } | undefined;
  for (const m of html.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*)>/gi)) {
    const tag = m[1].toLowerCase();
    const attrs = m[2];
    const attr = (name: string) => new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(attrs);
    const value = (name: string) => {
      const a = attr(name);
      return a ? a[1] ?? a[2] ?? a[3] : undefined;
    };
    if (tag !== 'video' && tag !== 'audio' && tag !== 'audio-cue' && !/\bdata-od-caption\b/i.test(attrs)) {
      const d = Number(value('data-duration'));
      if (d > 0) {
        const own = value('data-start');
        const start = own !== undefined && Number.isFinite(Number(own)) ? Number(own) / 1000 : at;
        frame = { startS: start, lengthS: d / 1000 };
        at = start + d / 1000;
      }
    }
    if (tag === 'video' && /\bdata-od-clip\b/i.test(attrs)) {
      const ownStart = value('data-start');
      out.push({
        src: value('src') ?? '',
        inS: num(value('data-in'), 0),
        outS: value('data-out') !== undefined ? num(value('data-out'), NaN) : undefined,
        rate: num(value('data-rate'), 1) > 0 ? num(value('data-rate'), 1) : 1,
        muted: /\bmuted\b/i.test(attrs),
        volume: Math.max(0, Math.min(1, num(value('data-volume'), 1))),
        startS: ownStart !== undefined ? num(ownStart, 0) : frame?.startS ?? 0,
        frameS: frame?.lengthS,
      });
    }
  }
  return out;
}

/** How long the clip plays in the film (seconds), when its out point is known. */
export function clipFilmSeconds(c: Pick<ClipMarkup, 'inS' | 'outS' | 'rate'>, sourceS?: number): number | undefined {
  const end = c.outS !== undefined && Number.isFinite(c.outS) ? c.outS : sourceS;
  return end === undefined ? undefined : Math.max(0, end - c.inS) / c.rate;
}

export type ClipProblem = { code: 'link' | 'outside' | 'type' | 'missing' | 'too-many' | 'too-long' | 'range'; message: string };

/** Where a clip file is, or why it can't be used. */
export async function resolveClipFile(workspaceRoot: string, entryDir: string, src: string): Promise<{ abs: string; rel: string } | ClipProblem> {
  if (/^[a-z][a-z0-9+.-]*:/i.test(src) || src.startsWith('//')) return { code: 'link', message: `The clip "${src}" is a link. A clip must be a file in the design's folder (MP4, MOV or WebM); links are never fetched.` };
  const rel = path.posix.normalize(path.posix.join(entryDir, src.split('?')[0].split('#')[0]));
  const root = path.resolve(workspaceRoot);
  const abs = path.resolve(root, rel);
  const designDir = path.resolve(root, entryDir);
  if (!(abs === designDir || abs.startsWith(designDir + path.sep))) return { code: 'outside', message: `The clip "${src}" is outside the design's folder; copy it into the folder.` };
  if (!CLIP_EXTENSIONS.has(path.extname(abs).toLowerCase())) return { code: 'type', message: `The clip "${src}" isn't MP4, MOV or WebM.` };
  try {
    await fs.access(abs);
  } catch {
    return { code: 'missing', message: `The clip file ${rel} is missing.` };
  }
  return { abs, rel };
}

/**
 * The check's clip findings: a missing file, a link or a file outside the folder fails; more than 12 clips or
 * more than 60 s of one source fails; `clip-timing-mismatch` warns when a frame's length and its clip's
 * (out − in) / rate differ by more than 0.1 s.
 */
export async function clipFindings(workspaceRoot: string, entryPath: string, html: string): Promise<Finding[]> {
  const clips = clipsInHtml(html);
  if (clips.length === 0) return [];
  const findings: Finding[] = [];
  const entryDir = path.posix.dirname(entryPath.split(path.sep).join('/'));
  if (clips.length > MAX_CLIPS) findings.push({ check: 'clip-limit', severity: 'error', message: `The design has ${clips.length} clips; a film takes at most ${MAX_CLIPS}.` });
  for (const c of clips) {
    const file = await resolveClipFile(workspaceRoot, entryDir, c.src);
    if ('code' in file) findings.push({ check: file.code === 'missing' ? 'clip-missing' : 'clip-source', severity: 'error', message: file.message });
    const used = c.outS !== undefined && Number.isFinite(c.outS) ? c.outS - c.inS : undefined;
    if (used !== undefined && used <= 0) findings.push({ check: 'clip-limit', severity: 'error', message: `The clip "${c.src}" has data-out (${c.outS}) at or before data-in (${c.inS}).` });
    if (used !== undefined && used > MAX_CLIP_SECONDS) findings.push({ check: 'clip-limit', severity: 'error', message: `The clip "${c.src}" uses ${used.toFixed(1)} s of its source; a clip takes at most ${MAX_CLIP_SECONDS} s. Trim it with data-in and data-out.` });
    const plays = clipFilmSeconds(c);
    if (plays !== undefined && c.frameS !== undefined && Math.abs(plays - c.frameS) > TIMING_TOLERANCE_S) {
      findings.push({ check: 'clip-timing-mismatch', severity: 'warning', message: `The clip "${c.src}" plays ${plays.toFixed(2)} s ((${c.outS} − ${c.inS}) / ${c.rate}) but its frame lasts ${c.frameS.toFixed(2)} s. Change data-out, data-rate or the frame's data-duration so they agree.` });
    }
  }
  return findings;
}

function run(file: string, args: string[], timeout = 300_000): Promise<{ ok: boolean; stderr: string }> {
  return new Promise((resolve) => {
    execFile(file, args, { timeout, maxBuffer: 64 * 1024 * 1024, windowsHide: true }, (err, _out, stderr) => resolve({ ok: !err, stderr: String(stderr ?? '') }));
  });
}

/** Source duration and whether the file has sound, from ffmpeg's header read. */
export async function probeClip(ffmpegPath: string, abs: string): Promise<{ durationS?: number; hasAudio: boolean; hasVideo: boolean }> {
  const r = await run(ffmpegPath, ['-hide_banner', '-i', abs], 30_000);
  const d = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(r.stderr);
  return { durationS: d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : undefined, hasAudio: /Stream #\S+.*Audio:/.test(r.stderr), hasVideo: /Stream #\S+.*Video:/.test(r.stderr) };
}

export interface PreparedClip {
  index: number;
  src: string;
  startS: number;
  playS: number;
  frames: string[];
  track?: AudioTrack;
}

/** ffmpeg arguments that cut a clip's used part into JPEG frames at the film's rate (the rate applied). */
export function clipFrameArgs(input: { abs: string; inS: number; useS: number; rate: number; fps: number; maxWidth: number; outPattern: string }): string[] {
  const s3 = (n: number) => String(Number(n.toFixed(3)));
  return ['-hide_banner', '-loglevel', 'error', '-y', '-ss', s3(input.inS), '-t', s3(input.useS), '-i', input.abs, '-an', '-vf', `setpts=(PTS-STARTPTS)/${s3(input.rate)},fps=${input.fps},scale='min(${input.maxWidth},iw)':-2`, '-q:v', '3', input.outPattern];
}

/**
 * Cuts each clip into frames under `dir` and returns, per clip, the frame files and its sound as a track. The
 * page clips are numbered in page order, as clipsInHtml and the page script find them.
 */
export async function prepareClips(input: { ffmpegPath: string; workspaceRoot: string; entryDir: string; clips: ClipMarkup[]; fps: number; maxWidth: number; dir: string }): Promise<{ clips: PreparedClip[] } | { error: ClipProblem }> {
  if (input.clips.length > MAX_CLIPS) return { error: { code: 'too-many', message: `The design has ${input.clips.length} clips; a film takes at most ${MAX_CLIPS}.` } };
  const out: PreparedClip[] = [];
  for (const [index, c] of input.clips.entries()) {
    const file = await resolveClipFile(input.workspaceRoot, input.entryDir, c.src);
    if ('code' in file) return { error: file };
    const probe = await probeClip(input.ffmpegPath, file.abs);
    if (!probe.hasVideo) return { error: { code: 'type', message: `The clip ${file.rel} has no video stream.` } };
    const end = c.outS !== undefined && Number.isFinite(c.outS) ? Math.min(c.outS, probe.durationS ?? c.outS) : probe.durationS;
    if (end === undefined || end <= c.inS) return { error: { code: 'range', message: `The clip ${file.rel} has nothing between data-in (${c.inS} s) and its end (${end ?? '?'} s).` } };
    const useS = end - c.inS;
    if (useS > MAX_CLIP_SECONDS + 1e-6) return { error: { code: 'too-long', message: `The clip ${file.rel} uses ${useS.toFixed(1)} s of its source; a clip takes at most ${MAX_CLIP_SECONDS} s. Trim it with data-in and data-out.` } };
    const clipDir = path.join(input.dir, `clip-${index + 1}`);
    await fs.mkdir(clipDir, { recursive: true });
    const r = await run(input.ffmpegPath, clipFrameArgs({ abs: file.abs, inS: c.inS, useS, rate: c.rate, fps: input.fps, maxWidth: input.maxWidth, outPattern: path.join(clipDir, '%05d.jpg') }));
    if (!r.ok) return { error: { code: 'type', message: `ffmpeg couldn't read the clip ${file.rel}: ${r.stderr.trim().split('\n').pop()}` } };
    const frames = (await fs.readdir(clipDir)).filter((f) => f.endsWith('.jpg')).sort().map((f) => path.join(clipDir, f));
    const playS = useS / c.rate;
    out.push({
      index,
      src: file.rel,
      startS: c.startS,
      playS,
      frames,
      ...(probe.hasAudio && !c.muted ? { track: { src: file.rel, abs: file.abs, startS: c.startS, durationS: playS, volume: c.volume, fadeInS: 0, fadeOutS: 0.05, sourceOffsetS: c.inS, rate: c.rate, origin: 'clip' as const } } : {}),
    });
  }
  return { clips: out };
}

/** The clip frame shown at film time `ms`: the first before the clip starts, the last after it ends. */
export function clipFrameAt(clip: Pick<PreparedClip, 'startS' | 'frames'>, ms: number, fps: number): number {
  const k = Math.floor(((ms / 1000 - clip.startS) * fps) + 1e-6);
  return Math.max(0, Math.min(clip.frames.length - 1, k));
}

/** Runs in the page: swaps each <video data-od-clip> for an <img> in the same box (styles and classes kept). */
export const SWAP_CLIPS_SCRIPT = `(() => {
  const vids = Array.prototype.slice.call(document.querySelectorAll('video[data-od-clip]'));
  window.__odClips = vids.map((v) => {
    const img = document.createElement('img');
    for (const a of Array.prototype.slice.call(v.attributes)) if (!/^(src|autoplay|loop|controls|muted|playsinline|preload|poster)$/i.test(a.name)) img.setAttribute(a.name, a.value);
    img.setAttribute('data-od-clip-frame', '');
    img.alt = v.getAttribute('aria-label') || '';
    const cs = getComputedStyle(v);
    if (!v.style.objectFit) img.style.objectFit = cs.objectFit === 'fill' ? 'contain' : cs.objectFit;
    if (!v.getAttribute('width') && !v.style.width && !v.className) { img.style.width = cs.width; img.style.height = cs.height; }
    v.pause && v.pause();
    v.replaceWith(img);
    return img;
  });
  return window.__odClips.length;
})()`;

/** Runs in the page: shows a frame (a data URL) in clip `i` and waits until it is decoded. */
export function showClipFrameScript(i: number, dataUrl: string): string {
  return `(async () => { const img = window.__odClips[${i}]; if (!img) return false; if (img.src !== ${JSON.stringify(dataUrl)}) { img.src = ${JSON.stringify(dataUrl)}; try { await img.decode(); } catch (e) {} } return true; })()`;
}
