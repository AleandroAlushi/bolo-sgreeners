/**
 * Disegna la partita: palazzetto, giocatori (pezzi del corpo + caricature), pallone, retine,
 * effetti (scia dello scatto, lampi, coriandoli, "+2", "-N" di energia, scritte grandi, zoom sulla
 * schiacciata) e tabellone. Campo logico 1600×720 scalato allo schermo; le posizioni sono
 * interpolate tra un passo di simulazione e l'altro, così il movimento è fluido a ogni frequenza.
 */
import { BALL_R, CONFIG, FLOOR, H, W } from "../config";
import type { Match, Player } from "../sim/match";
import { POWERS } from "../sim/powers";
import type { GameEvent, Side } from "../sim/types";
import { FAR_Y, drawBackboard, drawCrowdFrame, drawLed, drawRim, drawStatic } from "./arena";
import { Net } from "./net";
import { computePose, type Pose } from "./pose";
import { drawBody, head, preloadBody, type Kit } from "./rig";

const TEAM = ["#2fbf4a", "#3aa7e8"];
/** distanza tra l'ultimo della panchina e l'icona del superpotere */
const TEAM_GAP = 3 * 46 + 6;
const KITS: Kit[] = ["nera", "bianca"];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  max: number;
  c: string;
  r: number;
  kind: "dot" | "confetti" | "dust";
  a: number;
}
interface Popup {
  text: string;
  x: number;
  y: number;
  t: number;
  color: string;
  size: number;
}
interface Ghost {
  x: number;
  y: number;
  dir: 1 | -1;
  pose: Pose;
  t: number;
  side: Side;
}

export function energyColor(e: number) {
  return e > CONFIG.energy.green ? "#3ddc5a" : e >= CONFIG.energy.yellow ? "#f5c518" : "#ff4b3e";
}

export class Renderer {
  private c: CanvasRenderingContext2D;
  private K = 1;
  private font = "Impact, sans-serif";
  private bg: HTMLCanvasElement | null = null;
  private logo: HTMLImageElement;
  private nets: [Net, Net] | null = null;
  private parts: Particle[] = [];
  private popups: Popup[] = [];
  private flashes: { x: number; y: number; t: number }[] = [];
  private ghosts: Ghost[] = [];
  private trail: { x: number; y: number; t: number; three: boolean }[] = [];
  private banner: { text: string; color: string; t: number; big: boolean } | null = null;
  private shake = 0;
  private zoom: { x: number; y: number; t: number; dur: number } | null = null;
  private excite = 0;
  private time = 0;
  private land: [number, number] = [0, 0];
  private wasGrounded: [boolean, boolean] = [true, true];
  private shownEnergy: [number, number] = [100, 100];
  private screenFlash: { color: string; t: number } | null = null;
  private maui: HTMLImageElement | null = null;
  /** pose del pubblico già disegnate: 4 tranquille e 4 esultanti */
  private crowd: HTMLCanvasElement[] = [];

  constructor(private canvas: HTMLCanvasElement) {
    this.c = canvas.getContext("2d")!;
    this.logo = new Image();
    this.logo.onload = () => (this.bg = null);
    this.logo.src = "/brand/logo-160.png";
    preloadBody();
  }

  setFont(f: string) {
    if (f !== this.font) {
      this.font = f;
      this.bg = null;
    }
  }

  resize(cssW: number, cssH: number, dpr: number) {
    const s = Math.min(cssW / W, cssH / H);
    const k = Math.min(2.5, Math.max(1, s * dpr));
    this.canvas.style.width = `${Math.round(W * s)}px`;
    this.canvas.style.height = `${Math.round(H * s)}px`;
    // la scala va sempre aggiornata: la tela può avere già la misura giusta (es. gioco riavviato)
    if (Math.round(W * k) / W !== this.K) this.bg = null;
    this.K = Math.round(W * k) / W;
    if (this.canvas.width !== Math.round(W * k)) {
      this.canvas.width = Math.round(W * k);
      this.canvas.height = Math.round(H * k);
    }
  }

  preload(ids: string[]) {
    for (const id of ids) head(id);
  }

  handle(events: GameEvent[], m: Match) {
    for (const e of events) {
      if (e.k === "banner") this.banner = { text: e.text, color: e.color ?? "#fff", t: 0, big: !!e.big };
      else if (e.k === "shake") this.shake = Math.max(this.shake, e.power);
      else if (e.k === "net") this.nets?.[e.side].hit(e.power);
      else if (e.k === "zoom") this.zoom = { x: e.x, y: e.y, t: 0, dur: e.time };
      else if (e.k === "flash") {
        this.flashes.push({ x: e.x, y: e.y, t: 0 });
        this.burst(e.x, e.y, "#ffffff", 14, 380, "dot");
      } else if (e.k === "spend") {
        const p = m.players[e.side];
        // più "-N" insieme (scatto e schiacciata): uno sopra l'altro, non sovrapposti
        const stacked = this.popups.filter((q) => q.size === 26 && q.t < 0.5 && Math.abs(q.x - (p.x + 40)) < 60).length;
        if (e.amount > 0) this.popups.push({ text: `-${e.amount}`, x: p.x + 40, y: p.y - 198 - stacked * 26, t: 0, color: "#ff6b5a", size: 26 });
      } else if (e.k === "score") {
        this.excite = 1.6;
        this.popups.push({ text: `+${e.pts}`, x: e.x, y: e.y - 40, t: 0, color: e.pts === 3 ? "#ffc21a" : "#6fd3ff", size: 64 });
        for (const col of [TEAM[e.side], "#ffffff", "#f5a00f", "#d7f04a"]) this.burst(e.x, e.y + 20, col, 14, 420, "confetti");
      } else if (e.k === "burst") this.burst(e.x, e.y, e.color, e.n, 360, "dot");
      else if (e.k === "explosion") {
        this.burst(e.x, e.y, "#ff8a1a", 30, 620, "dot");
        this.burst(e.x, e.y, "#ffe14d", 20, 420, "dot");
        this.burst(e.x, e.y, "rgba(70,70,70,.7)", 16, 200, "dust");
        this.flashes.push({ x: e.x, y: e.y, t: 0 });
        this.screenFlash = { color: "255,150,40", t: 0.25 };
      } else if (e.k === "power") this.screenFlash = { color: hexRgb(e.color), t: 0.3 };
      else if (e.k === "smoke") this.burst(e.x, e.y - 80, e.red ? "rgba(210,70,60,.55)" : "rgba(200,205,210,.55)", 22, 160, "dust");
    }
  }

  private burst(x: number, y: number, color: string, n: number, sp: number, kind: Particle["kind"]) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = sp * (0.3 + Math.random() * 0.7);
      const max = 0.5 + Math.random() * 0.7;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (kind === "confetti" ? 200 : 0), t: max, max, c: color, r: 2 + Math.random() * 4, kind, a: Math.random() * 6 });
    }
  }

  draw(m: Match, alpha: number, dt: number, names: [string, string], mine: Side | -1) {
    const c = this.c;
    this.time += dt;
    this.nets ??= [new Net(m.hoops[0]), new Net(m.hoops[1])];
    if (!this.bg) {
      this.bg = document.createElement("canvas");
      this.bg.width = Math.round(W * this.K);
      this.bg.height = Math.round(H * this.K);
      const b = this.bg.getContext("2d")!;
      b.scale(this.K, this.K);
      drawStatic(b, this.font, this.logo, m.hoops);
    }
    this.tick(dt, m);

    const lerp = (a: number, b: number) => a + (b - a) * alpha;
    const free = m.owner === -1;
    // palla in mano: segue chi la tiene, come è disegnato in questo momento
    const holder = free ? null : m.players[m.owner as Side];
    const bx = holder ? m.ball.x + lerp(holder.px, holder.x) - holder.x : lerp(m.ball.px, m.ball.x);
    const by = holder ? m.ball.y + lerp(holder.py, holder.y) - holder.y : lerp(m.ball.py, m.ball.y);
    this.nets!.forEach((n, i) => {
      n.setHoop(m.hoops[i]);
      n.update(dt, free || m.players.some((p) => p.dunk) ? { x: bx, y: by } : null);
    });

    c.setTransform(this.K, 0, 0, this.K, 0, 0);
    c.save();
    // telecamera: zoom sulla schiacciata e scossa
    if (this.zoom) {
      const z = this.zoom;
      const k = Math.sin(Math.min(1, z.t / z.dur) * Math.PI);
      const s = 1 + 0.16 * k;
      c.translate(z.x, z.y);
      c.scale(s, s);
      c.translate(-z.x, -z.y + 30 * k);
    }
    if (this.shake > 0) c.translate((Math.random() - 0.5) * this.shake * 26, (Math.random() - 0.5) * this.shake * 26);
    c.drawImage(this.bg!, 0, 0, W, H);
    this.drawCrowd(c);
    drawLed(c, this.time, this.font, Math.min(1, this.excite));
    for (const h of m.hoops) drawBackboard(c, h);
    for (const h of m.hoops) drawRim(c, h, false);
    this.floorFx(m);

    // ombre a terra
    for (const p of m.players) {
      const x = lerp(p.px, p.x);
      const y = lerp(p.py, p.y);
      const k = Math.max(0.35, 1 - (FLOOR - y) / 380);
      c.fillStyle = `rgba(0,0,0,${0.32 * k})`;
      c.beginPath();
      c.ellipse(x, FLOOR + 4, 36 * k, 8 * k, 0, 0, Math.PI * 2);
      c.fill();
    }
    if (free) {
      const k = Math.max(0.25, 1 - (FLOOR - by) / 500);
      c.fillStyle = `rgba(0,0,0,${0.28 * k})`;
      c.beginPath();
      c.ellipse(bx, FLOOR + 4, 20 * k, 5 * k, 0, 0, Math.PI * 2);
      c.fill();
    }

    // scia dello scatto (copie trasparenti del giocatore)
    for (const g of this.ghosts) {
      c.save();
      c.globalAlpha = (g.t / 0.18) * 0.35;
      c.translate(g.x, g.y);
      c.scale(g.dir, 1);
      drawBody(c, m.players[g.side].char, g.pose, { kit: KITS[g.side], headScale: 1, font: this.font });
      c.restore();
    }
    c.globalAlpha = 1;

    // giocatori: chi ha la palla davanti
    const order = m.owner === 0 ? [1, 0] : [0, 1];
    for (const i of order) this.player(m, m.players[i], lerp, bx, by);
    this.extras(m);

    // palla libera, con la scia sui tiri
    if (free) {
      for (const t of this.trail) {
        c.fillStyle = t.three ? `rgba(255,170,40,${t.t * 2})` : `rgba(255,255,255,${t.t * 1.4})`;
        c.beginPath();
        c.arc(t.x, t.y, BALL_R * (0.3 + t.t * 2.4), 0, Math.PI * 2);
        c.fill();
      }
      this.ball(bx, by, m.ball.angle);
    }
    for (const n of this.nets!) n.draw(c);
    for (const h of m.hoops) drawRim(c, h, true, m.rimOpening[h.side] < 80);

    // lampi, particelle, numeri
    for (const f of this.flashes) {
      const k = f.t / 0.3;
      c.strokeStyle = `rgba(255,255,255,${1 - k})`;
      c.lineWidth = 8 * (1 - k);
      c.beginPath();
      c.arc(f.x, f.y, 14 + 70 * k, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = `rgba(255,255,255,${(1 - k) * 0.8})`;
      c.beginPath();
      c.arc(f.x, f.y, 26 * (1 - k), 0, Math.PI * 2);
      c.fill();
    }
    for (const p of this.parts) {
      c.globalAlpha = Math.min(1, (p.t / p.max) * 2);
      c.fillStyle = p.c;
      if (p.kind === "confetti") {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.a);
        c.fillRect(-p.r * 1.4, -p.r * 0.5, p.r * 2.8, p.r);
        c.restore();
      } else {
        c.beginPath();
        c.arc(p.x, p.y, p.r * (p.kind === "dust" ? 3 : 1), 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 1;
    for (const p of this.popups) {
      c.globalAlpha = Math.min(1, (1.1 - p.t) / 0.3);
      this.text(p.text, p.x, p.y - p.t * 50, p.size * (1 + Math.max(0, 0.25 - p.t) * 1.5), p.color);
    }
    c.globalAlpha = 1;
    c.restore();

    // interfaccia (fuori dalla telecamera)
    for (const p of m.players) this.energyBar(m, p, lerp(p.px, p.x), lerp(p.py, p.y), mine);
    this.scoreboard(m, names);
    if (this.banner) this.drawBanner();
    if (this.screenFlash) {
      c.fillStyle = `rgba(${this.screenFlash.color},${Math.max(0, this.screenFlash.t) * 1.4})`;
      c.fillRect(0, 0, W, H);
    }
    if (!m.golden && m.time <= 10 && m.state !== "over") {
      const k = 0.25 + 0.2 * Math.sin(this.time * 8);
      const g = c.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.62);
      g.addColorStop(0, "rgba(255,40,40,0)");
      g.addColorStop(1, `rgba(255,40,40,${k})`);
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
  }

  /**
   * Solo in sviluppo: tutte le pose del personaggio affiancate e ingrandite, per controllare il
   * corpo (pagina /head-basket#pose).
   */
  drawPoseSheet(char: Player["char"], dt: number) {
    const c = this.c;
    this.time += dt;
    c.setTransform(this.K, 0, 0, this.K, 0, 0);
    c.fillStyle = "#cfd8d4";
    c.fillRect(0, 0, W, H);
    const anims: [Player["anim"], number, number, boolean][] = [
      ["idle", 0, 0, true],
      ["run", 420, 0, true],
      ["dribble", 0, 0, true],
      ["dribble", 300, 0, true],
      ["jump", 0, -600, false],
      ["jump", 0, 300, false],
      ["shoot", 0, 0, true],
      ["dunk", 0, 0, false],
      ["block", 0, -300, false],
      ["steal", 0, 0, true],
      ["stun", 0, 0, true],
      ["dash", 1150, 0, true],
      ["celebrate", 0, 0, true],
    ];
    anims.forEach(([anim, vx, vy, grounded], i) => {
      const col = i % 7;
      const row = Math.floor(i / 7);
      const x = 120 + col * 225;
      const y = 300 + row * 340;
      const holds = anim === "dribble" || (anim === "jump" && vy < 0) || anim === "dunk";
      const ball = !holds ? null : anim === "dribble" ? { x: 34, y: -22 - 62 * Math.abs(Math.cos(this.time * 6)) } : anim === "dunk" ? { x: CONFIG.hold.dunkX, y: -CONFIG.hold.dunkY } : { x: CONFIG.hold.airX, y: -CONFIG.hold.airY };
      const pose = computePose({ anim, animT: (this.time * 0.8) % 0.6, vx, vy, grounded, t: this.time, ball, dribbling: anim === "dribble", land: 0 });
      c.save();
      c.translate(x, y);
      c.scale(1.45, 1.45);
      c.fillStyle = "rgba(0,0,0,.2)";
      c.beginPath();
      c.ellipse(0, 4, 34, 7, 0, 0, Math.PI * 2);
      c.fill();
      drawBody(c, char, pose, { kit: i % 2 ? "bianca" : "nera", headScale: 1, font: this.font, drawBall: ball ? () => this.ball(ball.x, ball.y, 0) : undefined });
      c.restore();
      this.text(anim + (vx ? " " + vx : "") + (vy ? " " + vy : ""), x, y + 60, 22, "#123");
    });
  }

  private drawCrowd(c: CanvasRenderingContext2D) {
    if (!this.crowd.length) {
      // mezza risoluzione: il pubblico è sullo sfondo, un po' sfocato va anche meglio
      const k = 0.55;
      for (let i = 0; i < 8; i++) {
        const cv = document.createElement("canvas");
        cv.width = Math.round(W * k);
        cv.height = Math.round(FAR_Y * k);
        const g = cv.getContext("2d")!;
        g.scale(k, k);
        drawCrowdFrame(g, (i % 4) * 0.21 + (i >= 4 ? 7 : 0), i >= 4 ? 1 : 0);
        this.crowd.push(cv);
      }
    }
    const frame = Math.floor(this.time * 6) % 4 + (this.excite > 0.25 ? 4 : 0);
    c.drawImage(this.crowd[frame], 0, 0, W, FAR_Y);
  }

  private tick(dt: number, m: Match) {
    this.shake = Math.max(0, this.shake - dt);
    if (this.screenFlash) {
      this.screenFlash.t -= dt;
      if (this.screenFlash.t <= 0) this.screenFlash = null;
    }
    this.excite = Math.max(0, this.excite - dt * 0.6);
    if (this.zoom) {
      this.zoom.t += dt;
      if (this.zoom.t > this.zoom.dur) this.zoom = null;
    }
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > 1.25) this.banner = null;
    }
    for (const f of this.flashes) f.t += dt;
    this.flashes = this.flashes.filter((f) => f.t < 0.3);
    for (const p of this.parts) {
      p.t -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === "confetti" ? 420 : p.kind === "dust" ? -40 : 700) * dt;
      p.vx *= 1 - dt * (p.kind === "confetti" ? 1.6 : 0.5);
      p.a += dt * 9;
    }
    this.parts = this.parts.filter((p) => p.t > 0);
    for (const p of this.popups) p.t += dt;
    this.popups = this.popups.filter((p) => p.t < 1.1);
    for (const g of this.ghosts) g.t -= dt;
    this.ghosts = this.ghosts.filter((g) => g.t > 0);
    for (const t of this.trail) t.t -= dt;
    this.trail = this.trail.filter((t) => t.t > 0);
    if (m.shot && m.owner === -1 && m.shot.flying) this.trail.push({ x: m.ball.x, y: m.ball.y, t: 0.22, three: m.shot.pts === 3 });
    m.players.forEach((p, i) => {
      // atterraggio: schiacciamento e polvere
      if (p.grounded && !this.wasGrounded[i] && dt > 0) {
        this.land[i] = 1;
        this.burst(p.x, FLOOR, "rgba(230,200,160,.55)", 6, 120, "dust");
      }
      this.wasGrounded[i] = p.grounded;
      this.land[i] = Math.max(0, this.land[i] - dt * 6);
      this.shownEnergy[i] += (m.energy(p) - this.shownEnergy[i]) * Math.min(1, dt * 8);
    });
  }

  private poseOf(m: Match, p: Player, bx: number, by: number, x: number, y: number) {
    const holds = m.owner === p.side;
    return computePose({
      anim: p.anim,
      animT: p.animT,
      vx: p.vx,
      vy: p.vy,
      grounded: p.grounded,
      t: this.time,
      ball: holds ? { x: (bx - x) * p.dir, y: by - y } : null,
      dribbling: holds && p.grounded && !p.shootPending,
      land: this.land[p.side],
    });
  }

  private player(m: Match, p: Player, lerp: (a: number, b: number) => number, bx: number, by: number) {
    const c = this.c;
    const x = lerp(p.px, p.x);
    const y = lerp(p.py, p.y);
    const fx = p.fx;
    const pose = this.poseOf(m, p, bx, by, x, y);
    if (p.dashT > 0) this.ghosts.push({ x, y, dir: p.dir, pose, t: 0.18, side: p.side });
    const holds = m.owner === p.side;
    // bici di Giamma e tavola di Simo, sotto i piedi
    if (fx.bike) this.bike(x, y, p.dir);
    if (fx.board) {
      c.fillStyle = "#36c5ff";
      c.strokeStyle = "#fff";
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(x, y + 2, 74, 11, -0.04 * p.dir, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
    c.save();
    // "Invisibile": quasi trasparente, con un luccichio
    if (fx.invisible) c.globalAlpha = 0.14 + 0.06 * Math.sin(this.time * 20);
    c.translate(x, y);
    c.scale(p.dir, 1);
    // alone durante lo scatto e con le mosse "veloci"
    if (p.dashT > 0 || fx.rush || fx.bike || fx.speed || p.armed) {
      const col = p.armed ? p.char.color : "rgba(255,140,30,1)";
      const g = c.createRadialGradient(-20, -90, 10, -20, -90, 130);
      g.addColorStop(0, p.armed ? col : "rgba(255,140,30,.45)");
      g.addColorStop(1, "rgba(255,140,30,0)");
      c.globalAlpha *= p.armed ? 0.35 + 0.15 * Math.sin(this.time * 10) : 1;
      c.fillStyle = g;
      c.fillRect(-160, -220, 280, 240);
      c.globalAlpha = fx.invisible ? 0.14 : 1;
    }
    drawBody(c, p.char, pose, {
      kit: KITS[p.side],
      headScale: fx.big ? 1.5 : fx.shrink ? 0.6 : 1,
      font: this.font,
      flat: !!fx.bow,
      drawBall: holds ? () => this.ball((bx - x) * p.dir, by - y, m.ball.angle) : undefined,
    });
    c.restore();
    // "Gelo": chiuso in un cubo di ghiaccio
    if (fx.frozen) {
      c.save();
      c.fillStyle = "rgba(150,220,255,.38)";
      c.strokeStyle = "rgba(230,250,255,.95)";
      c.lineWidth = 4;
      c.beginPath();
      c.roundRect(x - 62, y - 205, 124, 210, 16);
      c.fill();
      c.stroke();
      c.strokeStyle = "rgba(255,255,255,.7)";
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(x - 44, y - 185);
      c.lineTo(x - 44, y - 120);
      c.moveTo(x - 30, y - 190);
      c.lineTo(x - 10, y - 190);
      c.stroke();
      c.restore();
    }
    const top = y - (fx.big ? 250 : 200);
    if (fx.confused) {
      for (let i = 0; i < 3; i++) {
        const a = this.time * 6 + (i * Math.PI * 2) / 3;
        this.text(i ? "?" : "🌀", x + Math.cos(a) * 38, top + Math.sin(a) * 10, 26, "#f5c518");
      }
    } else if (p.stun > 0 || fx.zap || fx.root) {
      for (let i = 0; i < 3; i++) {
        const a = this.time * 5 + (i * Math.PI * 2) / 3;
        this.text(fx.zap ? "⚡" : "★", x + Math.cos(a) * 34, top + 14 + Math.sin(a) * 8, 22, "#ffe14d");
      }
    }
    const tag = fx.bow ? "🙇" : fx.burn ? "🔥" : fx.high ? "🌿" : fx.slime ? "🐛" : fx.slow ? "💤" : fx.climb ? "⛏️" : fx.carry ? "🛵" : fx.king ? "👑" : fx.shrink ? "🧪" : "";
    if (tag) {
      c.font = "30px sans-serif";
      c.textAlign = "center";
      c.fillText(tag, x - 46, top + 10);
    }
  }

  private bike(x: number, y: number, d: number) {
    const c = this.c;
    const yy = y - 24;
    c.strokeStyle = "#e9efe9";
    c.lineWidth = 4;
    for (const wx of [-46, 46]) {
      c.beginPath();
      c.arc(x + wx, yy, 24, 0, Math.PI * 2);
      for (let i = 0; i < 3; i++) {
        const q = x / 24 + i * 2.1;
        c.moveTo(x + wx, yy);
        c.lineTo(x + wx + Math.cos(q) * 23, yy + Math.sin(q) * 23);
      }
      c.stroke();
    }
    c.strokeStyle = "#8df02f";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(x - 46, yy);
    c.lineTo(x - 4, yy);
    c.lineTo(x + 24 * d, yy - 36);
    c.lineTo(x - 20 * d, yy - 36);
    c.lineTo(x - 4, yy);
    c.moveTo(x + 24 * d, yy - 36);
    c.lineTo(x + 46 * d, yy);
    c.stroke();
  }

  /** effetti sul parquet e sopra i canestri (prima dei giocatori) */
  private floorFx(m: Match) {
    const c = this.c;
    for (const p of m.players) {
      // la metà campo di chi subisce: quella che difende
      const x0 = m.hoops[p.side].center < W / 2 ? 0 : W / 2;
      if (p.fx.slime) {
        c.fillStyle = "rgba(150,230,60,.55)";
        c.beginPath();
        c.moveTo(x0, FLOOR + 30);
        for (let x = 0; x <= W / 2; x += 40) c.quadraticCurveTo(x0 + x + 10, FLOOR - 4 - Math.sin(this.time * 5 + x) * 5, x0 + x + 40, FLOOR + 10);
        c.lineTo(x0 + W / 2, FLOOR + 30);
        c.fill();
      }
      if (p.fx.burn) {
        c.font = "34px sans-serif";
        c.textAlign = "center";
        for (let i = 0; i < 10; i++) c.fillText("🔥", x0 + 40 + i * 76, FLOOR + 16 + Math.sin(this.time * 11 + i * 2) * 4);
      }
      if (p.fx.shield) {
        // "Miracolo divino": una luce dal cielo sopra il proprio canestro
        const h = m.hoops[p.side];
        const g = c.createLinearGradient(0, 0, 0, h.y + 30);
        g.addColorStop(0, "rgba(255,244,170,0)");
        g.addColorStop(1, "rgba(255,244,170,.6)");
        c.fillStyle = g;
        c.fillRect(h.center - 70, 0, 140, h.y + 30);
        c.fillStyle = "#fff6bd";
        c.fillRect(h.center - 6, h.y - 150, 12, 90);
        c.fillRect(h.center - 28, h.y - 128, 56, 12);
      }
    }
  }

  /** gatti, Maui, onda e scarica */
  private extras(m: Match) {
    const c = this.c;
    if (!this.maui) {
      this.maui = new Image();
      this.maui.src = "/head-basket/teste/maui.webp";
    }
    for (const e of m.extras) {
      if (e.kind === "maui" && this.maui.complete && this.maui.naturalWidth) {
        const h = 110;
        const w = (this.maui.naturalWidth * h) / this.maui.naturalHeight;
        c.save();
        c.translate(e.x, FLOOR - h / 2 - Math.abs(Math.sin(e.x / 40)) * 18);
        if (e.dir > 0) c.scale(-1, 1);
        c.drawImage(this.maui, -w / 2, -h / 2, w, h);
        c.restore();
      } else if (e.kind === "cat" || e.kind === "maui") {
        c.save();
        c.translate(e.x, FLOOR - Math.abs(Math.sin(e.x / 45)) * 14);
        if (e.dir > 0) c.scale(-1, 1);
        c.font = "64px sans-serif";
        c.textAlign = "center";
        c.fillText(e.kind === "cat" ? "🐈" : "🐩", 0, 0);
        c.restore();
      } else if (e.kind === "wave") {
        c.save();
        c.translate(e.x, FLOOR + 10);
        c.scale(e.dir, 1);
        c.fillStyle = "rgba(54,197,255,.85)";
        c.beginPath();
        c.moveTo(-200, 0);
        c.quadraticCurveTo(-40, -30, 0, -170);
        c.quadraticCurveTo(80, -185, 66, -100);
        c.quadraticCurveTo(40, -135, 24, -106);
        c.quadraticCurveTo(10, -48, 58, 0);
        c.fill();
        c.strokeStyle = "#fff";
        c.lineWidth = 5;
        c.stroke();
        c.restore();
      } else {
        c.strokeStyle = "#fff35a";
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(e.x, e.y);
        for (let i = 1; i < 6; i++) c.lineTo(e.x - e.vx * i * 0.014 + (Math.random() - 0.5) * 28, e.y - e.vy * i * 0.014 + (Math.random() - 0.5) * 28);
        c.stroke();
      }
    }
  }

  private ball(x: number, y: number, angle: number) {
    const c = this.c;
    const R = BALL_R;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    const g = c.createRadialGradient(-R * 0.35, -R * 0.35, 2, 0, 0, R);
    g.addColorStop(0, "#ffad5a");
    g.addColorStop(0.6, "#ee7a22");
    g.addColorStop(1, "#b9520f");
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, R, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#2a1204";
    c.lineWidth = 2.6;
    c.stroke();
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-R, 0);
    c.lineTo(R, 0);
    c.moveTo(0, -R);
    c.lineTo(0, R);
    c.stroke();
    c.beginPath();
    c.arc(-R * 1.25, 0, R * 0.95, -0.85, 0.85);
    c.stroke();
    c.beginPath();
    c.arc(R * 1.25, 0, R * 0.95, Math.PI - 0.85, Math.PI + 0.85);
    c.stroke();
    c.restore();
  }

  private energyBar(m: Match, p: Player, x: number, y: number, mine: Side | -1) {
    const c = this.c;
    const e = this.shownEnergy[p.side];
    const w = 64;
    const top = y - 192;
    c.fillStyle = "rgba(0,0,0,.6)";
    c.beginPath();
    c.roundRect(x - w / 2 - 2, top - 2, w + 4, 12, 6);
    c.fill();
    c.fillStyle = energyColor(m.energy(p));
    c.beginPath();
    c.roundRect(x - w / 2, top, Math.max(6, (w * e) / 100), 8, 4);
    c.fill();
    if (p.side === mine) {
      c.fillStyle = "#fff";
      c.beginPath();
      c.moveTo(x - 8, top - 12);
      c.lineTo(x + 8, top - 12);
      c.lineTo(x, top - 3);
      c.fill();
    }
  }

  private scoreboard(m: Match, names: [string, string]) {
    const c = this.c;
    const cx = W / 2;
    const g = c.createLinearGradient(0, 8, 0, 92);
    g.addColorStop(0, "rgba(14,26,20,.95)");
    g.addColorStop(1, "rgba(4,10,8,.95)");
    c.fillStyle = g;
    c.beginPath();
    c.roundRect(cx - 270, 8, 540, 84, 20);
    c.fill();
    c.strokeStyle = "rgba(124,240,106,.4)";
    c.lineWidth = 2;
    c.stroke();
    m.players.forEach((p, i) => {
      const s = i ? 1 : -1;
      // tondino con la faccia
      const fx = cx + s * 222;
      const img = head(p.char.id);
      c.save();
      c.beginPath();
      c.arc(fx, 50, 32, 0, Math.PI * 2);
      c.fillStyle = TEAM[i];
      c.fill();
      c.clip();
      if (img.complete && img.naturalWidth) {
        const h = 78;
        const w = (img.naturalWidth * h) / img.naturalHeight;
        c.drawImage(img, fx - w / 2, 50 - h * 0.52, w, h);
      }
      c.restore();
      this.text(p.char.nick, cx + s * 150, 84, 22, TEAM[i]);
      if (names[i]) this.text(names[i], cx + s * 150, 30, 16, "rgba(255,255,255,.55)");
      this.text(String(m.teams[i].score), cx + s * 112, 66, 58, "#fff");
    });
    this.teamHud(m);
    const t = Math.ceil(m.time);
    const red = !m.golden && m.time <= 10;
    const label = m.golden ? "GOLDEN" : t >= 1000 ? "" : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
    c.fillStyle = "rgba(0,0,0,.55)";
    c.beginPath();
    c.roundRect(cx - 62, 24, 124, 50, 12);
    c.fill();
    this.text(label, cx, 63, m.golden ? 30 : 42, red ? (Math.floor(this.time * 4) % 2 ? "#ff4b3e" : "#fff") : "#f5c518");
  }

  /** sotto il tabellone: panchina (facce ed energia), superpotere e mossa personale di ogni squadra */
  private teamHud(m: Match) {
    const c = this.c;
    m.teams.forEach((t, i) => {
      const s = i ? 1 : -1;
      const x0 = W / 2 + s * 120;
      // panchina
      t.players.forEach((p, k) => {
        const x = x0 + s * k * 46;
        const y = 120;
        const img = head(p.char.id);
        c.save();
        c.globalAlpha = k === t.active ? 1 : 0.75;
        c.beginPath();
        c.arc(x, y, 18, 0, Math.PI * 2);
        c.fillStyle = k === t.active ? TEAM[i] : "rgba(20,30,25,.9)";
        c.fill();
        c.clip();
        if (img.complete && img.naturalWidth) {
          const h = 44;
          const w = (img.naturalWidth * h) / img.naturalHeight;
          c.drawImage(img, x - w / 2, y - h * 0.55, w, h);
        }
        c.restore();
        if (k === t.active) {
          c.strokeStyle = "#fff";
          c.lineWidth = 2.5;
          c.beginPath();
          c.arc(x, y, 18, 0, Math.PI * 2);
          c.stroke();
        }
        const e = t.energy[k];
        c.fillStyle = "rgba(0,0,0,.65)";
        c.fillRect(x - 17, y + 21, 34, 6);
        c.fillStyle = energyColor(e);
        c.fillRect(x - 17, y + 21, (34 * e) / 100, 6);
      });
      // superpotere (spento dopo l'uso) e mossa personale (stella che si riempie)
      const px = x0 + s * TEAM_GAP;
      const info = POWERS.find((q) => q.id === t.power)!;
      c.save();
      c.globalAlpha = t.powerUsed ? 0.3 : 1;
      c.fillStyle = "rgba(0,0,0,.6)";
      c.beginPath();
      c.arc(px, 120, 18, 0, Math.PI * 2);
      c.fill();
      c.font = "22px sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(info.icon, px, 121);
      c.restore();
      const mx = px + s * 44;
      const meter = m.players[i].meter;
      c.fillStyle = "rgba(0,0,0,.6)";
      c.beginPath();
      c.arc(mx, 120, 18, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = meter >= 1 ? (Math.floor(this.time * 6) % 2 ? "#fff" : m.players[i].char.color) : m.players[i].char.color;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(mx, 120, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * meter);
      c.stroke();
      this.text("★", mx, 129, 24, meter >= 1 ? "#ffe14d" : "rgba(255,255,255,.5)");
    });
  }

  private drawBanner() {
    const b = this.banner!;
    const c = this.c;
    const pop = Math.min(1, b.t / 0.1);
    const s = (b.big ? 1 : 0.62) * (0.5 + 0.5 * pop + (pop >= 1 ? 0.04 * Math.sin(b.t * 14) : 0.15 * (1 - pop)));
    c.save();
    c.globalAlpha = Math.max(0, Math.min(1, (1.25 - b.t) / 0.25));
    c.translate(W / 2, 250);
    c.rotate(-0.04);
    c.scale(s, s);
    this.text(b.text, 0, 0, 110, b.color, "center", 14);
    c.restore();
  }

  private text(s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = "center", stroke = size / 7) {
    const c = this.c;
    c.font = `${size}px ${this.font}`;
    c.textAlign = align;
    c.textBaseline = "alphabetic";
    c.lineJoin = "round";
    c.lineWidth = stroke;
    c.strokeStyle = "rgba(0,0,0,.85)";
    c.strokeText(s, x, y);
    c.fillStyle = color;
    c.fillText(s, x, y);
  }
}

/** "#rrggbb" → "r,g,b" */
function hexRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return `${n >> 16},${(n >> 8) & 255},${n & 255}`;
}
