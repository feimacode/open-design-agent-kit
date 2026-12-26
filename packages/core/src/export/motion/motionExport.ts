// Video and GIF export (openspec add-motion-export): renders an artifact on a
// virtual clock (virtualClock.ts), captures one frame per 1/fps step into a
// temporary folder, and encodes them with ffmpeg (ffmpeg.ts). Frames are
// kept on disk rather than piped, so a size budget can re-encode without
// capturing again. Host-agnostic: export_feima_design_artifact routes the
// mp4/webm/gif formats here.
import { clipFrameAt, clipsInHtml, prepareClips, showClipFrameScript, SWAP_CLIPS_SCRIPT, type PreparedClip } from './clips';
import { hasMadeSound, renderMadeSound } from './madeSound';
import { readMotionDoc } from '../../generation/motionDoc';
import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { readArtifact, writeArtifactManifest } from '../../vendored/artifactCreate';
import type { JsonRecord } from '../../vendored/artifactManifest';
import { getFormat, isFluidHtml, unknownFormatError } from '../../poster/formats';
import { platformLimitFindings, platformsForFormat } from '../../poster/sharePlatforms';
import { applyShape } from '../../poster/pageScripts';
import { openArtifactPage, type ArtifactPageSession } from '../artifactPage';
import { findBrowser } from '../browserDiscovery';
import { loadPage, mergeExportRecords } from '../exportArtifact';
import { isValidDimension, resolveExportSize } from '../exportSize';
import { audioEncoderFor, findFfmpeg, type MotionFormat } from './ffmpeg';
import { CAPTION_POSITIONS, CAPTION_SIZES, CAPTION_STYLES, COLLECT_CAPTIONS_SCRIPT, MIN_CAPTION_CONTRAST, WORD_TIMED_STYLES, captionSafeArea, captionTimingWarnings, cuesFromPage, installCaptionOverlay, parseCaptionFile, toVtt, type CaptionCue, type CaptionPosition, type CaptionShowResult, type CaptionSize, type CaptionStyle, type RawCaptionCue } from './captions';
import { contrastRatio } from '../../generation/colorMix';
import { PNG } from 'pngjs';
import { HYPERFRAMES_DRIVER_SCRIPT, HYPERFRAMES_PRELOAD_SCRIPT, HYPERFRAMES_RELEASE, isHyperframesComposition, usesShaderTransitions } from './hyperframes';
import { writeStem, audioFilterGraph, clippedTracks, COLLECT_AUDIO_SCRIPT, muxArgs, probeAudio, probeDurationS, readAudioDecision, resolveAudioTracks, shiftTracks, skippedMessage, type RawAudioTrack } from './soundtrack';
import { SWIFTSHADER_ARGS } from '../webgl';
import { VIRTUAL_CLOCK_SCRIPT } from './virtualClock';

export const MOTION_FORMATS: readonly MotionFormat[] = ['mp4', 'webm', 'gif', 'mov'];
/** The longest film any setting allows (openspec add-longer-films-and-cut-exports). */
export const MAX_FILM_SECONDS = 300;
/** The default cap under the remote profile (the hosted gateway), where render time is limited. */
export const REMOTE_FILM_SECONDS = 60;
/** @deprecated The cap is a setting now; see filmLengthCap. Kept for callers that read the old constant. */
export const MAX_MOTION_SECONDS = MAX_FILM_SECONDS;
export const FILM_LENGTH_ENV = 'OPEN_DESIGN_MAX_FILM_SECONDS';
/** Films longer than this are captured and encoded in segments of SEGMENT_SECONDS. */
const SEGMENT_AFTER_SECONDS = 60;
const SEGMENT_SECONDS = 30;
const DEFAULT_SECONDS = 6;
const CARD_SELECTOR = '[data-od-card]';

export function isMotionFormat(format: string | undefined): format is MotionFormat {
  return format === 'mp4' || format === 'webm' || format === 'gif' || format === 'mov';
}

export interface FilmLengthCap {
  seconds: number;
  /** Where the cap came from, for messages. */
  source: 'setting' | 'env' | 'remote-default' | 'default';
}

/**
 * The film length cap (openspec add-longer-films-and-cut-exports, "Film Length Cap"): an explicit setting
 * (the VS Code setting or a caller's option), else OPEN_DESIGN_MAX_FILM_SECONDS, else 60 s under the remote
 * profile (the hosted gateway) or 300 s elsewhere. Values are clamped to 1–300.
 */
export function filmLengthCap(input: { setting?: number; env?: NodeJS.ProcessEnv } = {}): FilmLengthCap {
  const env = input.env ?? process.env;
  const clamp = (n: number): number => Math.min(MAX_FILM_SECONDS, Math.max(1, Math.round(n)));
  if (typeof input.setting === 'number' && Number.isFinite(input.setting) && input.setting > 0) return { seconds: clamp(input.setting), source: 'setting' };
  const fromEnv = Number(env[FILM_LENGTH_ENV]);
  if (env[FILM_LENGTH_ENV] && Number.isFinite(fromEnv) && fromEnv > 0) return { seconds: clamp(fromEnv), source: 'env' };
  if (env.OPEN_DESIGN_PROFILE?.trim() === 'remote') return { seconds: REMOTE_FILM_SECONDS, source: 'remote-default' };
  return { seconds: MAX_FILM_SECONDS, source: 'default' };
}

export function describeFilmLengthCap(cap: FilmLengthCap): string {
  if (cap.source === 'remote-default') return `The hosted cap is ${cap.seconds}s; a local run allows up to ${MAX_FILM_SECONDS}s (set ${FILM_LENGTH_ENV} or the VS Code setting openDesign.export.maxFilmSeconds).`;
  if (cap.source === 'setting') return `The film length cap is ${cap.seconds}s, from the export setting (openDesign.export.maxFilmSeconds); up to ${MAX_FILM_SECONDS}s is allowed.`;
  if (cap.source === 'env') return `The film length cap is ${cap.seconds}s, from ${FILM_LENGTH_ENV}; up to ${MAX_FILM_SECONDS}s is allowed.`;
  return `The film length cap is ${cap.seconds}s.`;
}

export interface MotionExportOptions {
  workspaceRoot: string;
  entryPath: string;
  format: MotionFormat;
  /** Frames per second, 1–60. Default 30 (15 for GIF). */
  fps?: number;
  /** Seconds, 0.5 to the film length cap. Default: resolved from the page. */
  duration?: number;
  /** The film length cap in seconds (a host setting); else OPEN_DESIGN_MAX_FILM_SECONDS, else 60 hosted or 300 local. */
  maxFilmSeconds?: number;
  /** Export one scene only: a frame number from 1 (in page order) or a frame's data-od-id. */
  scene?: number | string;
  /** Export only [start, end] seconds of the film. */
  range?: [number, number];
  /** mov/webm: drop the page background and keep an alpha channel (ProRes 4444 or VP9 with alpha). */
  transparent?: boolean;
  /** Names the output <name><suffix>.<ext> (used for caption language versions). */
  outputSuffix?: string;
  /** Caption look (openspec add-caption-styles). Default plain. */
  captionStyle?: CaptionStyle;
  /** Where captions sit. Default bottom. */
  captionPosition?: CaptionPosition;
  /** Caption size. Default m. */
  captionSize?: CaptionSize;
  /** One video and .vtt per language: a language tag to a caption file, written as <name>-<lang>.<ext>. */
  captionsByLanguage?: Record<string, string>;
  /** Hand-off (openspec add-video-editor-handoff): also write each sound track alone as a WAV here. */
  stemsDir?: string;
  /** Hand-off: film only the element whose data-od-layer is this name (everything else hidden). */
  isolateLayer?: string;
  /** Hand-off: write no sound. */
  silent?: boolean;
  /** Record the export in the manifest (default true). */
  recordExport?: boolean;
  /** GIF: loop forever (default true). */
  loop?: boolean;
  width?: number;
  height?: number;
  preset?: string;
  /** Device scale factor 1–3. Default 1. */
  scale?: number;
  maxBytes?: number;
  browserPath?: string;
  ffmpegPath?: string;
  lookupAspectHint?: (sourceSkillId: string) => Promise<string | undefined>;
  readyTimeoutMs?: number;
  settleMs?: number;
  /** mp4/webm: a workspace audio file laid under the whole film, trimmed to it with a short fade out. */
  audio?: string;
  /** Volume of `audio`, 0–1 (default 1). */
  audioVolume?: number;
  /** A workspace SRT or WebVTT file of captions. */
  captions?: string;
  /** Draw captions into the frames (default true); a .vtt sidecar is written either way. */
  burnCaptions?: boolean;
  /** Called after each captured frame. */
  onProgress?: (frame: number, total: number) => void;
  /** Checked between frames; true stops the export. */
  isCancelled?: () => boolean;
}

export type DurationSource = 'explicit' | 'data-duration' | '3d-scene' | 'animations' | 'default' | 'moment' | 'clips' | 'hyperframes';

export type MotionExportResult =
  | {
      ok: true;
      motion: MotionFormat;
      files: Array<{ path: string; bytes: number; width: number; height: number }>;
      fps: number;
      frames: number;
      durationMs: number;
      durationSource: DurationSource;
      warnings: string[];
      ffmpegPath: string;
      browserPath: string;
      /** The mixed sound: how many tracks and the measured integrated loudness. */
      audio?: { tracks: string[]; lufs: number; peakDb?: number };
      /** The .vtt sidecar, when the film has captions. */
      captions?: { path: string; cues: number; burned: boolean };
      /** The part of the film exported, when scene or range was given (seconds into the film). */
      part?: { startMs: number; endMs: number; scene?: number };
      /** How many segments the film was rendered in (films over 60 s). */
      segments?: number;
      /** The film length cap that applied. */
      cap?: FilmLengthCap;
      /** The film's MOTION.md, workspace-relative, when it has one (openspec add-film-motion-doc). */
      motionDoc?: string;
      /** Where the film's sound came from (openspec add-film-sound-choice). */
      sound?: 'made' | 'supplied' | 'both' | 'none';
      /** Hand-off package: the ZIP and what it holds (format video-package). */
      package?: { path: string; contents: string[] };
      /** Stems written to stemsDir: file name and the track it came from. */
      stems?: Array<{ file: string; src: string; origin: 'supplied' | 'made' | 'clip' }>;
      /** The cues drawn or written, film time (for a hand-off cue list). */
      cueList?: Array<{ startMs: number; endMs: number; text: string }>;
      /** Sound cues placed in the page (seconds), for a hand-off cue list. */
      soundCues?: Array<{ cue: string; at: number }>;
      /** Caption language versions: each language's video and .vtt. */
      languages?: Array<{ lang: string; video: string; vtt?: string }>;
      /** Interaction moment clips (openspec add-interaction-moments): each recorded one, or why it wasn't. */
      moments?: Array<{ id: string; title: string; clip?: string; keyFrame?: string; durationMs?: number; skipped?: string }>;
    }
  | { ok: false; code: 'no-audio-track' | 'audio-silent' | 'invalid-args' | 'not-found' | 'not-registered' | 'unsupported-kind' | 'no-browser' | 'no-ffmpeg' | 'ffmpeg-missing-encoder' | 'capture-failed' | 'encode-failed' | 'cancelled'; error: string };

const MOTION_RENDERERS = new Set(['html', 'mini-app', 'svg', 'diagram']);

function fail(code: Extract<MotionExportResult, { ok: false }>['code'], error: string): MotionExportResult {
  return { ok: false, code, error };
}

export function validateMotionOptions(o: Pick<MotionExportOptions, 'fps' | 'duration' | 'width' | 'height' | 'scale' | 'maxBytes' | 'preset' | 'audioVolume' | 'scene' | 'range' | 'transparent' | 'maxFilmSeconds' | 'captionStyle' | 'captionPosition' | 'captionSize' | 'captionsByLanguage' | 'captions'> & { format?: MotionFormat }, cap: FilmLengthCap = filmLengthCap({ setting: o.maxFilmSeconds })): string | undefined {
  if (o.audioVolume !== undefined && !(typeof o.audioVolume === 'number' && o.audioVolume >= 0 && o.audioVolume <= 1)) return 'audioVolume must be between 0 and 1.';
  if (o.fps !== undefined && !(Number.isInteger(o.fps) && o.fps >= 1 && o.fps <= 60)) return 'fps must be an integer between 1 and 60.';
  if (o.duration !== undefined && !(typeof o.duration === 'number' && o.duration >= 0.5 && o.duration <= cap.seconds)) return `duration must be between 0.5 and ${cap.seconds} seconds. ${describeFilmLengthCap(cap)}`;
  if (o.scene !== undefined && o.range !== undefined) return 'Give scene or range, not both.';
  if (o.scene !== undefined && !((typeof o.scene === 'number' && Number.isInteger(o.scene) && o.scene >= 1) || (typeof o.scene === 'string' && o.scene.trim() !== ''))) return 'scene is a frame number from 1, or a frame\'s data-od-id.';
  if (o.range !== undefined && !(Array.isArray(o.range) && o.range.length === 2 && o.range.every((n) => typeof n === 'number' && Number.isFinite(n)) && o.range[0] >= 0 && o.range[1] - o.range[0] >= 0.1)) return 'range is [start, end] in seconds, with end at least 0.1 s after start.';
  if (o.captionStyle !== undefined && !CAPTION_STYLES.includes(o.captionStyle)) return `captionStyle is one of ${CAPTION_STYLES.join(', ')}.`;
  if (o.captionPosition !== undefined && !CAPTION_POSITIONS.includes(o.captionPosition)) return `captionPosition is one of ${CAPTION_POSITIONS.join(', ')}.`;
  if (o.captionSize !== undefined && !CAPTION_SIZES.includes(o.captionSize)) return `captionSize is one of ${CAPTION_SIZES.join(', ')}.`;
  if (o.captionsByLanguage !== undefined) {
    const entries = typeof o.captionsByLanguage === 'object' && o.captionsByLanguage !== null ? Object.entries(o.captionsByLanguage) : [];
    if (entries.length === 0 || entries.length > 12) return 'captionsByLanguage maps 1 to 12 language tags to caption files, e.g. {"en": "en.vtt", "es": "es.vtt"}.';
    const bad = entries.find(([lang, file]) => !/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(lang) || typeof file !== 'string' || file.trim() === '');
    if (bad) return `captionsByLanguage: "${bad[0]}" needs a language tag such as en, es or pt-BR, and a caption file.`;
    if (o.captions !== undefined) return 'Give captions or captionsByLanguage, not both.';
  }
  if (o.transparent && o.format !== undefined && o.format !== 'mov' && o.format !== 'webm') return `A clear background needs mov (ProRes 4444) or webm (VP9 with alpha); ${o.format.toUpperCase()} has no alpha channel.`;
  if ((o.width === undefined) !== (o.height === undefined)) return 'width and height must be given together.';
  if (o.width !== undefined && (!isValidDimension(o.width) || !isValidDimension(o.height!))) return 'width and height must be integers between 16 and 8192.';
  if (o.scale !== undefined && !(o.scale >= 1 && o.scale <= 3)) return 'scale must be between 1 and 3.';
  if (o.maxBytes !== undefined && !(Number.isInteger(o.maxBytes) && o.maxBytes > 0)) return 'maxBytes must be a positive integer.';
  if (o.preset !== undefined && !getFormat(o.preset)) return unknownFormatError(o.preset);
  if (o.preset !== undefined && getFormat(o.preset)!.medium !== 'screen') return 'Motion exports use screen formats; print formats have no video size.';
  return undefined;
}

/**
 * Duration resolution order (openspec "Duration Resolution"): data-duration sum, else a 3D scene's
 * `window.odScene.duration` in seconds (a camera path; add-3d-scene), else the longest finite animation, else the default.
 */
export function resolveDurationMs(page: { dataDurations: number[]; finiteAnimationEnds: number[]; infiniteAnimations: number; sceneSeconds?: number }, cap: FilmLengthCap = filmLengthCap()): { ms: number; source: DurationSource; note?: string } {
  const capMs = cap.seconds * 1000;
  const capped = (what: string, ms: number): string | undefined => (ms > capMs ? `${what} ${ms / 1000}s; capped at ${cap.seconds}s. ${describeFilmLengthCap(cap)}` : undefined);
  const total = page.dataDurations.filter((d) => d > 0).reduce((a, b) => a + b, 0);
  if (total > 0) return { ms: Math.min(total, capMs), source: 'data-duration', note: capped('data-duration adds up to', total) };
  const scene = typeof page.sceneSeconds === 'number' && Number.isFinite(page.sceneSeconds) && page.sceneSeconds > 0 ? Math.round(page.sceneSeconds * 1000) : 0;
  if (scene > 0) return { ms: Math.min(scene, capMs), source: '3d-scene', note: capped("The 3D scene's camera path runs", scene) };
  const longest = Math.max(0, ...page.finiteAnimationEnds);
  if (longest > 0) return { ms: Math.min(longest, capMs), source: 'animations', note: capped('The longest animation runs', longest) };
  return {
    ms: DEFAULT_SECONDS * 1000,
    source: 'default',
    note: page.infiniteAnimations > 0 ? `Only looping animations were found, so ${DEFAULT_SECONDS}s was used; pass duration to change it.` : `No duration was declared (data-duration or a finite CSS animation), so ${DEFAULT_SECONDS}s was used; pass duration to change it.`,
  };
}

/**
 * The shown caption's contrast against what is under it: against its band when the style has an opaque one,
 * else against the mean colour of the frame under the text, sampled with the caption layer hidden.
 */
async function captionContrast(page: ArtifactPageSession['page'], clip: { x: number; y: number; width: number; height: number }): Promise<number | undefined> {
  const probe = (await page.evaluate('window.__odCaptions.probe()')) as { text: string; band?: string; rect: { x: number; y: number; width: number; height: number } };
  if (probe.band) return contrastRatio(probe.text, probe.band);
  const x = Math.max(clip.x, Math.floor(probe.rect.x));
  const y = Math.max(clip.y, Math.floor(probe.rect.y));
  const width = Math.min(clip.x + clip.width, Math.ceil(probe.rect.x + probe.rect.width)) - x;
  const height = Math.min(clip.y + clip.height, Math.ceil(probe.rect.y + probe.rect.height)) - y;
  if (width < 2 || height < 2) return undefined;
  await page.evaluate('window.__odCaptions.hide(true)');
  try {
    const png = PNG.sync.read(Buffer.from(await page.screenshot({ type: 'png', clip: { x, y, width, height } })));
    let r = 0;
    let g = 0;
    let b = 0;
    const n = png.width * png.height;
    for (let i = 0; i < n; i++) {
      r += png.data[i * 4];
      g += png.data[i * 4 + 1];
      b += png.data[i * 4 + 2];
    }
    const hex = (v: number) => Math.round(v / n).toString(16).padStart(2, '0');
    return contrastRatio(probe.text, `#${hex(r)}${hex(g)}${hex(b)}`);
  } finally {
    await page.evaluate('window.__odCaptions.hide(false)');
  }
}

/** One frame of a storyboard: where it starts in the film and how long it lasts (ms). */
export interface FilmFrame {
  index: number;
  id?: string;
  startMs: number;
  durationMs: number;
}

/** Frames in page order: each `data-duration` frame starts where the previous one ended. */
export function filmFrames(raw: Array<{ duration: number; id?: string | null }>): FilmFrame[] {
  const out: FilmFrame[] = [];
  let at = 0;
  raw.forEach((f, i) => {
    if (!(f.duration > 0)) return;
    out.push({ index: i + 1, id: f.id ?? undefined, startMs: at, durationMs: f.duration });
    at += f.duration;
  });
  return out.map((f, i) => ({ ...f, index: i + 1 }));
}

/** The part of the film a scene or range names, or an error message. */
export function resolveFilmPart(input: { scene?: number | string; range?: [number, number]; frames: FilmFrame[]; filmMs: number }): { startMs: number; endMs: number; scene?: number } | { error: string } {
  if (input.range) {
    const startMs = Math.round(input.range[0] * 1000);
    const endMs = Math.min(input.filmMs, Math.round(input.range[1] * 1000));
    if (startMs >= input.filmMs) return { error: `range starts at ${input.range[0]}s, after the film ends (${(input.filmMs / 1000).toFixed(2)}s).` };
    return { startMs, endMs };
  }
  if (input.scene === undefined) return { startMs: 0, endMs: input.filmMs };
  if (input.frames.length === 0) return { error: 'scene needs a storyboard of data-duration frames; this page has none. Use range instead.' };
  const f = typeof input.scene === 'number' ? input.frames[input.scene - 1] : input.frames.find((x) => x.id === input.scene);
  if (!f) return { error: `No scene ${typeof input.scene === 'number' ? input.scene : `"${input.scene}"`}: the film has ${input.frames.length} frame(s)${input.frames.some((x) => x.id) ? ` (ids: ${input.frames.filter((x) => x.id).map((x) => x.id).join(', ')})` : ''}.` };
  return { startMs: f.startMs, endMs: Math.min(input.filmMs, f.startMs + f.durationMs), scene: f.index };
}

/** Frame index ranges [first, count] of each encode segment (1-based frame numbers on disk). */
export function segmentPlan(totalFrames: number, fps: number, durationMs: number): Array<{ first: number; count: number }> {
  if (durationMs <= SEGMENT_AFTER_SECONDS * 1000) return [{ first: 1, count: totalFrames }];
  const per = Math.max(1, Math.round(SEGMENT_SECONDS * fps));
  const out: Array<{ first: number; count: number }> = [];
  for (let first = 1; first <= totalFrames; first += per) out.push({ first, count: Math.min(per, totalFrames - first + 1) });
  return out;
}

export function ffmpeg(ffmpegPath: string, args: string[]): Promise<{ ok: true } | { ok: false; error: string }> {
  return new Promise((resolve) => {
    execFile(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { timeout: 10 * 60_000, maxBuffer: 16 * 1024 * 1024, windowsHide: true }, (err, _out, stderr) =>
      resolve(err ? { ok: false, error: String(stderr || err.message).trim().split('\n').slice(-6).join('\n') } : { ok: true }),
    );
  });
}

export interface EncodeInput {
  ffmpegPath: string;
  format: MotionFormat;
  webmCodec: 'libvpx-vp9' | 'libvpx';
  framesDir: string;
  frameExt: 'jpg' | 'png';
  fps: number;
  width: number;
  loop: boolean;
  out: string;
  /** Video: target bitrate in kbit/s instead of constant quality. */
  kbps?: number;
  /** GIF: output frame rate and width. */
  gifFps?: number;
  gifWidth?: number;
  /** mov/webm: keep the frames' alpha channel. */
  transparent?: boolean;
  /** Encode only frames first..first+count-1 (a segment). */
  startNumber?: number;
  frameCount?: number;
}

export function encodeArgs(e: EncodeInput): string[] {
  const input = ['-framerate', String(e.fps), ...(e.startNumber && e.startNumber > 1 ? ['-start_number', String(e.startNumber)] : []), '-i', path.join(e.framesDir, `frame-%05d.${e.frameExt}`), ...(e.frameCount ? ['-frames:v', String(e.frameCount)] : [])];
  if (e.format === 'gif') {
    const w = e.gifWidth ?? e.width;
    const filter = `fps=${e.gifFps ?? e.fps},scale=${w}:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a`;
    return [...input, '-vf', filter, '-loop', e.loop ? '0' : '-1', e.out];
  }
  const even = 'scale=trunc(iw/2)*2:trunc(ih/2)*2';
  const rate = e.kbps ? ['-b:v', `${e.kbps}k`, '-maxrate', `${e.kbps}k`, '-bufsize', `${e.kbps * 2}k`] : [];
  if (e.format === 'mov') {
    // ProRes 4444 with alpha for a clear background, else ProRes 422 HQ.
    return e.transparent
      ? [...input, '-c:v', 'prores_ks', '-profile:v', '4', '-pix_fmt', 'yuva444p10le', '-alpha_bits', '16', '-vendor', 'apl0', e.out]
      : [...input, '-vf', even, '-c:v', 'prores_ks', '-profile:v', '3', '-pix_fmt', 'yuv422p10le', '-vendor', 'apl0', e.out];
  }
  if (e.format === 'mp4') {
    return [...input, '-vf', even, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'medium', ...(e.kbps ? rate : ['-crf', '20']), '-movflags', '+faststart', e.out];
  }
  const quality = e.webmCodec === 'libvpx-vp9' ? (e.kbps ? rate : ['-b:v', '0', '-crf', '32']) : e.kbps ? rate : ['-b:v', '2M', '-crf', '10'];
  if (e.transparent) return [...input, '-vf', even, '-c:v', 'libvpx-vp9', '-row-mt', '1', '-pix_fmt', 'yuva420p', '-auto-alt-ref', '0', ...(e.kbps ? rate : ['-b:v', '0', '-crf', '32']), e.out];
  return [...input, '-vf', even, '-c:v', e.webmCodec, ...(e.webmCodec === 'libvpx-vp9' ? ['-row-mt', '1'] : []), '-pix_fmt', 'yuv420p', ...quality, e.out];
}

async function size(p: string): Promise<number> {
  return (await fs.stat(p)).size;
}

/**
 * Encodes a long film in segments (openspec "Segmented Rendering") and joins them without re-encoding the
 * picture; each failed segment is retried once on its own. GIF is always one pass.
 */
export async function encodeSegmented(base: EncodeInput, plan: Array<{ first: number; count: number }>): Promise<{ ok: true; segments: number } | { ok: false; error: string }> {
  if (plan.length <= 1 || base.format === 'gif') {
    const r = await ffmpeg(base.ffmpegPath, encodeArgs(base));
    return r.ok ? { ok: true, segments: 1 } : r;
  }
  const ext = path.extname(base.out);
  const parts: string[] = [];
  try {
    for (let i = 0; i < plan.length; i++) {
      const out = `${base.out}.part${String(i + 1).padStart(3, '0')}${ext}`;
      const input = { ...base, out, startNumber: plan[i].first, frameCount: plan[i].count };
      let r = await ffmpeg(base.ffmpegPath, encodeArgs(input));
      if (!r.ok) r = await ffmpeg(base.ffmpegPath, encodeArgs(input));
      if (!r.ok) return { ok: false, error: `segment ${i + 1} of ${plan.length}: ${r.error}` };
      parts.push(out);
    }
    const list = `${base.out}.parts.txt`;
    await fs.writeFile(list, parts.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'), 'utf8');
    const joined = await ffmpeg(base.ffmpegPath, ['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', ...(base.format === 'mp4' ? ['-movflags', '+faststart'] : []), base.out]);
    await fs.rm(list, { force: true });
    return joined.ok ? { ok: true, segments: plan.length } : { ok: false, error: `joining ${plan.length} segments: ${joined.error}` };
  } finally {
    for (const p of parts) await fs.rm(p, { force: true });
  }
}

/** Encodes once, then (with maxBytes) re-encodes smaller until it fits: lower bitrate for video, fewer frames then a narrower image for GIF. */
export async function encodeWithinBudget(base: EncodeInput, maxBytes: number | undefined, durationMs: number, warnings: string[], plan?: Array<{ first: number; count: number }>): Promise<{ ok: true; segments?: number } | { ok: false; error: string }> {
  const first = plan ? await encodeSegmented(base, plan) : await ffmpeg(base.ffmpegPath, encodeArgs(base));
  if (!first.ok) return first;
  if (maxBytes === undefined || (await size(base.out)) <= maxBytes) return first;
  const attempts: EncodeInput[] = [];
  if (base.format === 'gif') {
    const f0 = base.gifFps ?? base.fps;
    for (const f of [12, 10].filter((f) => f < f0)) attempts.push({ ...base, gifFps: f });
    let w = base.width;
    for (let i = 0; i < 3; i++) {
      w = Math.max(64, Math.round(w * 0.8));
      attempts.push({ ...base, gifFps: Math.min(f0, 10), gifWidth: w });
    }
  } else {
    const kbps = Math.max(100, Math.floor(((maxBytes * 8) / (durationMs / 1000) / 1000) * 0.92));
    attempts.push({ ...base, kbps }, { ...base, kbps: Math.max(80, Math.floor(kbps * 0.75)) });
  }
  let best = { bytes: await size(base.out), input: base };
  const tmp = `${base.out}.try${path.extname(base.out)}`;
  for (const a of attempts) {
    const r = await ffmpeg(a.ffmpegPath, encodeArgs({ ...a, out: tmp }));
    if (!r.ok) continue;
    const bytes = await size(tmp);
    if (bytes < best.bytes) {
      await fs.copyFile(tmp, base.out);
      best = { bytes, input: a };
    }
    if (bytes <= maxBytes) break;
  }
  await fs.rm(tmp, { force: true });
  const how = base.format === 'gif' ? `at ${best.input.gifFps ?? base.fps} fps${best.input.gifWidth ? `, ${best.input.gifWidth}px wide` : ''}` : best.input.kbps ? `at ${best.input.kbps} kbit/s` : '';
  if (best.bytes > maxBytes) warnings.push(`${path.basename(base.out)}: ${best.bytes} bytes is still over the ${maxBytes}-byte budget at the smallest setting tried (${how}). Shorten it, lower fps, or export a smaller size.`);
  else if (best.input !== base) warnings.push(`${path.basename(base.out)}: re-encoded ${how} to fit ${maxBytes} bytes.`);
  return { ok: true };
}

export async function exportMotion(options: MotionExportOptions): Promise<MotionExportResult> {
  if (options.captionsByLanguage) {
    const invalid = validateMotionOptions(options);
    if (invalid) return fail('invalid-args', invalid);
    // One video and .vtt per language (openspec add-caption-styles): the same picture, sound and timing.
    let first: Extract<MotionExportResult, { ok: true }> | undefined;
    const files: Array<{ path: string; bytes: number; width: number; height: number }> = [];
    const languages: Array<{ lang: string; video: string; vtt?: string }> = [];
    for (const [lang, file] of Object.entries(options.captionsByLanguage)) {
      const one = await exportMotion({ ...options, captionsByLanguage: undefined, captions: file, outputSuffix: `${options.outputSuffix ?? ''}-${lang}` });
      if (!one.ok) return { ...one, error: `${lang}: ${one.error}` };
      first ??= one;
      files.push(...one.files);
      languages.push({ lang, video: one.files[0].path, vtt: one.captions?.path });
    }
    return { ...first!, files, languages, warnings: [...new Set(first!.warnings)] };
  }
  const cap = filmLengthCap({ setting: options.maxFilmSeconds });
  const invalid = validateMotionOptions(options, cap);
  if (invalid) return fail('invalid-args', invalid);
  const transparent = options.transparent === true;
  let artifact;
  try {
    artifact = await readArtifact({ workspaceRoot: options.workspaceRoot, entryPath: options.entryPath });
  } catch (err) {
    return fail('invalid-args', err instanceof Error ? err.message : String(err));
  }
  if (!artifact) return fail('not-found', `No artifact entry file found at ${options.entryPath}.`);
  if (!artifact.manifest) return fail('not-registered', `${options.entryPath} exists but isn't registered (no .artifact.json sidecar). Call register_feima_design_artifact first.`);
  const manifest = artifact.manifest;
  const renderer = typeof manifest.renderer === 'string' ? manifest.renderer : 'html';
  if (!MOTION_RENDERERS.has(renderer)) {
    return fail('unsupported-kind', `Artifacts rendered as "${renderer}" can't be exported as video. Decks: export slides as images or PDF; HyperFrames compositions render with the HyperFrames CLI.`);
  }

  const ff = await findFfmpeg(options.format, { explicitPath: options.ffmpegPath, transparent });
  if (!ff.ok) return fail(ff.code, ff.message);
  const browser = await findBrowser({ explicitPath: options.browserPath });
  if (!browser.ok) return fail('no-browser', browser.message);

  const fps = options.fps ?? (options.format === 'gif' ? 15 : 30);
  const scale = options.scale ?? 1;
  const sourceSkillId = typeof manifest.sourceSkillId === 'string' ? manifest.sourceSkillId : undefined;
  const recordedId = manifest.metadata && typeof manifest.metadata === 'object' ? (manifest.metadata as JsonRecord).format : undefined;
  const canvas = getFormat(options.preset) ?? (typeof recordedId === 'string' && getFormat(recordedId)?.medium === 'screen' ? getFormat(recordedId) : undefined);
  const aspectHint = sourceSkillId && options.lookupAspectHint ? await options.lookupAspectHint(sourceSkillId) : undefined;
  const sized = resolveExportSize({ width: options.width, height: options.height, aspectHint, sourceSkillId, canvas: canvas ? { format: canvas, source: options.preset ? 'preset' : 'recorded-format' } : undefined });
  const fluid = isFluidHtml(artifact.entryContent);

  const relEntry = path.relative(options.workspaceRoot, path.resolve(options.workspaceRoot, options.entryPath)).split(path.sep).join('/');
  const entryDir = path.posix.dirname(relEntry);
  const base = path.posix.basename(relEntry, path.posix.extname(relEntry));
  const warnings: string[] = [];
  const framesDir = await fs.mkdtemp(path.join(os.tmpdir(), 'od-motion-'));
  let session: ArtifactPageSession | undefined;
  try {
    session = await openArtifactPage({ workspaceRoot: options.workspaceRoot, relEntry, executablePath: browser.executablePath, extraArgs: SWIFTSHADER_ARGS });
    const { page } = session;
    await page.evaluateOnNewDocument(VIRTUAL_CLOCK_SCRIPT);
    // HyperFrames shader transitions: no loading overlay while a scene is captured (openspec refresh-hyperframes).
    if (isHyperframesComposition(artifact.entryContent)) await page.evaluateOnNewDocument(HYPERFRAMES_PRELOAD_SCRIPT);
    await page.setViewport({ width: sized.viewport.width, height: sized.viewport.height, deviceScaleFactor: scale });
    // A turntable keeps turning: the scene's own clock (virtual here) drives it.
    await loadPage(page, session.url, options.readyTimeoutMs ?? 15000, options.settleMs ?? 300, warnings, { still: false });
    if (fluid && canvas) await page.evaluate(applyShape, CARD_SELECTOR, { widthCss: `${canvas.width}px`, heightCss: `${canvas.height}px`, bleedCss: '0mm' });
    if (options.isolateLayer !== undefined) {
      const name = JSON.stringify(options.isolateLayer);
      await page.evaluate(`(() => { const s = document.createElement('style'); s.setAttribute('data-od-export', 'layer'); const n = CSS.escape(${name}); s.textContent = 'body * { visibility: hidden !important; } [data-od-layer="' + n + '"], [data-od-layer="' + n + '"] * { visibility: visible !important; }'; document.head.appendChild(s); })()`);
    }
    if (transparent) await page.evaluate(`(() => { const s = document.createElement('style'); s.setAttribute('data-od-export', 'transparent'); s.textContent = 'html, body { background: transparent !important; }'; document.head.appendChild(s); })()`);
    await page.evaluate('window.__odClock.advanceTo(0)');
    // A HyperFrames composition (openspec refresh-hyperframes): its paused timelines are seeked to each frame's time.
    const hyperframes = isHyperframesComposition(artifact.entryContent);
    if (hyperframes) {
      await page.evaluate(HYPERFRAMES_DRIVER_SCRIPT);
      await page.evaluate('window.__odHyperframes.seek(0)');
      const unresolved = (await page.evaluate('window.__odHyperframes.unresolvedStarts()')) as string[];
      if (unresolved.length) warnings.push(`HyperFrames clips with a start given as a reference play from 0 here: ${unresolved.slice(0, 5).join(', ')}. Give data-start in seconds.`);
      if (usesShaderTransitions(artifact.entryContent)) {
        const webgl = Boolean(await page.evaluate('window.__odHyperframes.webgl()'));
        warnings.push(`shader-transition-fallback: ${webgl ? "HyperShader's transitions composite scenes through HyperFrames' own engine, which the kit doesn't run, so they" : 'this browser has no WebGL, so the shader transitions'} may show as plain cuts here; the frames are still the same on every run. For the shader look, render with npx hyperframes@${HYPERFRAMES_RELEASE} render, or use a cross-fade (a transition without shader).`);
      }
    }
    await page.evaluate('window.__odClock.painted()');

    // Sound and captions (openspec add-video-sound-and-captions): supplied local files only.
    const decision = readAudioDecision(artifact.entryContent);
    const rawTracks = (await page.evaluate(COLLECT_AUDIO_SCRIPT)) as RawAudioTrack[];
    const sound = await resolveAudioTracks({ workspaceRoot: options.workspaceRoot, entryDir, raw: rawTracks, bed: options.audio, bedVolume: options.audioVolume });
    for (const s of sound.skipped) warnings.push(`Sound: ${skippedMessage(s)}`);
    const madeSound = hasMadeSound(artifact.entryContent);
    if (decision === 'required' && sound.tracks.length === 0 && !madeSound) {
      const named = sound.skipped.map((s) => s.src);
      return fail('no-audio-track', `The page declares od-motion-audio "required" but has no playable sound${named.length ? `: ${named.join(', ')} can't be used` : ''}. Put the sound file in the design's folder and reference it with an <audio> element, or pass audio.`);
    }
    let tracks = sound.tracks;
    const audioEncoder = options.format === 'gif' ? undefined : audioEncoderFor(options.format, ff.capabilities);
    if (tracks.length > 0 && options.format === 'gif') {
      warnings.push(`GIF has no sound: ${tracks.map((t) => t.src).join(', ')} not included. Export mp4 or webm for a film with sound.`);
      tracks = [];
    } else if (tracks.length > 0 && !audioEncoder) {
      if (decision === 'required') return fail('ffmpeg-missing-encoder', `The ffmpeg at ${ff.path} has no ${options.format === 'mp4' ? 'AAC' : 'Opus or Vorbis'} audio encoder, and the page requires sound. Install a full ffmpeg build or set OPEN_DESIGN_FFMPEG_PATH to one.`);
      warnings.push(`The ffmpeg at ${ff.path} has no ${options.format === 'mp4' ? 'AAC' : 'Opus or Vorbis'} audio encoder, so the video was written silent. Install a full ffmpeg build to include sound.`);
      tracks = [];
    }
    const pageCueEls = (await page.evaluate(COLLECT_CAPTIONS_SCRIPT)) as RawCaptionCue[];
    let cues: CaptionCue[] = cuesFromPage(pageCueEls);
    if (options.captions) {
      const capAbs = path.resolve(options.workspaceRoot, options.captions);
      const rootAbs = path.resolve(options.workspaceRoot);
      if (!capAbs.startsWith(rootAbs + path.sep)) return fail('invalid-args', `captions must be a file inside the workspace: ${options.captions}.`);
      const text = await fs.readFile(capAbs, 'utf8').catch(() => undefined);
      if (text === undefined) return fail('invalid-args', `No captions file at ${options.captions}.`);
      const parsed = parseCaptionFile(options.captions, text);
      if (parsed.length === 0) return fail('invalid-args', `${options.captions} has no cues SRT, WebVTT or a JSON transcript can give (expected "00:00:01,000 --> 00:00:03,000" lines, or segments with start, end and text in seconds).`);
      cues = [...cues, ...parsed].sort((a, b) => a.startMs - b.startMs);
    }
    if (pageCueEls.length > 0) await page.evaluate(`for (const el of document.querySelectorAll('[data-od-caption]')) el.style.display = 'none'`);

    let durationMs: number;
    let durationSource: DurationSource;
    const frameFacts = (await page.evaluate(`Array.prototype.map.call(document.querySelectorAll('[data-duration]:not(audio):not(video):not([data-od-caption])'), (el) => ({ duration: Number(el.getAttribute('data-duration')) || 0, id: el.getAttribute('data-od-id') || el.id || null }))`)) as Array<{ duration: number; id?: string | null }>;
    if (options.duration !== undefined) {
      durationMs = Math.round(options.duration * 1000);
      durationSource = 'explicit';
    } else if (hyperframes && Number(await page.evaluate('window.__odHyperframes.duration()')) > 0) {
      const s = Number(await page.evaluate('window.__odHyperframes.duration()'));
      durationMs = Math.min(cap.seconds * 1000, Math.round(s * 1000));
      durationSource = 'hyperframes';
      if (s > cap.seconds) warnings.push(`The composition runs ${s.toFixed(1)} s; the film stops at the ${cap.seconds} s cap.`);
    } else {
      const facts = (await page.evaluate(`(() => {
        const dataDurations = Array.prototype.map.call(document.querySelectorAll('[data-duration]:not(audio):not(video):not([data-od-caption])'), (el) => Number(el.getAttribute('data-duration')) || 0);
        const finiteAnimationEnds = [];
        let infiniteAnimations = 0;
        for (const a of document.getAnimations ? document.getAnimations() : []) {
          const end = a.effect && a.effect.getComputedTiming ? a.effect.getComputedTiming().endTime : 0;
          if (end === Infinity) infiniteAnimations++;
          else if (end > 0) finiteAnimationEnds.push(end);
        }
        const sceneSeconds = window.odScene && typeof window.odScene.duration === 'number' ? window.odScene.duration : undefined;
        return { dataDurations, finiteAnimationEnds, infiniteAnimations, sceneSeconds };
      })()`)) as { dataDurations: number[]; finiteAnimationEnds: number[]; infiniteAnimations: number; sceneSeconds?: number };
      const resolved = resolveDurationMs(facts, cap);
      durationMs = resolved.ms;
      durationSource = resolved.source;
      if (resolved.note) warnings.push(resolved.note);
    }

    // Clips (openspec add-video-clips): cut into frames by ffmpeg and shown frame by frame on the virtual clock.
    let clips: PreparedClip[] = [];
    const clipMarkup = clipsInHtml(artifact.entryContent);
    if (clipMarkup.length > 0) {
      const prepared = await prepareClips({ ffmpegPath: ff.path, workspaceRoot: options.workspaceRoot, entryDir, clips: clipMarkup, fps, maxWidth: Math.round(sized.viewport.width * scale), dir: framesDir });
      if ('error' in prepared) return fail(prepared.error.code === 'missing' ? 'not-found' : 'invalid-args', prepared.error.message);
      clips = prepared.clips;
      await page.evaluate(SWAP_CLIPS_SCRIPT);
      if (durationSource === 'default' && options.duration === undefined) {
        durationMs = Math.min(cap.seconds * 1000, Math.round(Math.max(...clips.map((c) => c.startS + c.playS)) * 1000));
        durationSource = 'clips';
      }
      for (const c of clips) {
        if (c.track && options.format !== 'gif' && audioEncoder && !options.silent) tracks = [...tracks, c.track];
      }
    }

    // Sound made in code (openspec add-film-sound-choice): rendered for the whole film, then cut like any track.
    let soundCues: Array<{ cue: string; at: number }> | undefined;
    if (options.silent) tracks = [];
    if (madeSound && !options.silent) {
      if (options.format === 'gif') warnings.push('GIF has no sound: the sound made in code was not included. Export mp4, webm or mov for a film with sound.');
      else if (!audioEncoder) warnings.push(`The ffmpeg at ${ff.path} has no audio encoder for ${options.format.toUpperCase()}, so the sound made in code was left out.`);
      else {
        const made = await renderMadeSound(page as unknown as { evaluate: (s: string) => Promise<unknown> }, durationMs / 1000, framesDir);
        warnings.push(...made.warnings);
        soundCues = made.cues;
        if (made.track) tracks = [...tracks, made.track];
      }
    }

    // A scene or range (openspec add-longer-films-and-cut-exports): capture only that part of the film.
    const filmMs = durationMs;
    const part = resolveFilmPart({ scene: options.scene, range: options.range, frames: filmFrames(frameFacts), filmMs });
    if ('error' in part) return fail('invalid-args', part.error);
    const cut = part.startMs > 0 || part.endMs < filmMs;
    const startMs = part.startMs;
    durationMs = part.endMs - part.startMs;
    if (cut) {
      tracks = shiftTracks(tracks, startMs / 1000);
    }
    const partCues: CaptionCue[] = cut
      ? cues.filter((c) => c.endMs > part.startMs && c.startMs < part.endMs).map((c) => ({ ...c, startMs: Math.max(0, c.startMs - startMs), endMs: Math.min(durationMs, c.endMs - startMs) }))
      : cues;

    // Capture region: the design's card when it has one, else the viewport.
    const card = await page.$(CARD_SELECTOR);
    const box = card ? await card.boundingBox() : null;
    const clip = box && box.width >= 1 && box.height >= 1 ? { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) } : { x: 0, y: 0, width: sized.viewport.width, height: sized.viewport.height };
    const frameExt: 'jpg' | 'png' = options.format === 'gif' || transparent ? 'png' : 'jpg';
    const total = Math.max(1, Math.round((durationMs / 1000) * fps));
    const burn = partCues.length > 0 && options.burnCaptions !== false;
    let captionStyle: CaptionStyle = options.captionStyle ?? 'plain';
    if (burn && WORD_TIMED_STYLES.has(captionStyle) && !cues.some((c) => c.words && c.words.length > 0)) {
      warnings.push(`caption-no-word-times: ${captionStyle} needs word times (WebVTT inline timestamps such as "<00:00:01.200>", or a JSON transcript with words); the captions have none, so they were drawn plain. The kit doesn't transcribe audio.`);
      captionStyle = 'plain';
    }
    if (burn) await page.evaluate(installCaptionOverlay, { cues, clip, safe: captionSafeArea(clip.width, clip.height, canvas?.safeInset), hideSource: true, style: captionStyle, position: options.captionPosition, size: options.captionSize });
    const probed = new Set<number>();
    const lowContrast = new Map<number, number>();
    const covered = new Map<number, number>();
    for (const w of captionTimingWarnings(partCues, durationMs)) warnings.push(`${w.check}: ${w.message}`);
    const outside = new Set<number>();
    const shownClipFrame = new Map<number, number>();
    for (let i = 0; i < total; i++) {
      if (options.isCancelled?.()) return fail('cancelled', 'Export cancelled.');
      const t = startMs + (i * 1000) / fps;
      await page.evaluate(`window.__odClock.advanceTo(${t})`);
      if (hyperframes) await page.evaluate(`window.__odHyperframes.seek(${t / 1000})`);
      for (const c of clips) {
        const k = clipFrameAt(c, t, fps);
        if (shownClipFrame.get(c.index) !== k) {
          shownClipFrame.set(c.index, k);
          await page.evaluate(showClipFrameScript(c.index, `data:image/jpeg;base64,${(await fs.readFile(c.frames[k])).toString('base64')}`));
        }
      }
      const shown = burn ? ((await page.evaluate(`window.__odCaptions.show(${t})`)) as CaptionShowResult) : undefined;
      if (shown && shown.cue >= 0) {
        if (shown.outside) outside.add(shown.cue);
        if (shown.covers && !covered.has(shown.cue)) covered.set(shown.cue, t);
      }
      await page.evaluate('window.__odClock.painted()');
      // Contrast of each cue against what is under it, once per cue (openspec add-caption-styles).
      if (shown && shown.cue >= 0 && !probed.has(shown.cue)) {
        probed.add(shown.cue);
        const ratio = await captionContrast(page, clip);
        if (ratio !== undefined && ratio < MIN_CAPTION_CONTRAST) lowContrast.set(shown.cue, ratio);
      }
      const shot = await page.screenshot(frameExt === 'png' ? { type: 'png', clip, omitBackground: transparent } : { type: 'jpeg', quality: 92, clip });
      await fs.writeFile(path.join(framesDir, `frame-${String(i + 1).padStart(5, '0')}.${frameExt}`), shot);
      options.onProgress?.(i + 1, total);
    }
    for (const [i, ratio] of lowContrast) warnings.push(`caption-low-contrast: the caption at ${(cues[i].startMs / 1000).toFixed(2)}s ("${cues[i].text.slice(0, 40)}") is ${ratio.toFixed(1)}:1 against the frame under it; it needs ${MIN_CAPTION_CONTRAST}:1. Use captionStyle "boxed" or "lower-third", or move it with captionPosition.`);
    for (const [i, at] of covered) warnings.push(`caption-covers-focus: the caption at ${(at / 1000).toFixed(2)}s ("${cues[i].text.slice(0, 40)}") sits over an element marked data-od-focus; move it with captionPosition or shorten it.`);
    for (const i of outside) warnings.push(`caption-outside-safe-area: the caption at ${(cues[i].startMs / 1000).toFixed(2)}s ("${cues[i].text.slice(0, 40)}") doesn't fit inside the safe area; shorten or split it.`);
    const workers = Number(await page.evaluate('window.__odClock.workers()'));
    if (workers > 0) warnings.push('The page starts a Web Worker, whose timers run on real time: anything it animates may not match the frames.');
    if (await page.$('video:not([data-od-clip])')) warnings.push('The page has a <video> element; it shows whatever frame it is on, not one synced to the export.');
    await session.close();
    session = undefined;

    const width = Math.round(clip.width * scale);
    const height = Math.round(clip.height * scale);
    const partName = part.scene !== undefined ? `-scene-${part.scene}` : cut ? `-${s2(startMs / 1000)}s-${s2(part.endMs / 1000)}s` : '';
    const outName = `${base}${partName}${options.outputSuffix ?? ''}`;
    const relOut = path.posix.join(entryDir, 'exports', `${outName}.${options.format}`);
    const absOut = path.join(options.workspaceRoot, relOut);
    await fs.mkdir(path.dirname(absOut), { recursive: true });
    // A share format's platform video limit is the byte budget when none is given (Dribbble: 20 MB).
    const platformBudgets = platformsForFormat(canvas?.id).map((p) => p.video?.maxBytes).filter((n): n is number => n !== undefined);
    const fullBudget = options.maxBytes ?? (platformBudgets.length ? Math.min(...platformBudgets) : undefined);
    // Leave room for the sound in a byte budget (192 kbit/s AAC, 160 kbit/s Opus).
    const audioBytes = tracks.length > 0 ? Math.ceil(((audioEncoder === 'aac' ? 192 : 160) * 1000 * (durationMs / 1000)) / 8) : 0;
    const budget = fullBudget === undefined ? undefined : Math.max(Math.floor(fullBudget * 0.1), fullBudget - audioBytes);
    const plan = segmentPlan(total, fps, durationMs);
    const encoded = await encodeWithinBudget(
      { ffmpegPath: ff.path, format: options.format, webmCodec: ff.webmCodec, framesDir, frameExt, fps, width, loop: options.loop ?? true, out: absOut, transparent },
      budget,
      durationMs,
      warnings,
      plan,
    );
    if (!encoded.ok) return fail('encode-failed', `ffmpeg (${ff.path}) failed: ${encoded.error}`);
    let audio: { tracks: string[]; lufs: number; peakDb?: number } | undefined;
    let stems: Array<{ file: string; src: string; origin: 'supplied' | 'made' | 'clip' }> | undefined;
    let soundKind: 'made' | 'supplied' | 'both' | 'none' = 'none';
    if (tracks.length > 0 && audioEncoder) {
      const filmS = durationMs / 1000;
      const sources = await Promise.all(tracks.map((t) => probeDurationS(ff.path, t.abs)));
      for (const c of clippedTracks(tracks, filmS, sources)) warnings.push(`audio-clipped: ${c}`);
      if (options.stemsDir) {
        stems = [];
        await fs.mkdir(options.stemsDir, { recursive: true });
        for (const [i, tr] of tracks.entries()) {
          const name = `${String(i + 1).padStart(2, '0')}-${tr.origin === 'made' ? 'made-sound' : path.basename(tr.src).replace(/\.[^.]+$/, '').replace(/[^\w.-]+/g, '-')}.wav`;
          const w = await writeStem(ff.path, tr, filmS, sources[i], path.join(options.stemsDir, name));
          if (w.ok) stems.push({ file: name, src: tr.src, origin: tr.origin ?? 'supplied' });
          else warnings.push(`Stem for ${tr.src} not written: ${w.stderr.trim().split('\n').pop()}`);
        }
      }
      const graph = audioFilterGraph(tracks, filmS, sources);
      if (graph) {
        const used = tracks.filter((t, i) => t.startS < filmS && (sources[i] ?? 1) > 0);
        const muxed = `${absOut}.mux${path.extname(absOut)}`;
        const r = await ffmpeg(ff.path, muxArgs({ video: absOut, tracks, graph, encoder: audioEncoder, filmS, out: muxed }));
        if (!r.ok) {
          await fs.rm(muxed, { force: true });
          return fail('encode-failed', `ffmpeg (${ff.path}) couldn't mix the sound: ${r.error}`);
        }
        await fs.rename(muxed, absOut);
        const probe = await probeAudio(ff.path, absOut);
        if (!probe.ok) {
          const why = probe.reason === 'missing' ? 'has no audio stream' : `is silent (${probe.lufs === -Infinity ? '-inf' : probe.lufs?.toFixed(1)} LUFS)`;
          if (decision === 'required') return fail('audio-silent', `${relOut} was written but its sound ${why}. Check the tracks: ${used.map((t) => t.src).join(', ')}.`);
          warnings.push(`The exported sound ${why}; check ${used.map((t) => t.src).join(', ')}.`);
        } else {
          audio = { tracks: used.map((t) => t.src), lufs: probe.lufs, peakDb: probe.peakDb };
          const supplied = used.filter((t) => t.origin !== 'made');
          if (supplied.length > 0) warnings.push(`Sound: ${supplied.map((t) => t.src).join(', ')}. Confirm with the user that they may use ${supplied.length === 1 ? 'this track' : 'these tracks'} wherever the film will be published.`);
          const madeUsed = used.some((t) => t.origin === 'made');
          soundKind = madeUsed && supplied.length > 0 ? 'both' : madeUsed ? 'made' : 'supplied';
        }
      }
    }
    let captionsOut: { path: string; cues: number; burned: boolean } | undefined;
    if (partCues.length > 0) {
      const relVtt = path.posix.join(entryDir, 'exports', `${outName}.vtt`);
      await fs.writeFile(path.join(options.workspaceRoot, relVtt), toVtt(partCues), 'utf8');
      captionsOut = { path: relVtt, cues: partCues.length, burned: burn };
    }
    const bytes = await size(absOut);
    const motionDoc = await readMotionDoc(options.workspaceRoot, relEntry);
    for (const f of platformLimitFindings(canvas?.id, { path: relOut, kind: 'video', bytes, width })) warnings.push(`${f.severity === 'error' ? 'Over a platform limit' : 'Platform note'}: ${f.message}`);
    if (options.recordExport !== false) {
      try {
        await writeArtifactManifest({
          workspaceRoot: options.workspaceRoot,
          entryPath: options.entryPath,
          artifactManifest: { ...manifest, metadata: mergeExportRecords(manifest.metadata, [{ path: relOut, width, height, scale, format: options.format, exportedAt: new Date().toISOString() }]) },
        });
      } catch (err) {
        warnings.push(`Exported, but couldn't record the export in the manifest: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    return {
      ok: true,
      motion: options.format,
      files: [{ path: relOut, bytes, width, height }],
      fps,
      frames: total,
      durationMs,
      durationSource,
      warnings,
      ffmpegPath: ff.path,
      browserPath: browser.browserURL ?? browser.executablePath,
      ...(audio ? { audio } : {}),
      sound: soundKind,
      ...(stems ? { stems } : {}),
      ...(partCues.length ? { cueList: partCues.map((c) => ({ startMs: c.startMs, endMs: c.endMs, text: c.text })) } : {}),
      ...(soundCues && soundCues.length ? { soundCues } : {}),
      ...(captionsOut ? { captions: captionsOut } : {}),
      ...(cut ? { part: { startMs: part.startMs, endMs: part.endMs, ...(part.scene !== undefined ? { scene: part.scene } : {}) } } : {}),
      ...(encoded.segments && encoded.segments > 1 ? { segments: encoded.segments } : {}),
      cap,
      ...(motionDoc ? { motionDoc: motionDoc.path } : {}),
    };
  } catch (err) {
    return fail('capture-failed', `Motion export failed using ${browser.browserURL ?? browser.executablePath}: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    await session?.close();
    await fs.rm(framesDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

const s2 = (n: number): string => String(Number(n.toFixed(2)));

const SOURCE_TEXT: Record<DurationSource, string> = {
  explicit: 'the duration you passed',
  hyperframes: "the HyperFrames composition's data-duration (or its longest timeline)",
  'data-duration': "the frames' data-duration values",
  '3d-scene': "the 3D scene's camera path (odScene.duration)",
  animations: 'the longest CSS/Web animation',
  default: 'the default',
  moment: 'the time the moment took to play',
  clips: 'where the last clip ends',
};

export function formatMotionExportResult(result: MotionExportResult): string {
  if (!result.ok) return `Export failed (${result.code}): ${result.error}`;
  if (result.package) {
    const inner = formatMotionExportResult({ ...result, package: undefined, files: result.files.slice(1) });
    return [`Video hand-off package: ${result.package.path} (${(result.files[0].bytes / 1024 / 1024).toFixed(1)} MB) with ${result.package.contents.join(', ')}. Its README.txt has the specs, a timecoded cue list and import steps for Descript, CapCut, Premiere Pro, DaVinci Resolve and Final Cut Pro. The film inside:`, inner].join('\n');
  }
  if (result.moments) {
    const lines = [`Recorded ${result.files.length} moment clip(s) as ${result.motion.toUpperCase()}:`];
    for (const m of result.moments) {
      if (m.clip) {
        const f = result.files.find((x) => x.path === m.clip);
        lines.push(`- ${m.title}: ${m.clip}${f ? ` (${f.width}×${f.height}px, ${(f.bytes / 1024).toFixed(0)} KB, ${((m.durationMs ?? 0) / 1000).toFixed(1)}s)` : ''}; key frame ${m.keyFrame}`);
      } else {
        lines.push(`- ${m.title}: not recorded (${m.skipped}).`);
      }
    }
    lines.push('The key frames are PNG stills of where each moment ends, for a PDF or an email; link the clips beside them.');
    if (result.warnings.length > 0) lines.push('Warnings:', ...result.warnings.map((w) => `- ${w}`));
    return lines.join('\n');
  }
  const f = result.files[0];
  const lines = [
    `Exported ${result.motion.toUpperCase()}:`,
    `- ${f.path} — ${f.width}×${f.height}px, ${(f.bytes / 1024).toFixed(0)} KB`,
    `${(result.durationMs / 1000).toFixed(2)}s at ${result.fps} fps (${result.frames} frames); duration from ${SOURCE_TEXT[result.durationSource]}.`,
  ];
  if (result.part) lines.push(`Part: ${result.part.scene !== undefined ? `scene ${result.part.scene}, ` : ''}${(result.part.startMs / 1000).toFixed(2)}s to ${(result.part.endMs / 1000).toFixed(2)}s of the film; sound and captions start at 0.`);
  if (result.motionDoc) lines.push(`Motion document: ${result.motionDoc} (keep it with the film; it travels in a hand-off package).`);
  if (result.segments) lines.push(`Rendered in ${result.segments} segments and joined without re-encoding.`);
  if (result.audio) lines.push(`Sound (${result.sound === 'both' ? 'supplied and made in code' : result.sound === 'made' ? 'made in code' : 'supplied'}): ${result.audio.tracks.length} track(s) mixed, ${result.audio.lufs.toFixed(1)} LUFS integrated${result.audio.peakDb !== undefined && Number.isFinite(result.audio.peakDb) ? `, peak ${result.audio.peakDb.toFixed(1)} dBFS` : ''}.`);
  else if (result.motion !== 'gif') lines.push("Sound: none (silent video). Sound is the user's choice: their own file (put it in the design's folder and add an <audio> element, or pass audio), or sound made in code (<audio-cue data-cue=\"whoosh\" data-start=\"4.2\"> from the cue library). Ask once if they haven't said.");
  if (result.languages) {
    lines.push(`Caption languages (${result.languages.length}), the same picture and timing:`);
    for (const l of result.languages) lines.push(`- ${l.lang}: ${l.video}${l.vtt ? ` and ${l.vtt}` : ''}`);
  } else if (result.captions) lines.push(`Captions: ${result.captions.cues} cue(s)${result.captions.burned ? ' burned in' : ''}; sidecar ${result.captions.path}.`);
  if (result.warnings.length > 0) lines.push('Warnings:', ...result.warnings.map((w) => `- ${w}`));
  return lines.join('\n');
}
