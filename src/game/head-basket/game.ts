/**
 * Il gioco completo: modalità (contro il computer, in due, sfida online, torneo), ciclo dei
 * fotogrammi, pausa, fine partita, sblocchi. Le schermate (React) leggono `ui` e chiamano i metodi.
 */
import type { Level } from "./ai";
import { GameAudio } from "./audio";
import { STEP } from "./config";
import type { Side } from "./court";
import type { GameEvent } from "./events";
import { Controls, SOURCES } from "./input";
import { Match } from "./match";
import { NetLink, newCode, type NetMessage } from "./net";
import type { Intent } from "./player";
import { rand, shuffle } from "./random";
import { Renderer } from "./render/renderer";
import { ROSTER, SECRET_ID, charById, type CharDef } from "./roster";
import { GuestView, makeSnap, type Snap } from "./snapshot";
import { matchView } from "./view";

export type Mode = "cpu" | "duo" | "online" | "cup";
export type Screen = "menu" | "help" | "select" | "lobby" | "pause" | "end";

export interface UiState {
  /** null: si sta giocando */
  screen: Screen | null;
  mode: Mode;
  difficulty: Level;
  /** in "2 sulla tastiera": chi sta scegliendo */
  picking: 0 | 1;
  cursor: number;
  unlocked: boolean;
  evil: boolean;
  muted: boolean;
  guest: boolean;
  lobby: { title: string; text: string; url: string | null; status: string };
  end: { title: string; text: string; again: string | null };
  cupRound: number;
}

const ROUNDS = ["Ottavi", "Quarti", "Semifinale", "Finale"];

const store = {
  get(k: string, d: string) {
    try {
      return localStorage.getItem("shs_" + k) ?? d;
    } catch {
      return d;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem("shs_" + k, v);
    } catch {
      /* navigazione privata: pazienza */
    }
  },
};
/** versioni evil: stesso sblocco del sito (tiri liberi della pagina Staff) */
const evilUnlocked = () => {
  try {
    return localStorage.getItem("sg-staff-evil") === "1";
  } catch {
    return false;
  }
};

export class Game {
  ui: UiState;
  private listeners = new Set<() => void>();
  private renderer: Renderer;
  private audio = new GameAudio();
  readonly controls = new Controls();
  private match: Match | null = null;
  private guestView: GuestView | null = null;
  private net: NetLink | null = null;
  private netEvents: GameEvent[] = [];
  private pick: CharDef | null = null;
  private picks: CharDef[] = [];
  private lastPair: [CharDef, CharDef] | null = null;
  private cup: { me: CharDef; foes: CharDef[]; round: number } | null = null;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private sendT = 0;
  private inT = 0;
  private lastIn = "";
  private guestK = 0;
  private guestS = 0;
  private guestDash: -1 | 0 | 1 = 0;
  private remote = { l: false, r: false, j: false, k: 0, s: 0, d: 0 as -1 | 0 | 1 };
  private joinTimer: ReturnType<typeof setInterval> | null = null;
  private waitSince = 0;
  private invite: string | null;
  private demo: Match | null = null;
  /** telefono in verticale con "Gira il telefono" davanti: la partita aspetta */
  private blocked = false;

  constructor(canvas: HTMLCanvasElement, invite: string | null) {
    this.renderer = new Renderer(canvas);
    this.invite = invite;
    this.ui = {
      screen: "menu",
      mode: "cpu",
      difficulty: Math.max(0, Math.min(2, Number(store.get("diff", "1")))) as Level,
      picking: 0,
      cursor: 0,
      unlocked: store.get("bsecret", "0") === "1",
      evil: evilUnlocked(),
      muted: store.get("muted", "0") === "1",
      guest: !!invite,
      lobby: { title: "", text: "", url: null, status: "" },
      end: { title: "", text: "", again: null },
      cupRound: 0,
    };
    this.audio.muted = this.ui.muted;
    this.controls.onPause = () => this.togglePause();
    this.controls.onAny = () => this.audio.unlock();
    this.renderer.preload(ROSTER.map((c) => c.id));
    // sul menu, dietro alle scritte, una partita computer contro computer
    this.startDemo();
    if (invite) this.setMode("online");
    this.raf = requestAnimationFrame(this.frame);
  }

  // ---------------------------------------------------------------- stato per React

  subscribe = (f: () => void) => {
    this.listeners.add(f);
    return () => this.listeners.delete(f);
  };
  getUi = () => this.ui;
  private set(p: Partial<UiState>) {
    this.ui = { ...this.ui, ...p };
    for (const f of this.listeners) f();
  }

  isLocked(c: CharDef) {
    return (c.id === SECRET_ID && !this.ui.unlocked) || (c.evil && !this.ui.evil);
  }
  available() {
    return ROSTER.filter((c) => !this.isLocked(c));
  }

  setBlocked(v: boolean) {
    this.blocked = v;
  }

  setFont(font: string) {
    this.renderer.setFont(font);
  }
  resize(w: number, h: number, dpr: number) {
    this.renderer.resize(w, h, dpr);
  }

  // ---------------------------------------------------------------- menu

  setMode(mode: Mode) {
    this.audio.unlock();
    this.audio.play("click");
    this.picks = [];
    this.set({ mode, picking: 0, screen: "select", evil: evilUnlocked() });
  }
  setDifficulty(d: Level) {
    store.set("diff", String(d));
    this.set({ difficulty: d });
  }
  show(screen: Screen) {
    this.set({ screen });
  }
  setCursor(i: number) {
    this.audio.play("click");
    this.set({ cursor: i });
  }
  randomPick() {
    const list = this.available();
    this.set({ cursor: ROSTER.indexOf(list[Math.floor(rand() * list.length)]) });
  }
  toggleMute() {
    const muted = !this.ui.muted;
    this.audio.muted = muted;
    store.set("muted", muted ? "1" : "0");
    this.set({ muted });
  }

  confirmPick() {
    const c = ROSTER[this.ui.cursor];
    if (this.isLocked(c)) return;
    this.audio.unlock();
    const { mode } = this.ui;
    if (mode === "duo") {
      this.picks[this.ui.picking] = c;
      if (this.ui.picking === 0) {
        let next = (this.ui.cursor + 1) % ROSTER.length;
        if (this.isLocked(ROSTER[next])) next = 0;
        this.set({ picking: 1, cursor: next });
      } else this.startMatch(this.picks[0], this.picks[1]);
    } else if (mode === "cup") {
      const foes = shuffle(this.available().filter((q) => q !== c && !q.evil)).slice(0, 4);
      this.cup = { me: c, foes, round: 0 };
      this.set({ cupRound: 0 });
      this.startMatch(c, foes[0]);
    } else if (mode === "online") this.openLobby(c);
    else {
      const foes = this.available().filter((q) => q !== c);
      this.startMatch(c, foes[Math.floor(rand() * foes.length)]);
    }
  }

  goMenu() {
    this.closeNet();
    this.match = null;
    this.guestView = null;
    this.cup = null;
    this.invite = null;
    this.clearInvite();
    this.controls.reset();
    this.startDemo();
    this.set({ screen: "menu", guest: false });
  }

  togglePause() {
    if (this.ui.mode === "online" || !this.match) return;
    if (this.ui.screen === null) {
      this.set({ screen: "pause" });
    } else if (this.ui.screen === "pause") {
      this.controls.reset();
      this.set({ screen: null });
    }
  }

  /** "Rivincita", "Continua" (torneo), "Riprova" */
  again() {
    if (this.ui.mode === "online") {
      if (this.ui.guest) {
        this.net?.send("again");
        this.set({ end: { ...this.ui.end, text: "Rivincita chiesta: si riparte appena il tuo amico è pronto." } });
        return;
      }
      if (this.lastPair) this.startMatch(...this.lastPair);
      return;
    }
    if (this.ui.mode === "cup" && this.cup && this.match) {
      const won = this.match.winner === 0;
      if (won && this.cup.round < 3) {
        this.cup.round++;
        this.set({ cupRound: this.cup.round });
        this.startMatch(this.cup.me, this.cup.foes[this.cup.round]);
      } else this.setMode("cup");
      return;
    }
    if (this.lastPair) this.startMatch(...this.lastPair);
  }

  // ---------------------------------------------------------------- partita

  private level(): [Level, Level] {
    const d = this.ui.difficulty;
    if (this.ui.mode === "cup" && this.cup) {
      const l = Math.min(2, Math.floor((this.cup.round + d) / 2)) as Level;
      return [l, l];
    }
    return [d, d];
  }

  private startDemo() {
    const list = ROSTER.filter((c) => !c.evil && c.id !== SECRET_ID);
    const [a, b] = shuffle(list);
    this.demo = new Match(a, b, { cpu: [true, true], level: [1, 1], time: 9999 });
  }

  private startMatch(a: CharDef, b: CharDef) {
    this.lastPair = [a, b];
    this.demo = null;
    const human = this.ui.mode === "duo" || this.ui.mode === "online";
    this.match = new Match(a, b, { cpu: [false, !human], level: this.level() });
    this.controls.reset();
    this.acc = 0;
    if (this.net && this.net.role === "host" && this.net.peer) this.net.send("start", { to: this.net.peer, a: a.id, b: b.id });
    this.audio.play("whistle");
    const intro = this.ui.mode === "cup" && this.cup ? ROUNDS[this.cup.round] : "Palla a due!";
    this.renderer.handle([{ k: "banner", text: intro, dur: 1.2, color: "#d7d83a" }]);
    this.set({ screen: null });
  }

  private finish() {
    const m = this.match!;
    const [a, b] = m.players;
    const win = m.winner === 0 ? a : b;
    const res = `${a.def.nick} ${a.score} – ${b.score} ${b.def.nick}`;
    let title = `${win.def.nick} vince!`;
    let text = res;
    let again: string | null = "Rivincita";
    if (this.ui.mode === "cup" && this.cup) {
      if (win === a) {
        if (this.cup.round === 3) {
          title = "Campione!";
          text = res + ". Hai vinto il torneo.";
          again = "Nuovo torneo";
          if (!this.ui.unlocked) {
            store.set("bsecret", "1");
            this.set({ unlocked: true });
            text += " Hai sbloccato il personaggio segreto: Francesco Giordani.";
          }
        } else {
          title = "Passi il turno";
          text = `${res}. Prossimo avversario: ${this.cup.foes[this.cup.round + 1].name}.`;
          again = "Continua";
        }
      } else {
        title = "Eliminato";
        text = res + ". Il torneo finisce qui.";
        again = "Riprova";
      }
    } else if (this.ui.mode === "cpu" || this.ui.mode === "online") title = win === a ? "Hai vinto!" : "Hai perso";
    // due righe di statistiche: tiri e giocate
    const line = (p: typeof a) => `${p.def.nick}: ${p.fgm}/${p.fga} al tiro${p.dunks ? `, ${p.dunks} schiacciat${p.dunks > 1 ? "e" : "a"}` : ""}${p.blocks ? `, ${p.blocks} stoppat${p.blocks > 1 ? "e" : "a"}` : ""}${p.steals ? `, ${p.steals} rubat${p.steals > 1 ? "e" : "a"}` : ""}`;
    text += `\n${line(a)}\n${line(b)}`;
    if (this.net && this.net.role === "host") this.net.send("end", { sc: [a.score, b.score] });
    this.set({ screen: "end", end: { title, text, again } });
  }

  // ---------------------------------------------------------------- ciclo

  private frame = (t: number) => {
    const dt = Math.min(0.05, (t - this.last) / 1000 || 0);
    this.last = t;
    const playing = this.ui.screen === null && !(this.blocked && this.ui.mode !== "online");

    if (this.guestView) {
      this.guestTick(dt);
      if (this.guestView.view) this.renderer.frame(this.guestView.view, dt);
    } else {
      // in partita, in pausa e a fine partita si vede la partita; nei menu una partita dimostrativa
      const real = !!this.match && (playing || this.ui.screen === "pause" || this.ui.screen === "end");
      const m = real ? this.match : this.demo;
      if (m) {
        const live = real ? playing : true;
        if (live) {
          this.acc += dt;
          while (this.acc >= STEP) {
            m.update(STEP, m === this.demo ? [null, null] : this.inputs());
            this.controls.endStep();
            this.consume(m.events.drain(), m !== this.demo);
            this.acc -= STEP;
            if (m.state === "over" && m === this.match) {
              this.finish();
              break;
            }
          }
          if (m === this.demo && m.state === "over") this.startDemo();
        } else this.acc = 0;
        const mine = (s: Side) => (this.ui.mode === "online" ? s === 0 : s === 0 && m !== this.demo);
        this.renderer.frame(matchView(m, mine, this.ui.mode === "online"), live ? dt : 0);
        if (this.net && this.net.role === "host" && this.net.peer && m === this.match && playing && t - this.sendT >= 50) {
          this.sendT = t;
          this.net.send("s", makeSnap(m, this.netEvents.splice(0)) as unknown as Record<string, unknown>);
        }
      }
    }
    if (this.net && (playing || this.ui.screen === "end") && this.net.peer && performance.now() - this.net.last > 7000 && playing) this.netLost("Il tuo amico non risponde più.");
    if (this.ui.screen === "lobby" && this.ui.guest && this.waitSince && performance.now() - this.waitSince > 15000) {
      this.waitSince = 0;
      this.set({ lobby: { ...this.ui.lobby, text: "Il tuo amico non risponde: forse ha chiuso la sfida. Chiedigli un link nuovo." } });
    }
    this.raf = requestAnimationFrame(this.frame);
  };

  /** solo per le prove in sviluppo: il computer gioca anche al posto tuo */
  autoplay = false;

  private inputs(): [Intent | null, Intent | null] {
    if (this.autoplay) return [null, null];
    const mode = this.ui.mode;
    if (mode === "duo") return [this.controls.intent([...SOURCES.p1, "t"]), this.controls.intent(SOURCES.p2)];
    if (mode === "online") {
      const R = this.remote;
      const k = R.k > 0;
      const s = R.s > 0;
      if (k) R.k--;
      if (s) R.s--;
      const d = R.d;
      R.d = 0;
      return [this.controls.intent(SOURCES.all), { left: R.l, right: R.r, jump: R.j, shoot: k, special: s, dash: d }];
    }
    return [this.controls.intent(SOURCES.all), null];
  }

  private consume(events: GameEvent[], real: boolean) {
    if (real) {
      for (const e of events) if (e.k === "sound") this.audio.play(e.name, e.vol);
      if (this.net && this.net.role === "host") this.netEvents.push(...events);
    }
    this.renderer.handle(events);
  }

  // ---------------------------------------------------------------- online

  inviteUrl() {
    if (!this.net) return "";
    return `${location.origin}${location.pathname}#sfida=${this.net.code}`;
  }

  private clearInvite() {
    try {
      if (/sfida=/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search);
    } catch {
      /* niente */
    }
  }

  private openLobby(c: CharDef) {
    this.pick = c;
    if (this.invite) {
      this.set({ screen: "lobby", lobby: { title: "Ti stai collegando…", text: "Aspetta un attimo: parte appena il tuo amico è pronto.", url: null, status: "" } });
      this.net = new NetLink("guest", this.invite, (m) => this.onNet(m), (w) => this.netLost(w));
      this.net
        .connect()
        .then(() => {
          this.waitSince = performance.now();
          const j = () => this.net?.send("join", { pick: c.id });
          j();
          this.joinTimer = setInterval(j, 1000);
        })
        .catch((e: Error) => this.netLost(e.message));
    } else {
      this.net = new NetLink("host", newCode(), (m) => this.onNet(m), (w) => this.netLost(w));
      this.set({ screen: "lobby", lobby: { title: "Sfida un amico", text: "Mandagli questo link: la partita comincia appena lo apre.", url: this.inviteUrl(), status: "Preparo la sfida…" } });
      this.net
        .connect()
        .then(() => this.set({ lobby: { ...this.ui.lobby, status: "In attesa del tuo amico…" } }))
        .catch((e: Error) => this.netLost(e.message));
    }
  }

  private onNet(m: NetMessage) {
    const net = this.net;
    if (!net) return;
    if (net.role === "host") {
      if (m.event === "join") {
        if (net.peer && net.peer !== m.from) return net.send("full", { to: m.from });
        net.peer = m.from;
        net.last = performance.now();
        if (this.ui.screen === "lobby" && this.pick) this.startMatch(this.pick, charById(String(m.pick)));
        else if (this.lastPair) net.send("start", { to: net.peer, a: this.lastPair[0].id, b: this.lastPair[1].id });
        return;
      }
      if (m.from !== net.peer) return;
      net.last = performance.now();
      if (m.event === "in") {
        const R = this.remote;
        R.l = !!m.l;
        R.r = !!m.r;
        R.j = !!m.j;
        R.k += Number(m.k) | 0;
        R.s += Number(m.s) | 0;
        if (m.d) R.d = Number(m.d) as -1 | 1;
      } else if (m.event === "again" && this.ui.screen === "end" && this.lastPair) this.startMatch(...this.lastPair);
      else if (m.event === "bye") this.netLost("Il tuo amico è uscito dalla partita.");
      return;
    }
    // amico
    if (m.event === "full" && m.to === net.me) return this.netLost("Questa sfida è già cominciata con qualcun altro.");
    if (m.event === "start" && m.to === net.me) {
      if (this.joinTimer) clearInterval(this.joinTimer);
      this.joinTimer = null;
      net.peer = m.from;
      net.last = performance.now();
      this.guestView = new GuestView([String(m.a), String(m.b)], 1);
      this.lastPair = [charById(String(m.a)), charById(String(m.b))];
      this.demo = null;
      this.audio.play("whistle");
      this.set({ screen: null });
      return;
    }
    if (m.from !== net.peer) return;
    net.last = performance.now();
    if (m.event === "s" && this.guestView) {
      const s = m as unknown as Snap;
      this.guestView.apply(s);
      for (const e of s.ev) if (e.k === "sound") this.audio.play(e.name, e.vol);
      this.renderer.handle(s.ev);
    } else if (m.event === "end") {
      const sc = m.sc as [number, number];
      const win = sc[1] > sc[0];
      const [a, b] = this.lastPair!;
      this.set({ screen: "end", end: { title: win ? "Hai vinto!" : "Hai perso", text: `${a.nick} ${sc[0]} – ${sc[1]} ${b.nick}`, again: "Rivincita" } });
    } else if (m.event === "bye") this.netLost("Il tuo amico è uscito dalla partita.");
  }

  /** l'amico manda i suoi tasti (solo quando cambiano, o ogni 200 ms per dire "ci sono") */
  private guestTick(dt: number) {
    this.guestView?.step(dt);
    if (this.ui.screen !== null || !this.net) return;
    const it = this.controls.intent(SOURCES.all);
    this.controls.endStep();
    if (it.shoot) this.guestK++;
    if (it.special) this.guestS++;
    if (it.dash) this.guestDash = it.dash;
    const sig = `${+it.left}${+it.right}${+it.jump}`;
    const now = performance.now();
    if ((this.guestK || this.guestS || this.guestDash || sig !== this.lastIn || now - this.inT > 200) && now - this.inT > 30) {
      this.net.send("in", { l: it.left, r: it.right, j: it.jump, k: this.guestK, s: this.guestS, d: this.guestDash });
      this.guestK = this.guestS = 0;
      this.guestDash = 0;
      this.lastIn = sig;
      this.inT = now;
    }
  }

  private closeNet() {
    if (this.joinTimer) clearInterval(this.joinTimer);
    this.joinTimer = null;
    this.net?.close();
    this.net = null;
    this.remote = { l: false, r: false, j: false, k: 0, s: 0, d: 0 };
  }

  private netLost(msg: string) {
    const had = !!this.net;
    this.closeNet();
    if (!had) return;
    this.guestView = null;
    this.match = null;
    this.startDemo();
    this.set({ screen: "end", end: { title: "Partita interrotta", text: msg, again: null } });
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.closeNet();
    this.controls.destroy();
  }
}

