/**
 * Il gioco nel browser: ciclo dei fotogrammi, simulazione a passo fisso (60 al secondo) separata
 * dal disegno, comandi, computer e schermate. Le schermate (React) leggono `ui` e chiamano i metodi.
 *
 * Percorso: modalità (contro il computer o in due) → squadra e superpotere → partita (con pausa)
 * → risultato con statistiche e rivincita. Squadra e potere restano salvati sul telefono: dalla
 * pagina alla palla a due bastano due tocchi ("Gioca" e "Palla a due!").
 */
import { GameAudio } from "./audio";
import { CHARACTERS, characterById, type Character } from "./characters";
import { DT } from "./config";
import { Controls, SOURCES } from "./input";
import { Renderer } from "./render/renderer";
import { Cpu, type Level } from "./sim/ai";
import { Match, type Stats } from "./sim/match";
import { POWERS, type Power } from "./sim/powers";
import { Rng } from "./sim/rng";
import type { GameEvent, Input, Side } from "./sim/types";

export type Screen = "menu" | "team" | "help" | "pause" | "end";
export type Mode = "cpu" | "duo";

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
    };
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
    this.set({ mode, picking: 0, screen: "team" });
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
    this.start();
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
    this.autoCpu = null;
    this.names = this.ui.mode === "cpu" ? ["Tu", "Computer"] : ["Giocatore 1", "Giocatore 2"];
    this.demo = null;
    this.acc = 0;
    this.controls.reset();
    this.pendingSub = -1;
    this.set({ screen: null, end: null, hud: this.hudOf(this.match), subWindow: false });
  }

  again() {
    if (this.ui.mode === "duo") this.set({ picking: 1 });
    this.start();
  }
  changeTeam() {
    this.set({ screen: "team", picking: 0, end: null });
  }
  goMenu() {
    this.match = null;
    this.newDemo();
    this.set({ screen: "menu", end: null, hud: null });
  }

  togglePause() {
    if (!this.match || this.match.state === "over") return;
    if (this.ui.screen === null) this.set({ screen: "pause" });
    else if (this.ui.screen === "pause") {
      this.controls.reset();
      this.set({ screen: null });
    }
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
    const p2 = this.cpu ? this.cpu.input(m) : this.controls.read(SOURCES.p2);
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

    const playing = this.ui.screen === null && !!this.match && !this.blocked;
    const m = this.match ?? this.demo?.m ?? null;
    if (m) {
      const live = this.match ? playing : true;
      if (live) {
        // rallentatore (schiacciate, stoppate): la simulazione va più piano, sempre a passo fisso
        this.slow = Math.max(0, this.slow - dt);
        this.acc += dt * (this.slow > 0 ? 0.4 : 1);
        while (this.acc >= DT) {
          if (this.match) this.match.step(this.inputs(this.match));
          else if (this.demo) this.demo.m.step([this.demo.cpus[0].input(this.demo.m), this.demo.cpus[1].input(this.demo.m)]);
          this.consume(m.drain(), !!this.match, m);
          this.acc -= DT;
          if (this.match && this.match.state === "over") {
            this.finish();
            break;
          }
        }
      } else this.acc = 0;
      const names: [string, string] = this.match ? this.names : ["", ""];
      this.renderer.draw(m, Math.min(1, this.acc / DT), live ? dt : 0, names, this.match ? 0 : -1);
      // panchina, barre e poteri per le schermate: 6 volte al secondo bastano
      this.hudT -= dt;
      if (this.match && this.hudT <= 0) {
        this.hudT = 1 / 6;
        const hud = this.hudOf(this.match);
        const subWindow = this.match.state === "score";
        if (JSON.stringify(hud) !== JSON.stringify(this.ui.hud) || subWindow !== this.ui.subWindow) this.set({ hud, subWindow });
      }
    }
    this.raf = requestAnimationFrame(this.frame);
  };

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
    const title = this.ui.mode === "cpu" ? (m.winner === 0 ? "Hai vinto!" : "Hai perso") : `Vince il giocatore ${m.winner === 0 ? 1 : 2}!`;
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
    cancelAnimationFrame(this.raf);
    this.controls.destroy();
  }
}

