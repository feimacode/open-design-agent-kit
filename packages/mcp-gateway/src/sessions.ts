// MCP sessions held by the gateway. Hosts rarely end a session (DELETE /mcp), so
// the gateway drops sessions itself: after an idle time, and the least recently
// used one when the table is full. A dropped session costs the client one new
// initialize (it gets a 404 and starts again); projects are kept.

export interface Closable {
  close(): Promise<void>;
}

export class SessionTable<T extends Closable> {
  // A Map keeps insertion order; touch() re-inserts, so the first entry is the least recently used.
  private readonly entries = new Map<string, { value: T; lastSeen: number }>();

  constructor(
    readonly idleMs: number,
    readonly max: number,
    private readonly now: () => number = Date.now,
  ) {}

  get size(): number {
    return this.entries.size;
  }

  /** The session, marked as used now; undefined when unknown or idle past its time. */
  get(id: string): T | undefined {
    const entry = this.entries.get(id);
    if (!entry) return undefined;
    if (this.now() - entry.lastSeen > this.idleMs) {
      this.drop(id);
      return undefined;
    }
    this.entries.delete(id);
    entry.lastSeen = this.now();
    this.entries.set(id, entry);
    return entry.value;
  }

  /** Adds a session, first closing the least recently used ones beyond the cap. */
  add(id: string, value: T): void {
    while (this.entries.size >= this.max) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.drop(oldest);
    }
    this.entries.set(id, { value, lastSeen: this.now() });
  }

  /** Forgets a session without closing it (it closed itself). */
  delete(id: string): void {
    this.entries.delete(id);
  }

  /** Closes and forgets every session idle past its time; returns how many. */
  async sweep(): Promise<number> {
    const cutoff = this.now() - this.idleMs;
    const idle = [...this.entries].filter(([, e]) => e.lastSeen < cutoff).map(([id]) => id);
    await Promise.all(idle.map((id) => this.drop(id)));
    return idle.length;
  }

  async closeAll(): Promise<void> {
    await Promise.all([...this.entries.keys()].map((id) => this.drop(id)));
  }

  private async drop(id: string): Promise<void> {
    const entry = this.entries.get(id);
    if (!entry) return;
    this.entries.delete(id);
    await entry.value.close().catch(() => undefined);
  }
}
