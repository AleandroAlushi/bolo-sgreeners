/**
 * Sfida online con il link d'invito (come nella prima versione del gioco).
 *
 * Passa da Supabase Realtime "Broadcast": un canale `hb-<codice>` in cui i due telefoni si mandano
 * messaggi. Non si scrive niente nel database e non serve un account.
 * Chi crea la sfida ("host") fa girare la partita e manda lo stato 20 volte al secondo; l'amico
 * ("guest") manda solo i suoi tasti e disegna quello che riceve.
 *
 * Il collegamento è un WebSocket semplice (protocollo Phoenix di Realtime), senza la libreria di
 * Supabase: il gioco resta leggero e i messaggi non vengono rallentati dal limite della libreria.
 */
import { env } from "@/lib/env";
import type { Input } from "./sim/types";

export type Role = "host" | "guest";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- i messaggi arrivano dalla rete: si controllano campo per campo
export type NetData = Record<string, any>;

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** codice della sfida: 6 caratteri facili da leggere */
export function newCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (v) => ALPHABET[v % ALPHABET.length]).join("");
}

/** codice nel link aperto (…/head-basket#sfida=abc123), se c'è */
export function readInvite(): string | null {
  const m = /sfida=([a-z0-9]{6})/i.exec(location.hash);
  return m ? m[1].toLowerCase() : null;
}

/** toglie il codice dall'indirizzo (tornando al menu il link non deve riaprire la sfida) */
export function clearInvite() {
  if (!/sfida=/.test(location.hash)) return;
  try {
    history.replaceState(history.state, "", location.pathname + location.search);
  } catch {
    /* va bene lo stesso */
  }
}

export function inviteUrl(code: string) {
  return `${location.origin}${location.pathname}#sfida=${code}`;
}

export class Link {
  /** chi sono (cambia a ogni sfida): serve a riconoscere i messaggi dell'amico */
  readonly me = Math.random().toString(36).slice(2, 10);
  peer: string | null = null;
  /** ultimo messaggio dell'amico (ms) */
  lastHeard = 0;
  onMessage: (event: string, data: NetData) => void = () => {};
  onLost: (why: string) => void = () => {};
  private ws: WebSocket | null = null;
  private heart = 0;
  private readonly topic: string;
  private closed = false;

  constructor(readonly code: string) {
    this.topic = `realtime:hb-${code}`;
  }

  connect(onReady: () => void) {
    if (!env.supabaseUrl || !env.supabaseAnonKey) {
      this.onLost("La sfida online funziona solo dal sito degli Sgreeners.");
      return;
    }
    const ws = new WebSocket(`${env.supabaseUrl.replace(/^http/, "ws")}/realtime/v1/websocket?apikey=${encodeURIComponent(env.supabaseAnonKey)}&vsn=1.0.0`);
    this.ws = ws;
    ws.onopen = () =>
      ws.send(
        JSON.stringify({
          topic: this.topic,
          event: "phx_join",
          ref: "1",
          payload: { config: { broadcast: { self: false, ack: false }, presence: { key: "" }, private: false }, access_token: env.supabaseAnonKey },
        }),
      );
    ws.onmessage = (e) => {
      let m: { event?: string; ref?: string; payload?: NetData };
      try {
        m = JSON.parse(String(e.data));
      } catch {
        return;
      }
      if (m.event === "phx_reply" && m.ref === "1") {
        if (m.payload?.status === "ok") onReady();
        else this.lose("Non riesco a collegarmi.");
      } else if (m.event === "broadcast" && m.payload) {
        const data: NetData = m.payload.payload ?? {};
        if (data.from === this.me) return;
        this.onMessage(String(m.payload.event), data);
      }
    };
    ws.onerror = () => this.lose("Connessione non riuscita: controlla internet e riprova.");
    ws.onclose = () => this.lose("Connessione persa.");
    clearInterval(this.heart);
    this.heart = window.setInterval(() => ws.readyState === 1 && ws.send(JSON.stringify({ topic: "phoenix", event: "heartbeat", payload: {}, ref: "h" })), 25000);
  }

  send(event: string, payload: NetData = {}) {
    const ws = this.ws;
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ topic: this.topic, event: "broadcast", ref: null, payload: { type: "broadcast", event, payload: { ...payload, from: this.me } } }));
  }

  /** chiude la sfida (avvisa l'amico) */
  close() {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.heart);
    const ws = this.ws;
    this.ws = null;
    if (!ws) return;
    try {
      if (ws.readyState === 1)
        ws.send(JSON.stringify({ topic: this.topic, event: "broadcast", ref: null, payload: { type: "broadcast", event: "bye", payload: { from: this.me } } }));
    } catch {
      /* già chiusa */
    }
    setTimeout(() => {
      try {
        ws.close();
      } catch {
        /* già chiusa */
      }
    }, 150);
  }

  private lose(why: string) {
    if (this.closed) return;
    this.close();
    this.onLost(why);
  }
}

/**
 * Tasti dell'amico, dalla parte di chi ospita: i tasti tenuti come arrivano, le pressioni contate
 * (così non se ne perde nessuna anche se arrivano più messaggi tra due passi, o nessuno).
 */
export class RemoteInput {
  private held = { l: false, r: false, j: false };
  private counts = { j: 0, h: 0, d: 0, p: 0, m: 0 };
  private sub = -1;

  apply(d: NetData) {
    this.held = { l: !!d.l, r: !!d.r, j: !!d.j };
    for (const k of ["j", "h", "d", "p", "m"] as const) this.counts[k] = Math.min(4, this.counts[k] + (Number(d[k + "p"]) | 0));
    const sub = Number(d.sub);
    if (sub >= 0 && sub <= 2) this.sub = sub;
  }

  next(): Input {
    const take = (k: keyof RemoteInput["counts"]) => (this.counts[k] > 0 ? (this.counts[k]--, true) : false);
    const subTo = this.sub;
    this.sub = -1;
    return {
      left: this.held.l,
      right: this.held.r,
      jump: this.held.j,
      jumpPressed: take("j"),
      handPressed: take("h"),
      dashPressed: take("d"),
      powerPressed: take("p"),
      movePressed: take("m"),
      subTo,
    };
  }

  reset() {
    this.held = { l: false, r: false, j: false };
    this.counts = { j: 0, h: 0, d: 0, p: 0, m: 0 };
    this.sub = -1;
  }
}

/** tasti di chi è ospite, raccolti fotogramma per fotogramma e mandati a pacchetti */
export class LocalOutbox {
  private counts = { j: 0, h: 0, d: 0, p: 0, m: 0 };
  private held = { l: false, r: false, j: false };
  private sub = -1;
  private sentAt = 0;
  private sentSig = "";

  add(i: Input) {
    this.held = { l: i.left, r: i.right, j: i.jump };
    if (i.jumpPressed) this.counts.j++;
    if (i.handPressed) this.counts.h++;
    if (i.dashPressed) this.counts.d++;
    if (i.powerPressed) this.counts.p++;
    if (i.movePressed) this.counts.m++;
    if (i.subTo >= 0) this.sub = i.subTo;
  }

  /** il pacchetto da mandare adesso, se serve (cambiato qualcosa, o ogni 200 ms per dire "ci sono") */
  flush(now: number): NetData | null {
    const c = this.counts;
    const presses = c.j + c.h + c.d + c.p + c.m > 0 || this.sub >= 0;
    const sig = `${+this.held.l}${+this.held.r}${+this.held.j}`;
    if (now - this.sentAt < 30) return null;
    if (!presses && sig === this.sentSig && now - this.sentAt < 200) return null;
    const out: NetData = { l: this.held.l, r: this.held.r, j: this.held.j, jp: c.j, hp: c.h, dp: c.d, pp: c.p, mp: c.m, sub: this.sub };
    this.counts = { j: 0, h: 0, d: 0, p: 0, m: 0 };
    this.sub = -1;
    this.sentAt = now;
    this.sentSig = sig;
    return out;
  }
}
