// Time estimates and rehearsal timings for presenting (openspec
// add-presenter-mode). Browser-safe: the presenter view and the server's
// report use the same numbers.

/** A rehearsal the deck's manifest keeps: `metadata.rehearsal`. */
export interface Rehearsal {
  /** Seconds spent on each slide, in slide order. */
  seconds: number[];
  /** When it was recorded (ISO). */
  at: string;
}

/** Estimated seconds for a slide: 40 + 0.4 × words on the slide + 0.4 × words in its notes, 20 to 240. */
export function estimateSlideSeconds(words: number, notesWords: number): number {
  const s = 40 + 0.4 * Math.max(0, words) + 0.4 * Math.max(0, notesWords);
  return Math.round(Math.min(240, Math.max(20, s)));
}

export const countWords = (text: string): number => (text.trim() ? text.trim().split(/\s+/).length : 0);

/** Seconds per slide: a rehearsal's when it covers the slide, else the estimate. */
export function slideSeconds(slides: { words: number; notes: string }[], rehearsal?: Rehearsal): { seconds: number[]; rehearsed: boolean[] } {
  const seconds: number[] = [];
  const rehearsed: boolean[] = [];
  slides.forEach((s, i) => {
    const r = rehearsal?.seconds[i];
    const ok = typeof r === 'number' && Number.isFinite(r) && r > 0;
    seconds.push(ok ? Math.round(r) : estimateSlideSeconds(s.words, countWords(s.notes)));
    rehearsed.push(ok);
  });
  return { seconds, rehearsed };
}

/** m:ss, or h:mm:ss past an hour. */
export function formatClock(totalSeconds: number): string {
  const t = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/**
 * Slides that run long in a rehearsal: over 90 seconds and more than twice the
 * average of the other slides. 1-based slide numbers.
 */
export function longSlides(seconds: number[]): number[] {
  const out: number[] = [];
  const total = seconds.reduce((a, b) => a + b, 0);
  seconds.forEach((s, i) => {
    if (seconds.length < 2 || s <= 90) return;
    const othersAvg = (total - s) / (seconds.length - 1);
    if (s > 2 * othersAvg) out.push(i + 1);
  });
  return out;
}

/** A rehearsal record checked for the manifest; undefined when it isn't one. */
export function validRehearsal(input: unknown, slideCount?: number): Rehearsal | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const raw = (input as { seconds?: unknown }).seconds;
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 500) return undefined;
  const seconds = raw.map((n) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.min(3600, Math.round(n)) : 0));
  if (slideCount !== undefined && seconds.length !== slideCount) return undefined;
  if (!seconds.some((n) => n > 0)) return undefined;
  return { seconds, at: new Date().toISOString() };
}
