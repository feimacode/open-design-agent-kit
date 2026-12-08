// What the agent hears about presenting a deck (openspec add-presenter-mode):
// slides, notes coverage, the time estimate and the last rehearsal, read from
// the deck's HTML and manifest on the server.
import { load } from 'cheerio';
import { NOTES_SELECTOR, PRESENTER_CLONE_SELECTOR, SLIDE_SELECTOR } from '../../export/deck/selectors';
import { countWords, formatClock, longSlides, slideSeconds, type Rehearsal } from './timing';

export interface PresentingReport {
  slides: number;
  /** 1-based slides with speaker notes. */
  withNotes: number[];
  /** Estimated or rehearsed total, in seconds. */
  totalSeconds: number;
  rehearsal?: { at: string; totalSeconds: number; longSlides: number[] };
  note: string;
}

/** The deck's slides as presenting reads them: words without notes, and the notes. */
export function deckSlidesFromHtml(html: string): { words: number; notes: string }[] {
  const $ = load(html);
  const matched = $(SLIDE_SELECTOR)
    .toArray()
    .filter((el) => $(el).closest(PRESENTER_CLONE_SELECTOR).length === 0);
  const top = matched.filter((el) => !matched.some((other) => other !== el && $(other).find(el as never).length > 0));
  return top.map((el) => {
    const notes = $(el)
      .find(NOTES_SELECTOR)
      .toArray()
      .map((n) => $(n).text().replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    const attr = $(el).attr('data-notes')?.trim();
    const clone = $(el).clone();
    clone.find(`${NOTES_SELECTOR}, script, style, template`).remove();
    return { words: countWords(clone.text().replace(/\s+/g, ' ')), notes: [...notes, ...(attr ? [attr] : [])].join('\n') };
  });
}

/** The rehearsal in a manifest's metadata, if it is one. */
export function readRehearsal(metadata: unknown): Rehearsal | undefined {
  const r = metadata && typeof metadata === 'object' ? (metadata as { rehearsal?: unknown }).rehearsal : undefined;
  if (!r || typeof r !== 'object') return undefined;
  const { seconds, at } = r as { seconds?: unknown; at?: unknown };
  if (!Array.isArray(seconds) || !seconds.every((n) => typeof n === 'number')) return undefined;
  return { seconds: seconds as number[], at: typeof at === 'string' ? at : '' };
}

/** Notes coverage, the estimate and the rehearsal for a deck; undefined for a page with no slides. */
export function presentingReport(html: string, metadata: unknown): PresentingReport | undefined {
  const slides = deckSlidesFromHtml(html);
  if (slides.length === 0) return undefined;
  const rehearsal = readRehearsal(metadata);
  const usable = rehearsal && rehearsal.seconds.length === slides.length ? rehearsal : undefined;
  const { seconds } = slideSeconds(slides, usable);
  const totalSeconds = seconds.reduce((a, b) => a + b, 0);
  const withNotes = slides.flatMap((s, i) => (s.notes ? [i + 1] : []));
  const parts = [`${slides.length} slides, ${withNotes.length} with speaker notes.`];
  if (withNotes.length < slides.length) {
    const missing = slides.flatMap((s, i) => (s.notes ? [] : [i + 1]));
    parts.push(`No notes on slide${missing.length === 1 ? '' : 's'} ${missing.slice(0, 12).join(', ')}${missing.length > 12 ? ', …' : ''}: put notes in <aside class="notes"> inside the slide, never on it.`);
  }
  let report: PresentingReport['rehearsal'];
  if (usable) {
    const long = longSlides(usable.seconds);
    report = { at: usable.at, totalSeconds, longSlides: long };
    parts.push(`Last rehearsal${usable.at ? ` (${usable.at.slice(0, 10)})` : ''}: ${formatClock(totalSeconds)}.`);
    if (long.length) parts.push(`Running long: slide${long.length === 1 ? '' : 's'} ${long.map((n) => `${n} (${formatClock(usable.seconds[n - 1])})`).join(', ')}.`);
  } else {
    parts.push(`Estimated talk: about ${formatClock(totalSeconds)} (from words on the slides and notes; a rehearsal in the preview records real times).`);
    if (rehearsal) parts.push('The last rehearsal had a different number of slides, so it is not used.');
  }
  return { slides: slides.length, withNotes, totalSeconds, ...(report ? { rehearsal: report } : {}), note: parts.join(' ') };
}
