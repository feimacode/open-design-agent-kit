/// <reference lib="dom" />
// Present mode in the preview (openspec add-presenter-mode). The window that
// shows the deck to the audience holds the state (slide, blank, countdown,
// timers, rehearsal); a presenter window, a phone remote and keys send it
// commands. Used by the browser preview, the MCP App and VS Code: hosts that
// can't open a second window get the notes drawer in place.
import type { PresentDeckInfo } from './inPage';
import { countWords, estimateSlideSeconds, formatClock } from './timing';

export interface PresentState {
  index: number;
  count: number;
  blank: boolean;
  /** When presenting started (ms since epoch). */
  startedAt: number;
  /** When the slide on screen was reached. */
  slideAt: number;
  /** A countdown's end (ms since epoch). */
  countdownEnd?: number;
  rehearsing: boolean;
  /** Seconds per slide so far in this rehearsal. */
  rehearsal?: number[];
  /** The phone remote and follow-along links, once started. */
  remote?: RemoteLinks;
  deck?: PresentDeckInfo;
  /** Seconds per slide from the manifest's last rehearsal. */
  rehearsed?: number[];
  ended?: boolean;
  /** The last reaction from someone following along. */
  reaction?: { emoji: string; at: number };
}

export interface RemoteLinks {
  remoteUrl: string;
  followUrl: string;
  /** SVG QR codes for both links. */
  remoteQr: string;
  followQr: string;
}

export type PresentCommand =
  | { action: 'next' | 'prev' | 'first' | 'last' | 'toggle-blank' | 'end' | 'rehearse' | 'remote' | 'hello' }
  | { action: 'go'; index: number }
  | { action: 'countdown'; minutes: number };

/** What a host gives the presenter. */
export interface PresentHost {
  doc: Document;
  iframe: HTMLIFrameElement;
  /** Sends a present message to the bridge in the deck page. */
  send(message: { type: 'present'; action: 'start' | 'go' | 'blank' | 'stop'; index?: number; blank?: boolean }): void;
  /** Called before presenting (take frames off the iframe) and after (put them back). */
  prepare(): void;
  restore(): void;
  /** BroadcastChannel name shared with the presenter window (browser preview only). */
  channel?: string;
  /** Opens the presenter window; false when the browser blocked it. */
  openPresenterWindow?(): boolean;
  /** Saves a rehearsal; resolves to a message for the person. */
  saveRehearsal?(seconds: number[]): Promise<string>;
  /** The phone remote, through a room on the Feima Design server. */
  remote?: {
    start(input: { title: string; count: number }): Promise<RemoteLinks>;
    push(state: { index: number; count: number; blank: boolean; startedAt: number; notes?: string; title?: string }): void;
    stop(): void;
    /** Commands from the phone. */
    onCommand(cb: (c: PresentCommand) => void): void;
    /** Reactions from people following along. */
    onReaction(cb: (emoji: string) => void): void;
  };
  title: string;
  /** Seconds per slide from the manifest's last rehearsal, when it matches the deck. */
  rehearsed?: number[];
}

const CSS = `
html.od-present-host,html.od-present-host body{overflow:hidden!important;background:#000!important}
html.od-present-host #od-present-frame-host{position:fixed;inset:0;z-index:2147483000;background:#000}
html.od-present-host .od-present-iframe{position:fixed!important;left:0!important;top:0!important;width:100vw!important;height:100vh!important;border:0!important;transform:none!important;z-index:2147483001!important;background:#000!important;max-width:none!important;max-height:none!important}
html.od-present-host.od-present-drawer .od-present-iframe{width:calc(100vw - 360px)!important}
.od-present-hud{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483100;display:flex;gap:6px;align-items:center;padding:6px 8px;border-radius:12px;background:rgba(20,20,22,.86);color:#fff;font:500 13px/1 -apple-system,system-ui,sans-serif;opacity:0;transition:opacity .25s;box-shadow:0 6px 24px rgba(0,0,0,.35)}
.od-present-hud.on,.od-present-hud:focus-within{opacity:1}
html.od-present-drawer .od-present-hud,html.od-present-drawer .od-present-toast{left:calc(50% - 180px)}
html.od-present-drawer .od-present-countdown{right:380px}
.od-present-hud button{all:unset;cursor:pointer;padding:7px 10px;border-radius:8px;color:#fff}
.od-present-hud button:hover,.od-present-hud button:focus-visible{background:rgba(255,255,255,.14)}
.od-present-hud button[aria-pressed=true]{background:rgba(255,255,255,.22)}
.od-present-hud .od-present-pos{padding:0 8px;font-variant-numeric:tabular-nums;opacity:.85}
.od-present-drawer-panel{position:fixed;right:0;top:0;bottom:0;width:360px;z-index:2147483050;background:#151517;color:#eee;font:15px/1.5 -apple-system,system-ui,sans-serif;display:flex;flex-direction:column;box-sizing:border-box;padding:18px 20px;gap:12px;overflow:auto}
.od-present-drawer-panel h2{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#9a9aa3;margin:0}
.od-present-drawer-panel .od-present-notes{white-space:pre-wrap;font-size:17px;line-height:1.55}
.od-present-drawer-panel .od-present-times{display:flex;gap:16px;font-variant-numeric:tabular-nums;color:#cfcfd6}
.od-present-countdown{position:fixed;top:16px;right:20px;z-index:2147483100;font:700 44px/1 -apple-system,system-ui,sans-serif;color:#fff;background:rgba(0,0,0,.55);padding:10px 16px;border-radius:12px;font-variant-numeric:tabular-nums}
.od-present-qr{position:fixed;inset:0;z-index:2147483200;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;gap:28px;color:#fff;font:15px/1.4 -apple-system,system-ui,sans-serif}
.od-present-qr figure{margin:0;background:#fff;color:#111;border-radius:14px;padding:16px;text-align:center;width:260px}
.od-present-qr figure svg{width:220px;height:220px;display:block;margin:0 auto 8px}
.od-present-qr a{color:#0a58ca;word-break:break-all;font-size:12px}
.od-present-toast{position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:2147483300;background:rgba(20,20,22,.9);color:#fff;padding:8px 14px;border-radius:10px;font:14px -apple-system,system-ui,sans-serif}
`;

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Estimated seconds per slide for a deck, rehearsed times first. */
export function deckSeconds(deck: PresentDeckInfo | undefined, rehearsed?: number[]): number[] {
  if (!deck) return [];
  return deck.slides.map((s, i) => (rehearsed && rehearsed.length === deck.slides.length && rehearsed[i] > 0 ? rehearsed[i] : estimateSlideSeconds(s.words, countWords(s.notes))));
}

/** Present mode for one deck in one host. */
export class Presenter {
  state: PresentState;
  private readonly host: PresentHost;
  private bc?: BroadcastChannel;
  private hud?: HTMLElement;
  private drawer?: HTMLElement;
  private countdownEl?: HTMLElement;
  private tick?: number;
  private hideHud?: number;
  private presenterWindowOpen = false;
  private readonly cleanups: (() => void)[] = [];
  active = false;

  constructor(host: PresentHost) {
    this.host = host;
    this.state = { index: 0, count: 0, blank: false, startedAt: Date.now(), slideAt: Date.now(), rehearsing: false, rehearsed: host.rehearsed };
  }

  /** Starts presenting at `index`; the bridge answers with present-info. */
  start(index = 0, opts: { presenterWindow?: boolean; rehearse?: boolean } = {}): void {
    if (this.active) return;
    this.active = true;
    const { doc, iframe } = this.host;
    this.host.prepare();
    if (!doc.getElementById('od-present-css')) {
      const style = doc.createElement('style');
      style.id = 'od-present-css';
      style.textContent = CSS;
      doc.head.appendChild(style);
    }
    doc.documentElement.classList.add('od-present-host');
    iframe.classList.add('od-present-iframe');
    this.state = { ...this.state, index, blank: false, startedAt: Date.now(), slideAt: Date.now(), rehearsing: !!opts.rehearse, rehearsal: opts.rehearse ? [] : undefined, ended: false };
    this.host.send({ type: 'present', action: 'start', index });
    void doc.documentElement.requestFullscreen?.().catch(() => undefined);
    this.mountHud();
    if (this.host.channel && typeof BroadcastChannel !== 'undefined') {
      this.bc = new BroadcastChannel(this.host.channel);
      this.bc.onmessage = (e: MessageEvent) => {
        const m = e.data as { kind?: string; command?: PresentCommand };
        if (m?.kind === 'cmd' && m.command) {
          if (m.command.action === 'hello') this.presenterWindowOpen = true;
          this.command(m.command);
        }
      };
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (this.key(e.key)) e.preventDefault();
    };
    doc.addEventListener('keydown', onKey, true);
    this.cleanups.push(() => doc.removeEventListener('keydown', onKey, true));
    const onMove = (): void => this.showHud();
    doc.addEventListener('mousemove', onMove);
    this.cleanups.push(() => doc.removeEventListener('mousemove', onMove));
    const onFs = (): void => {
      // Leaving full screen with the browser's own Esc ends the presentation too.
      // Opening the presenter window takes the page out of full screen too: that one doesn't end it.
      if (!doc.fullscreenElement && this.active && this.wasFullscreen && Date.now() > this.keepAfterFsExit) this.end();
      this.wasFullscreen = !!doc.fullscreenElement;
    };
    doc.addEventListener('fullscreenchange', onFs);
    this.cleanups.push(() => doc.removeEventListener('fullscreenchange', onFs));
    this.host.remote?.onCommand((c) => this.command(c));
    this.host.remote?.onReaction((emoji) => {
      this.state.reaction = { emoji, at: Date.now() };
      if (!this.presenterWindowOpen) this.toast(emoji);
      this.broadcast();
    });
    this.tick = (doc.defaultView ?? window).setInterval(() => this.renderTimers(), 1000);
    if (opts.presenterWindow && this.host.openPresenterWindow) {
      if (!this.openWindow()) {
        this.toast('The presenter window was blocked: notes are in the drawer here (N).');
        this.toggleDrawer(true);
      }
    }
  }
  private wasFullscreen = false;
  private keepAfterFsExit = 0;
  private openWindow(): boolean {
    this.keepAfterFsExit = Date.now() + 4000;
    return !!this.host.openPresenterWindow?.();
  }

  /** A message from the bridge. */
  bridge(message: { type: string; deck?: PresentDeckInfo; index?: number; key?: string }): void {
    if (!this.active) return;
    if (message.type === 'present-info' && message.deck) {
      this.state.deck = message.deck;
      this.state.count = message.deck.slides.length;
      this.state.index = message.index ?? 0;
      if (this.state.count === 0) {
        this.toast('No slides found in this deck.');
      }
      this.render();
    } else if (message.type === 'present-key' && message.key) this.key(message.key);
  }

  /** Handles a key; true when it was a present-mode key. */
  key(k: string): boolean {
    if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'Enter') this.command({ action: 'next' });
    else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') this.command({ action: 'prev' });
    else if (k === 'Home') this.command({ action: 'first' });
    else if (k === 'End') this.command({ action: 'last' });
    else if (k === 'b' || k === 'B' || k === '.') this.command({ action: 'toggle-blank' });
    else if (k === 'n' || k === 'N') this.toggleDrawer();
    else if (k === 'Escape') this.end();
    else if (/^[0-9]$/.test(k)) this.command({ action: 'countdown', minutes: Number(k) });
    else return false;
    return true;
  }

  command(c: PresentCommand): void {
    if (!this.active) return;
    const s = this.state;
    const last = Math.max(0, s.count - 1);
    let to = s.index;
    switch (c.action) {
      case 'next':
        to = Math.min(last, s.index + 1);
        break;
      case 'prev':
        to = Math.max(0, s.index - 1);
        break;
      case 'first':
        to = 0;
        break;
      case 'last':
        to = last;
        break;
      case 'go':
        to = Math.max(0, Math.min(last, Math.round(c.index)));
        break;
      case 'toggle-blank':
        s.blank = !s.blank;
        this.host.send({ type: 'present', action: 'blank', blank: s.blank });
        break;
      case 'countdown':
        s.countdownEnd = c.minutes > 0 ? Date.now() + c.minutes * 60_000 : undefined;
        break;
      case 'rehearse':
        if (s.rehearsing) void this.finishRehearsal();
        else {
          s.rehearsing = true;
          s.rehearsal = [];
          s.startedAt = Date.now();
          s.slideAt = Date.now();
          this.toast('Rehearsing: time on each slide is recorded.');
        }
        break;
      case 'remote':
        void this.startRemote();
        break;
      case 'end':
        this.end();
        return;
      case 'hello':
        break;
    }
    if (to !== s.index) {
      this.record();
      s.index = to;
      s.slideAt = Date.now();
      this.host.send({ type: 'present', action: 'go', index: to });
    }
    this.render();
  }

  /** Adds the time on the slide being left to the rehearsal. */
  private record(): void {
    const s = this.state;
    if (!s.rehearsing || !s.rehearsal) return;
    while (s.rehearsal.length < s.count) s.rehearsal.push(0);
    s.rehearsal[s.index] = (s.rehearsal[s.index] ?? 0) + Math.round((Date.now() - s.slideAt) / 1000);
  }

  private async finishRehearsal(): Promise<void> {
    const s = this.state;
    this.record();
    s.slideAt = Date.now();
    const seconds = s.rehearsal ?? [];
    s.rehearsing = false;
    s.rehearsal = undefined;
    if (!seconds.some((n) => n > 0)) return;
    if (!this.host.saveRehearsal) {
      this.toast('Rehearsal times can be saved from the browser preview.');
      return;
    }
    try {
      this.toast(await this.host.saveRehearsal(seconds));
      s.rehearsed = seconds;
    } catch (err) {
      this.toast(`Couldn't save the rehearsal: ${err instanceof Error ? err.message : String(err)}`);
    }
    this.render();
  }

  private async startRemote(): Promise<void> {
    if (!this.host.remote) {
      this.toast('A phone remote needs the browser preview.');
      return;
    }
    if (!this.state.remote) {
      try {
        this.toast('Starting the phone remote…');
        this.state.remote = await this.host.remote.start({ title: this.host.title, count: this.state.count });
      } catch (err) {
        this.toast(`Couldn't start the phone remote: ${err instanceof Error ? err.message : String(err)}`);
        return;
      }
    }
    this.render();
    if (!this.presenterWindowOpen) this.showQr();
  }

  private showQr(): void {
    const r = this.state.remote;
    if (!r) return;
    const { doc } = this.host;
    const box = doc.createElement('div');
    box.className = 'od-present-qr';
    box.innerHTML = `<figure>${r.remoteQr}<figcaption><strong>Phone remote</strong><br><a href="${esc(r.remoteUrl)}" target="_blank" rel="noopener">${esc(r.remoteUrl)}</a></figcaption></figure><figure>${r.followQr}<figcaption><strong>Follow along</strong> (slide number and reactions)<br><a href="${esc(r.followUrl)}" target="_blank" rel="noopener">${esc(r.followUrl)}</a></figcaption></figure>`;
    box.addEventListener('click', () => box.remove());
    doc.body.appendChild(box);
  }

  /** Ends presenting and gives the page back as it was. */
  end(): void {
    if (!this.active) return;
    if (this.state.rehearsing) void this.finishRehearsal();
    this.active = false;
    const { doc, iframe } = this.host;
    this.host.send({ type: 'present', action: 'stop' });
    this.state.ended = true;
    this.broadcast();
    this.bc?.close();
    this.bc = undefined;
    this.host.remote?.stop();
    this.state.remote = undefined;
    if (this.tick) (doc.defaultView ?? window).clearInterval(this.tick);
    this.cleanups.splice(0).forEach((f) => f());
    this.hud?.remove();
    this.drawer?.remove();
    this.countdownEl?.remove();
    doc.querySelectorAll('.od-present-qr,.od-present-toast').forEach((n) => n.remove());
    this.hud = this.drawer = this.countdownEl = undefined;
    doc.documentElement.classList.remove('od-present-host', 'od-present-drawer');
    iframe.classList.remove('od-present-iframe');
    if (doc.fullscreenElement) void doc.exitFullscreen?.().catch(() => undefined);
    this.host.restore();
  }

  private mountHud(): void {
    const { doc } = this.host;
    const hud = doc.createElement('div');
    hud.className = 'od-present-hud';
    hud.setAttribute('role', 'toolbar');
    hud.setAttribute('aria-label', 'Presenting');
    hud.innerHTML = `<button type="button" data-a="prev" aria-label="Previous slide">‹</button><span class="od-present-pos" aria-live="polite"></span><button type="button" data-a="next" aria-label="Next slide">›</button>
      <button type="button" data-a="notes" aria-pressed="false" title="Notes (N)">Notes</button>
      <button type="button" data-a="blank" aria-pressed="false" title="Blank the screen (B)">Blank</button>
      ${this.host.openPresenterWindow ? '<button type="button" data-a="presenter" title="Open the presenter view in a window">Presenter view</button>' : ''}
      ${this.host.remote ? '<button type="button" data-a="remote" title="Control the slides from your phone">Phone remote</button>' : ''}
      <button type="button" data-a="rehearse" aria-pressed="false" title="Record time on each slide">Rehearse</button>
      <button type="button" data-a="end" title="End (Esc)">End</button>`;
    hud.addEventListener('click', (e) => {
      const a = (e.target as HTMLElement).closest<HTMLElement>('[data-a]')?.dataset.a;
      if (a === 'prev' || a === 'next' || a === 'end' || a === 'rehearse' || a === 'remote') this.command({ action: a });
      else if (a === 'blank') this.command({ action: 'toggle-blank' });
      else if (a === 'notes') this.toggleDrawer();
      else if (a === 'presenter' && this.host.openPresenterWindow && !this.openWindow()) this.toast('The browser blocked the window: allow pop-ups for this page, or use Notes.');
    });
    doc.body.appendChild(hud);
    this.hud = hud;
    this.showHud();
  }

  private showHud(): void {
    if (!this.hud) return;
    this.hud.classList.add('on');
    const win = this.host.doc.defaultView ?? window;
    if (this.hideHud) win.clearTimeout(this.hideHud);
    this.hideHud = win.setTimeout(() => this.hud?.classList.remove('on'), 2500);
  }

  toggleDrawer(force?: boolean): void {
    const { doc } = this.host;
    const on = force ?? !this.drawer;
    if (!on) {
      this.drawer?.remove();
      this.drawer = undefined;
    } else if (!this.drawer) {
      this.drawer = doc.createElement('aside');
      this.drawer.className = 'od-present-drawer-panel';
      this.drawer.setAttribute('aria-label', 'Speaker notes');
      doc.body.appendChild(this.drawer);
    }
    doc.documentElement.classList.toggle('od-present-drawer', on);
    this.render();
  }

  private toast(text: string): void {
    const { doc } = this.host;
    doc.querySelectorAll('.od-present-toast').forEach((n) => n.remove());
    const t = doc.createElement('div');
    t.className = 'od-present-toast';
    t.setAttribute('role', 'status');
    t.textContent = text;
    doc.body.appendChild(t);
    (doc.defaultView ?? window).setTimeout(() => t.remove(), 3500);
  }

  private renderTimers(): void {
    const s = this.state;
    if (!this.active) return;
    const now = Date.now();
    if (s.countdownEnd) {
      const left = Math.round((s.countdownEnd - now) / 1000);
      if (!this.countdownEl) {
        this.countdownEl = this.host.doc.createElement('div');
        this.countdownEl.className = 'od-present-countdown';
        this.countdownEl.setAttribute('aria-live', 'off');
        this.host.doc.body.appendChild(this.countdownEl);
      }
      this.countdownEl.textContent = left > 0 ? formatClock(left) : '0:00';
      if (left < -5) s.countdownEnd = undefined;
    } else if (this.countdownEl) {
      this.countdownEl.remove();
      this.countdownEl = undefined;
    }
    const times = this.drawer?.querySelector('.od-present-times');
    if (times) times.innerHTML = this.timesHtml();
    this.broadcast();
  }

  private timesHtml(): string {
    const s = this.state;
    const per = deckSeconds(s.deck, s.rehearsed);
    const total = per.reduce((a, b) => a + b, 0);
    const now = Date.now();
    return `<span title="Elapsed">⏱ ${formatClock((now - s.startedAt) / 1000)}</span><span title="This slide: time on it, and its estimate">Slide ${formatClock((now - s.slideAt) / 1000)} / ${formatClock(per[s.index] ?? 0)}</span><span title="Estimated total">Total ~${formatClock(total)}</span>`;
  }

  private render(): void {
    const s = this.state;
    const pos = this.hud?.querySelector('.od-present-pos');
    if (pos) pos.textContent = s.count ? `${s.index + 1} / ${s.count}` : '…';
    this.hud?.querySelector('[data-a=blank]')?.setAttribute('aria-pressed', String(s.blank));
    this.hud?.querySelector('[data-a=notes]')?.setAttribute('aria-pressed', String(!!this.drawer));
    this.hud?.querySelector('[data-a=rehearse]')?.setAttribute('aria-pressed', String(s.rehearsing));
    if (this.drawer) {
      const slide = s.deck?.slides[s.index];
      const next = s.deck?.slides[s.index + 1];
      this.drawer.innerHTML = `<h2>Slide ${s.index + 1} of ${s.count}${s.rehearsing ? ' · rehearsing' : ''}</h2>
        <div class="od-present-times">${this.timesHtml()}</div>
        <div class="od-present-notes">${slide?.notes ? esc(slide.notes) : '<span style="color:#8a8a93">No notes for this slide.</span>'}</div>
        <h2>Next</h2><div>${next ? esc(next.title || `Slide ${s.index + 2}`) : 'End of the deck'}</div>
        <div style="margin-top:auto;color:#8a8a93;font-size:12.5px">← → move · B blank · 1–9 countdown in minutes, 0 stops · N notes · Esc end</div>`;
    }
    this.host.remote?.push({ index: s.index, count: s.count, blank: s.blank, startedAt: s.startedAt, notes: s.deck?.slides[s.index]?.notes, title: s.deck?.slides[s.index]?.title });
    this.broadcast();
  }

  private broadcast(): void {
    try {
      this.bc?.postMessage({ kind: 'state', state: this.state });
    } catch {
      /* closed */
    }
  }
}
