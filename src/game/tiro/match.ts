/** Una partita uno contro uno: punti, barra del fuoco, bonus del tabellone, palla fortunata. Solo conti. */
import { CONFIG } from "./config";

export type Side = 0 | 1;
export interface Shot {
  who: Side;
  made: boolean;
  perfect: boolean;
  bank: boolean;
  lucky: boolean;
  /** partito mentre il fuoco era acceso */
  hot: boolean;
  /** il bonus acceso quando il pallone è partito */
  bonus: number;
}
export interface Score {
  points: number;
  kind: "perfetto" | "tabellone" | "canestro" | "errore";
}
const C = CONFIG.partita;
const between = ([a, b]: number[], r: () => number) => a + (b - a) * r();

export class Match {
  left = C.secondi;
  points: [number, number] = [0, 0];
  streak: [number, number] = [0, 0];
  /** 0…1; piena = on fire */
  heat: [number, number] = [0, 0];
  hot: [boolean, boolean] = [false, false];
  bonus = 0;
  private bonusTime = 0;
  private bonusWait: number;
  private balls: [number, number];
  readonly numbers = { shots: 0, made: 0, perfect: 0, bank: 0, best: 0, fires: 0 };

  constructor(private readonly rand: () => number) {
    this.bonusWait = between(C.tabellone.ogni, rand);
    this.balls = [Math.floor(rand() * C.fortunaOgni), Math.floor(rand() * C.fortunaOgni)];
  }
  tick(dt: number) {
    this.left = Math.max(0, this.left - dt);
    if (this.bonus) {
      this.bonusTime -= dt;
      if (this.bonusTime <= 0) this.endBonus();
    } else if ((this.bonusWait -= dt) <= 0 && this.left > 6) {
      this.bonus = C.tabellone.valori[Math.floor(this.rand() * C.tabellone.valori.length)];
      this.bonusTime = C.tabellone.dura;
    }
    for (const i of [0, 1] as const) {
      this.heat[i] = Math.max(0, this.heat[i] - (this.hot[i] ? dt / C.fuoco.secondi : dt * C.fuoco.cala));
      if (this.heat[i] === 0) this.hot[i] = false;
    }
  }
  private endBonus() {
    this.bonus = 0;
    this.bonusWait = between(C.tabellone.ogni, this.rand);
  }
  /** il pallone nuovo: uno ogni tanto è fortunato */
  nextBall(who: Side): boolean {
    this.balls[who] = (this.balls[who] + 1) % C.fortunaOgni;
    return this.balls[who] === 0;
  }
  score(s: Shot): Score {
    const i = s.who;
    if (i === 0) this.numbers.shots++;
    if (!s.made) {
      this.streak[i] = 0;
      if (!this.hot[i]) this.heat[i] = Math.max(0, this.heat[i] - C.fuoco.errore);
      return { points: 0, kind: "errore" };
    }
    this.streak[i]++;
    let points = s.perfect ? C.punti.perfetto : C.punti.canestro;
    let kind: Score["kind"] = s.perfect ? "perfetto" : "canestro";
    if (s.bank && s.bonus) {
      points = s.bonus;
      kind = "tabellone";
      // il bonus è di chi lo prende per primo
      if (this.bonus) this.endBonus();
    } else if (s.bank) kind = "tabellone";
    if (s.lucky) points += C.punti.fortuna;
    if (s.hot) points *= 2;
    this.points[i] += points;
    if (!this.hot[i]) {
      this.heat[i] = Math.min(1, this.heat[i] + (s.perfect ? C.fuoco.perfetto : C.fuoco.canestro));
      if (this.heat[i] >= 1) {
        this.hot[i] = true;
        if (i === 0) this.numbers.fires++;
      }
    }
    if (i === 0) {
      this.numbers.made++;
      if (s.perfect) this.numbers.perfect++;
      if (s.bank) this.numbers.bank++;
      this.numbers.best = Math.max(this.numbers.best, this.streak[0]);
    }
    return { points, kind };
  }
}
