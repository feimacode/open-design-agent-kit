// Sound made in code (openspec add-film-sound-choice): a film can carry sound the agent makes instead of a
// supplied file, declared in the page with <audio-cue> elements from the kit's cue library or a
// <script type="text/od-sound" data-od-sound> block. The export renders it in the page with an
// OfflineAudioContext (faster than real time, on the film's own timeline), seeded so two exports give the same
// audio, writes it as a WAV and mixes it with any supplied tracks before loudness normalisation. Nothing is
// downloaded: every sound is synthesised from oscillators and seeded noise.
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import type { AudioTrack } from './soundtrack';

/** The kit's cue library. Lengths follow the design system's motion tokens. */
export const SOUND_CUES = ['whoosh', 'tick', 'pop', 'hit', 'riser', 'soft-bed', 'pulse-bed'] as const;
export type SoundCue = (typeof SOUND_CUES)[number];
export const MADE_SOUND_SRC = '(sound made in code)';
const SAMPLE_RATE = 48000;
/** Seconds of audio fetched from the page per call (16-bit stereo, base64). */
const CHUNK_SECONDS = 10;

/** True when the page declares sound made in code. */
export function hasMadeSound(html: string): boolean {
  return /<audio-cue\b/i.test(html) || /<script\b[^>]*\bdata-od-sound\b/i.test(html);
}

/** <audio-cue> elements as the source declares them, for the check (no browser). */
export function audioCuesInHtml(html: string): Array<{ cue: string; startS: number }> {
  const out: Array<{ cue: string; startS: number }> = [];
  for (const m of html.matchAll(/<audio-cue\b([^>]*)>/gi)) {
    const cue = /\bdata-cue\s*=\s*["']?([a-z-]+)/i.exec(m[1])?.[1] ?? '';
    const start = Number(/\bdata-start\s*=\s*["']?([\d.]+)/i.exec(m[1])?.[1] ?? 0);
    out.push({ cue, startS: start });
  }
  return out;
}

/** Unknown cue names, for a finding or a warning. */
export function unknownCues(cues: Array<{ cue: string }>): string[] {
  return [...new Set(cues.map((c) => c.cue).filter((c) => !(SOUND_CUES as readonly string[]).includes(c)))];
}

/**
 * Runs in the page: renders every <audio-cue> and data-od-sound script into one stereo buffer of `seconds`,
 * kept on window.__odMadeSound, and returns what it rendered. Built as a string so it runs as-is in the page.
 */
export function renderMadeSoundScript(seconds: number, seed = 1): string {
  return `(async () => {
  const SR = ${SAMPLE_RATE};
  const seconds = ${Math.max(0.1, seconds)};
  let s = ${seed >>> 0} || 1;
  const rand = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const css = getComputedStyle(document.documentElement);
  const token = (name, fallback) => { const v = css.getPropertyValue(name).trim(); const m = /^([\\d.]+)\\s*(ms|s)?$/.exec(v); return m ? (m[2] === 's' ? Number(m[1]) : Number(m[1]) / 1000) : fallback; };
  const tokens = { fast: token('--motion-fast', 0.15), base: token('--motion-base', 0.25), slow: token('--motion-slow', 0.45), scene: token('--motion-scene', 0.8) };
  const ctx = new OfflineAudioContext(2, Math.ceil(SR * seconds), SR);
  const master = ctx.createGain();
  master.connect(ctx.destination);
  const noiseBuffer = (len) => { const b = ctx.createBuffer(1, Math.max(1, Math.ceil(SR * len)), SR); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1; return b; };
  const env = (g, at, attack, hold, release, peak) => { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + attack); g.gain.setValueAtTime(peak, at + attack + hold); g.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release); };
  const osc = (type, f0, f1, at, len, peak, out) => { const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, at); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, at + len); env(g, at, Math.min(0.005, len / 4), 0, len, peak); o.connect(g).connect(out); o.start(at); o.stop(at + len + 0.05); };
  const noise = (at, len, peak, filterType, f0, f1, q, out) => { const n = ctx.createBufferSource(); n.buffer = noiseBuffer(len + 0.05); const f = ctx.createBiquadFilter(); f.type = filterType; f.Q.value = q; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + len); const g = ctx.createGain(); env(g, at, len * 0.35, 0, len * 0.65, peak); n.connect(f).connect(g).connect(out); n.start(at); n.stop(at + len + 0.05); };
  // A soft bed: a slow I-vi-IV-V progression (2.4 s a chord), detuned sine and triangle voices through a low-pass,
  // each chord fading into the next, so it reads as music rather than one held drone.
  const pad = (at, len, vol, out, root) => { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = 0.5; const bus = ctx.createGain(); bus.gain.setValueAtTime(0, at); bus.gain.linearRampToValueAtTime(vol, at + Math.min(1.5, len / 4)); bus.gain.setValueAtTime(vol, Math.max(at, at + len - Math.min(1.5, len / 4))); bus.gain.linearRampToValueAtTime(0, at + len); bus.connect(lp).connect(out); const prog = [[0, 1.25], [-3, 1.2], [5, 1.25], [-5, 1.25]]; const step = 2.4; const fade = 0.8; for (let t = 0, k = 0; t < len; t += step, k++) { const [semi, third] = prog[k % prog.length]; const base = root * Math.pow(2, semi / 12); const start = at + t; const end = Math.min(at + len, start + step + fade); const voices = [[base / 2, 'sine', 0.05], [base, 'triangle', 0.035], [base * third, 'sine', 0.03], [base * 1.5, 'sine', 0.028]]; for (const [f, type, level] of voices) { for (const cents of [-4, 4]) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = cents; const g = ctx.createGain(); g.gain.setValueAtTime(0, start); g.gain.linearRampToValueAtTime(level, start + fade); g.gain.setValueAtTime(level, Math.max(start + fade, end - fade)); g.gain.linearRampToValueAtTime(0, end); o.connect(g).connect(bus); o.start(start); o.stop(end); } } } };
  const cues = [];
  const unknown = [];
  for (const el of document.querySelectorAll('audio-cue')) {
    const cue = el.getAttribute('data-cue') || '';
    const at = Number(el.getAttribute('data-start') || 0);
    const vol = Math.max(0, Math.min(1, Number(el.getAttribute('data-volume') ?? 1)));
    const durAttr = Number(el.getAttribute('data-duration'));
    if (!(at >= 0) || at >= seconds) continue;
    const out = ctx.createGain();
    out.gain.value = vol;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-1, Math.min(1, Number(el.getAttribute('data-pan') || 0)));
    out.connect(pan).connect(master);
    const left = seconds - at;
    if (cue === 'whoosh') { const len = Math.min(left, durAttr > 0 ? durAttr : tokens.scene); noise(at, len, 0.5, 'bandpass', 300, 3200, 1.2, out); }
    else if (cue === 'tick') { osc('sine', 2200, 2200, at, Math.min(left, 0.035), 0.5, out); }
    else if (cue === 'pop') { const len = Math.min(left, durAttr > 0 ? durAttr : tokens.fast); osc('sine', 620, 240, at, len, 0.7, out); }
    else if (cue === 'hit') { const len = Math.min(left, durAttr > 0 ? durAttr : tokens.slow); osc('sine', 130, 45, at, len, 0.9, out); noise(at, Math.min(left, 0.08), 0.35, 'lowpass', 2500, 600, 0.7, out); }
    else if (cue === 'riser') { const len = Math.min(left, durAttr > 0 ? durAttr : tokens.scene * 3); osc('sawtooth', 180, 1200, at, len, 0.12, out); noise(at, len, 0.25, 'highpass', 400, 5000, 0.8, out); }
    else if (cue === 'soft-bed') { pad(at, Math.min(left, durAttr > 0 ? durAttr : left), 1, out, Number(el.getAttribute('data-root') || 220)); }
    else if (cue === 'pulse-bed') {
      const len = Math.min(left, durAttr > 0 ? durAttr : left);
      const bpm = Math.max(40, Math.min(200, Number(el.getAttribute('data-bpm') || 100)));
      pad(at, len, 0.6, out, Number(el.getAttribute('data-root') || 196));
      for (let t = at; t < at + len - 0.05; t += 60 / bpm) osc('sine', 110, 50, t, Math.min(0.25, at + len - t), 0.6, out);
    }
    else { unknown.push(cue); continue; }
    cues.push({ cue, at });
  }
  let scripts = 0;
  const errors = [];
  for (const el of document.querySelectorAll('script[data-od-sound]')) {
    const out = ctx.createGain();
    out.connect(master);
    try {
      const realRandom = Math.random;
      Math.random = rand;
      try { new Function('ctx', 'out', 'film', el.textContent || '')(ctx, out, { duration: seconds, tokens, random: rand }); } finally { Math.random = realRandom; }
      scripts++;
    } catch (e) { errors.push(String(e && e.message || e)); }
  }
  if (cues.length === 0 && scripts === 0) return { cues, scripts, unknown, errors, frames: 0 };
  const buf = await ctx.startRendering();
  window.__odMadeSound = [buf.getChannelData(0), buf.getChannelData(1)];
  let peak = 0;
  for (const ch of window.__odMadeSound) for (let i = 0; i < ch.length; i++) { const a = Math.abs(ch[i]); if (a > peak) peak = a; }
  return { cues, scripts, unknown, errors, frames: buf.length, peak };
})()`;
}

/** Runs in the page: 16-bit interleaved stereo frames [from, to) of the rendered buffer, base64. */
export function madeSoundChunkScript(from: number, to: number): string {
  return `(() => {
  const [l, r] = window.__odMadeSound;
  const end = Math.min(${to}, l.length);
  const n = Math.max(0, end - ${from});
  const bytes = new Uint8Array(n * 4);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < n; i++) {
    const a = Math.max(-1, Math.min(1, l[${from} + i]));
    const b = Math.max(-1, Math.min(1, r[${from} + i]));
    view.setInt16(i * 4, a < 0 ? a * 0x8000 : a * 0x7fff, true);
    view.setInt16(i * 4 + 2, b < 0 ? b * 0x8000 : b * 0x7fff, true);
  }
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
})()`;
}

/** A 16-bit PCM WAV header for `dataBytes` of stereo audio. */
export function wavHeader(dataBytes: number, sampleRate = SAMPLE_RATE, channels = 2): Buffer {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + dataBytes, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(channels, 22);
  h.writeUInt32LE(sampleRate, 24);
  h.writeUInt32LE(sampleRate * channels * 2, 28);
  h.writeUInt16LE(channels * 2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(dataBytes, 40);
  return h;
}

export interface MadeSoundResult {
  track?: AudioTrack;
  cues: Array<{ cue: string; at: number }>;
  scripts: number;
  warnings: string[];
}

/**
 * Renders the page's made sound for `seconds` of film into `<dir>/made-sound.wav` and returns it as a track
 * (origin "made"), or no track when the page declares none.
 */
export async function renderMadeSound(page: { evaluate: (script: string) => Promise<unknown> }, seconds: number, dir: string): Promise<MadeSoundResult> {
  const r = (await page.evaluate(renderMadeSoundScript(seconds))) as { cues: Array<{ cue: string; at: number }>; scripts: number; unknown: string[]; errors: string[]; frames: number; peak?: number };
  const warnings: string[] = [];
  if (r.unknown.length) warnings.push(`Sound: unknown audio-cue ${r.unknown.map((c) => `"${c}"`).join(', ')}; the cue library has ${SOUND_CUES.join(', ')}.`);
  for (const e of r.errors) warnings.push(`Sound: a data-od-sound script failed: ${e}`);
  if (r.frames === 0) return { cues: r.cues, scripts: r.scripts, warnings };
  if (r.peak !== undefined && r.peak < 1e-4) warnings.push('Sound: the sound made in code came out silent.');
  const abs = path.join(dir, 'made-sound.wav');
  const chunks: Buffer[] = [];
  const per = SAMPLE_RATE * CHUNK_SECONDS;
  for (let from = 0; from < r.frames; from += per) chunks.push(Buffer.from((await page.evaluate(madeSoundChunkScript(from, from + per))) as string, 'base64'));
  const data = Buffer.concat(chunks);
  await fs.writeFile(abs, Buffer.concat([wavHeader(data.length), data]));
  return { cues: r.cues, scripts: r.scripts, warnings, track: { src: MADE_SOUND_SRC, abs, startS: 0, volume: 1, fadeInS: 0, fadeOutS: 0, bed: true, origin: 'made' } };
}
