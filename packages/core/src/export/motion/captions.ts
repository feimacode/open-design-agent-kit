// Captions for video exports (openspec add-video-sound-and-captions). Cues
// come from an SRT or WebVTT file passed as `captions`, or from elements in
// the page marked `data-od-caption` with `data-start` and `data-duration`
// (seconds). They are drawn in the page as an overlay on the virtual clock,
// before each frame is captured, so they use the design system's web fonts and
// colours and the timestamped check can see them. A `.vtt` sidecar is always
// written beside the video.

export interface CaptionWord {
  startMs: number;
  text: string;
}

export interface CaptionCue {
  startMs: number;
  endMs: number;
  text: string;
  /** Word start times (openspec add-caption-styles): from WebVTT inline timestamps or a JSON transcript. */
  words?: CaptionWord[];
}

/** Caption looks (openspec add-caption-styles); every colour comes from the design system's readable pairs. */
export const CAPTION_STYLES = ['plain', 'boxed', 'lower-third', 'karaoke', 'pop', 'outline'] as const;
export type CaptionStyle = (typeof CAPTION_STYLES)[number];
export const CAPTION_POSITIONS = ['bottom', 'middle', 'top'] as const;
export type CaptionPosition = (typeof CAPTION_POSITIONS)[number];
export const CAPTION_SIZES = ['s', 'm', 'l'] as const;
export type CaptionSize = (typeof CAPTION_SIZES)[number];
/** Text against what is under it (WCAG AA for body text). */
export const MIN_CAPTION_CONTRAST = 4.5;
/** Styles that need word times. */
export const WORD_TIMED_STYLES: ReadonlySet<CaptionStyle> = new Set(['karaoke', 'pop']);

/** Above this many characters a second a cue is hard to read (`caption-too-fast`). */
export const MAX_CAPTION_CPS = 20;

function parseTimestamp(s: string): number | undefined {
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})$/.exec(s.trim());
  if (!m) return undefined;
  return (Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3])) * 1000 + Number(m[4].padEnd(3, '0'));
}

/** Parses SRT or WebVTT text (sniffed from a `WEBVTT` header) into cues; tags such as `<i>` are dropped. */
export function parseCaptions(text: string): CaptionCue[] {
  const cues: CaptionCue[] = [];
  const blocks = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block.split('\n').filter((l) => l.trim() !== '');
    const at = lines.findIndex((l) => l.includes('-->'));
    if (at < 0) continue;
    const [a, b] = lines[at].split('-->');
    const start = parseTimestamp(a);
    const end = parseTimestamp(b.trim().split(/\s+/)[0]);
    if (start === undefined || end === undefined || end <= start) continue;
    const raw = lines.slice(at + 1).join('\n');
    const clean = (s: string) => s.replace(/<[^>]+>/g, '').replace(/\{\\[^}]*\}/g, '');
    const body = clean(raw).trim();
    if (!body) continue;
    const words = inlineWordTimes(raw, start, clean);
    cues.push({ startMs: start, endMs: end, text: body, ...(words ? { words } : {}) });
  }
  return cues.sort((x, y) => x.startMs - y.startMs);
}

/** Word times from WebVTT inline timestamps (`Hello <00:00:01.200>world`): each word starts at the last timestamp before it. */
function inlineWordTimes(raw: string, cueStart: number, clean: (s: string) => string): CaptionWord[] | undefined {
  if (!/<\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3}>/.test(raw)) return undefined;
  const words: CaptionWord[] = [];
  let at = cueStart;
  for (const part of raw.split(/(<\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3}>)/)) {
    const ts = /^<(.+)>$/.exec(part);
    if (ts) {
      const ms = parseTimestamp(ts[1]);
      if (ms !== undefined) at = ms;
      continue;
    }
    for (const w of clean(part).split(/\s+/).filter(Boolean)) words.push({ startMs: at, text: w });
  }
  return words.length > 0 ? words : undefined;
}

/**
 * A JSON transcript: Whisper-style `{ segments: [{ start, end, text, words: [{ word, start, end }] }] }`, a bare
 * array of segments, or `{ words: [...] }` alone (grouped into cues of up to 7 words or 3 seconds). Times are
 * seconds (`start`, `end`) or milliseconds (`startMs`, `endMs`).
 */
export function parseTranscriptJson(text: string): CaptionCue[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return [];
  }
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined);
  const ms = (o: Record<string, unknown>, key: 'start' | 'end') => {
    const m = num(o[`${key}Ms`]);
    if (m !== undefined) return Math.round(m);
    const s = num(o[key]) ?? num(o[`${key}_time`]);
    return s === undefined ? undefined : Math.round(s * 1000);
  };
  const wordsOf = (arr: unknown): CaptionWord[] =>
    Array.isArray(arr)
      ? arr.flatMap((w) => {
          if (!w || typeof w !== 'object') return [];
          const o = w as Record<string, unknown>;
          const s = ms(o, 'start');
          const tx = String(o.word ?? o.text ?? '').trim();
          return s === undefined || !tx ? [] : [{ startMs: s, text: tx }];
        })
      : [];
  const root = data as Record<string, unknown> | unknown[];
  const segments = Array.isArray(root) ? root : Array.isArray(root?.segments) ? (root.segments as unknown[]) : undefined;
  const cues: CaptionCue[] = [];
  if (segments) {
    for (const seg of segments) {
      if (!seg || typeof seg !== 'object') continue;
      const o = seg as Record<string, unknown>;
      const words = wordsOf(o.words);
      const start = ms(o, 'start') ?? words[0]?.startMs;
      const end = ms(o, 'end');
      const body = String(o.text ?? words.map((w) => w.text).join(' ')).trim();
      if (start === undefined || end === undefined || end <= start || !body) continue;
      cues.push({ startMs: start, endMs: end, text: body, ...(words.length ? { words } : {}) });
    }
  } else if (!Array.isArray(root) && Array.isArray(root?.words)) {
    const rawWords = (root.words as unknown[]).filter((w): w is Record<string, unknown> => !!w && typeof w === 'object' && wordsOf([w]).length === 1);
    const words = wordsOf(rawWords);
    const ends = rawWords.map((w) => ms(w, 'end'));
    let group: CaptionWord[] = [];
    let groupEnd = 0;
    const flush = () => {
      if (group.length) cues.push({ startMs: group[0].startMs, endMs: Math.max(groupEnd, group[group.length - 1].startMs + 300), text: group.map((w) => w.text).join(' '), words: group });
      group = [];
    };
    words.forEach((w, i) => {
      if (group.length >= 7 || (group.length && w.startMs - group[0].startMs >= 3000)) flush();
      group.push(w);
      groupEnd = ends[i] ?? w.startMs + 300;
    });
    flush();
  }
  return cues.sort((x, y) => x.startMs - y.startMs);
}

/** Reads a caption file by its name and content: JSON transcripts, else SRT or WebVTT. */
export function parseCaptionFile(name: string, text: string): CaptionCue[] {
  const trimmed = text.replace(/^\uFEFF/, '').trimStart();
  return /\.json$/i.test(name) || trimmed.startsWith('{') || trimmed.startsWith('[') ? parseTranscriptJson(trimmed) : parseCaptions(text);
}

function vttTime(ms: number): string {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const r = Math.round(ms % 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(r).padStart(3, '0')}`;
}

/** The cues as an SRT file (for editors that take SRT; word times are dropped). */
export function toSrt(cues: CaptionCue[]): string {
  const time = (ms: number) => vttTime(ms).replace('.', ',');
  return cues.map((c, i) => `${i + 1}\n${time(c.startMs)} --> ${time(c.endMs)}\n${c.text}\n`).join('\n');
}

/** The cues as a WebVTT file, for the sidecar. */
export function toVtt(cues: CaptionCue[]): string {
  const body = (c: CaptionCue) => (c.words && c.words.length ? c.words.map((w, i) => (i === 0 || w.startMs === c.words![i - 1].startMs ? w.text : `<${vttTime(w.startMs)}>${w.text}`)).join(' ') : c.text);
  return ['WEBVTT', '', ...cues.map((c, i) => `${i + 1}\n${vttTime(c.startMs)} --> ${vttTime(c.endMs)}\n${body(c)}\n`)].join('\n');
}

/** Cue elements as the page marks them (`data-od-caption`, seconds). */
export interface RawCaptionCue {
  start?: string | null;
  duration?: string | null;
  text: string;
}

export function cuesFromPage(raw: RawCaptionCue[]): CaptionCue[] {
  const out: CaptionCue[] = [];
  for (const r of raw) {
    const start = Number(r.start);
    const duration = Number(r.duration);
    const text = r.text.replace(/\s+/g, ' ').trim();
    if (!text || !Number.isFinite(start) || !Number.isFinite(duration) || duration <= 0) continue;
    out.push({ startMs: Math.round(start * 1000), endMs: Math.round((start + duration) * 1000), text });
  }
  return out.sort((a, b) => a.startMs - b.startMs);
}

/** Reads `data-od-caption` cues from HTML source (for the check). */
export function captionCuesInHtml(html: string): CaptionCue[] {
  const raw: RawCaptionCue[] = [];
  for (const m of html.matchAll(/<(\w+)\b([^>]*\bdata-od-caption\b[^>]*)>([\s\S]*?)<\/\1>/gi)) {
    const attr = (name: string): string | null => {
      const r = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(m[2]);
      return r ? (r[1] ?? r[2] ?? r[3] ?? '') : null;
    };
    const own = attr('data-od-caption');
    raw.push({ start: attr('data-start'), duration: attr('data-duration'), text: own && own.trim() ? own : m[3].replace(/<[^>]+>/g, ' ') });
  }
  return cuesFromPage(raw);
}

/** In the page: `data-od-caption` cues. String form: core compiles without DOM types. */
export const COLLECT_CAPTIONS_SCRIPT = `Array.prototype.map.call(document.querySelectorAll('[data-od-caption]'), (el) => {
  const own = el.getAttribute('data-od-caption');
  return { start: el.getAttribute('data-start'), duration: el.getAttribute('data-duration'), text: own && own.trim() ? own : (el.textContent || '') };
})`;

/** `caption-too-fast` and cues outside the film, as warning messages. */
export function captionTimingWarnings(cues: CaptionCue[], filmMs?: number): Array<{ check: 'caption-too-fast' | 'caption-after-end'; message: string }> {
  const out: Array<{ check: 'caption-too-fast' | 'caption-after-end'; message: string }> = [];
  for (const c of cues) {
    const seconds = (c.endMs - c.startMs) / 1000;
    const cps = c.text.replace(/\s+/g, ' ').length / seconds;
    if (cps > MAX_CAPTION_CPS) out.push({ check: 'caption-too-fast', message: `Caption at ${(c.startMs / 1000).toFixed(2)}s ("${c.text.slice(0, 40)}${c.text.length > 40 ? '…' : ''}") is ${cps.toFixed(0)} characters a second; keep it at or under ${MAX_CAPTION_CPS} by showing it longer or splitting it.` });
    if (filmMs !== undefined && c.startMs >= filmMs) out.push({ check: 'caption-after-end', message: `Caption at ${(c.startMs / 1000).toFixed(2)}s starts after the film ends (${(filmMs / 1000).toFixed(2)}s).` });
  }
  return out;
}

/** Where captions sit in a frame: the format's safe inset at the sides and top, and more at the bottom of a tall (9:16) frame, where platform buttons and text sit. */
export function captionSafeArea(width: number, height: number, safeInset?: number): { left: number; right: number; top: number; bottom: number } {
  const inset = safeInset ?? Math.round(Math.min(width, height) * 0.05);
  const bottom = height / width >= 1.7 ? Math.round(height * 0.2) : Math.max(inset, Math.round(height * 0.08));
  return { left: inset, right: inset, top: inset, bottom };
}

/** What the caption layer reports for a moment: the cue shown, and whether it leaves the safe area or covers a focus element. */
export interface CaptionShowResult {
  cue: number;
  outside: boolean;
  covers: boolean;
}

/**
 * Installs the caption layer over the capture region; then `window.__odCaptions.show(ms)` shows the cue at that
 * time and returns a CaptionShowResult (cue -1 when none shows). `probe()` returns the shown text's colour, the
 * band's colour when the style has an opaque band, and the text's box, for the contrast check; `hide(bool)`
 * hides the layer for a sample of what is under it. Passed to page.evaluate as a function (it runs in the page).
 */
export function installCaptionOverlay(input: { cues: CaptionCue[]; clip: { x: number; y: number; width: number; height: number }; safe: { left: number; right: number; top: number; bottom: number }; hideSource: boolean; style?: CaptionStyle; position?: CaptionPosition; size?: CaptionSize }): void {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- core compiles without DOM lib types
  const w = globalThis as unknown as { document: any; getComputedStyle: any; __odCaptions?: unknown };
  const doc = w.document;
  const style = input.style ?? 'plain';
  const position = input.position ?? 'bottom';
  if (input.hideSource) for (const el of doc.querySelectorAll('[data-od-caption]')) (el as { style: { display: string } }).style.display = 'none';
  const layer = doc.createElement('div');
  layer.setAttribute('data-od-caption-layer', style);
  const short = Math.min(input.clip.width, input.clip.height);
  const scale = input.size === 's' ? 0.035 : input.size === 'l' ? 0.06 : 0.045;
  const fontPx = Math.max(14, Math.round(short * scale * (style === 'pop' ? 1.6 : 1)));
  const align = position === 'top' ? 'flex-start' : position === 'middle' ? 'center' : 'flex-end';
  const justify = style === 'lower-third' ? 'flex-start' : 'center';
  layer.style.cssText = `position:fixed;left:${input.clip.x}px;top:${input.clip.y}px;width:${input.clip.width}px;height:${input.clip.height}px;pointer-events:none;z-index:2147483647;display:flex;align-items:${align};justify-content:${justify};box-sizing:border-box;padding:${input.safe.top}px ${input.safe.right}px ${input.safe.bottom}px ${input.safe.left}px;`;
  const box = doc.createElement('div');
  const font = 'font-family:var(--font-body, var(--font-display, system-ui, sans-serif));';
  const pad = `${Math.round(fontPx * 0.3)}px ${Math.round(fontPx * 0.55)}px`;
  const radius = `${Math.round(fontPx * 0.25)}px`;
  // Outlined styles: the lighter of --bg and --fg as the fill and the darker as the stroke, so they read over footage in either scheme.
  const lum = (v: string) => {
    const probe = doc.createElement('i');
    probe.style.color = v;
    doc.body.appendChild(probe);
    const m = /rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(w.getComputedStyle(probe).color as string);
    probe.remove();
    return m ? 0.2126 * Number(m[1]) + 0.7152 * Number(m[2]) + 0.0722 * Number(m[3]) : 0;
  };
  const [lightInk, darkInk] = lum('var(--bg, #fff)') >= lum('var(--fg, #000)') ? ['var(--bg, #fff)', 'var(--fg, #000)'] : ['var(--fg, #fff)', 'var(--bg, #000)'];
  const stroke = `-webkit-text-stroke:${Math.max(3, Math.round(fontPx * 0.14))}px ${darkInk};paint-order:stroke fill;`;
  const looks: Record<CaptionStyle, string> = {
    plain: `text-align:center;color:var(--bg, #fff);background:color-mix(in srgb, var(--fg, #000) 86%, transparent);padding:${pad};border-radius:${radius};font-weight:600;`,
    boxed: `text-align:center;color:var(--fg, #111);background:var(--surface, var(--bg, #fff));padding:${Math.round(fontPx * 0.45)}px ${Math.round(fontPx * 0.8)}px;border-radius:${radius};font-weight:600;box-shadow:0 0 0 1px color-mix(in srgb, var(--fg, #000) 12%, transparent);`,
    'lower-third': `text-align:left;color:var(--fg, #111);background:var(--surface, var(--bg, #fff));padding:${Math.round(fontPx * 0.4)}px ${Math.round(fontPx * 0.8)}px;border-left:${Math.max(4, Math.round(fontPx * 0.22))}px solid var(--accent, currentColor);font-weight:600;max-width:72%;`,
    karaoke: `text-align:center;color:color-mix(in srgb, var(--fg, #111) 62%, var(--surface, #fff));background:var(--surface, var(--bg, #fff));padding:${pad};border-radius:${radius};font-weight:700;`,
    pop: `text-align:center;color:${lightInk};${stroke}font-weight:800;text-transform:none;letter-spacing:-0.01em;`,
    outline: `text-align:center;color:${lightInk};${stroke}font-weight:700;`,
  };
  box.style.cssText = `max-width:100%;box-sizing:border-box;white-space:pre-line;${font}font-size:${fontPx}px;line-height:1.25;visibility:hidden;${looks[style]}`;
  layer.appendChild(box);
  doc.body.appendChild(layer);
  const cues = input.cues;
  const safe = { left: input.clip.x + input.safe.left, right: input.clip.x + input.clip.width - input.safe.right, top: input.clip.y + input.safe.top, bottom: input.clip.y + input.clip.height - input.safe.bottom };
  const intersects = (a: { left: number; right: number; top: number; bottom: number }, b: { left: number; right: number; top: number; bottom: number }) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const render = (cue: CaptionCue, ms: number) => {
    while (box.firstChild) box.removeChild(box.firstChild);
    const words = cue.words ?? [];
    if (style === 'karaoke' && words.length) {
      words.forEach((wd, i) => {
        const span = doc.createElement('span');
        span.textContent = (i ? ' ' : '') + wd.text;
        if (ms >= wd.startMs) span.style.color = 'var(--accent-text, var(--accent, currentColor))';
        box.appendChild(span);
      });
      return;
    }
    if (style === 'pop' && words.length) {
      const spoken = words.filter((wd) => ms >= wd.startMs);
      const shown = spoken.slice(-2);
      const last = shown[shown.length - 1];
      const t = last ? Math.min(1, (ms - last.startMs) / 120) : 1;
      box.textContent = shown.map((wd) => wd.text).join(' ');
      box.style.transform = `scale(${(0.85 + 0.15 * t).toFixed(3)})`;
      return;
    }
    box.textContent = cue.text;
  };
  const shownAt = { ms: 0 };
  w.__odCaptions = {
    show(ms: number): CaptionShowResult {
      shownAt.ms = ms;
      const i = cues.findIndex((c) => ms >= c.startMs && ms < c.endMs);
      const cue = cues[i];
      if (!cue || (style === 'pop' && cue.words && !cue.words.some((wd) => ms >= wd.startMs))) {
        box.textContent = '';
        box.style.visibility = 'hidden';
        return { cue: -1, outside: false, covers: false };
      }
      render(cue, ms);
      box.style.visibility = 'visible';
      const r = box.getBoundingClientRect();
      const outside = r.top < safe.top - 0.5 || r.bottom > safe.bottom + 0.5 || r.left < safe.left - 0.5 || r.right > safe.right + 0.5;
      let covers = false;
      for (const el of doc.querySelectorAll('[data-od-focus]')) {
        const cs = w.getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
        const fr = el.getBoundingClientRect();
        if (fr.width > 0 && fr.height > 0 && intersects(r, fr)) covers = true;
      }
      return { cue: i, outside, covers };
    },
    probe(): { text: string; band?: string; rect: { x: number; y: number; width: number; height: number } } {
      const cs = w.getComputedStyle(box);
      const bg = cs.backgroundColor as string;
      const alpha = /rgba?\(([^)]+)\)/.exec(bg)?.[1].split(/[\s,/]+/).filter(Boolean)[3];
      const opaque = bg && bg !== 'transparent' && (alpha === undefined || Number(alpha) >= 0.85);
      const span = box.querySelector('span');
      const r = box.getBoundingClientRect();
      return { text: (span ? w.getComputedStyle(span).color : cs.color) as string, ...(opaque ? { band: bg } : {}), rect: { x: r.left, y: r.top, width: r.width, height: r.height } };
    },
    hide(hidden: boolean): void {
      layer.style.visibility = hidden ? 'hidden' : 'visible';
    },
  };
}
