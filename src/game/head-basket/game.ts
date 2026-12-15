/**
 * Il gioco nel browser: ciclo dei fotogrammi, simulazione a passo fisso (60 al secondo) separata
 * dal disegno, comandi, computer e schermate. Le schermate (React) leggono `ui` e chiamano i metodi.
 */
import { CHARACTERS, type Character } from "./characters";
import { DT } from "./config";
import { Controls, SOURCES } from "./input";
import { GameAudio } from "./audio";
import { Renderer } from "./render/renderer";
import { Cpu, type Level } from "./sim/ai";
import { Match } from "./sim/match";
import type { GameEvent } from "./sim/types";

export type Screen = "menu" | "select" | "pause" | "end";

export interface EndInfo {
  title: string;
  score: [number, number];
  names: [string, string];
  rows: { label: string; a: string; b: string }[];
}

export interface UiState {
  /** null: si sta giocando */
  screen: Screen | null;
  cursor: number;
  difficulty: Level;
  end: EndInfo | null;
  muted: boolean;
}

const store = {
  get(k: string, d: string) {
    try {
      return localStorage.getItem("hb2_" + k) ?? d;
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

export class Game {
  ui: UiState;
  readonly controls = new Controls();
  private listeners = new Set<() => void>();
  private renderer: Renderer;
  readonly audio = new GameAudio();
  private match: Match | null = null;
  private cpu: Cpu | null = null;
  private demo: { m: Match; cpus: [Cpu, Cpu] } | null = null;
  private names: [string, string] = ["", ""];
  private raf = 0;
  private last = 0;
  private acc = 0;
  private slow = 0;
  private blocked = false;
  /** solo per le prove in sviluppo */
  autoplay = false;
  /** solo in sviluppo: foglio con tutte le pose di questo personaggio */
  poseSheet: string | null = null;
  private autoCpu: Cpu | null = null;
  /** fotogrammi al secondo (per le prove) */
  fps = 0;
  private fpsN = 0;
  private fpsT = 0;
  private seed = Math.floor(Math.random() * 1e9);

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new Renderer(canvas);
    this.renderer.preload(CHARACTERS.map((c) => c.id));
    this.audio.muted = store.get("muted", "0") === "1";
    const cursor = Math.max(0, CHARACTERS.findIndex((c) => c.id === store.get("pick", "")));
    this.ui = { screen: "menu", cursor, difficulty: Number(store.get("diff", "1")) as Level, end: null, muted: store.get("muted", "0") === "1" };
    this.controls.onPause = () => this.togglePause();
    this.controls.onAny = () => this.audio.unlock();
    this.newDemo();
    this.raf = requestAnimationFrame(this.frame);
  }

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
  /** con "Gira il telefono" davanti la partita aspetta */
  setBlocked(v: boolean) {
    this.blocked = v;
  }

  isLocked(c: Character) {
    return !!c.lock;
  }

  show(screen: Screen) {
    this.set({ screen });
  }
  setCursor(i: number) {
    this.set({ cursor: i });
  }
  setDifficulty(d: Level) {
    store.set("diff", String(d));
    this.set({ difficulty: d });
  }

  /** partita contro il computer con il personaggio scelto */
  play() {
    this.audio.unlock();
    const me = CHARACTERS[this.ui.cursor];
    if (this.isLocked(me)) return;
    store.set("pick", me.id);
    const pool = CHARACTERS.filter((c) => !c.lock && c.id !== me.id);
    const foe = pool[Math.floor(Math.random() * pool.length)];
    this.seed = (this.seed * 1103515245 + 12345) >>> 0;
    this.match = new Match({ teams: [[me], [foe]], seed: this.seed });
    this.cpu = new Cpu(1, this.ui.difficulty, this.seed + 7);
    this.names = [me.nick, foe.nick];
    this.demo = null;
    this.acc = 0;
    this.controls.reset();
    this.set({ screen: null, end: null });
  }

  again() {
    if (!this.match) return;
    const [a] = this.match.teams[0].roster;
    this.set({ cursor: CHARACTERS.indexOf(a) });
    this.play();
  }

  goMenu() {
    this.match = null;
    this.newDemo();
    this.set({ screen: "menu", end: null });
  }

  togglePause() {
    if (!this.match || this.match.state === "over") return;
    if (this.ui.screen === null) this.set({ screen: "pause" });
    else if (this.ui.screen === "pause") {
      this.controls.reset();
      this.set({ screen: null });
    }
  }

  private newDemo() {
    const pool = CHARACTERS.filter((c) => !c.lock);
    const a = pool[Math.floor(Math.random() * pool.length)];
    let b = pool[Math.floor(Math.random() * pool.length)];
    if (b === a) b = pool[(pool.indexOf(a) + 3) % pool.length];
    const seed = Math.floor(Math.random() * 1e9);
    this.demo = { m: new Match({ teams: [[a], [b]], seed, duration: 9999 }), cpus: [new Cpu(0, 1, seed + 1), new Cpu(1, 1, seed + 2)] };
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
      this.renderer.drawPoseSheet(CHARACTERS.find((c) => c.id === this.poseSheet) ?? CHARACTERS[0], dt);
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
          if (this.match) {
            // in sviluppo: il computer può giocare anche al posto tuo (prove automatiche)
            if (this.autoplay) this.autoCpu ??= new Cpu(0, this.ui.difficulty, this.seed + 3);
            const me = this.autoplay ? this.autoCpu!.input(this.match) : this.controls.read(SOURCES.solo);
            this.match.step([me, this.cpu!.input(this.match)]);
          }
          else if (this.demo) this.demo.m.step([this.demo.cpus[0].input(this.demo.m), this.demo.cpus[1].input(this.demo.m)]);
          this.consume(m.drain(), !!this.match);
          this.acc -= DT;
          if (this.match && this.match.state === "over") {
            this.finish();
            break;
          }
        }
      } else this.acc = 0;
      const names: [string, string] = this.match ? this.names : [m.players[0].char.nick, m.players[1].char.nick];
      this.renderer.draw(m, Math.min(1, this.acc / DT), live ? dt : 0, names, this.match ? 0 : -1);
    }
    this.raf = requestAnimationFrame(this.frame);
  };

  private consume(events: GameEvent[], real: boolean) {
    const m = this.match ?? this.demo?.m;
    for (const e of events) {
      if (e.k === "slowmo" && real) this.slow = Math.max(this.slow, e.time);
      if (e.k === "sound" && real) this.audio.play(e.name, e.vol);
    }
    if (m) this.renderer.handle(events, m);
  }

  toggleMute() {
    this.audio.muted = !this.audio.muted;
    store.set("muted", this.audio.muted ? "1" : "0");
    this.set({ muted: this.audio.muted });
  }

  private finish() {
    const m = this.match!;
    const [a, b] = m.players;
    const pct = (made: number, tries: number) => `${made}/${tries}`;
    this.set({
      screen: "end",
      end: {
        title: m.winner === 0 ? "Hai vinto!" : "Hai perso",
        score: [m.teams[0].score, m.teams[1].score],
        names: this.names,
        rows: [
          { label: "Tiri", a: pct(a.stats.fgm, a.stats.fga), b: pct(b.stats.fgm, b.stats.fga) },
          { label: "Da 3", a: pct(a.stats.tpm, a.stats.tpa), b: pct(b.stats.tpm, b.stats.tpa) },
          { label: "Schiacciate", a: String(a.stats.dunks), b: String(b.stats.dunks) },
          { label: "Stoppate", a: String(a.stats.blocks), b: String(b.stats.blocks) },
          { label: "Rubate", a: String(a.stats.steals), b: String(b.stats.steals) },
        ],
      },
    });
  }

  /** solo per le prove in sviluppo */
  get current() {
    return this.match;
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.controls.destroy();
  }
}

