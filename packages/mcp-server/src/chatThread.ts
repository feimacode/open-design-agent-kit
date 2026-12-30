// The chat a design was made in (Iven, 23 Dec 2026: open the original chat from the home page).

/** A chat a design was made in: recorded as metadata.chat on register, so the home page can open it again. */
export interface ChatThread {
  host: 'codex';
  threadId: string;
}

/** The thread id ChatGPT desktop and Codex put in every tools/call (_meta["x-codex-turn-metadata"].session_id). */
export function chatThreadFromMeta(meta: unknown): ChatThread | undefined {
  const turn = (meta as Record<string, unknown> | undefined)?.['x-codex-turn-metadata'];
  const parsed = typeof turn === 'string' ? (() => { try { return JSON.parse(turn) as unknown; } catch { return undefined; } })() : turn;
  const id = (parsed as { session_id?: unknown } | undefined)?.session_id;
  return typeof id === 'string' && /^[A-Za-z0-9-]{8,80}$/.test(id) ? { host: 'codex', threadId: id } : undefined;
}

/** metadata.chat of an earlier register, when valid. */
export function chatOf(metadata: unknown): ChatThread | undefined {
  const chat = (metadata as { chat?: unknown } | undefined)?.chat;
  return chatUrlFor(chat) ? (chat as ChatThread) : undefined;
}

/** The link that opens a recorded chat, or undefined for a chat no host link reaches. */
export function chatUrlFor(chat: unknown): string | undefined {
  const c = chat as Partial<ChatThread> | undefined;
  return c?.host === 'codex' && typeof c.threadId === 'string' && /^[A-Za-z0-9-]{8,80}$/.test(c.threadId) ? `codex://threads/${c.threadId}` : undefined;
}
