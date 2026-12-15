/**
 * Disegno della fase 1: forme semplici, per provare se il gioco è divertente prima di renderlo
 * bello. Campo 1600×720 scalato allo schermo; posizioni interpolate tra un passo e l'altro.
 */
import { headSrc } from "../characters";
import { BALL_R, CONFIG, FLOOR, H, MID, RIM_Y, W } from "../config";
import type { Match, Player } from "../sim/match";
import type { GameEvent } from "../sim/types";

const TEAM = ["#2fbf4a", "#f08a24"];
const IMAGES = new Map<string, HTMLImageElement>();
function image(id: string) {
  let i = IMAGES.get(id);
  if (!i) {
    i = new Image();
    i.src = headSrc(id);
    IMAGES.set(id, i);
  }
  return i;
}

export function energyColor(e: number) {
  return e > CONFIG.energy.green ? "#3ddc5a" : e >= CONFIG.energy.yellow ? "#f5c518" : "#ff4b3e";
}

export class SimpleRenderer {
  private c: CanvasRenderingContext2D;
  private K = 1;
  private font = "Impact, sans-serif";
  private banner: { text: string; color: string; t: number; big: boolean } | null = null;
  private shake = 0;
  private trail: { x: number; y: number; t: number }[] = [];
  private net: [number, number] = [0, 0];
  private time = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.c = canvas.getContext("2d")!;
  }

  setFont(f: string) {
    this.font = f;
  }

  resize(cssW: number, cssH: number, dpr: number) {
    const s = Math.min(cssW / W, cssH / H);
    const k = Math.min(2.5, Math.max(1, s * dpr));
    this.canvas.style.width = `${Math.round(W * s)}px`;
    this.canvas.style.height = `${Math.round(H * s)}px`;
    // la scala va sempre aggiornata: la tela può avere già la misura giusta (es. gioco riavviato)
    this.K = Math.round(W * k) / W;
    if (this.canvas.width !== Math.round(W * k)) {
      this.canvas.width = Math.round(W * k);
      this.canvas.height = Math.round(H * k);
    }
  }

  handle(events: GameEvent[]) {
    for (const e of events) {
      if (e.k === "banner") this.banner = { text: e.text, color: e.color ?? "#fff", t: 0, big: !!e.big };
      else if (e.k === "shake") this.shake = Math.max(this.shake, e.power);
      else if (e.k === "net") this.net[e.side] = Math.max(this.net[e.side], e.power);
    }
  }

  draw(m: Match, alpha: number, dt: number, names: [string, string]) {
    const c = this.c;
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt);
    this.net = [Math.max(0, this.net[0] - dt * 2), Math.max(0, this.net[1] - dt * 2)];
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.t > 1.3) this.banner = null;
    }
    c.setTransform(this.K, 0, 0, this.K, 0, 0);
    c.save();
    if (this.shake > 0) c.translate((Math.random() - 0.5) * this.shake * 30, (Math.random() - 0.5) * this.shake * 30);

    // sfondo e parquet
    const bg = c.createLinearGradient(0, 0, 0, FLOOR);
    bg.addColorStop(0, "#0b1420");
    bg.addColorStop(1, "#1c2d3f");
    c.fillStyle = bg;
    c.fillRect(-40, -40, W + 80, FLOOR + 40);
    c.fillStyle = "#c98a48";
    c.fillRect(-40, FLOOR, W + 80, H - FLOOR + 40);
    // metà campo: qui dietro si tira da 3
    c.fillStyle = "rgba(47,191,74,.14)";
    c.fillRect(0, FLOOR, MID, H - FLOOR);
    c.fillStyle = "rgba(240,138,36,.14)";
    c.fillRect(MID, FLOOR, MID, H - FLOOR);
    c.fillStyle = "#fff";
    c.fillRect(MID - 2, FLOOR, 4, H - FLOOR);
    this.text("DA 3 ←", MID - 70, FLOOR + 42, 26, "rgba(255,255,255,.7)");
    this.text("→ DA 3", MID + 70, FLOOR + 42, 26, "rgba(255,255,255,.7)");

    for (const h of m.hoops) {
      // palo, tabellone, ferro, retina
      c.fillStyle = "#3b4654";
      c.fillRect(h.boardX - h.dir * 34 - 7, h.boardTop + 20, 14, FLOOR - h.boardTop - 20);
      c.fillStyle = "rgba(220,240,255,.85)";
      c.fillRect(h.boardX - (h.dir > 0 ? 8 : 0), h.boardTop, 8, h.boardBottom - h.boardTop);
      const sway = Math.sin(this.time * 30) * this.net[h.side] * 6;
      c.strokeStyle = "rgba(255,255,255,.85)";
      c.lineWidth = 2;
      c.beginPath();
      const lo = Math.min(h.back, h.front);
      const hi = Math.max(h.back, h.front);
      for (let i = 0; i <= 4; i++) {
        const x = lo + ((hi - lo) * i) / 4;
        c.moveTo(x, RIM_Y);
        c.lineTo((lo + hi) / 2 + (x - (lo + hi) / 2) * 0.55 + sway, RIM_Y + 55 + this.net[h.side] * 12);
      }
      c.stroke();
      c.strokeStyle = "#ff6a1a";
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(h.boardX, RIM_Y);
      c.lineTo(h.front, RIM_Y);
      c.stroke();
    }

    const lerp = (a: number, b: number) => a + (b - a) * alpha;
    for (const p of m.players) this.player(m, p, lerp(p.px, p.x), lerp(p.py, p.y));

    // palla, con la scia quando è un tiro
    const bx = m.owner === -1 ? lerp(m.ball.px, m.ball.x) : m.ball.x;
    const by = m.owner === -1 ? lerp(m.ball.py, m.ball.y) : m.ball.y;
    if (m.shot && m.owner === -1) this.trail.push({ x: bx, y: by, t: 0.25 });
    for (const t of this.trail) t.t -= dt;
    this.trail = this.trail.filter((t) => t.t > 0);
    for (const t of this.trail) {
      c.fillStyle = `rgba(255,190,90,${t.t * 1.5})`;
      c.beginPath();
      c.arc(t.x, t.y, BALL_R * t.t * 3, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "rgba(0,0,0,.3)";
    c.beginPath();
    c.ellipse(bx, FLOOR + 3, 18, 5, 0, 0, Math.PI * 2);
    c.fill();
    c.save();
    c.translate(bx, by);
    c.rotate(m.ball.angle);
    c.fillStyle = "#ec7a22";
    c.strokeStyle = "#3a1a06";
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(0, 0, BALL_R, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(-BALL_R, 0);
    c.lineTo(BALL_R, 0);
    c.moveTo(0, -BALL_R);
    c.lineTo(0, BALL_R);
    c.stroke();
    c.restore();

    this.hud(m, names);
    if (this.banner) {
      const b = this.banner;
      const s = Math.min(1, b.t / 0.12) * (b.big ? 1 : 0.7);
      c.save();
      c.globalAlpha = Math.min(1, (1.3 - b.t) / 0.25);
      c.translate(W / 2, 250);
      c.scale(s, s);
      this.text(b.text, 0, 0, 96, b.color);
      c.restore();
    }
    c.restore();
  }

  private player(m: Match, p: Player, x: number, y: number) {
    const c = this.c;
    const color = TEAM[p.side];
    const h = CONFIG.player.height;
    c.fillStyle = "rgba(0,0,0,.3)";
    c.beginPath();
    c.ellipse(x, FLOOR + 4, 32 * Math.max(0.3, 1 - (FLOOR - y) / 400), 7, 0, 0, Math.PI * 2);
    c.fill();
    // scia dello scatto
    if (p.dashT > 0) {
      c.fillStyle = "rgba(255,255,255,.25)";
      for (let i = 1; i <= 3; i++) c.fillRect(x - p.dashDir * (i * 26 + 20), y - 100 + i * 8, 22, 70 - i * 14);
    }
    // corpo: un blocco con le gambe (forme semplici)
    c.fillStyle = color;
    c.strokeStyle = "#111";
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(x - 22, y - 104, 44, 62, 12);
    c.fill();
    c.stroke();
    c.fillStyle = "#222";
    const step = p.grounded && Math.abs(p.vx) > 30 ? Math.sin(p.animT * 16) * 10 : 0;
    c.fillRect(x - 15 + step, y - 44, 11, 44);
    c.fillRect(x + 4 - step, y - 44, 11, 44);
    // braccia: su in aria, avanti sulla rubata
    c.strokeStyle = color;
    c.lineWidth = 9;
    c.lineCap = "round";
    c.beginPath();
    const ax = x + p.dir * 18;
    if (!p.grounded || p.anim === "block") {
      c.moveTo(ax, y - 98);
      c.lineTo(ax + p.dir * 6, y - h - 12);
    } else if (p.anim === "steal") {
      c.moveTo(ax, y - 92);
      c.lineTo(ax + p.dir * 40, y - 80);
    } else {
      c.moveTo(ax, y - 96);
      c.lineTo(ax + p.dir * 12, y - 60);
    }
    c.stroke();
    // testa vera (la caricatura)
    const img = image(p.char.id);
    const hh = 86;
    if (img.complete && img.naturalWidth) {
      const w = (img.naturalWidth * hh) / img.naturalHeight;
      c.save();
      c.translate(x, y - 100);
      if (p.char.profile && p.dir > 0) c.scale(-1, 1);
      if (p.anim === "stun") c.rotate(Math.sin(this.time * 12) * 0.2);
      c.drawImage(img, -w / 2, -hh, w, hh);
      c.restore();
    } else {
      c.fillStyle = "#f2b38e";
      c.beginPath();
      c.arc(x, y - 140, 36, 0, Math.PI * 2);
      c.fill();
    }
    if (p.stun > 0) this.text("✦ ✦", x, y - h - 18, 24, "#ffe14d");
    if (p.immune > 0 && m.hasBall(p)) this.text("🛡", x + p.dir * 40, y - h + 10, 22, "#fff");
  }

  private hud(m: Match, names: [string, string]) {
    const c = this.c;
    // tempo e punteggio
    c.fillStyle = "rgba(5,10,16,.85)";
    c.beginPath();
    c.roundRect(W / 2 - 170, 12, 340, 92, 18);
    c.fill();
    const t = Math.ceil(m.time);
    const last10 = !m.golden && m.time <= 10;
    this.text(String(m.teams[0].score), W / 2 - 110, 82, 68, "#fff");
    this.text(String(m.teams[1].score), W / 2 + 110, 82, 68, "#fff");
    this.text(m.golden ? "GOLDEN" : String(t), W / 2, 72, m.golden ? 30 : 54, m.golden ? "#f5c518" : last10 ? (Math.floor(this.time * 4) % 2 ? "#ff4b3e" : "#fff") : "#f5c518");
    // nomi ed energia
    m.players.forEach((p, i) => {
      const x = i ? W - 40 : 40;
      const align: CanvasTextAlign = i ? "right" : "left";
      this.text(names[i], x, 48, 34, TEAM[i], align);
      const e = m.energy(p);
      const bw = 360;
      const bx = i ? W - 40 - bw : 40;
      c.fillStyle = "rgba(0,0,0,.55)";
      c.beginPath();
      c.roundRect(bx, 62, bw, 16, 8);
      c.fill();
      c.fillStyle = energyColor(e);
      c.beginPath();
      c.roundRect(i ? bx + bw * (1 - e / 100) : bx, 62, Math.max(8, (bw * e) / 100), 16, 8);
      c.fill();
    });
  }

  private text(s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = "center") {
    const c = this.c;
    c.font = `${size}px ${this.font}`;
    c.textAlign = align;
    c.textBaseline = "alphabetic";
    c.lineJoin = "round";
    c.lineWidth = size / 8;
    c.strokeStyle = "rgba(0,0,0,.8)";
    c.strokeText(s, x, y);
    c.fillStyle = color;
    c.fillText(s, x, y);
  }
}
