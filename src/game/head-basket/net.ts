/**
 * Sfida online con un amico, con Supabase Realtime (solo messaggi "broadcast", niente database).
 * Chi crea la sfida (host) fa girare la partita e manda lo stato 20 volte al secondo; l'amico
 * (guest) manda solo i suoi tasti e disegna quello che riceve.
 */
import type { RealtimeChannel } from "@supabase/supabase-js";
import { browserClient } from "@/lib/supabase/browser";
import { isSupabaseConfigured } from "@/lib/env";

export type NetRole = "host" | "guest";

export type NetMessage = { event: string; from: string; to?: string } & Record<string, unknown>;

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (v) => ALPHABET[v % ALPHABET.length]).join("");
}

export class NetLink {
  readonly me = Math.random().toString(36).slice(2, 10);
  peer: string | null = null;
  /** ultimo messaggio dall'amico (per capire se è ancora collegato) */
  last = 0;
  private channel: RealtimeChannel | null = null;
  private ready = false;

  constructor(
    readonly role: NetRole,
    readonly code: string,
    private onMessage: (m: NetMessage) => void,
    private onLost: (why: string) => void,
  ) {}

  connect(): Promise<void> {
    if (!isSupabaseConfigured()) return Promise.reject(new Error("La sfida online funziona solo dal sito degli Sgreeners."));
    return new Promise((resolve, reject) => {
      const ch = browserClient().channel(`hb-${this.code}`, { config: { broadcast: { self: false, ack: false } } });
      this.channel = ch;
      ch.on("broadcast", { event: "*" }, ({ event, payload }) => {
        const m = { ...(payload as Record<string, unknown>), event } as NetMessage;
        if (m.from === this.me) return;
        this.onMessage(m);
      });
      ch.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          this.ready = true;
          resolve();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          if (!this.ready) reject(new Error("Non riesco a collegarmi."));
          else this.onLost("Connessione persa.");
        } else if (status === "CLOSED" && this.ready && this.channel === ch) {
          this.onLost("Connessione persa.");
        }
      });
    });
  }

  send(event: string, payload: Record<string, unknown> = {}) {
    if (!this.channel || !this.ready) return;
    void this.channel.send({ type: "broadcast", event, payload: { ...payload, from: this.me } });
  }

  close() {
    const ch = this.channel;
    if (!ch) return;
    try {
      this.send("bye");
    } catch {
      /* già chiusa */
    }
    this.channel = null;
    this.ready = false;
    setTimeout(() => void browserClient().removeChannel(ch), 150);
  }
}
