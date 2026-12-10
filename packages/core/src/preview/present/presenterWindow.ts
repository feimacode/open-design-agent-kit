/// <reference lib="dom" />
// The presenter window of the browser preview (openspec add-presenter-mode):
// the current and next slide, notes, timers, a clock, and the controls. It
// follows the audience window's state over a BroadcastChannel and sends it
// commands; notes never reach the audience window's screen.
import { BRIDGE_TAG, isBridgeMessage } from '../protocol';
import { deckSeconds, type PresentCommand, type PresentState } from './presenter';
import { formatClock } from './timing';

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const CSS = `
body{margin:0;background:#111113;color:#eee;font:15px/1.5 -apple-system,system-ui,sans-serif}
.pv{display:grid;grid-template-columns:minmax(0,3fr) minmax(280px,2fr);grid-template-rows:auto minmax(0,1fr) auto;gap:14px;height:100vh;box-sizing:border-box;padding:14px}
.pv-top{grid-column:1/3;display:flex;gap:18px;align-items:center;font-variant-numeric:tabular-nums}
.pv-top strong{font-size:22px}
.pv-top .sp{flex:1}
.pv-cur,.pv-next{position:relative;background:#000;border-radius:10px;overflow:hidden}
.pv-cur{grid-row:2/4}
.pv-cur iframe,.pv-next iframe{position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none}
.pv-side{display:flex;flex-direction:column;gap:12px;min-height:0}
.pv-next{aspect-ratio:16/9;flex:none}
.pv-label{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#9a9aa3}
.pv-notes{flex:1;overflow:auto;white-space:pre-wrap;font-size:20px;line-height:1.55;background:#1b1b1e;border-radius:10px;padding:14px 16px}
.pv-bar{display:flex;flex-wrap:wrap;gap:6px}
.pv-bar button{all:unset;cursor:pointer;background:#26262b;color:#fff;padding:8px 12px;border-radius:8px;font-weight:500}
.pv-bar button:hover,.pv-bar button:focus-visible{background:#34343b}
.pv-bar button[aria-pressed=true]{background:#0a64d8}
.pv-qr{display:flex;gap:12px}
.pv-qr figure{margin:0;background:#fff;color:#111;border-radius:10px;padding:10px;text-align:center;font-size:12px;width:170px}
.pv-qr svg{width:150px;height:150px;display:block;margin:0 auto 4px}
.pv-qr a{color:#0a58ca;word-break:break-all}
.pv-ended{display:grid;place-items:center;height:100vh;font-size:18px;color:#bbb}
`;

export interface PresenterWindowInput {
  root: HTMLElement;
  title: string;
  designUrl: string;
  designOrigin: string;
  channel: string;
}

/** Renders the presenter window and keeps it in step with the audience window. */
export function renderPresenterWindow(input: PresenterWindowInput): void {
  document.title = `Presenter · ${input.title}`;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  input.root.innerHTML = `<div class="pv">
    <div class="pv-top"><strong id="pv-pos">…</strong><span id="pv-slide-time" title="Time on this slide / its estimate"></span><span id="pv-elapsed" title="Elapsed"></span><span id="pv-total" title="Estimated total"></span><span id="pv-countdown"></span><span id="pv-reaction" style="font-size:26px"></span><span class="sp"></span><span id="pv-clock" title="Clock"></span></div>
    <div class="pv-cur"><iframe id="pv-cur" title="Current slide" src="${esc(input.designUrl)}"></iframe></div>
    <div class="pv-side">
      <div class="pv-label">Next</div>
      <div class="pv-next"><iframe id="pv-next" title="Next slide" src="${esc(input.designUrl)}"></iframe></div>
      <div class="pv-label">Notes</div>
      <div class="pv-notes" id="pv-notes" aria-live="polite"></div>
      <div class="pv-qr" id="pv-qr" hidden></div>
    </div>
    <div class="pv-bar" role="toolbar" aria-label="Presenting" style="grid-column:2">
      <button type="button" data-a="prev">‹ Back</button><button type="button" data-a="next">Next ›</button>
      <button type="button" data-a="toggle-blank" aria-pressed="false">Blank (B)</button>
      <button type="button" data-a="rehearse" aria-pressed="false">Rehearse</button>
      <button type="button" data-a="remote">Phone remote</button>
      <button type="button" data-a="end">End</button>
    </div>
  </div>`;
  const cur = document.getElementById('pv-cur') as HTMLIFrameElement;
  const next = document.getElementById('pv-next') as HTMLIFrameElement;
  const bc = new BroadcastChannel(input.channel);
  const send = (command: PresentCommand): void => bc.postMessage({ kind: 'cmd', command });
  let state: PresentState | undefined;
  const shown = new Map<HTMLIFrameElement, number>();
  const ready = new Set<HTMLIFrameElement>();
  const toFrame = (f: HTMLIFrameElement, action: 'start' | 'go', index: number): void => {
    f.contentWindow?.postMessage({ od: BRIDGE_TAG, type: 'present', action, index }, input.designOrigin);
  };
  const place = (f: HTMLIFrameElement, index: number): void => {
    if (!ready.has(f)) return;
    if (!shown.has(f)) toFrame(f, 'start', index);
    else if (shown.get(f) !== index) toFrame(f, 'go', index);
    shown.set(f, index);
  };
  window.addEventListener('message', (e) => {
    if (e.origin !== input.designOrigin || !isBridgeMessage(e.data)) return;
    const f = e.source === cur.contentWindow ? cur : e.source === next.contentWindow ? next : undefined;
    if (!f) return;
    const m = e.data as { type: string; key?: string };
    if (m.type === 'ready') {
      ready.add(f);
      shown.delete(f);
      const i = state?.index ?? 0;
      place(f, f === next ? i + 1 : i);
    } else if (m.type === 'present-key' && m.key) key(m.key);
  });
  const key = (k: string): void => {
    if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'Enter') send({ action: 'next' });
    else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') send({ action: 'prev' });
    else if (k === 'Home') send({ action: 'first' });
    else if (k === 'End') send({ action: 'last' });
    else if (k === 'b' || k === 'B' || k === '.') send({ action: 'toggle-blank' });
    else if (/^[0-9]$/.test(k)) send({ action: 'countdown', minutes: Number(k) });
  };
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    key(e.key);
  });
  document.querySelector('.pv-bar')!.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-a]')?.dataset.a as PresentCommand['action'] | undefined;
    if (a && a !== 'go' && a !== 'countdown') send({ action: a } as PresentCommand);
  });
  const $ = (id: string): HTMLElement => document.getElementById(id)!;
  const render = (): void => {
    const s = state;
    $('pv-clock').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (!s) return;
    if (s.ended) {
      input.root.innerHTML = '<div class="pv-ended">The presentation has ended. You can close this window.</div>';
      bc.close();
      return;
    }
    const per = deckSeconds(s.deck, s.rehearsed);
    const now = Date.now();
    $('pv-pos').textContent = s.count ? `Slide ${s.index + 1} of ${s.count}${s.blank ? ' · blank' : ''}${s.rehearsing ? ' · rehearsing' : ''}` : '…';
    $('pv-slide-time').textContent = `${formatClock((now - s.slideAt) / 1000)} / ${formatClock(per[s.index] ?? 0)}`;
    $('pv-elapsed').textContent = `⏱ ${formatClock((now - s.startedAt) / 1000)}`;
    $('pv-total').textContent = `Total ~${formatClock(per.reduce((a, b) => a + b, 0))}`;
    $('pv-countdown').textContent = s.countdownEnd ? `Countdown ${formatClock(Math.max(0, (s.countdownEnd - now) / 1000))}` : '';
    $('pv-reaction').textContent = s.reaction && now - s.reaction.at < 4000 ? s.reaction.emoji : '';
    const notes = s.deck?.slides[s.index]?.notes;
    const notesEl = $('pv-notes');
    const want = notes ? esc(notes) : '<span style="color:#8a8a93">No notes for this slide.</span>';
    if (notesEl.innerHTML !== want) notesEl.innerHTML = want;
    document.querySelector('[data-a=toggle-blank]')?.setAttribute('aria-pressed', String(s.blank));
    document.querySelector('[data-a=rehearse]')?.setAttribute('aria-pressed', String(s.rehearsing));
    const qr = $('pv-qr');
    if (s.remote && qr.hidden) {
      qr.hidden = false;
      qr.innerHTML = `<figure>${s.remote.remoteQr}<a href="${esc(s.remote.remoteUrl)}" target="_blank" rel="noopener">Phone remote</a></figure><figure>${s.remote.followQr}<a href="${esc(s.remote.followUrl)}" target="_blank" rel="noopener">Follow along</a></figure>`;
    } else if (!s.remote && !qr.hidden) qr.hidden = true;
    place(cur, s.index);
    next.style.visibility = s.index + 1 < s.count ? 'visible' : 'hidden';
    place(next, Math.min(s.index + 1, Math.max(0, s.count - 1)));
  };
  bc.onmessage = (e: MessageEvent) => {
    const m = e.data as { kind?: string; state?: PresentState };
    if (m?.kind === 'state' && m.state) {
      state = m.state;
      render();
    }
  };
  send({ action: 'hello' });
  setInterval(render, 1000);
}
