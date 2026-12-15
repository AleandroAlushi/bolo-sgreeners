/**
 * Disegna una partita sulla tela: campo (preparato una volta), canestri e retine, giocatori,
 * pallone con la scia, effetti delle mosse, scintille, scritte, tabellone. Lavora in unità di gioco
 * (1280×640) e scala alla risoluzione vera dello schermo.
 */
import { BALL_R, FLOOR, H, RIM_Y, SHOT_CLOCK, W } from "../config";
import { hoop, isThree, type Side } from "../court";
import type { GameEvent } from "../events";
import { computePose, type Pose } from "../pose";
import { charById, headSrc } from "../roster";
import type { PlayerView, View } from "../view";
import { drawCourt } from "./court";
import { Net, drawBackboard, drawRim } from "./hoop";
import { drawBall, drawPlayer, drawShadow } from "./player";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  max: number;
  c: string;
  r: number;
  kind: "dot" | "smoke" | "confetti";
  a: number;
}

const IMAGES = new Map<string, HTMLImageElement>();
function image(src: string) {
  let i = IMAGES.get(src);
  if (!i) {
    i = new Image();
    i.decoding = "async";
    i.src = src;
    IMAGES.set(src, i);
  }
  return i;
}

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private bg: HTMLCanvasElement | null = null;
  private K = 1;
  private font = "Impact, sans-serif";
  private nets: [Net, Net] = [new Net(0), new Net(1)];
  private parts: Particle[] = [];
  private banner: { text: string; t: number; dur: number; color: string } | null = null;
  private shake = 0;
  private flash: { color: string; t: number } | null = null;
  private time = 0;
  private trail: { x: number; y: number; t: number }[] = [];

  constructor(private canvas: HTMLCanvasElement) {
    const c = canvas.getContext("2d");
    if (!c) throw new Error("canvas 2d non disponibile");
    this.ctx = c;
  }

  setFont(f: string) {
    if (f && f !== this.font) {
      this.font = f;
      this.bg = null;
    }
  }

  /** pixel veri per unità di gioco (Retina: fino a 2,5) */
  resize(cssW: number, cssH: number, dpr: number) {
    const s = Math.min(cssW / W, cssH / H);
    const k = Math.min(2.5, Math.max(1, s * dpr));
    this.canvas.style.width = `${Math.round(W * s)}px`;
    this.canvas.style.height = `${Math.round(H * s)}px`;
    if (Math.abs(k - this.K) > 0.01 || this.canvas.width !== Math.round(W * k)) {
      this.K = k;
      this.canvas.width = Math.round(W * k);
      this.canvas.height = Math.round(H * k);
      this.bg = null;
    }
  }

  /** precarica le teste (prima della partita, così non "spuntano" dopo) */
  preload(ids: string[]) {
    for (const id of ids) image(headSrc(id));
    image("/head-basket/teste/maui.webp");
  }

  handle(events: GameEvent[]) {
    for (const e of events) {
      if (e.k === "banner") this.banner = { text: e.text, t: 0, dur: e.dur, color: e.color ?? "#d7d83a" };
      else if (e.k === "shake") this.shake = Math.max(this.shake, e.amount);
      else if (e.k === "burst") this.burst(e.x, e.y, e.color, e.n, e.speed);
      else if (e.k === "smoke") this.smoke(e.x, e.y, !!e.red);
      else if (e.k === "net") this.nets[e.side].hit(e.power);
      else if (e.k === "flash") this.flash = { color: e.color, t: 0.25 };
    }
  }

  private burst(x: number, y: number, color: string, n: number, sp: number) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = Math.random() * sp;
      const confetti = color !== "#ffffff" && Math.random() < 0.5;
      const max = 0.4 + Math.random() * 0.6;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (confetti ? 120 : 0), t: max, max, c: color, r: 2 + Math.random() * 4, kind: confetti ? "confetti" : "dot", a: Math.random() * 6 });
    }
  }

  private smoke(x: number, y: number, red: boolean) {
    for (let i = 0; i < 30; i++) {
      const max = 0.8 + Math.random();
      this.parts.push({ x: x + (Math.random() - 0.5) * 130, y: y - Math.random() * 150, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 60, t: max, max, c: red ? "rgba(214,80,70,.5)" : "rgba(225,230,235,.5)", r: 10 + Math.random() * 14, kind: "smoke", a: 0 });
    }
  }

  frame(v: View, dt: number) {
    const c = this.ctx;
    this.time += dt;
    if (!this.bg) {
      this.bg = document.createElement("canvas");
      this.bg.width = Math.round(W * this.K);
      this.bg.height = Math.round(H * this.K);
      const b = this.bg.getContext("2d")!;
      b.scale(this.K, this.K);
      drawCourt(b, this.font);
    }
    // aggiornamenti solo visivi
    if (this.shake > 0) this.shake -= dt;
    if (this.flash) {
      this.flash.t -= dt;
      if (this.flash.t <= 0) this.flash = null;
    }
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > this.banner.dur) this.banner = null;
    }
    for (const p of this.parts) {
      p.t -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === "smoke" ? -20 : p.kind === "confetti" ? 380 : 520) * dt;
      if (p.kind === "confetti") p.vx *= 1 - dt * 1.5;
      p.a += dt * 8;
    }
    this.parts = this.parts.filter((p) => p.t > 0);
    const free = v.ball.owner === -1;
    for (const n of this.nets) n.update(dt, v.rimWidth[n.side], free ? v.ball : null);
    if (free && v.ball.shotPts) this.trail.push({ x: v.ball.x, y: v.ball.y, t: 0.25 });
    for (const t of this.trail) t.t -= dt;
    this.trail = this.trail.filter((t) => t.t > 0);

    c.setTransform(this.K, 0, 0, this.K, 0, 0);
    c.imageSmoothingQuality = "high";
    c.save();
    if (this.shake > 0) c.translate((Math.random() - 0.5) * this.shake * 24, (Math.random() - 0.5) * this.shake * 24);
    c.drawImage(this.bg, 0, 0, W, H);

    const [p0, p1] = v.players;
    this.drawFloorFx(v);
    drawBackboard(c, 0, p0.fx.king ? "#ffd700" : null);
    drawBackboard(c, 1, p1.fx.king ? "#ffd700" : null);
    this.drawShield(v);

    const poses = v.players.map((p) => this.pose(p, v)) as [Pose, Pose];
    for (const p of v.players) drawShadow(c, p);
    if (free) {
      c.fillStyle = `rgba(0,0,0,${0.3 * Math.max(0.2, 1 - (FLOOR - v.ball.y) / 500)})`;
      c.beginPath();
      c.ellipse(v.ball.x, FLOOR + 4, 18, 5, 0, 0, Math.PI * 2);
      c.fill();
    }
    // chi ha il pallone si disegna davanti
    const order = v.ball.owner === 0 ? [1, 0] : [0, 1];
    for (const i of order) {
      const pv = v.players[i];
      const def = charById(pv.id);
      drawPlayer(c, pv, def, poses[i], {
        font: this.font,
        img: image(headSrc(pv.id)),
        time: this.time,
        drawBall: v.ball.owner === pv.side ? () => drawBall(c, v.ball.x, v.ball.y, v.ball.angle, false) : undefined,
      });
    }
    this.drawExtras(v);

    if (free) {
      // scia del tiro: arancio per le triple
      for (const t of this.trail) {
        c.fillStyle = v.ball.shotPts === 3 ? `rgba(245,160,15,${t.t * 1.6})` : `rgba(255,255,255,${t.t * 1.2})`;
        c.beginPath();
        c.arc(t.x, t.y, BALL_R * (0.4 + t.t * 2), 0, Math.PI * 2);
        c.fill();
      }
      drawBall(c, v.ball.x, v.ball.y, v.ball.angle, v.ball.rock);
    }
    // retina e ferro davanti al pallone che entra
    for (const s of [0, 1] as Side[]) {
      this.nets[s].draw(c);
      drawRim(c, s, v.rimWidth[s], v.players[s].fx.king !== undefined);
    }

    this.drawTags(v, poses);
    for (const p of this.parts) {
      c.globalAlpha = Math.min(1, (p.t / p.max) * 2.2);
      c.fillStyle = p.c;
      if (p.kind === "confetti") {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.a);
        c.fillRect(-p.r, -p.r * 0.4, p.r * 2, p.r * 0.8);
        c.restore();
      } else {
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 1;
    this.drawSmokeFx(v);
    this.drawHud(v);
    if (this.banner) this.drawBanner();
    c.restore();
    if (v.slowmo > 0) {
      const g = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(0,0,0,.45)");
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
    if (this.flash) {
      c.globalAlpha = this.flash.t * 2;
      c.fillStyle = this.flash.color;
      c.fillRect(0, 0, W, H);
      c.globalAlpha = 1;
    }
  }

  private pose(p: PlayerView, v: View) {
    const mine = v.ball.owner === p.side;
    return computePose({
      x: p.x,
      y: p.y,
      dir: p.dir,
      vx: p.vx,
      vy: p.vy,
      grounded: p.grounded,
      anim: p.anim,
      animT: p.animT,
      runPhase: p.runPhase,
      crouch: p.crouch,
      headR: p.headR,
      ball: mine ? { x: v.ball.x, y: v.ball.y } : null,
      dribbling: mine && p.grounded && p.anim !== "dunk",
      clock: p.clock,
    });
  }

  private txt(s: string | number, x: number, y: number, size: number, col = "#fff", align: CanvasTextAlign = "center") {
    const c = this.ctx;
    c.font = `${size}px ${this.font}`;
    c.textAlign = align;
    c.textBaseline = "alphabetic";
    c.lineWidth = size / 8;
    c.strokeStyle = "rgba(0,0,0,.8)";
    c.lineJoin = "round";
    c.strokeText(String(s), x, y);
    c.fillStyle = col;
    c.fillText(String(s), x, y);
  }

  private drawFloorFx(v: View) {
    const c = this.ctx;
    for (const p of v.players) {
      const x0 = p.side ? W / 2 : 0;
      if (p.fx.slime) {
        c.fillStyle = "rgba(150,230,60,.6)";
        c.beginPath();
        c.moveTo(x0, FLOOR + 22);
        for (let x = 0; x <= W / 2; x += 40) c.quadraticCurveTo(x0 + x + 10, FLOOR - 9 - Math.sin(this.time * 5 + x) * 5, x0 + x + 40, FLOOR + 2);
        c.lineTo(x0 + W / 2, FLOOR + 22);
        c.fill();
      }
      if (p.fx.burn) {
        c.font = "34px sans-serif";
        c.textAlign = "center";
        for (let i = 0; i < 9; i++) c.fillText("🔥", x0 + 35 + i * 71, FLOOR + 14 + Math.sin(this.time * 11 + i * 2) * 4);
      }
    }
  }

  private drawShield(v: View) {
    const c = this.ctx;
    for (const p of v.players) {
      if (!p.fx.shield) continue;
      const x = hoop(p.side).center;
      const g = c.createLinearGradient(0, 0, 0, FLOOR);
      g.addColorStop(0, "rgba(255,244,170,0)");
      g.addColorStop(1, "rgba(255,244,170,.6)");
      c.fillStyle = g;
      c.fillRect(x - 60, 0, 120, RIM_Y + 40);
      c.fillStyle = "#fff6bd";
      c.fillRect(x - 6, RIM_Y - 150, 12, 100);
      c.fillRect(x - 30, RIM_Y - 125, 60, 12);
    }
  }

  private drawSmokeFx(v: View) {
    const c = this.ctx;
    for (const p of v.players) {
      if (!p.fx.smoke) continue;
      const cx = p.side ? W * 0.77 : W * 0.23;
      const t = this.time / 0.6;
      const a = Math.min(1, p.fx.smoke) * 0.82;
      for (let i = 0; i < 14; i++) {
        c.fillStyle = p.fx.high ? `rgba(214,80,70,${a * 0.5})` : `rgba(190,192,188,${a * 0.55})`;
        c.beginPath();
        c.arc(cx + Math.sin(t + i * 2.1) * 190 + ((i % 3) - 1) * 60, FLOOR - 60 - (i % 5) * 66 + Math.cos(t * 1.3 + i) * 22, 82, 0, Math.PI * 2);
        c.fill();
      }
    }
  }

  private drawExtras(v: View) {
    const c = this.ctx;
    const maui = image("/head-basket/teste/maui.webp");
    for (const e of v.extras) {
      if (e.kind === "maui" && maui.complete && maui.naturalWidth) {
        const h = 118;
        const w = (maui.naturalWidth * h) / maui.naturalHeight;
        const y = FLOOR - h / 2 - 2 - Math.abs(Math.sin(e.x / 40)) * 18;
        c.save();
        c.translate(e.x, y);
        if (e.dir > 0) c.scale(-1, 1);
        c.drawImage(maui, -w / 2, -h / 2, w, h);
        c.restore();
      } else if (e.kind === "cat" || e.kind === "maui") {
        c.save();
        c.translate(e.x, FLOOR - 4 - Math.abs(Math.sin(e.x / 45)) * 14);
        if (e.dir > 0) c.scale(-1, 1);
        c.font = "62px sans-serif";
        c.textAlign = "center";
        c.fillText(e.kind === "cat" ? "🐈" : "🐩", 0, 0);
        c.restore();
      } else if (e.kind === "wave") {
        c.save();
        c.translate(e.x, FLOOR + 6);
        c.scale(e.dir, 1);
        c.fillStyle = "rgba(54,197,255,.82)";
        c.beginPath();
        c.moveTo(-190, 0);
        c.quadraticCurveTo(-40, -30, 0, -160);
        c.quadraticCurveTo(75, -175, 62, -95);
        c.quadraticCurveTo(38, -128, 22, -100);
        c.quadraticCurveTo(10, -45, 55, 0);
        c.fill();
        c.strokeStyle = "#fff";
        c.lineWidth = 5;
        c.stroke();
        c.restore();
      } else {
        c.strokeStyle = "#fff35a";
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(e.x, e.y);
        for (let i = 1; i < 6; i++) c.lineTo(e.x - e.vx * i * 0.014 + (Math.random() - 0.5) * 28, e.y - e.vy * i * 0.014 + (Math.random() - 0.5) * 28);
        c.stroke();
      }
    }
  }

  /** scritte sopra le teste: effetti, 3PT, secondi che restano, "TU" */
  private drawTags(v: View, poses: [Pose, Pose]) {
    const c = this.ctx;
    v.players.forEach((p, i) => {
      const pose = poses[i];
      const top = pose.head.y - p.headR * 1.25;
      const fx = p.fx;
      const tag = fx.zap ? "⚡" : fx.bow ? "🙇" : fx.fall ? "💫" : fx.flat ? "💫" : fx.burn ? "🔥" : fx.high ? "🌿" : fx.slime ? "🐛" : fx.slow ? "💤" : fx.shrink ? "🧪" : fx.climb ? "⛏️" : fx.carry ? "🛵" : fx.king ? "👑" : fx.shield ? "✝️" : "";
      let y = top - 8;
      if (tag) {
        c.font = "30px sans-serif";
        c.textAlign = "center";
        c.fillText(tag, pose.head.x, y);
        y -= 36;
      }
      const owner = v.ball.owner === p.side;
      if (owner && p.anim !== "dunk" && (isThree(p.x, p.side === 0 ? 1 : 0) || (p.armed && charById(p.id).special === "triple"))) {
        c.fillStyle = "#f5a00f";
        c.beginPath();
        c.roundRect(pose.head.x - 26, y - 20, 52, 26, 13);
        c.fill();
        this.txt("3PT", pose.head.x, y + 1, 21, "#1a0f02");
        y -= 34;
      }
      if (owner) {
        const left = Math.ceil(SHOT_CLOCK - p.holdT);
        if (left <= 3 && left > 0) this.txt(left, pose.head.x, y, 34, "#ff5a4d");
      }
      if (p.mine && (v.online || v.players.some((q) => q.cpu))) {
        c.fillStyle = "rgba(255,255,255,.9)";
        c.beginPath();
        c.moveTo(p.x - 9, FLOOR + 24);
        c.lineTo(p.x + 9, FLOOR + 24);
        c.lineTo(p.x, FLOOR + 13);
        c.fill();
      }
    });
  }

  private drawHud(v: View) {
    const c = this.ctx;
    c.fillStyle = "rgba(5,8,5,.84)";
    c.beginPath();
    c.roundRect(W / 2 - 150, 12, 300, 86, 16);
    c.fill();
    c.strokeStyle = "rgba(94,209,106,.35)";
    c.lineWidth = 2;
    c.stroke();
    this.txt(v.players[0].score, W / 2 - 95, 77, 64);
    this.txt(v.players[1].score, W / 2 + 95, 77, 64);
    const t = Math.ceil(v.time);
    // partita dimostrativa del menu: niente tempo
    if (t < 1000) this.txt(v.golden ? "GOLDEN" : t, W / 2, 64, v.golden ? 26 : 46, v.golden ? "#f5a00f" : t <= 10 ? "#ff5a4d" : "#d7d83a");
    v.players.forEach((p, i) => {
      const def = charById(p.id);
      const x = i ? W - 30 : 30;
      const al: CanvasTextAlign = i ? "right" : "left";
      this.txt(def.name + (v.online && p.mine ? " (tu)" : ""), x, 44, 30, "#fff", al);
      const ready = p.meter >= 1;
      this.txt(ready ? `★ ${def.move.toUpperCase()}` : def.move, x, 92, 18, ready ? "#d7d83a" : "#98a398", al);
      const bw = 300;
      const bx = i ? W - 30 - bw : 30;
      c.fillStyle = "rgba(0,0,0,.6)";
      c.beginPath();
      c.roundRect(bx, 54, bw, 13, 6);
      c.fill();
      c.fillStyle = ready && Math.floor(this.time * 6) % 2 ? "#fff" : def.color;
      c.beginPath();
      c.roundRect(i ? bx + bw * (1 - p.meter) : bx, 54, Math.max(6, bw * p.meter), 13, 6);
      c.fill();
    });
  }

  private drawBanner() {
    const b = this.banner!;
    const c = this.ctx;
    const pop = Math.min(1, b.t / 0.12);
    const s = 0.6 + 0.4 * pop + (pop >= 1 ? 0.03 * Math.sin(b.t * 12) : 0);
    const fade = Math.min(1, (b.dur - b.t) / 0.2);
    c.save();
    c.globalAlpha = Math.max(0, fade);
    c.translate(W / 2, 236);
    c.scale(s, s);
    this.txt(b.text, 0, 0, 72, b.color);
    c.restore();
  }
}
