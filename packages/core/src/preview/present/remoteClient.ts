// The phone remote's side on the local preview server (openspec
// add-presenter-mode): a short-lived present room on the Feima Design server
// (the same server as shared boards, OPEN_DESIGN_ROOMS_URL). The room holds
// the slide number, timer and reactions; the deck's files never go there.
// Speaker notes for the slide on screen go to the remote page only, never to
// the follow-along link.
import type { PresentCommand } from './presenter';

export interface PresentRoomLinks {
  id: string;
  /** The owner's token: kept by the preview server, never in a page. */
  token: string;
  remoteUrl: string;
  followUrl: string;
}

export interface PresentRoomState {
  index: number;
  count: number;
  blank: boolean;
  startedAt: number;
  title?: string;
  notes?: string;
}

/** An event from the room: a command from the phone, or a reaction from someone following. */
export type PresentRoomEvent = { kind: 'command'; command: PresentCommand } | { kind: 'reaction'; emoji: string };

export class PresentRoomError extends Error {}

/** The present rooms API on a Feima Design server. */
export function presentRoomClient(server: string, fetchImpl: typeof fetch = fetch) {
  const base = server.replace(/\/+$/, '');
  const call = async <T>(method: string, route: string, token: string | undefined, body?: unknown): Promise<T> => {
    let res: Response;
    try {
      res = await fetchImpl(`${base}${route}`, {
        method,
        headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch (err) {
      throw new PresentRoomError(`Couldn't reach ${base}: ${err instanceof Error ? err.message : String(err)}`);
    }
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) throw new PresentRoomError(data.error ?? `The server answered ${res.status}.`);
    return data;
  };
  return {
    create: (input: { title: string; count: number }) => call<PresentRoomLinks>('POST', '/present', undefined, input),
    state: (id: string, token: string, state: PresentRoomState) => call<{ ok: true }>('POST', `/present/${encodeURIComponent(id)}/state`, token, state),
    close: (id: string, token: string) => call<{ ok: true }>('DELETE', `/present/${encodeURIComponent(id)}`, token),
    /** Reads the room's events until `signal` aborts or the room closes. */
    async events(id: string, token: string, signal: AbortSignal, onEvent: (e: PresentRoomEvent) => void): Promise<void> {
      const res = await fetchImpl(`${base}/present/${encodeURIComponent(id)}/events`, { headers: { authorization: `Bearer ${token}`, accept: 'text/event-stream' }, signal });
      if (!res.ok || !res.body) throw new PresentRoomError(`The server answered ${res.status}.`);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) return;
        buf += decoder.decode(value, { stream: true });
        let cut: number;
        while ((cut = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, cut);
          buf = buf.slice(cut + 2);
          const event = /^event: (.+)$/m.exec(chunk)?.[1];
          const data = /^data: (.+)$/m.exec(chunk)?.[1];
          if (!event || !data) continue;
          if (event === 'closed') return;
          try {
            const parsed = JSON.parse(data) as unknown;
            const e = parsePresentRoomEvent(event, parsed);
            if (e) onEvent(e);
          } catch {
            /* skip a bad event */
          }
        }
      }
    },
  };
}

const COMMANDS = new Set(['next', 'prev', 'first', 'last', 'toggle-blank']);
/** Reactions a follow-along page may send. */
export const PRESENT_REACTIONS = ['👏', '❤️', '😂', '🤔', '👍', '🎉'] as const;

/** Checks an event from the room: only navigation and the known reactions get through. */
export function parsePresentRoomEvent(event: string, data: unknown): PresentRoomEvent | undefined {
  const d = data as { action?: unknown; emoji?: unknown };
  if (event === 'command' && typeof d?.action === 'string' && COMMANDS.has(d.action)) return { kind: 'command', command: { action: d.action } as PresentCommand };
  if (event === 'reaction' && typeof d?.emoji === 'string' && (PRESENT_REACTIONS as readonly string[]).includes(d.emoji)) return { kind: 'reaction', emoji: d.emoji };
  return undefined;
}
