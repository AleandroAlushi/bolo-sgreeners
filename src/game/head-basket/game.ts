/**
 * Il gioco nel browser: ciclo dei fotogrammi, simulazione a passo fisso (60 al secondo) separata
 * dal disegno, comandi, computer e schermate. Le schermate (React) leggono `ui` e chiamano i metodi.
 *
 * Percorso: modalità (contro il computer, in due, o sfida online con un link) → squadra e
 * superpotere → partita (con pausa) → risultato con statistiche e rivincita. Squadra e potere restano salvati sul telefono: dalla
 * pagina alla palla a due bastano due tocchi ("Gioca" e "Palla a due!").
 */
import { GameAudio } from "./audio";
import { CHARACTERS, characterById, type Character } from "./characters";
import { DT } from "./config";
import { Controls, SOURCES } from "./input";
import { LocalOutbox, Link, RemoteInput, clearInvite, inviteUrl, newCode, readInvite, type NetData, type Role } from "./online";
import { Renderer } from "./render/renderer";
import { Cpu, type Level } from "./sim/ai";
import { Match, type Stats } from "./sim/match";
import { POWERS, type Power } from "./sim/powers";
import { Rng } from "./sim/rng";
import { encodeState, exportState, importState, validTeam } from "./sim/snapshot";
import type { GameEvent, Input, Side } from "./sim/types";

export type Screen = "menu" | "team" | "help" | "pause" | "end" | "lobby";
export type Mode = "cpu" | "duo" | "online";

/** sfida online: chi la crea (host) o chi ha aperto il link (guest) */
export interface NetUi {
  role: Role;
  code: string;
  /** link da mandare all'amico (solo host) */
  link: string;
  status: string;
  /** sfida finita male (amico uscito, connessione persa): resta solo "Menu" */
  error: boolean;
}

export interface EndInfo {
  title: string;
  score: [number, number];
  names: [string, string];
  rows: { label: string; a: string; b: string }[];
  /** migliore in campo */
  mvp: { id: string; nick: string; pts: number; side: Side } | null;
  /** sbloccato qualcosa con questa vittoria */
  unlocked: string | null;
}

/** quello che serve alle schermate durante la partita (panchina, barre, poteri) */
export interface SideHud {
  bench: { id: string; nick: string; energy: number; active: boolean }[];
  power: Power;
  powerUsed: boolean;
  meter: number;
  moveName: string;
}

export interface UiState {
  /** null: si sta giocando */
  screen: Screen | null;
  mode: Mode;
  difficulty: Level;
  /** in "due giocatori": chi sta scegliendo la squadra */
  picking: Side;
  teams: [string[], string[]];
  powers: [Power, Power];
  end: EndInfo | null;
  muted: boolean;
  /** finestra dei cambi aperta (dopo un canestro) */
  subWindow: boolean;
  hud: [SideHud, SideHud] | null;
  unlocked: { secret: boolean; evil: boolean };
  /** il lato di chi guarda questo schermo (1 per chi entra in una sfida online) */
  me: Side;
  net: NetUi | null;
}

const store = {
  get(k: string, d: string, prefix = "hb2_") {
    try {
      return localStorage.getItem(prefix + k) ?? d;
    } catch {
      return d;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem("hb2_" + k, v);
    } catch {
      /* navigazione privata */
    }
  },
};

export const TEAM_SIZE = 3;
const POWER_IDS = POWERS.map((p) => p.id);
const validPower = (p: unknown): Power => (POWER_IDS.includes(p as Power) ? (p as Power) : "gelo");
/** ogni quanto chi ospita manda la partita all'amico (ms) */
const SNAP_MS = 50;

export class Game {
  ui: UiState;
  readonly controls = new Controls();
  readonly audio = new GameAudio();
  private listeners = new Set<() => void>();
  private renderer: Renderer;
  private match: Match | null = null;
  private cpu: Cpu | null = null;
  private demo: { m: Match; cpus: [Cpu, Cpu] } | null = null;
  private names: [string, string] = ["", ""];
  private raf = 0;
  private last = 0;
  private acc = 0;
  private slow = 0;
  private blocked = false;
  private hudT = 0;
  /** cambio chiesto toccando la panchina (giocatore 1) */
  private pendingSub = -1;
  private rng = new Rng(Math.floor(Math.random() * 1e9));
  /** solo per le prove in sviluppo */
  autoplay = false;
  poseSheet: string | null = null;
  private autoCpu: Cpu | null = null;
  // sfida online
  private link: Link | null = null;
  private remote = new RemoteInput();
  private outbox = new LocalOutbox();
  private outEvents: GameEvent[] = [];
  private sendT = 0;
  private snapAt = 0;
  /** ogni quanto arrivano davvero le fotografie (ms, media): serve a far scorrere i movimenti */
  private snapGap = SNAP_MS;
  private joinT = 0;
  private waitT = 0;
  /** squadra e potere dell'amico (per la rivincita) */
  private guestPick: { team: string[]; power: Power } | null = null;
  fps = 0;
  private fpsN = 0;
  private fpsT = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new Renderer(canvas);
    this.renderer.preload(CHARACTERS.map((c) => c.id));
    const muted = store.get("muted", "0") === "1";
    this.audio.muted = muted;
    const unlocked = {
      // J: vinci una partita a "Difficile" (vale anche lo sblocco del gioco vecchio, vinto il torneo)
      secret: store.get("secret", "0") === "1" || store.get("bsecret", "0", "shs_") === "1",
      // versioni evil: easter egg dei tiri liberi nella pagina Staff del sito
      evil: store.get("sg-staff-evil", "0", "") === "1",
    };
    this.ui = {
      screen: "menu",
      mode: "cpu",
      difficulty: Number(store.get("diff", "1")) as Level,
      picking: 0,
      teams: [this.savedTeam("team0", unlocked), this.savedTeam("team1", unlocked)],
      powers: [this.savedPower("power0"), this.savedPower("power1")],
      end: null,
      muted,
      subWindow: false,
      hud: null,
      unlocked,
      me: 0,
      net: null,
    };
    // link d'invito aperto: si sceglie la squadra e si entra nella sfida
    const invite = readInvite();
    if (invite) this.ui = { ...this.ui, mode: "online", picking: 0, screen: "team", net: { role: "guest", code: invite, link: "", status: "", error: false } };
    this.controls.onPause = () => this.togglePause();
    this.controls.onAny = () => this.audio.unlock();
    this.newDemo();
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

  setFont(f: string) {
    this.renderer.setFont(f);
  }
  resize(w: number, h: number, dpr: number) {
    this.renderer.resize(w, h, dpr);
  }
  setBlocked(v: boolean) {
    this.blocked = v;
  }

  isLocked(c: Character, u = this.ui.unlocked) {
    return (c.lock === "secret" && !u.secret) || (c.lock === "evil" && !u.evil);
  }

  private savedTeam(key: string, u: UiState["unlocked"]) {
    const ids = store.get(key, "").split(",").filter((id) => CHARACTERS.some((c) => c.id === id && !this.isLocked(c, u)));
    if (ids.length >= 2) return ids.slice(0, TEAM_SIZE);
    return this.randomTeam([], u);
  }
  private savedPower(key: string): Power {
    const p = store.get(key, "") as Power;
    return POWER_IDS.includes(p) ? p : POWER_IDS[Math.floor(Math.random() * POWER_IDS.length)];
  }
  private randomTeam(exclude: string[] = [], u = this.ui?.unlocked) {
    const pool = CHARACTERS.filter((c) => !this.isLocked(c, u) && !exclude.includes(c.id));
    const out: string[] = [];
    while (out.length < TEAM_SIZE && pool.length) out.push(pool.splice(Math.floor(this.rng.next() * pool.length), 1)[0].id);
    return out;
  }

  // ---------------------------------------------------------------- menu e squadra

  show(screen: Screen) {
    this.set({ screen });
  }
  setDifficulty(d: Level) {
    store.set("diff", String(d));
    this.set({ difficulty: d });
  }
  toggleMute() {
    this.audio.muted = !this.audio.muted;
    store.set("muted", this.audio.muted ? "1" : "0");
    this.set({ muted: this.audio.muted });
  }

  /** "Gioca": scelta della squadra (già pronta con quella dell'ultima volta) */
  chooseMode(mode: Mode) {
    this.audio.unlock();
    const net: NetUi | null = mode === "online" ? { role: "host", code: "", link: "", status: "", error: false } : null;
    this.set({ mode, picking: 0, screen: "team", net });
  }

  /** tocco su un personaggio: entra in squadra o esce (fino a 3) */
  toggleMember(id: string) {
    const c = characterById(id);
    if (this.isLocked(c)) return;
    const side = this.ui.picking;
    const team = [...this.ui.teams[side]];
    const i = team.indexOf(id);
    if (i >= 0) team.splice(i, 1);
    else if (team.length < TEAM_SIZE) team.push(id);
    else team[team.length - 1] = id;
    const teams = [...this.ui.teams] as UiState["teams"];
    teams[side] = team;
    this.set({ teams });
  }
  /** il primo della squadra è quello che parte in campo */
  makeStarter(id: string) {
    const side = this.ui.picking;
    const team = this.ui.teams[side].filter((x) => x !== id);
    const teams = [...this.ui.teams] as UiState["teams"];
    teams[side] = [id, ...team];
    this.set({ teams });
  }
  randomTeamFor(side: Side) {
    const teams = [...this.ui.teams] as UiState["teams"];
    teams[side] = this.randomTeam();
    this.set({ teams });
  }
  setPower(side: Side, p: Power) {
    const powers = [...this.ui.powers] as UiState["powers"];
    powers[side] = p;
    this.set({ powers });
  }

  /** "Palla a due!" (in due giocatori: prima "Avanti" per il giocatore 2) */
  confirmTeam() {
    const side = this.ui.picking;
    if (this.ui.teams[side].length < 2) return;
    store.set(`team${side}`, this.ui.teams[side].join(","));
    store.set(`power${side}`, this.ui.powers[side]);
    if (this.ui.mode === "duo" && side === 0) {
      this.set({ picking: 1 });
      return;
    }
    if (this.ui.mode === "online") this.openLobby();
    else this.start();
  }

  private start() {
    this.audio.unlock();
    const mine = this.ui.teams[0].map(characterById);
    let foes: Character[];
    let foePower = this.ui.powers[1];
    if (this.ui.mode === "cpu") {
      // il computer: tre personaggi a caso (diversi dai tuoi) e un potere a caso
      foes = this.randomTeam(this.ui.teams[0]).map(characterById);
      foePower = POWER_IDS[Math.floor(this.rng.next() * POWER_IDS.length)];
    } else foes = this.ui.teams[1].map(characterById);
    const seed = Math.floor(this.rng.next() * 1e9);
    this.match = new Match({ teams: [mine, foes], powers: [this.ui.powers[0], foePower], seed });
    this.cpu = this.ui.mode === "cpu" ? new Cpu(1, this.ui.difficulty, seed + 7) : null;
    this.names = this.ui.mode === "cpu" ? ["Tu", "Computer"] : ["Giocatore 1", "Giocatore 2"];
    this.begin(0);
  }

  /** si gioca: `me` è il lato di chi guarda (1 per chi entra in una sfida online) */
  private begin(me: Side) {
    this.autoCpu = null;
    this.demo = null;
    this.acc = 0;
    this.controls.reset();
    this.pendingSub = -1;
    this.set({ screen: null, end: null, me, hud: this.hudOf(this.match!), subWindow: false });
  }

  again() {
    if (this.ui.mode === "online") {
      if (this.ui.net?.role === "host") this.startOnline();
      else if (this.link) {
        this.link.send("again");
        this.setNet({ status: "Rivincita chiesta: si riparte appena il tuo amico è pronto." });
      }
      return;
    }
    if (this.ui.mode === "duo") this.set({ picking: 1 });
    this.start();
  }
  changeTeam() {
    this.set({ screen: "team", picking: 0, end: null });
  }
  goMenu() {
    this.closeLink();
    clearInvite();
    this.match = null;
    this.newDemo();
    this.set({ screen: "menu", end: null, hud: null, net: null, me: 0, mode: this.ui.mode === "online" ? "cpu" : this.ui.mode });
  }

  togglePause() {
    if (!this.match || this.match.state === "over") return;
    if (this.ui.screen === null) this.set({ screen: "pause" });
    else if (this.ui.screen === "pause") {
      this.controls.reset();
      this.set({ screen: null });
    }
  }

  // ---------------------------------------------------------------- sfida online

  private get role(): Role | null {
    return this.ui.mode === "online" ? (this.ui.net?.role ?? null) : null;
  }

  private setNet(p: Partial<NetUi>) {
    if (this.ui.net) this.set({ net: { ...this.ui.net, ...p } });
  }

  private newLink(code: string) {
    this.closeLink();
    const link = new Link(code);
    link.onMessage = (ev, d) => link === this.link && this.onNet(link, ev, d);
    link.onLost = (why) => link === this.link && this.netLost(why);
    this.link = link;
    return link;
  }

  private closeLink() {
    clearInterval(this.joinT);
    this.waitT = 0;
    this.link?.close();
    this.link = null;
  }

  /** dopo la squadra: chi crea la sfida prepara il link, chi l'ha ricevuto si collega */
  private openLobby() {
    const net = this.ui.net!;
    if (net.role === "guest") {
      const link = this.newLink(net.code);
      this.set({ screen: "lobby", net: { ...net, status: "Ti stai collegando…", error: false } });
      link.connect(() => {
        this.waitT = performance.now();
        const join = () => link.send("join", { team: this.ui.teams[0], power: this.ui.powers[0] });
        join();
        this.joinT = window.setInterval(join, 1000);
        this.setNet({ status: "Aspetta un attimo: si parte appena il tuo amico è pronto." });
      });
    } else {
      const code = newCode();
      const link = this.newLink(code);
      this.set({ screen: "lobby", net: { role: "host", code, link: inviteUrl(code), status: "Preparo la sfida…", error: false } });
      link.connect(() => this.setNet({ status: "In attesa del tuo amico…" }));
    }
  }

  private netLost(why: string) {
    this.closeLink();
    this.match = null;
    this.newDemo();
    const net = this.ui.net ?? { role: "host" as Role, code: "", link: "" };
    this.set({ screen: "lobby", net: { ...net, status: why, error: true }, hud: null, subWindow: false, end: null, me: 0 });
  }

  private onNet(link: Link, ev: string, d: NetData) {
    const now = performance.now();
    if (this.role === "host") {
      if (ev === "join") {
        if (link.peer && link.peer !== d.from) return link.send("full", { to: d.from });
        const team = validTeam(d.team);
        if (!team) return;
        link.peer = String(d.from);
        link.lastHeard = now;
        if (this.ui.screen === "lobby") {
          this.guestPick = { team, power: validPower(d.power) };
          this.startOnline();
        } else this.sendStart(); // l'amico non ha ricevuto la partenza: gliela rimando
        return;
      }
      if (d.from !== link.peer) return;
      link.lastHeard = now;
      if (ev === "in") this.remote.apply(d);
      else if (ev === "again" && this.ui.screen === "end") this.startOnline();
      else if (ev === "bye") this.netLost("Il tuo amico è uscito dalla partita.");
    } else if (this.role === "guest") {
      if (ev === "full" && d.to === link.me) return this.netLost("Questa sfida è già cominciata con qualcun altro.");
      if (ev === "start" && d.to === link.me) {
        clearInterval(this.joinT);
        this.waitT = 0;
        link.peer = String(d.from);
        link.lastHeard = now;
        this.startGuest(d);
        return;
      }
      if (d.from !== link.peer) return;
      link.lastHeard = now;
      if (ev === "s" && this.match && d.s) this.applySnap(d);
      else if (ev === "end" && this.match && d.s) {
        importState(this.match, d.s);
        this.finish();
      } else if (ev === "bye") this.netLost("Il tuo amico è uscito dalla partita.");
    }
  }

  /** chi ospita: partita con la squadra dell'amico (anche per la rivincita) */
  private startOnline() {
    const g = this.guestPick;
    if (!g || !this.link?.peer) return;
    const seed = Math.floor(this.rng.next() * 1e9) + 1;
    this.match = new Match({ teams: [this.ui.teams[0].map(characterById), g.team.map(characterById)], powers: [this.ui.powers[0], g.power], seed });
    this.cpu = null;
    this.remote.reset();
    this.outEvents = [];
    this.sendT = 0;
    this.names = ["Tu", "Amico"];
    this.sendStart();
    this.begin(0);
  }

  private sendStart() {
    const m = this.match;
    if (!m || !this.link?.peer) return;
    this.link.send("start", { to: this.link.peer, seed: m.seed, teams: m.teams.map((t) => t.roster.map((c) => c.id)), powers: m.teams.map((t) => t.power) });
  }

  /** chi è ospite: una copia della partita che si aggiorna con quello che arriva */
  private startGuest(d: NetData) {
    const seed = Number(d.seed) || 1;
    if (this.match && this.match.seed === seed) return;
    const a = validTeam(d.teams?.[0]);
    const b = validTeam(d.teams?.[1]);
    if (!a || !b) return;
    this.match = new Match({ teams: [a.map(characterById), b.map(characterById)], powers: [validPower(d.powers?.[0]), validPower(d.powers?.[1])], seed });
    this.match.drain();
    this.cpu = null;
    this.outbox = new LocalOutbox();
    this.names = ["Amico", "Tu"];
    this.snapAt = performance.now();
    this.begin(1);
  }

  private applySnap(d: NetData) {
    const m = this.match!;
    const now = performance.now();
    const a = Math.min(1, (now - this.snapAt) / this.snapGap);
    const gap = now - this.snapAt;
    if (gap > 0 && gap < 250) this.snapGap = Math.min(120, Math.max(30, this.snapGap + (gap - this.snapGap) * 0.2));
    // si riparte da dove sono disegnati adesso, così i movimenti scorrono senza scatti
    const shown = m.players.map((p) => ({ p, x: p.px + (p.x - p.px) * a, y: p.py + (p.y - p.py) * a }));
    const bx = m.ball.px + (m.ball.x - m.ball.px) * a;
    const by = m.ball.py + (m.ball.y - m.ball.py) * a;
    importState(m, d.s);
    m.players.forEach((p, i) => {
      const s = shown[i];
      const near = s.p === p && Math.hypot(p.x - s.x, p.y - s.y) < 300;
      p.px = near ? s.x : p.x;
      p.py = near ? s.y : p.y;
    });
    const near = Math.hypot(m.ball.x - bx, m.ball.y - by) < 400;
    m.ball.px = near ? bx : m.ball.x;
    m.ball.py = near ? by : m.ball.y;
    this.snapAt = now;
    if (Array.isArray(d.ev)) this.consume(d.ev as GameEvent[], true, m);
  }

  /** tocco sulla panchina (giocatore 1): cambio, se la finestra è aperta */
  requestSub(idx: number) {
    if (this.match?.state === "score") this.pendingSub = idx;
  }

  // ---------------------------------------------------------------- partita dimostrativa

  private newDemo() {
    const pool = CHARACTERS.filter((c) => !c.lock);
    const pick = () => {
      const p = [...pool];
      return [0, 1, 2].map(() => p.splice(Math.floor(Math.random() * p.length), 1)[0]);
    };
    const seed = Math.floor(Math.random() * 1e9);
    this.demo = { m: new Match({ teams: [pick(), pick()], powers: ["bomba", "gelo"], seed, duration: 9999 }), cpus: [new Cpu(0, 1, seed + 1), new Cpu(1, 1, seed + 2)] };
  }

  // ---------------------------------------------------------------- ciclo

  private inputs(m: Match): [Input, Input] {
    let p1: Input;
    if (this.autoplay) {
      this.autoCpu ??= new Cpu(0, this.ui.difficulty, 99);
      p1 = this.autoCpu.input(m);
    } else p1 = this.controls.read(this.ui.mode === "duo" ? SOURCES.p1 : SOURCES.solo);
    if (this.pendingSub >= 0) {
      p1 = { ...p1, subTo: this.pendingSub };
      this.pendingSub = -1;
    }
    const p2 = this.ui.mode === "online" ? this.remote.next() : this.cpu ? this.cpu.input(m) : this.controls.read(SOURCES.p2);
    return [p1, p2];
  }

  private frame = (t: number) => {
    const dt = Math.min(0.1, (t - this.last) / 1000 || 0);
    this.last = t;
    this.fpsN++;
    this.fpsT += dt;
    if (this.fpsT >= 1) {
      this.fps = Math.round(this.fpsN / this.fpsT);
      this.fpsN = 0;
      this.fpsT = 0;
    }
    if (this.poseSheet) {
      this.renderer.drawPoseSheet(characterById(this.poseSheet), dt);
      this.raf = requestAnimationFrame(this.frame);
      return;
    }

    const online = this.ui.mode === "online" && !!this.link;
    // online la partita non si ferma (pausa e telefono girato non fermano l'amico)
    const playing = !!this.match && (online ? this.ui.screen === null || this.ui.screen === "pause" : this.ui.screen === null && !this.blocked);
    const m = this.match ?? this.demo?.m ?? null;
    if (m && this.match && this.role === "guest") this.guestFrame(this.match, playing, dt);
    else if (m) {
      const live = this.match ? playing : true;
      if (live) {
        // rallentatore (schiacciate, stoppate): la simulazione va più piano, sempre a passo fisso
        this.slow = Math.max(0, this.slow - dt);
        this.acc += dt * (this.slow > 0 ? 0.4 : 1);
        while (this.acc >= DT) {
          if (this.match) this.match.step(this.inputs(this.match));
          else if (this.demo) this.demo.m.step([this.demo.cpus[0].input(this.demo.m), this.demo.cpus[1].input(this.demo.m)]);
          const events = m.drain();
          this.consume(events, !!this.match, m);
          if (online && this.match) this.outEvents.push(...events);
          this.acc -= DT;
          if (this.match && this.match.state === "over") {
            this.finish();
            break;
          }
        }
      } else this.acc = 0;
      // chi ospita manda la partita all'amico
      const now = performance.now();
      if (online && this.match && this.match.state !== "over" && live && now - this.sendT >= SNAP_MS - 6) {
        this.sendT = now;
        this.link!.send("s", { s: encodeState(exportState(this.match)), ev: this.outEvents.splice(0) });
      }
      const names: [string, string] = this.match ? this.names : ["", ""];
      this.renderer.draw(m, Math.min(1, this.acc / DT), live ? dt : 0, names, this.match ? this.ui.me : -1);
      // panchina, barre e poteri per le schermate: 6 volte al secondo bastano
      this.hudT -= dt;
      if (this.match && this.hudT <= 0) {
        this.hudT = 1 / 6;
        const hud = this.hudOf(this.match);
        const subWindow = this.match.state === "score";
        if (JSON.stringify(hud) !== JSON.stringify(this.ui.hud) || subWindow !== this.ui.subWindow) this.set({ hud, subWindow });
      }
    }
    this.netChecks(playing);
    this.raf = requestAnimationFrame(this.frame);
  };

  /** chi è ospite non simula: manda i suoi tasti e disegna l'ultima fotografia ricevuta */
  private guestFrame(m: Match, playing: boolean, dt: number) {
    if (playing) {
      let mine: Input = this.autoplay ? (this.autoCpu ??= new Cpu(1, this.ui.difficulty, 99)).input(m) : this.controls.read(SOURCES.solo);
      if (this.pendingSub >= 0) {
        mine = { ...mine, subTo: this.pendingSub };
        this.pendingSub = -1;
      }
      this.outbox.add(mine);
      const pkt = this.outbox.flush(performance.now());
      if (pkt) this.link?.send("in", pkt);
      // le animazioni vanno avanti anche tra una fotografia e l'altra
      for (const p of m.players) {
        p.animT += dt;
        p.dribbleT += dt;
      }
    }
    this.renderer.draw(m, Math.min(1, (performance.now() - this.snapAt) / this.snapGap), dt, this.names, 1);
    this.hudT -= dt;
    if (this.hudT <= 0) {
      this.hudT = 1 / 6;
      const hud = this.hudOf(m);
      const subWindow = m.state === "score";
      if (JSON.stringify(hud) !== JSON.stringify(this.ui.hud) || subWindow !== this.ui.subWindow) this.set({ hud, subWindow });
    }
  }

  /** amico sparito (partita ferma da 7 secondi) o che non risponde al link */
  private netChecks(playing: boolean) {
    const link = this.link;
    if (!link || this.ui.mode !== "online") return;
    const now = performance.now();
    if (playing && this.match && this.match.state !== "over" && link.peer && now - link.lastHeard > 7000) this.netLost("Il tuo amico non risponde più.");
    else if (this.waitT && this.ui.screen === "lobby" && now - this.waitT > 15000) {
      this.waitT = 0;
      this.setNet({ status: "Il tuo amico non risponde: forse ha chiuso la sfida. Chiedigli un link nuovo." });
    }
  }

  private hudOf(m: Match): [SideHud, SideHud] {
    return m.teams.map((t, i) => ({
      bench: t.players.map((p, k) => ({ id: p.char.id, nick: p.char.nick, energy: Math.round(t.energy[k]), active: k === t.active })),
      power: t.power,
      powerUsed: t.powerUsed,
      meter: Math.round(m.players[i].meter * 20) / 20,
      moveName: m.players[i].char.moveName,
    })) as [SideHud, SideHud];
  }

  private consume(events: GameEvent[], real: boolean, m: Match) {
    for (const e of events) {
      if (e.k === "slowmo" && real) this.slow = Math.max(this.slow, e.time);
      if (e.k === "sound" && real) this.audio.play(e.name, e.vol);
    }
    this.renderer.handle(events, m);
  }

  private finish() {
    const m = this.match!;
    const sum = (side: Side, k: keyof Stats) => m.teams[side].players.reduce((a, p) => a + p.stats[k], 0);
    const pct = (side: Side, made: keyof Stats, tries: keyof Stats) => `${sum(side, made)}/${sum(side, tries)}`;
    const all = [...m.teams[0].players, ...m.teams[1].players];
    const best = all.reduce((a, p) => (p.stats.pts > a.stats.pts ? p : a), all[0]);
    let unlocked: string | null = null;
    if (this.ui.mode === "cpu" && m.winner === 0 && this.ui.difficulty === 2 && !this.ui.unlocked.secret) {
      store.set("secret", "1");
      unlocked = "Hai sbloccato il personaggio segreto: Francesco Giordani!";
      this.set({ unlocked: { ...this.ui.unlocked, secret: true } });
    }
    if (this.role === "host" && this.link) {
      // ultima fotografia (con le statistiche di tutti) all'amico
      this.link.send("s", { s: encodeState(exportState(m)), ev: this.outEvents.splice(0) });
      this.link.send("end", { s: encodeState(exportState(m, true)) });
    }
    const me = this.ui.me;
    const title = this.ui.mode === "duo" ? `Vince il giocatore ${m.winner === 0 ? 1 : 2}!` : m.winner === me ? "Hai vinto!" : "Hai perso";
    this.set({
      screen: "end",
      end: {
        title,
        score: [m.teams[0].score, m.teams[1].score],
        names: this.names,
        rows: [
          { label: "Tiri", a: pct(0, "fgm", "fga"), b: pct(1, "fgm", "fga") },
          { label: "Da 3", a: pct(0, "tpm", "tpa"), b: pct(1, "tpm", "tpa") },
          { label: "Schiacciate", a: String(sum(0, "dunks")), b: String(sum(1, "dunks")) },
          { label: "Stoppate", a: String(sum(0, "blocks")), b: String(sum(1, "blocks")) },
          { label: "Rubate", a: String(sum(0, "steals")), b: String(sum(1, "steals")) },
        ],
        mvp: best && best.stats.pts > 0 ? { id: best.char.id, nick: best.char.nick, pts: best.stats.pts, side: best.side } : null,
        unlocked,
      },
    });
  }

  get current() {
    return this.match;
  }

  destroy() {
    this.closeLink();
    cancelAnimationFrame(this.raf);
    this.controls.destroy();
  }
}

