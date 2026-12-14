// Present rooms (openspec add-presenter-mode): a phone remote and a
// follow-along link for a deck presented from someone's own preview. A room
// lives in memory only and holds the slide number, slide count, timer start
// and the slide on screen's title; notes go to the remote page only. It never
// receives the deck's files. Rooms close when presenting ends, or after 4
// hours.
//
//   POST   /present                     create (owner)            -> id, token, remoteUrl, followUrl
//   POST   /present/<id>/state          the presenter's state     (Bearer owner token)
//   GET    /present/<id>/events         commands and reactions    (Bearer owner token, event stream)
//   DELETE /present/<id>                close                     (Bearer owner token)
//   GET    /p/<link token>/             the remote or follow page (user-content host)
//   GET    /p/<link token>/events       the presenter's state     (event stream)
//   POST   /p/<link token>/command      next / prev (remote link only)
//   POST   /p/<link token>/react        a reaction (follow link only)
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { ServerResponse } from 'node:http';
import { PRESENT_REACTIONS } from '@feimacode/open-design-agent-kit-core';

export const PRESENT_ROOM_ID = /^odp_[0-9a-f]{32}$/;
const LINK = /^(ppr|ppf)_[0-9a-f]{32}$/;
export const PRESENT_ROOM_HOURS = 4;
const MAX_ROOMS = 2000;
const MAX_LISTENERS = 300;
const COMMANDS = new Set(['next', 'prev', 'first', 'last', 'toggle-blank']);

export class PresentRefused extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

interface PublicState {
  index: number;
  count: number;
  blank: boolean;
  startedAt: number;
  title?: string;
}

interface Listener {
  res: ServerResponse;
  heartbeat: NodeJS.Timeout;
}

interface Room {
  id: string;
  title: string;
  ownerHash: string;
  remote: string;
  follow: string;
  createdAt: number;
  state: PublicState;
  notes?: string;
  owners: Set<Listener>;
  remotes: Set<Listener>;
  followers: Set<Listener>;
  /** Recent posts per link, for a simple rate limit. */
  hits: number[];
}

const hash = (t: string): string => createHash('sha256').update(t).digest('hex');
const token = (prefix: string, bytes = 16): string => `${prefix}_${randomBytes(bytes).toString('hex')}`;

export class PresentRoomStore {
  private readonly rooms = new Map<string, Room>();
  private readonly byLink = new Map<string, { id: string; role: 'remote' | 'follow' }>();
  private readonly creates = new Map<string, number[]>();
  private readonly now: () => number;

  constructor(private readonly options: { baseUrl: string; now?: () => number; hours?: number }) {
    this.now = options.now ?? Date.now;
  }

  private get maxAge(): number {
    return (this.options.hours ?? PRESENT_ROOM_HOURS) * 3600_000;
  }

  create(input: { title?: unknown; count?: unknown }, ip: string): { id: string; token: string; remoteUrl: string; followUrl: string } {
    this.sweep();
    const now = this.now();
    const recent = (this.creates.get(ip) ?? []).filter((t) => now - t < 3600_000);
    if (recent.length >= 30) throw new PresentRefused('Too many presentations from this address in the last hour. Try again later.', 429);
    if (this.rooms.size >= MAX_ROOMS) throw new PresentRefused('The server is busy. Try again later.', 503);
    recent.push(now);
    this.creates.set(ip, recent);
    const owner = token('ppo', 32);
    const remote = token('ppr');
    const follow = token('ppf');
    const id = token('odp');
    const count = typeof input.count === 'number' && input.count > 0 ? Math.min(999, Math.round(input.count)) : 1;
    const room: Room = {
      id,
      title: typeof input.title === 'string' ? input.title.slice(0, 120) : 'Presentation',
      ownerHash: hash(owner),
      remote,
      follow,
      createdAt: now,
      state: { index: 0, count, blank: false, startedAt: now },
      owners: new Set(),
      remotes: new Set(),
      followers: new Set(),
      hits: [],
    };
    this.rooms.set(id, room);
    this.byLink.set(hash(remote), { id, role: 'remote' });
    this.byLink.set(hash(follow), { id, role: 'follow' });
    const base = this.options.baseUrl.replace(/\/+$/, '');
    return { id, token: owner, remoteUrl: `${base}/p/${remote}/`, followUrl: `${base}/p/${follow}/` };
  }

  private owned(id: string, ownerToken: string): Room {
    const room = PRESENT_ROOM_ID.test(id) ? this.rooms.get(id) : undefined;
    if (!room) throw new PresentRefused('This presentation has ended.', 404);
    const a = Buffer.from(room.ownerHash, 'hex');
    const b = Buffer.from(hash(ownerToken || '-'), 'hex');
    if (!timingSafeEqual(a, b)) throw new PresentRefused('Not this presentation’s token.', 403);
    return room;
  }

  state(id: string, ownerToken: string, body: Record<string, unknown>): void {
    const room = this.owned(id, ownerToken);
    const n = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : d);
    room.state = {
      index: Math.max(0, n(body.index, room.state.index)),
      count: Math.max(1, Math.min(999, n(body.count, room.state.count))),
      blank: body.blank === true,
      startedAt: n(body.startedAt, room.state.startedAt),
      ...(typeof body.title === 'string' ? { title: body.title.slice(0, 200) } : {}),
    };
    room.notes = typeof body.notes === 'string' ? body.notes.slice(0, 4000) : undefined;
    for (const l of room.remotes) this.send(l, 'state', { ...room.state, notes: room.notes ?? '' });
    for (const l of room.followers) this.send(l, 'state', { index: room.state.index, count: room.state.count, blank: room.state.blank });
  }

  ownerEvents(id: string, ownerToken: string, res: ServerResponse): void {
    const room = this.owned(id, ownerToken);
    this.listen(room, room.owners, res);
  }

  close(id: string, ownerToken: string): void {
    const room = this.owned(id, ownerToken);
    this.remove(room);
  }

  private remove(room: Room): void {
    for (const set of [room.owners, room.remotes, room.followers]) {
      for (const l of set) {
        this.send(l, 'closed', {});
        clearInterval(l.heartbeat);
        l.res.end();
      }
      set.clear();
    }
    this.byLink.delete(hash(room.remote));
    this.byLink.delete(hash(room.follow));
    this.rooms.delete(room.id);
  }

  /** The room and role a link opens. */
  open(link: string): { room: Room; role: 'remote' | 'follow' } {
    this.sweep();
    const found = LINK.test(link) ? this.byLink.get(hash(link)) : undefined;
    const room = found ? this.rooms.get(found.id) : undefined;
    if (!found || !room) throw new PresentRefused('This presentation has ended.', 404);
    return { room, role: found.role };
  }

  linkEvents(link: string, res: ServerResponse): void {
    const { room, role } = this.open(link);
    this.listen(room, role === 'remote' ? room.remotes : room.followers, res);
    this.send([...(role === 'remote' ? room.remotes : room.followers)].find((l) => l.res === res)!, 'state', role === 'remote' ? { ...room.state, notes: room.notes ?? '' } : { index: room.state.index, count: room.state.count, blank: room.state.blank });
  }

  command(link: string, body: Record<string, unknown>): void {
    const { room, role } = this.open(link);
    if (role !== 'remote') throw new PresentRefused('This is a follow-along link.', 403);
    if (typeof body.action !== 'string' || !COMMANDS.has(body.action)) throw new PresentRefused('Unknown command.', 400);
    this.limit(room);
    for (const l of room.owners) this.send(l, 'command', { action: body.action });
  }

  react(link: string, body: Record<string, unknown>): void {
    const { room } = this.open(link);
    if (typeof body.emoji !== 'string' || !(PRESENT_REACTIONS as readonly string[]).includes(body.emoji)) throw new PresentRefused('Unknown reaction.', 400);
    this.limit(room);
    for (const l of room.owners) this.send(l, 'reaction', { emoji: body.emoji });
  }

  private limit(room: Room): void {
    const now = this.now();
    room.hits = room.hits.filter((t) => now - t < 10_000);
    if (room.hits.length >= 80) throw new PresentRefused('Too many at once. Wait a moment.', 429);
    room.hits.push(now);
  }

  private listen(room: Room, set: Set<Listener>, res: ServerResponse): void {
    if (room.owners.size + room.remotes.size + room.followers.size >= MAX_LISTENERS) throw new PresentRefused('This presentation is full.', 429);
    res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no', connection: 'keep-alive' });
    res.write('retry: 3000\n\n');
    const l: Listener = { res, heartbeat: setInterval(() => res.write(': keep-alive\n\n'), 25_000) };
    l.heartbeat.unref();
    set.add(l);
    res.on('close', () => {
      clearInterval(l.heartbeat);
      set.delete(l);
    });
  }

  private send(l: Listener, event: string, data: unknown): void {
    l.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  }

  /** Closes rooms past their age. */
  sweep(): string[] {
    const now = this.now();
    const gone: string[] = [];
    for (const room of [...this.rooms.values()]) {
      if (now - room.createdAt > this.maxAge) {
        this.remove(room);
        gone.push(room.id);
      }
    }
    return gone;
  }

  get size(): number {
    return this.rooms.size;
  }
}

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** The phone remote or follow-along page: self-contained, no deck content beyond the slide's title (and notes on the remote). */
export function presentPageHtml(input: { role: 'remote' | 'follow'; base: string; title: string }): string {
  const remote = input.role === 'remote';
  const reactions = PRESENT_REACTIONS.map((e) => `<button type="button" class="r" data-e="${e}">${e}</button>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex">
<title>${remote ? 'Remote' : 'Following'} · ${esc(input.title)}</title>
<style>
body{margin:0;background:#111113;color:#f2f2f4;font:16px/1.45 -apple-system,system-ui,sans-serif;min-height:100vh;display:flex;flex-direction:column}
header{padding:16px 18px 6px;font-size:14px;color:#a8a8b2}
h1{font-size:20px;margin:2px 0 0;color:#fff}
.pos{font-size:44px;font-weight:700;padding:6px 18px;font-variant-numeric:tabular-nums}
.timer{padding:0 18px;color:#c9c9d2;font-variant-numeric:tabular-nums}
.notes{flex:1;margin:12px 18px;padding:12px 14px;background:#1c1c20;border-radius:12px;white-space:pre-wrap;overflow:auto;font-size:18px}
.nav{display:grid;grid-template-columns:1fr 2fr;gap:10px;padding:12px 18px calc(18px + env(safe-area-inset-bottom))}
.nav button{all:unset;text-align:center;background:#2a2a30;border-radius:14px;padding:22px 0;font-size:22px;font-weight:600;cursor:pointer}
.nav button.next{background:#0a64d8}
.rx{display:flex;gap:8px;flex-wrap:wrap;padding:18px}
.r{all:unset;cursor:pointer;font-size:34px;background:#1f1f24;border-radius:14px;padding:10px 14px}
.ended{padding:40px 18px;color:#c9c9d2}
footer{padding:10px 18px;font-size:12px;color:#77777f}
</style></head><body>
<header>${remote ? 'Remote for' : 'Following'}<h1>${esc(input.title)}</h1></header>
<div class="pos" id="pos" aria-live="polite">…</div>
${remote ? '<div class="timer" id="timer"></div><div class="notes" id="notes"></div><div class="nav"><button type="button" data-a="prev" aria-label="Back">‹ Back</button><button type="button" class="next" data-a="next" aria-label="Next">Next ›</button></div>' : `<div style="flex:1"></div><div class="rx" role="group" aria-label="Reactions">${reactions}</div>`}
<footer>Feima Design · the slides stay on the presenter’s computer.</footer>
<script>
(function(){
var base=${JSON.stringify(input.base)};var remote=${remote ? 'true' : 'false'};var st=null;
function $(id){return document.getElementById(id)}
function fmt(s){s=Math.max(0,Math.round(s));var m=Math.floor(s/60),x=s%60;return m+':'+(x<10?'0':'')+x}
function render(){if(!st)return;$('pos').textContent=(st.blank?'Blank · ':'')+'Slide '+(st.index+1)+' of '+st.count;if(remote){$('notes').textContent=st.notes||'No notes for this slide.';}}
setInterval(function(){if(remote&&st)$('timer').textContent='Elapsed '+fmt((Date.now()-st.startedAt)/1000)+(st.title?' · '+st.title:'')},1000);
var es=new EventSource(base+'events');
es.addEventListener('state',function(e){st=JSON.parse(e.data);render()});
es.addEventListener('closed',function(){es.close();document.body.innerHTML='<div class="ended">The presentation has ended.</div>'});
function post(path,body){return fetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}).catch(function(){})}
document.addEventListener('click',function(e){var a=e.target.closest('[data-a]');if(a){post('command',{action:a.getAttribute('data-a')});if(navigator.vibrate)navigator.vibrate(15)}var r=e.target.closest('[data-e]');if(r)post('react',{emoji:r.getAttribute('data-e')})});
document.addEventListener('keydown',function(e){if(!remote)return;if(e.key==='ArrowRight'||e.key===' ')post('command',{action:'next'});else if(e.key==='ArrowLeft')post('command',{action:'prev'})});
})();
</script></body></html>`;
}
