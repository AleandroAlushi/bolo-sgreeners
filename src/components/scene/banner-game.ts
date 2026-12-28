/**
 * La fisica attorno al banner della partita: il pallone si scaglia contro il telo, che si piega dove
 * viene colpito e lo rimanda indietro. Asta, corda e chiodo sono corpi veri: colpendo tre volte il chiodo
 * il banner cade sul parquet, e due della squadra (people.ts) lo tirano su.
 *
 * Unità del telo (1 = 100 pixel a 390 di schermo), zero al centro del telo, y verso l'alto, z verso chi
 * guarda. Il pavimento sale verso il muro: più una cosa è vicina a chi guarda, più è in basso nello schermo.
 */
import { ballFrame } from "./ball";
import type { Cloth } from "./cloth";
import type { ClothView, HangPose } from "./cloth-gl";
import { model, mul, type V3 } from "./gl";
import type { People, PersonPose } from "./people";
import { clapHands } from "./people-rig";

/** la tela: larga come il riquadro, comincia `up` sopra il suo bordo (le corde di chi tira arrivano dall'alto) */
export const STAGE = { w: 3.9, h: 4.85, top: 1.64, up: 0.95 };
const CY = STAGE.top + STAGE.up - STAGE.h / 2;

const H = 1 / 60;
const G = 13;
/** raggio del pallone, pendenza del pavimento e quanto cresce chi si avvicina */
const R = 0.23;
const SLOPE = 0.5;
const NEAR = 0.3;
const NODES = 23;
/** a che distanza dal muro si ammucchia il banner */
const PILE = 0.42;

export interface BannerParts {
  /** riquadro del banner: la tela parte dal suo angolo in alto a sinistra */
  host: HTMLElement;
  ball: HTMLElement;
  shade: HTMLElement;
  /** dove comincia il pavimento della stanza, in pixel dello schermo */
  horizon: () => number | null;
}
export interface BannerGame {
  /** porta il pallone da un lato (-1…1) con un rimbalzo */
  kick(side: number, high: number): void;
  /** scaglia il pallone verso un punto dello schermo */
  aim(clientX: number, clientY: number): void;
  /** scaglia il pallone al centro del telo o contro il chiodo (tastiera) */
  shoot(at: "telo" | "chiodo"): void;
  hold(clientX: number, clientY: number): void;
  release(vx: number, vy: number): void;
  stir(force: number): void;
  /** extra: quanto la tela si allarga oltre il riquadro, da ogni lato (unità) */
  resize(extra: number): void;
  destroy(): void;
}

interface Setup {
  parts: BannerParts;
  cloth: Cloth | null;
  view: ClothView | null;
  crew: People | null;
  rod: number;
  hook: number;
  home: number;
  calm: boolean;
  /** il chiodo comincia a cedere: è il momento di scegliere chi lo rimetterà su */
  onCrack: () => void;
  onFall: () => void;
  onFixed: () => void;
  /** a ogni fotogramma disegnato; null = la scena si è fermata */
  onFrame?: (now: number | null) => void;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (u: number) => u * u * (3 - 2 * u);

export function playBanner({ parts, cloth, view, crew: people, rod, hook, home, calm: still, onCrack, onFall, onFixed, onFrame }: Setup): BannerGame {
  const [W, TALL] = cloth ? [cloth.o.width, cloth.o.height] : [3.44, 1.98];
  const rodY = TALL / 2 - rod / 2;
  const end = W / 2 + 0.03;
  const nailAt = { x: 0, y: rodY + hook };

  /** dove lavorano le persone e quanto sono grandi */
  // (z segue lo spazio che c'è: i piedi restano sempre sul parquet, sopra al pannello)
  const POST = { x: 1.23, z: 0.95, scale: 0.85 };

  // ---- misure prese dalla pagina
  let unit = 100;
  let floor = -1.07;
  let restZ = 1;
  let baseY = 0;
  let extra = 0;
  const measure = () => {
    const r = parts.host.getBoundingClientRect();
    if (!r.width) return;
    unit = r.width / STAGE.w;
    const y = (py: number) => STAGE.top - (py - r.top) / unit;
    const h = parts.horizon();
    floor = h === null ? -1.07 : y(h);
    // dove sta il pallone da fermo: lo dice il foglio di stile, senza le trasformazioni
    const spot = parts.ball.parentElement!.getBoundingClientRect();
    baseY = y(spot.bottom);
    restZ = clamp((floor - baseY) / SLOPE, 0.35, 2.2);
    POST.z = clamp(restZ - 0.06, 0.62, 0.95);
  };
  const half = () => clamp((parts.ball.parentElement!.clientWidth / unit) / 2 - 0.3, 1, 3.4);
  const ground = (z: number) => floor - z * SLOPE;
  const grow = (z: number) => 1 + z * NEAR;

  // ---- corpi
  const ball = { x: 0, h: 1.5, z: 1, vx: 0, vh: 0, vz: 0, deg: 0, held: false, flying: false, touched: false, forNail: false };
  let goal = home;
  const rig = { x: 0, y: 0, z: 0, a: 0, vy: 0, va: 0 };
  let mode: "su" | "cade" | "terra" | "sale" = "su";
  let clock = 0;
  let hits = 0;
  /** secondi che mancano alle persone per uscire di scena */
  let leaving = 0;
  const nail = { x: 0, y: 0, z: 0, a: 0, vx: 0, vy: 0, va: 0, loose: false };
  let calmFor = 0;
  let raf = 0;
  let before = 0;
  let dead = false;

  // ---- la corda: una catena di punti fra i due nodi, appesa al chiodo in mezzo
  const knot = (side: number): V3 => {
    const [kx, ky] = [side * (end - 0.09), 0.085];
    const [c, s] = [Math.cos(rig.a), Math.sin(rig.a)];
    return [rig.x + kx * c - ky * s, rodY + rig.y + kx * s + ky * c, 0.05 + rig.z];
  };
  const chain = Array.from({ length: NODES }, () => ({ p: [0, 0, 0] as V3, q: [0, 0, 0] as V3 }));
  const mid = (NODES - 1) / 2;
  const tip = (): V3 => [nailAt.x + nail.x, nailAt.y + nail.y - 0.01, 0.03];
  const lay = () => {
    const [l, r, t] = [knot(-1), knot(1), tip()];
    chain.forEach((n, i) => {
      const [a, b, u] = i <= mid ? [l, t, i / mid] : [t, r, (i - mid) / mid];
      n.p = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * u) as V3;
      n.q = [...n.p];
    });
  };
  lay();
  const span = Math.hypot(end - 0.09, hook - 0.095);
  const loose = (span / mid) * 1.004;
  const rope = () => {
    const held = mode === "su";
    // appesa è tesa; quando il chiodo salta diventa molle
    const seg = held ? loose * 0.985 : loose;
    for (const n of chain) {
      const v: V3 = [0, 1, 2].map((k) => (n.p[k] - n.q[k]) * 0.985) as V3;
      n.q = [...n.p];
      n.p = [n.p[0] + v[0], n.p[1] + v[1] - G * (held ? 0.25 : 1) * H * H, n.p[2] + v[2]];
    }
    for (let round = 0; round < 26; round++) {
      chain[0].p = knot(-1);
      chain[NODES - 1].p = knot(1);
      if (held) chain[mid].p = tip();
      for (let i = 0; i < NODES - 1; i++) {
        const [a, b] = [chain[i].p, chain[i + 1].p];
        const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const l = Math.hypot(...d) || 1e-6;
        if (l <= seg) continue;
        const fa = i === 0 || (held && i === mid) ? 0 : 1;
        const fb = i + 1 === NODES - 1 || (held && i + 1 === mid) ? 0 : 1;
        if (!(fa + fb)) continue;
        const s = (l - seg) / l / (fa + fb);
        for (let k = 0; k < 3; k++) {
          a[k] += d[k] * s * fa;
          b[k] -= d[k] * s * fb;
        }
      }
      if (!held)
        for (const n of chain) {
          const g = ground(n.p[2]) + 0.03;
          if (n.p[1] < g) n.p[1] = g;
          // davanti alla stoffa, non dentro
          const front = rig.z + 0.34;
          if (n.p[2] < front) n.p[2] += (front - n.p[2]) * 0.08;
        }
    }
  };

  // ---- la stoffa contro il pallone e contro il pavimento
  let sunk = 0;
  /** quanto il pallone sta premendo sul telo, 0…1: solo allora il disegno stringe la stoffa verso di lui */
  let press = 0;
  const centre = () => ground(ball.z) + ball.h + R;
  if (cloth) {
    cloth.wall = -1.15;
    cloth.collide = (pos, prev, free) => {
      const [bx, by, bz] = [ball.x, centre(), ball.z];
      sunk = 0;
      const reach = R * 1.45;
      const near = bz < reach + 0.7 && !ball.held;
      const down = mode !== "su";
      for (let k = 0, p = 0; p < pos.length; k++, p += 3) {
        if (!free[k]) continue;
        if (near) {
          const [dx, dy, dz] = [pos[p] - bx, pos[p + 1] - by, pos[p + 2] - bz];
          const d = Math.hypot(dx, dy, dz);
          if (d < reach) {
            // il pallone arriva da davanti: la stoffa può solo scappare all'indietro o di lato
            const flat = Math.sqrt(Math.max(0, reach * reach - dx * dx - dy * dy));
            pos[p + 2] = Math.min(pos[p + 2], bz - flat);
            sunk = Math.max(sunk, 1 - d / reach);
            prev[p] += (pos[p] - prev[p]) * 0.3;
            prev[p + 1] += (pos[p + 1] - prev[p + 1]) * 0.3;
          }
        }
        if (down) {
          const [u, v] = [cloth.uv[k * 2], cloth.uv[k * 2 + 1]];
          if (pos[p + 2] < 0.04) pos[p + 2] = 0.04;
          // si ripiega a fisarmonica: chi arriva prima sta sotto, le pieghe vanno avanti e indietro
          const over = pos[p + 1] - ground(pos[p + 2]);
          if (over < 0.75) {
            const fold = PILE + 0.21 * Math.cos(v * Math.PI * 7 + 0.7 * Math.sin(u * 5 + 1)) * (0.8 + 0.2 * Math.sin(u * 9));
            pos[p + 2] += (fold - pos[p + 2]) * 0.09 * (1 - Math.max(0, over) / 0.75);
          }
          const g = ground(pos[p + 2]) + 0.02 + (1 - v) * 0.2 + 0.012 * Math.sin(u * 13 + v * 4);
          if (pos[p + 1] < g) {
            pos[p + 1] = g;
            prev[p] += (pos[p] - prev[p]) * 0.6;
            prev[p + 1] = pos[p + 1];
            prev[p + 2] += (pos[p + 2] - prev[p + 2]) * 0.5;
          }
        }
      }
    };
  }

  // ---- colpi
  const dust = () => {
    const r = parts.host.getBoundingClientRect();
    const [x, y] = [((nailAt.x + STAGE.w / 2) / STAGE.w) * r.width, (STAGE.top - nailAt.y) * unit];
    for (let i = 0; i < 11; i++) {
      const s = document.createElement("i");
      s.className = "polvere";
      s.style.left = `${x}px`;
      s.style.top = `${y}px`;
      parts.host.append(s);
      const [dx, up] = [(Math.random() - 0.5) * 90, 12 + Math.random() * 34];
      s.animate(
        [
          { transform: `scale(${0.6 + Math.random()})`, opacity: 1 },
          { transform: `translate(${dx * 0.6}px, ${-up}px) scale(1)`, opacity: 1, offset: 0.3, easing: "cubic-bezier(.4,0,1,.6)" },
          { transform: `translate(${dx}px, ${120 + Math.random() * 90}px) scale(.7)`, opacity: 0 },
        ],
        { duration: 700 + Math.random() * 400, easing: "ease-out" },
      ).onfinish = () => s.remove();
    }
  };
  const hitNail = () => {
    hits++;
    dust();
    nail.a = -0.32 * hits;
    nail.y = -0.018 * hits;
    nail.x = 0.008 * hits;
    rig.va += ball.vx >= 0 ? 0.9 : -0.9;
    cloth?.gust(0.6);
    // senza il disegno 3D non c'è niente che possa cadere
    if (!view) return;
    if (hits === 1) onCrack();
    if (hits < 3) return;
    // il chiodo salta via e il banner viene giù, prima da un lato
    hits = 0;
    const first = Math.floor(Math.random() * 3);
    moods = [first, (first + 1 + Math.floor(Math.random() * 2)) % 3];
    mode = "cade";
    clock = 0;
    rig.va = Math.random() < 0.5 ? 0.42 : -0.42;
    rig.vy = 0.35;
    Object.assign(nail, { loose: true, vx: (Math.random() - 0.5) * 1.6, vy: 2.6, va: 9, z: 0.3 });
    onFall();
  };

  const tilted = () => {
    // a quale altezza sta l'asta sopra il pallone
    const dx = ball.x - rig.x;
    return rodY + rig.y + dx * Math.tan(rig.a);
  };

  const fly = () => {
    const y = centre();
    if (mode === "su" && Math.hypot(ball.x - nailAt.x, y - nailAt.y) < R + 0.16 && ball.z < R + 0.05 && ball.vz < 0) {
      hitNail();
      ball.vz = 1.9;
      ball.vh = 0.6;
      ball.vx += (Math.random() - 0.5) * 1.6;
      ball.flying = false;
      return;
    }
    const inside = mode === "su" && Math.abs(ball.x - rig.x) < W / 2 + 0.05;
    const top = tilted();
    // chi mira al chiodo passa davanti all'asta senza prenderla
    if (inside && !ball.forNail && Math.abs(y - top) < R + 0.05 && ball.z < R + 0.08 && ball.vz < 0) {
      // sull'asta: rimbalza secco e la fa ballare
      ball.vz = 2.1;
      ball.vh = Math.max(ball.vh, y > top ? 1.6 : 0);
      rig.va -= clamp(ball.x, -1.7, 1.7) * 0.55;
      cloth?.gust(0.5);
      ball.flying = false;
      return;
    }
    if (inside && y < top && y > top - TALL - R * 0.4) {
      // nella stoffa: frena, affonda, e viene rimandato indietro più piano
      const deep = R * 1.45 + 0.04 - ball.z;
      if (deep > 0) {
        if (!ball.touched) {
          ball.touched = true;
          rig.va -= clamp(ball.x, -1.7, 1.7) * 0.2;
        }
        ball.vz += deep * 24 * H;
        if (ball.vz > 0) ball.vz *= 0.965;
        ball.vx *= 0.93;
        ball.vh = ball.vh * 0.86 + G * H * 0.8;
      } else if (ball.touched && ball.vz > 0) ball.flying = false;
      return;
    }
    // sui mattoni
    if (ball.z < R && ball.vz < 0) {
      ball.z = R;
      ball.vz *= -0.62;
      ball.flying = false;
    }
  };

  const stepBall = () => {
    if (ball.held) return;
    ball.vh -= G * H;
    if (ball.flying) fly();
    else {
      // tornando verso il suo posto il muro e il mucchio di stoffa lo fermano
      const least = mode === "su" ? R : 1;
      if (ball.z < least && ball.vz < 0) ball.vz *= -0.5;
      const low = ball.h < 0.05;
      const ease = low ? 3.4 : 1.1;
      ball.vz += (restZ - ball.z) * ease * H * 2.6 - ball.vz * (low ? 2.6 : 0.6) * H;
      // mentre si rimette su il banner il pallone aspetta in mezzo, fuori dai piedi
      const spot = mode === "su" && leaving <= 0 ? goal * half() : 0;
      ball.vx += (spot - ball.x) * ease * H * 1.7 - ball.vx * (low ? 2.4 : 0.5) * H;
    }
    ball.x += ball.vx * H;
    ball.h += ball.vh * H;
    ball.z += ball.vz * H;
    ball.deg += ball.vx * 4.2 - (ball.flying ? 5 : 0);
    const side = half() + 0.15;
    if (Math.abs(ball.x) > side) {
      ball.x = Math.sign(ball.x) * side;
      ball.vx *= -0.5;
    }
    if (ball.h <= 0) {
      ball.h = 0;
      ball.vh = ball.vh < -0.75 ? -ball.vh * 0.62 : 0;
      if (ball.flying && ball.vh === 0) ball.flying = false;
    }
  };

  // ---- asta e chiodo
  const stepRig = () => {
    clock += H;
    if (mode === "su") {
      // appesa al chiodo oscilla e torna dritta; più il chiodo è lento, più scende
      rig.va += (-52 * rig.a - 2.6 * rig.va) * H;
      rig.a += rig.va * H;
      rig.x = -Math.sin(rig.a) * hook * 0.8;
      rig.y += (nail.y * 1.6 - rig.y) * 0.2;
      rig.z += -rig.z * 0.2;
    } else if (mode === "cade" || mode === "terra") {
      // un po' più piano della stoffa: così le resta sempre sopra
      rig.vy -= 8.6 * H;
      rig.y += rig.vy * H;
      rig.a += rig.va * H;
      rig.z += (PILE - 0.06 - rig.z) * 0.05;
      const g = ground(rig.z) + 0.3;
      const l = W / 2;
      const low = [-1, 1].filter((s) => rodY + rig.y + s * l * Math.sin(rig.a) < g);
      for (const s of low) {
        rig.y += (g - (rodY + rig.y + s * l * Math.sin(rig.a))) * 0.7;
        // l'altro capo cade girando attorno a questo
        if (low.length === 1) rig.va += ((s * 1.5 * G) / W) * H * 1.3;
        else rig.va *= 0.6;
        if (rig.vy < 0) rig.vy *= low.length === 1 ? 0.6 : -0.2;
      }
      if (low.length === 2) rig.a *= 0.9;
      rig.a = clamp(rig.a, -0.2, 0.2);
      if (mode === "cade" && clock > 1.4) mode = "terra";
      // si aspetta che chi viene sia pronto
      if (mode === "terra" && clock > 1.9 && (!people || people.ready || clock > 7)) {
        mode = "sale";
        clock = 0;
        Object.assign(rig, { vy: 0, va: 0 });
        lift.y = rig.y;
        lift.a = rig.a;
        lift.z = rig.z;
      }
    } else liftUp();
    if (nail.loose) {
      nail.vy -= G * H;
      nail.x += nail.vx * H;
      nail.y += nail.vy * H;
      nail.a += nail.va * H;
      nail.z += 0.5 * H * (nail.z < 0.8 ? 1 : 0);
      const g = ground(nail.z) + 0.05 - nailAt.y;
      if (nail.y < g) {
        nail.y = g;
        nail.vy = nail.vy < -0.8 ? -nail.vy * 0.4 : 0;
        nail.vx *= 0.7;
        nail.va *= 0.5;
      }
    }
    cloth?.rail(rig.x, rig.y, rig.z, rig.a, rodY);
  };

  // ---- i soccorsi: entrano camminando, prendono le corde, tirano una mano dopo l'altra, esultano e se ne vanno
  const lift = { y: 0, a: 0, z: 0 };
  const ARRIVE = 1.45;
  const PULLS = 5;
  const PULL = 0.62;
  const FIX = 0.5;
  const LEAVE = 5.2;
  /** dopo quanti secondi dalla fine del lavoro cominciano ad andarsene: il tempo di riconoscerli */
  const OFF = 3.35;
  const START = ARRIVE + 0.2;
  /** quante bracciate sono state date, con la parte già fatta di quella in corso */
  const pulled = () => (mode === "sale" ? clamp((clock - START) / PULL, 0, PULLS) : PULLS);
  const from = { x: 0, y: 0, z: 0, a: 0 };
  const liftUp = () => {
    const k = pulled();
    const n = Math.min(PULLS - 1, Math.floor(k));
    const u = k - n;
    const over = Math.min(1, (n + smooth(clamp(u * 1.25, 0, 1))) / PULLS);
    rig.y = lift.y * (1 - over);
    // sale un poco storto, prima da un lato e poi dall'altro
    rig.a = lift.a * (1 - over) + (k > 0 && k < PULLS ? 0.035 * Math.sin(Math.PI * u) * (n % 2 ? 1 : -1) : 0);
    rig.z = lift.z * (1 - over) * (1 - over);
    rig.x *= 0.95;
    if (k < PULLS) {
      Object.assign(from, { x: nail.x, y: nail.y, z: nail.z, a: nail.a });
      return;
    }
    // il chiodo torna nel muro con un salto e la corda ci si aggancia
    const f = clamp((clock - START - PULLS * PULL) / FIX, 0, 1);
    nail.loose = false;
    const e = smooth(f);
    Object.assign(nail, { x: from.x * (1 - e), y: from.y * (1 - e) + 0.35 * Math.sin(Math.PI * f), z: from.z * (1 - e), a: (from.a % (Math.PI * 2)) * (1 - e) });
    const [m, to] = [chain[mid], [nailAt.x, nailAt.y - 0.01, 0.03]];
    for (let c = 0; c < 3; c++) m.p[c] += (to[c] - m.p[c]) * e * 0.45;
    if (f < 1) return;
    Object.assign(nail, { x: 0, y: 0, z: 0, a: 0, vx: 0, vy: 0, va: 0 });
    dust();
    mode = "su";
    clock = 0;
    Object.assign(rig, { x: 0, y: 0, z: 0, va: 0.35 });
    cloth?.gust(0.7);
    leaving = LEAVE;
    onFixed();
  };
  const leave = () => {
    leaving = Math.max(0, leaving - H);
  };

  /** quanto davanti a loro passa la corda che tirano */
  const CORD = 0.3;
  /** come esultano, ognuno a modo suo: braccia al cielo, pugno in alto, applauso */
  let moods: [number, number] = [0, 1];
  const poses = (): PersonPose[] | null => {
    if (mode !== "sale" && leaving <= 0) return null;
    // su uno schermo largo la tela finisce prima della pagina: lì compaiono e spariscono sfumando
    const fades = extra > 0.95;
    // sul telefono partono da appena fuori dalla tela, contando che chi è più vicino appare più grande
    const out = fades ? (STAGE.w / 2 + extra - 0.42) * 0.8 : (STAGE.w / 2 + extra + 0.62) * 0.82;
    const gone = LEAVE - leaving;
    const k = pulled();
    const up = mode === "sale" ? clamp((clock - START) / (PULLS * PULL), 0, 1) : 1;
    return [-1, 1].map((side, i): PersonPose => {
      const t = mode === "sale" ? clock : 0;
      const coming = mode === "sale" ? clamp(t / (ARRIVE - 0.2), 0, 1) : 1;
      const going = mode === "sale" ? 0 : clamp((gone - OFF - 0.35) / (LEAVE - OFF - 0.35), 0, 1);
      // partenza e arrivo morbidi; il passo segue la strada fatta, così i piedi non scivolano
      const way = (u: number) => u * u * (3 - 2 * u) * 0.35 + u * 0.65;
      const x = POST.x + (out - POST.x) * (coming < 1 ? 1 - way(coming) : way(going));
      const strolling = coming < 1 ? Math.min(1, (1 - coming) * 6) : going > 0 && going < 1 ? Math.min(1, going * 7) : 0;
      // si gira verso il muro per tirare, poi verso chi guarda per esultare, poi esce: sempre nello stesso verso
      const [front, toYou, off] = [
        mode === "sale" ? smooth(clamp((t - ARRIVE + 0.4) / 0.5, 0, 1)) : 1,
        smooth(clamp((gone - 0.3 - i * 0.08) / 0.6, 0, 1)),
        smooth(clamp((gone - OFF) / 0.5, 0, 1)),
      ];
      const yaw = mode === "sale" ? side * 90 * (1 - front) : side * (180 * toYou + 90 * off);
      // mentre si gira sposta i piedi, non ruota come una statua
      const turning = Math.max(...[front, toYou, off].map((q) => Math.sin(Math.PI * q)), 0) * 0.32;
      const walking = Math.max(strolling, turning);
      const stride = people?.stride(i) ?? 1.2;
      const phase = ((coming < 1 ? POST.x - x : x - POST.x) / (stride * POST.scale)) * Math.PI * 2 + (strolling > 0 ? 0 : (t + gone) * 7) * (turning > 0 ? 1 : 0);

      const u = k - Math.floor(k);
      const effort = k > 0 && k < PULLS ? Math.sin(Math.PI * u) : 0;
      const ready = mode === "sale" ? smooth(clamp((t - ARRIVE + 0.25) / 0.45, 0, 1)) : 1 - smooth(clamp(gone / 0.3, 0, 1));
      const cheer = mode === "su" ? smooth(clamp((gone - 0.55) / 0.35, 0, 1)) * (1 - smooth(clamp((gone - OFF + 0.2) / 0.35, 0, 1))) : 0;
      const beat = gone * 9.5 + i;
      const mood = moods[i];
      const grip: [number, number] = [0.25, 0.25];
      const hand = (h: number): V3 | null => {
        const s = h ? -1 : 1;
        if (mode === "su" && gone > 0.45) {
          if (cheer <= 0) return null;
          const pump = Math.sin(beat);
          grip[h] = mood === 2 ? 0 : 1;
          if (mood === 0) return [s * 0.4, 1.94 + 0.05 * pump, 0.1];
          if (mood === 1) return h ? [s * 0.3, 1.86 + 0.1 * pump, 0.16] : [s * 0.26, 1.18 + 0.03 * pump, 0.24];
          return clapHands(0.2 * Math.abs(Math.sin(beat * 0.9)))[h];
        }
        if (ready <= 0.001) return null;
        // una mano tira giù mentre l'altra risale a prendere la corda più in alto
        const p = (k + h) % 2;
        const down = p < 1;
        const e = smooth(down ? p : p - 1);
        const free = down ? 0 : Math.sin(Math.PI * (p - 1));
        grip[h] = (0.35 + 0.65 * (1 - free)) * ready;
        return [s * (0.004 + 0.1 * free), down ? 1.92 - 0.72 * e : 1.2 + 0.72 * e, CORD - 0.09 * free];
      };
      const hands: [V3 | null, V3 | null] = [hand(0), hand(1)];
      const pulling = k % 2 < 1 ? 1 : -1;
      const hop = cheer * (mood === 2 ? 0 : 0.055) * Math.abs(Math.sin(beat / 2));
      const a = ((yaw + 180) * Math.PI) / 180;
      return {
        at: [side * x, ground(POST.z) + hop, POST.z],
        scale: POST.scale,
        yaw,
        crouch: 0.03 * ready + 0.075 * effort + 0.03 * cheer * (1 - Math.abs(Math.sin(beat / 2))) * (mood === 2 ? 0 : 1),
        lean: ready * (-3 - 9 * effort) + cheer * -3,
        twist: ready * effort * 9 * pulling,
        tilt: ready * effort * 4 * pulling,
        walk: { phase, size: walking },
        hands,
        reach: mode === "su" && gone > 0.45 ? cheer : ready,
        rope: mode === "su" && gone > 0.45 ? 0 : 1,
        clap: mode === "su" && gone > 0.45 && mood === 2 ? 1 : 0,
        grip,
        // entrando guarda il banner per terra, poi lo segue mentre sale; alla fine guarda chi guarda
        look: { side: 0, up: mode === "sale" ? (1 - ready) * -14 + ready * (4 + 20 * up) : (1 - toYou) * 22 + cheer * 3 },
        slope: [SLOPE * Math.sin(a), 0, -SLOPE * Math.cos(a)],
        show: fades ? smooth(clamp(coming < 1 ? coming * 3 : (1 - going) * 3, 0, 1)) : 1,
      };
    });
  };

  // ---- disegno
  const about = (x: number, y: number, z: number, a: number, dx: number, dy: number, dz: number) => mul(model([x + dx, y + dy, z + dz], [1, 1, 1], 0, (a * 180) / Math.PI), model([-x, -y, -z], [1, 1, 1]));
  const paint = () => {
    // mentre affonda nella stoffa il pallone si schiaccia un poco
    const flat = ball.touched ? Math.min(0.06, sunk * 0.12) : 0;
    const s = grow(ball.z) / grow(restZ);
    const y = ground(ball.z) + ball.h;
    parts.ball.style.transform = `translate(${(ball.x * unit).toFixed(1)}px, ${(-(y - baseY) * unit).toFixed(1)}px) scale(${(s * (1 + flat)).toFixed(3)}, ${(s * (1 - flat)).toFixed(3)})`;
    (parts.ball.firstElementChild as HTMLElement).style.setProperty("--f", String(ballFrame(ball.deg)));
    parts.shade.style.transform = `translate(${(ball.x * unit).toFixed(1)}px, ${(-(ground(ball.z) - baseY) * unit).toFixed(1)}px) scale(${(s * (1 - Math.min(0.45, ball.h / 3))).toFixed(3)})`;
    parts.shade.style.opacity = (0.8 - Math.min(0.55, ball.h / 2.4)).toFixed(2);
    // l'ombra del pallone sulla stoffa, più scura quanto più ci affonda
    parts.ball.style.setProperty("--affonda", (ball.flying || ball.z < R * 2 ? clamp((0.5 - ball.z) / 0.9, 0, 1) : 0).toFixed(2));
    if (!view || !cloth) return;
    // due corde scendono dall'alto: una prende l'asta, l'altra finisce nelle mani di chi tira
    const crew = poses();
    const away = mode === "sale" ? 1 - smooth(clamp((clock - 0.65) / 0.65, 0, 1)) : smooth(clamp((LEAVE - leaving) / 0.55, 0, 1));
    const pulls: V3[][] =
      crew && away < 1
        ? [-1, 1].flatMap((side) => {
            const x = rig.x + side * end * Math.cos(rig.a);
            const y0 = rodY + rig.y + side * end * Math.sin(rig.a);
            const z = POST.z - CORD * POST.scale;
            const low = ground(POST.z) + 0.72 * POST.scale;
            return [
              [[x, y0 + away * 4, rig.z + 0.03], [x, 3.2 + away * 4, 0.06 + rig.z]] as V3[],
              [[side * POST.x, low + away * 4, z], [side * POST.x, 3.2 + away * 4, z]] as V3[],
            ];
          })
        : [];
    const at = centre();
    const on = mode === "su" && !ball.held && ball.z < R * 2.4 && Math.abs(ball.x - rig.x) < W / 2 && at < tilted() + 0.05 && at > tilted() - TALL - R;
    press += ((on ? 1 : 0) - press) * (on ? 0.35 : 0.12);
    const pose: HangPose = {
      rod: about(0, rodY, 0, rig.a, rig.x, rig.y, rig.z),
      nail: about(nailAt.x, nailAt.y + 0.05, 0, nail.a, nail.x, nail.y, nail.z),
      rope: chain.map((n) => n.p),
      pulls,
      dent: [ball.x, at, 0.95 * press],
    };
    cloth.shade();
    people?.prepare(crew);
    const pixel = STAGE.h / view.tall;
    view.draw(STAGE.w + extra * 2, STAGE.h, CY, true, pose, (camera) => crew && people?.draw(camera, { y: floor, slope: SLOPE }, pixel));
  };

  const step = () => {
    stepBall();
    stepRig();
    leave();
    rope();
    return cloth ? cloth.step() : 0;
  };
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    // passi di un sessantesimo di secondo: a 120 Hz si salta un fotogramma, se il telefono è lento se ne fanno due
    if (before && now - before < 13) return;
    const steps = before && now - before > 27 ? 2 : 1;
    before = now;
    let energy = 0;
    for (let i = 0; i < steps; i++) energy = step();
    const quiet =
      energy < 2.5e-9 && mode === "su" && leaving === 0 && !ball.held && !ball.flying && ball.h === 0 && ball.vh === 0 && Math.abs(ball.vx) < 0.004 && Math.abs(ball.vz) < 0.004 && Math.abs(rig.va) < 0.002;
    calmFor = quiet ? calmFor + 1 : 0;
    onFrame?.(now);
    paint();
    if (calmFor > 20) {
      cancelAnimationFrame(raf);
      raf = 0;
      onFrame?.(null);
    }
  };
  const wake = () => {
    calmFor = 0;
    if (raf || dead || still) return;
    before = 0;
    raf = requestAnimationFrame(tick);
  };

  /** lancia verso un punto del muro: il tempo di volo è fisso, la parabola viene di conseguenza */
  const launch = (x: number, y: number) => {
    if (still || ball.held || ball.flying || mode !== "su" || leaving > 0) return;
    // al chiodo si può arrivare anche senza essere precisi al pixel
    const off = Math.hypot(x - nailAt.x, y - nailAt.y);
    const [tx, ty] = off < 0.42 ? [nailAt.x, nailAt.y] : [clamp(x, -half() - 0.1, half() + 0.1), Math.max(floor + R, Math.min(STAGE.top + 0.1, y))];
    const T = 0.42;
    const height = ty - R - ground(R);
    ball.vx = (tx - ball.x) / T;
    ball.vz = (R - ball.z) / T;
    ball.vh = (height - ball.h) / T + (G * T) / 2;
    ball.flying = true;
    ball.touched = false;
    ball.forNail = off < 0.42;
    wake();
  };
  const world = (cx: number, cy: number) => {
    const r = parts.host.getBoundingClientRect();
    return { x: (cx - r.left) / unit - STAGE.w / 2, y: STAGE.top - (cy - r.top) / unit };
  };

  measure();
  ball.z = restZ;
  if (still) {
    ball.h = 0;
    ball.x = goal * half();
  }
  paint();

  return {
    kick(side, high) {
      goal = side;
      if (!ball.flying && !ball.held) {
        // il rimbalzo si dà solo da terra: a raffica ("Rivivi la partita") le spinte si sommerebbero e il pallone volerebbe via
        const low = ball.h < 0.12;
        if (low) ball.vh = Math.max(ball.vh, high / unit);
        ball.vx += ((side * half() - ball.x) * 1.4 - ball.vx) * (low ? 1 : 0.35);
      }
      if (still) {
        ball.x = side * half();
        paint();
      }
      wake();
    },
    aim(cx, cy) {
      const p = world(cx, cy);
      launch(p.x, p.y);
    },
    shoot(at) {
      if (at === "chiodo") launch(nailAt.x, nailAt.y);
      else launch(0, rodY - TALL * 0.55);
    },
    hold(cx, cy) {
      if (still || ball.flying) return;
      const p = world(cx, cy);
      ball.held = true;
      Object.assign(ball, { vx: 0, vh: 0, vz: 0 });
      ball.deg += (p.x - ball.x) * 90;
      ball.x = clamp(p.x, -half() - 0.1, half() + 0.1);
      ball.z += (restZ - ball.z) * 0.5;
      ball.h = Math.max(0, p.y - R - ground(ball.z));
      wake();
    },
    release(vx, vy) {
      if (!ball.held) return;
      ball.held = false;
      const [x, y] = [vx / unit, -vy / unit];
      const here = centre();
      // un colpo verso l'alto lo scaglia dove punta il dito; un gesto piano lo lascia cadere
      if (y > 1.6) launch(ball.x + x * 0.3, here + y * 0.26);
      if (!ball.flying) Object.assign(ball, { vx: x * 0.6, vh: clamp(y * 0.6, -4, 4) });
      wake();
    },
    stir(force) {
      cloth?.breathe(force);
      wake();
    },
    resize(more) {
      extra = more;
      measure();
      if (still) ball.x = goal * half();
      if (!raf && ball.h === 0) ball.z = restZ;
      paint();
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
    },
  };
}
