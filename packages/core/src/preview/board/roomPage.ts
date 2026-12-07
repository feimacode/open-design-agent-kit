/// <reference lib="dom" />
// A shared board's page on the gateway (openspec add-board-sharing): the
// board canvas talking to its room over fetch, with other people's cursors,
// selections and names from the room's event stream. Bundled as room.js.
import { installBoardCanvas, type CanvasHandle } from './canvas';
import type { BoardReply, BoardRequest } from './protocol';

interface RoomConfig {
  role: 'edit' | 'view';
  /** The room's base path, ending in "/": /b/<token>/. */
  base: string;
  title: string;
}

interface Presence {
  client: string;
  name: string;
  role?: string;
  x?: number;
  y?: number;
  page?: string;
  selected?: string[];
  at: number;
}

const NAME_KEY = 'od-room-name';
const PRESENCE_MS = 100;
const STALE_MS = 30_000;

function colourOf(id: string): string {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `hsl(${h % 360} 70% 42%)`;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, style: Partial<CSSStyleDeclaration> = {}, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node.style, style);
  if (text !== undefined) node.textContent = text;
  return node;
}

function askName(): Promise<string> {
  const saved = localStorage.getItem(NAME_KEY);
  if (saved) return Promise.resolve(saved);
  return new Promise((resolve) => {
    const shade = el('div', { position: 'fixed', inset: '0', background: 'rgba(0,0,0,.35)', zIndex: '2147483646', display: 'grid', placeItems: 'center' });
    const form = el('form', { background: '#fff', color: '#202020', padding: '20px', borderRadius: '10px', font: '15px system-ui,sans-serif', width: 'min(340px,90vw)', boxShadow: '0 8px 30px rgba(0,0,0,.25)' });
    const label = el('label', { display: 'block', marginBottom: '8px' }, 'Your name, so others see who is here');
    const input = el('input', { width: '100%', boxSizing: 'border-box', font: 'inherit', padding: '8px', border: '1px solid #bbb', borderRadius: '6px' });
    input.maxLength = 40;
    input.required = true;
    input.setAttribute('autocomplete', 'nickname');
    label.htmlFor = input.id = 'od-room-name';
    const go = el('button', { marginTop: '12px', font: 'inherit', padding: '6px 14px', borderRadius: '6px', border: '0', background: '#202020', color: '#fff' }, 'Join');
    go.type = 'submit';
    form.append(label, input, go);
    shade.appendChild(form);
    document.body.appendChild(shade);
    input.focus();
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = input.value.trim().slice(0, 40) || 'Guest';
      localStorage.setItem(NAME_KEY, name);
      shade.remove();
      resolve(name);
    });
  });
}

async function start(config: RoomConfig): Promise<void> {
  const name = await askName();
  const client = Math.random().toString(36).slice(2, 10);
  const post = async <T>(route: string, body: unknown): Promise<T> => {
    const res = await fetch(`${config.base}${route}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const json = (await res.json().catch(() => undefined)) as T | { error?: string } | undefined;
    if (!res.ok) throw new Error((json as { error?: string } | undefined)?.error ?? `${res.status}`);
    return json as T;
  };
  const canvas: CanvasHandle = installBoardCanvas({
    role: config.role,
    send: (request: BoardRequest) => post<BoardReply>('api', { request, name, client }),
    askPlaceholder: 'Comment on the board or the selection…',
  });

  // ── Who is here ──
  const others = new Map<string, Presence>();
  const layer = el('div', { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '2147483600' });
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);
  const chip = el('div', { position: 'fixed', right: '10px', bottom: '40px', zIndex: '2147483601', font: '12px system-ui,sans-serif', background: 'rgba(255,255,255,.95)', border: '1px solid #ddd', borderRadius: '14px', padding: '4px 10px', color: '#202020' });
  chip.setAttribute('aria-live', 'polite');
  document.body.appendChild(chip);
  if (config.role === 'view') {
    const badge = el('div', { position: 'fixed', left: '10px', bottom: '40px', zIndex: '2147483601', font: '12px system-ui,sans-serif', background: '#202020', color: '#fff', borderRadius: '14px', padding: '4px 10px' }, 'View link: you can vote and comment');
    document.body.appendChild(badge);
  }

  const draw = (): void => {
    layer.textContent = '';
    const now = Date.now();
    const page = canvas.page();
    const names: string[] = [];
    for (const [id, p] of others) {
      if (now - p.at > STALE_MS) {
        others.delete(id);
        continue;
      }
      names.push(p.name);
      if (p.page !== page) continue;
      const colour = colourOf(id);
      for (const sel of p.selected ?? []) {
        const node = document.querySelector(`[data-od-el="${sel.replace(/["\\]/g, '\\$&')}"]`);
        if (!node) continue;
        const r = node.getBoundingClientRect();
        layer.appendChild(el('div', { position: 'fixed', left: `${r.left - 3}px`, top: `${r.top - 3}px`, width: `${r.width + 6}px`, height: `${r.height + 6}px`, border: `2px solid ${colour}`, borderRadius: '6px' }));
      }
      if (typeof p.x === 'number' && typeof p.y === 'number') {
        const at = canvas.toClient(p.x, p.y);
        const cursor = el('div', { position: 'fixed', left: `${at.x}px`, top: `${at.y}px` });
        cursor.appendChild(el('div', { width: '0', height: '0', borderLeft: '6px solid transparent', borderRight: '6px solid transparent', borderBottom: `12px solid ${colour}`, transform: 'rotate(-30deg)' }));
        cursor.appendChild(el('div', { background: colour, color: '#fff', font: '11px system-ui,sans-serif', padding: '1px 6px', borderRadius: '8px', whiteSpace: 'nowrap', marginTop: '2px' }, p.name));
        layer.appendChild(cursor);
      }
    }
    chip.textContent = names.length ? `Here: you, ${names.join(', ')}` : 'Only you here';
  };
  let frame = 0;
  const redraw = (): void => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      draw();
    });
  };
  window.setInterval(redraw, 1000);
  document.addEventListener('pointermove', redraw);
  document.addEventListener('wheel', redraw, { passive: true });

  // ── My presence, at most ten times a second ──
  let last = 0;
  let pending: number | undefined;
  let lastPoint: { x: number; y: number } | undefined;
  const sendPresence = (): void => {
    pending = undefined;
    last = Date.now();
    void post('presence', { client, name, page: canvas.page(), selected: canvas.selection().slice(0, 50), ...(lastPoint ?? {}) }).catch(() => undefined);
  };
  const schedule = (): void => {
    if (pending !== undefined) return;
    pending = window.setTimeout(sendPresence, Math.max(0, PRESENCE_MS - (Date.now() - last)));
  };
  document.addEventListener('pointermove', (e) => {
    const p = canvas.toBoard(e.clientX, e.clientY);
    lastPoint = { x: Math.round(p.x), y: Math.round(p.y) };
    schedule();
  });
  document.addEventListener('pointerup', schedule);
  document.addEventListener('keyup', schedule);
  window.setInterval(sendPresence, 10_000);

  // ── The room's stream: versions, presence, who left ──
  const connect = (): void => {
    const source = new EventSource(`${config.base}events?client=${encodeURIComponent(client)}&name=${encodeURIComponent(name)}`);
    source.addEventListener('version', () => canvas.refresh());
    source.addEventListener('presence', (e) => {
      try {
        const p = JSON.parse((e as MessageEvent).data) as Presence;
        if (p.client === client) return;
        others.set(p.client, { ...p, at: Date.now() });
        redraw();
      } catch {
        // ignore a malformed event
      }
    });
    source.addEventListener('leave', (e) => {
      others.delete(String((e as MessageEvent).data));
      redraw();
    });
    source.addEventListener('closed', () => {
      source.close();
      document.body.appendChild(el('div', { position: 'fixed', inset: '0', background: 'rgba(255,255,255,.92)', zIndex: '2147483647', display: 'grid', placeItems: 'center', font: '16px system-ui,sans-serif' }, 'This board is no longer shared at this link.'));
    });
  };
  connect();
  sendPresence();
}

const config = (window as unknown as { __odRoom?: RoomConfig }).__odRoom;
if (config && typeof document !== 'undefined') {
  const go = () => void start(config);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
  else go();
}
