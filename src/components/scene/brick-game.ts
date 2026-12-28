/**
 * Il mattone in testa ad Alu: un mattone appeso a una corda da arrampicata sopra la caricatura. La corda si taglia
 * passandoci il dito (o con il pulsante), il mattone si può anche far oscillare: se al taglio è troppo di lato, lo manca.
 *
 * Tutto in pixel del palco, y verso il basso; le grandezze sono in frazioni della larghezza della figurina. La corda è una
 * catena di punti (Verlet) e il mattone il suo ultimo punto, pesante; tagliata, il mattone diventa un corpo che cade.
 */
import { ballFrame } from "./ball";

export type Face = "testa" | "botta" | "urlo" | "sillaba";
/** appeso, in caduta, preso in testa, caduto per terra */
export type BrickPhase = "su" | "cade" | "colpito" | "mancato";

export interface BrickGame {
  down(x: number, y: number): void;
  move(x: number, y: number): void;
  up(): void;
  cut(): void;
  again(): void;
  resize(): void;
  destroy(): void;
}
interface Setup {
  canvas: HTMLCanvasElement;
  /** la figurina e, dentro, la testa e il bernoccolo: si schiacciano con la botta */
  frame: HTMLElement;
  head: HTMLElement;
  bump: HTMLElement;
  /** riduci movimento: niente oscillazioni, scosse o pezzi che volano */
  calm: boolean;
  onPhase: (p: BrickPhase) => void;
  onFace: (f: Face) => void;
  onShout: () => void;
}

const STEP = 1 / 120;
const LINKS = 14;
const DIR = "/scene/mattone/";
/** misure dentro intero.webp: larghezza, altezza, centro del mattone, nodo in alto, spessore della corda */
const ART = { w: 417, h: 481, cx: 208, cy: 372, top: 14, rope: 25, foot: 98 };
/** la testa nella figurina (frazioni della larghezza): centro, cima dei capelli, metà larghezza, altezza fino al mento */
const HEAD = { x: 0.595, top: 0.067, half: 0.27, tall: 0.567 };
const ROPE_ART = 232;

interface Dot {
  x: number;
  y: number;
  px: number;
  py: number;
}
interface Piece {
  img: HTMLImageElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  w: number;
  h: number;
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const mix = (a: number, b: number) => a + Math.random() * (b - a);

/** Il punto in cui due segmenti si incrociano, come frazione del secondo; null se non si toccano. */
export function crossing(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): number | null {
  const [rx, ry, sx, sy] = [bx - ax, by - ay, dx - cx, dy - cy];
  const d = rx * sy - ry * sx;
  if (Math.abs(d) < 1e-9) return null;
  const t = ((cx - ax) * sy - (cy - ay) * sx) / d;
  const u = ((cx - ax) * ry - (cy - ay) * rx) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? u : null;
}

/** La calza della corda, srotolata: arancio con i fili azzurri e verdi, come nel mattone disegnato in 3D (mattone.mts). */
function ropeArt() {
  const [w, h] = [ROPE_ART * 2, 48];
  const c = document.createElement("canvas");
  c.width = w * 2;
  c.height = h;
  const g = c.getContext("2d")!;
  const d = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const v = ((y + 0.5) / h) * 2 - 1;
    const round = Math.sqrt(1 - v * v);
    const light = 0.34 + 0.8 * Math.pow(Math.max(0, round * 0.86 - v * 0.5), 1.1);
    for (let x = 0; x < w; x++) {
      const s = (x / w) * 12;
      const q = (Math.asin(v) / (Math.PI * 2)) * 4;
      const [k, j] = [s + q, s - q];
      const edge = Math.max(Math.abs(k - Math.floor(k) - 0.5), Math.abs(j - Math.floor(j) - 0.5));
      let col = [240, 116, 26];
      if (((Math.floor(k) % 4) + 4) % 4 === 0) col = [84, 172, 214];
      if (((Math.floor(j) % 6) + 6) % 6 === 0) col = [104, 190, 96];
      const m = light * (edge > 0.4 ? 0.72 : 1);
      const i = (y * w + x) * 4;
      for (let n = 0; n < 3; n++) d.data[i + n] = Math.min(255, col[n] * m);
      d.data[i + 3] = 255 * clamp((1 - Math.abs(v)) * h * 0.5, 0, 1);
    }
  }
  g.putImageData(d, 0, 0);
  g.putImageData(d, w, 0);
  return c;
}
function puffArt() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  r.addColorStop(0, "#d98a5ccc");
  r.addColorStop(0.5, "#c26f4566");
  r.addColorStop(1, "#c26f4500");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return c;
}

export function dropBrick({ canvas, frame, head, bump, calm, onPhase, onFace, onShout }: Setup): BrickGame {
  const g = canvas.getContext("2d")!;
  const load = (src: string) => {
    const i = new Image();
    i.src = src;
    return i;
  };
  const art = {
    whole: load(`${DIR}intero.webp`),
    halves: [load(`${DIR}meta-1.webp`), load(`${DIR}meta-2.webp`)],
    chips: [1, 2, 3].map((n) => load(`${DIR}scheggia-${n}.webp`)),
    ball: load("/scene/pallone.webp"),
  };
  const rope = ropeArt();
  const puff = puffArt();
  const glow = getComputedStyle(document.documentElement).getPropertyValue("--tinta-piena").trim() || "#7ddf5a";

  // ---- misure
  let W = 0;
  let H = 0;
  let w = 358;
  let s = 0.3;
  let arm = 100;
  let headX = 0;
  let hair = 0;
  let floor = 0;
  let left = 0;
  let knotY = 0;
  const measure = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // senza le trasformazioni della botta
    const post = frame.offsetParent as HTMLElement;
    w = frame.offsetWidth;
    const [fx, fy] = [post.offsetLeft + frame.offsetLeft, post.offsetTop + frame.offsetTop];
    s = (0.34 * w) / ART.w;
    arm = (ART.cy - ART.top) * s;
    left = fx;
    headX = fx + HEAD.x * w;
    hair = fy + HEAD.top * w;
    floor = fy + w * 1.2;
    // abbastanza in alto da vederlo cadere, abbastanza in basso da lasciare corda da tagliare
    knotY = Math.max(H * 0.05 + 26, hair - 0.15 * w - ART.foot * s - arm);
  };

  // ---- stato
  let phase: BrickPhase = "su";
  let clock = 0;
  let freeze = 0;
  let lift = 0;
  let liftV = 0;
  let touched = false;
  let chain: Dot[] = [];
  /** dopo il taglio: quanti punti restano attaccati in alto */
  let above = 0;
  let link = 10;
  let reel = 0;
  const body = { x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, there: true, pressing: false };
  let pieces: Piece[] = [];
  let puffs: { x: number; y: number; vx: number; vy: number; r: number; age: number; life: number }[] = [];
  let fibres: { x: number; y: number; vx: number; vy: number; a: number; age: number; c: string }[] = [];
  let trail: { x: number; y: number; t: number }[] = [];
  let hold: { x: number; y: number } | null = null;
  let press: { x: number; y: number; far: boolean } | null = null;
  let events: { at: number; run: () => void }[] = [];
  let dizzy = 0;
  let clearing = 0;
  const squash = { x: 1, v: 0 };
  const tilt = { x: 0, v: 0 };
  const thump = { x: 0, v: 0 };
  const lump = { x: 0, v: 0, goal: 0 };
  const spring = (q: { x: number; v: number }, goal: number, k: number, c: number, dt: number) => {
    q.v += (-(q.x - goal) * k - q.v * c) * dt;
    q.x += q.v * dt;
  };
  const go = (p: BrickPhase) => {
    phase = p;
    onPhase(p);
  };

  /** corda e mattone nuovi, calati dall'alto */
  const hang = () => {
    lift = calm ? 0 : knotY + arm + 0.4 * w;
    liftV = 0;
    const from = -30;
    link = (knotY - from) / LINKS;
    chain = Array.from({ length: LINKS + 2 }, (_, i) => {
      const y = (i <= LINKS ? from + link * i : knotY + arm) - lift;
      return { x: headX, y, px: headX, py: y };
    });
    above = 0;
    reel = 0;
    body.there = true;
    body.pressing = false;
    pieces = [];
    fibres = [];
    dizzy = 0;
    clearing = 0;
    events = [];
    lump.goal = 0;
    onFace("testa");
    go("su");
  };

  const tick = (d: Dot, ax: number, ay: number, drag = 0.9985) => {
    const [vx, vy] = [(d.x - d.px) * drag, (d.y - d.py) * drag];
    d.px = d.x;
    d.py = d.y;
    d.x += vx + ax * STEP * STEP;
    d.y += vy + ay * STEP * STEP;
  };
  const tie = (a: Dot, b: Dot, len: number, wa: number, wb: number) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const l = Math.hypot(dx, dy) || 1e-6;
    const k = (l - len) / l / (wa + wb || 1);
    a.x += dx * k * wa;
    a.y += dy * k * wa;
    b.x -= dx * k * wb;
    b.y -= dy * k * wb;
  };
  const G = () => 5.3 * w;

  const hanging = () => {
    if (lift || liftV) {
      // si cala con un piccolo rimbalzo
      const q = { x: lift, v: liftV };
      spring(q, 0, 46, 10.5, STEP);
      if (Math.abs(q.x) < 0.3 && Math.abs(q.v) < 3) q.x = q.v = 0;
      // corda e mattone scendono insieme, se no la corda si accartoccia
      for (const d of chain) {
        d.y += lift - q.x;
        d.py += lift - q.x;
      }
      [lift, liftV] = [q.x, q.v];
    }
    const end = chain[LINKS + 1];
    const wind = calm || hold ? 0 : Math.sin(clock * 1.7) * 0.24 * w * Math.min(1, clock / 2);
    chain.forEach((d, i) => i && tick(d, i === LINKS + 1 ? wind : 0, G(), i === LINKS + 1 ? 0.9992 : 0.99));
    if (hold) {
      const reach = knotY + 30 + arm;
      const [dx, dy] = [hold.x - headX, hold.y + 30];
      const l = Math.hypot(dx, dy);
      const f = Math.min(1, reach / l);
      end.x += (headX + dx * f - end.x) * 0.22;
      end.y += (dy * f - 30 - end.y) * 0.22;
    }
    for (let n = 0; n < 26; n++) {
      chain[0].x = headX;
      chain[0].y = -30 - lift;
      for (let i = 0; i < LINKS; i++) tie(chain[i], chain[i + 1], link, i ? 1 : 0, 1);
      tie(chain[LINKS], end, arm, 1, 0.03);
    }
  };

  const sever = (at: number, x: number, y: number) => {
    if (phase !== "su" || lift > 4) return;
    touched = true;
    hold = null;
    above = clamp(at + 1, 1, LINKS);
    const [k, m] = [chain[LINKS], chain[LINKS + 1]];
    const [dx, dy] = [m.x - k.x, m.y - k.y];
    body.x = m.x;
    body.y = m.y;
    body.vx = clamp((m.x - m.px) / STEP, -2 * w, 2 * w);
    body.vy = clamp((m.y - m.py) / STEP, -2 * w, 2 * w);
    body.a = -Math.atan2(dx, dy);
    body.va = clamp((-((m.x - m.px - k.x + k.px) * dy - (m.y - m.py - k.y + k.py) * dx) / STEP) / (arm * arm), -3, 3);
    // la corda tesa scatta indietro
    for (let i = 1; i < above; i++) chain[i].py += (i / above) * 3.2 * (w / 358);
    if (!calm)
      for (let i = 0; i < 12; i++)
        fibres.push({ x, y, vx: mix(-0.5, 0.5) * w, vy: mix(-0.6, 0.2) * w, a: mix(0, 6), age: 0, c: ["#f0741a", "#54acd6", "#68be60", "#fff3e0"][i % 4] });
    go("cade");
  };

  /** la botta: il mattone affonda nei capelli e spinge giù la testa... */
  const smash = () => {
    go("colpito");
    navigator.vibrate?.(45);
    if (calm) return shatter();
    body.pressing = true;
    squash.v = -9.5;
    thump.v = 1.1 * w;
    tilt.v = clamp((body.x - headX) / (HEAD.half * w), -1, 1) * 150;
    onFace("botta");
  };
  /** quanto è scesa la cima della testa */
  const sunk = () => (1 - squash.x) * HEAD.tall * w;
  /** il mattone va in pezzi; up: quanto saltano in alto */
  const burst = (up: number) => {
    body.pressing = body.there = false;
    const [x, y] = [body.x, body.y];
    const half = (i: number): Piece => {
      const img = art.halves[i];
      const side = i ? 1 : -1;
      const wide = 0.2 * w;
      return { img, x: x + side * 0.09 * w, y, vx: side * mix(i ? 0.3 : 0.46, i ? 0.4 : 0.56) * w * up, vy: -mix(0.95, 1.15) * w * up, a: body.a, va: side * mix(5, 6.5) * up, w: wide, h: (wide * img.naturalHeight) / (img.naturalWidth || 1) || wide };
    };
    pieces = [half(0), half(1)];
    for (let i = 0; i < 11; i++) {
      const img = art.chips[i % 3];
      const wide = mix(0.028, 0.075) * w;
      pieces.push({ img, x: x + mix(-0.12, 0.12) * w, y: y + mix(-0.03, 0.05) * w, vx: mix(-0.95, 0.75) * w, vy: -mix(0.5, 1.9) * w * up, a: mix(0, 6), va: mix(-14, 14), w: wide, h: wide });
    }
    if (calm) return;
    for (let i = 0; i < 34; i++) {
      const side = mix(-1, 1);
      puffs.push({ x: x + side * 0.17 * w, y: y + mix(-0.02, 0.1) * w, vx: side * mix(0.3, 1) * w, vy: -mix(0, 0.42) * w, r: mix(0.012, 0.045) * w, age: 0, life: mix(0.35, 0.95) });
    }
    freeze = 0.06;
  };
  /** ...poi, nel punto più basso, si spacca */
  const shatter = () => {
    burst(1);
    if (calm) {
      // tutto già per terra, e la frase
      pieces.forEach((p, i) => {
        p.x = i < 2 ? headX + (i ? 0.3 : -0.42) * w : headX + mix(-0.5, 0.35) * w;
        p.y = floor - p.h / 2;
        p.a = p.vx = p.vy = p.va = 0;
      });
      lump.x = lump.goal = 1;
      onFace("urlo");
      onShout();
      return;
    }
    const t = clock;
    const at = (d: number, run: () => void) => events.push({ at: t + d, run });
    at(0.36, () => (lump.goal = 1));
    at(0.74, () => {
      onShout();
      onFace("sillaba");
    });
    // go-ver-no la-dro!
    (["urlo", "sillaba", "urlo", "sillaba", "urlo"] as Face[]).forEach((f, i) => at(0.83 + i * 0.105 + (i > 2 ? 0.07 : 0), () => onFace(f)));
  };

  const falling = () => {
    // quel che resta della corda: sopra si ritira, sotto segue il mattone o cade
    reel += STEP;
    chain.forEach((d, i) => i <= LINKS && (i || reel > 0.25) && tick(d, 0, G() * (i < above ? 0.8 : 1), 0.996));
    chain[0].x = headX;
    chain[0].y = -30 - Math.max(0, reel - 0.22) * 1.9 * w;
    if (body.pressing) {
      body.y = hair + 0.035 * w + sunk() - ART.foot * s;
      body.a *= 0.97;
      if (squash.v >= 0) shatter();
    } else if (body.there) {
      body.vy += G() * STEP;
      body.x += body.vx * STEP;
      body.y += body.vy * STEP;
      body.a += body.va * STEP;
    }
    const knot = { x: body.x + arm * Math.sin(body.a), y: body.y - arm * Math.cos(body.a) };
    for (let n = 0; n < 8; n++) {
      for (let i = 0; i < above - 1; i++) tie(chain[i], chain[i + 1], link, i ? 1 : 0, 1);
      for (let i = above; i < LINKS; i++) tie(chain[i], chain[i + 1], link, 1, body.there && i === LINKS - 1 ? 0 : 1);
      if (body.there) Object.assign(chain[LINKS], knot);
    }
    for (let i = above; i <= LINKS; i++)
      if (chain[i].y > floor - 3 * s) {
        chain[i].y = floor - 3 * s;
        chain[i].px = chain[i].x - (chain[i].x - chain[i].px) * 0.6;
      }
    if (!body.there || phase !== "cade") return;
    if (body.y + ART.foot * s > hair + 0.035 * w && body.y < hair + 0.1 * w && Math.abs(body.x - headX) < HEAD.half * w) return smash();
    if (body.y + ART.foot * s > floor) {
      // mancato: si spacca per terra, e lui non fa una piega
      body.y = floor - ART.foot * s;
      navigator.vibrate?.(20);
      if (!calm) thump.v = 0.45 * w;
      burst(0.5);
      events.push({ at: clock + (calm ? 0 : 0.6), run: () => go("mancato") });
    }
  };

  const scatter = () => {
    for (const p of pieces) {
      const low = floor - p.h / 2;
      if (p.y < low || p.vy < 0) p.vy += G() * STEP;
      p.x = clamp(p.x + p.vx * STEP, Math.max(4, left - 0.12 * w) + p.w / 2, Math.min(W - 4, left + 1.12 * w) - p.w / 2);
      p.y += p.vy * STEP;
      p.a += p.va * STEP;
      if (p.y >= low) {
        p.y = low;
        p.vy = p.vy > 0.25 * w ? -p.vy * 0.3 : 0;
        p.vx *= p.vy ? 0.6 : 0.93;
        // si adagia dritto
        const flat = Math.round(p.a / (Math.PI * 2)) * Math.PI * 2;
        p.va = (flat - p.a) * 11;
      }
    }
    for (const p of puffs) {
      p.age += STEP;
      p.x += p.vx * STEP;
      p.y += p.vy * STEP;
      p.vx *= 0.975;
      p.vy = p.vy * 0.975 + 0.1 * w * STEP;
    }
    puffs = puffs.filter((p) => p.age < p.life);
    for (const f of fibres) {
      f.age += STEP;
      f.vy += 0.7 * G() * STEP;
      f.vx *= 0.985;
      f.x += f.vx * STEP;
      f.y += f.vy * STEP;
      f.a += 9 * STEP;
    }
    fibres = fibres.filter((f) => f.age < 0.7);
  };

  // ---- disegno
  const drawRope = (from: number, to: number, start: number) => {
    const thick = ART.rope * s;
    const k = rope.height / thick;
    const tile = rope.width / 2;
    let run = start;
    for (let i = from; i < to; i++) {
      const [a, b] = [chain[i], chain[i + 1]];
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      if (l < 0.01) continue;
      g.save();
      g.translate(a.x, a.y);
      g.rotate(Math.atan2(b.y - a.y, b.x - a.x));
      g.drawImage(rope, run % tile, 0, Math.min(tile, (l + 1) * k), rope.height, 0, -thick / 2, l + 1, thick);
      g.restore();
      run += l * k;
    }
  };
  /** il capo tagliato, sfilacciato */
  const fray = (d: Dot, from: Dot) => {
    const a = Math.atan2(d.y - from.y, d.x - from.x);
    const t = ART.rope * s;
    g.lineWidth = Math.max(1, t * 0.16);
    g.lineCap = "round";
    ["#f0741a", "#fff3e0", "#54acd6", "#fff3e0", "#d55d10"].forEach((c, i) => {
      const o = (i - 2) / 2;
      g.strokeStyle = c;
      g.beginPath();
      g.moveTo(d.x - Math.sin(a) * o * t * 0.36, d.y + Math.cos(a) * o * t * 0.36);
      g.lineTo(d.x + Math.cos(a + o * 0.55) * t * (0.9 - Math.abs(o) * 0.25), d.y + Math.sin(a + o * 0.55) * t * (0.9 - Math.abs(o) * 0.25));
      g.stroke();
    });
  };
  const streak = (pts: { x: number; y: number }[], wide: number, alpha: number) => {
    if (pts.length < 2 || alpha <= 0) return;
    for (const [c, m, blur] of [[glow, 1, 10], ["#ffffff", 0.45, 0]] as const) {
      g.save();
      g.globalAlpha = alpha;
      g.fillStyle = c;
      g.shadowColor = glow;
      g.shadowBlur = blur;
      g.beginPath();
      const side = (sign: number) =>
        pts.map((p, i) => {
          const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
          const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const u = i / (pts.length - 1);
          const r = wide * m * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.02)) * sign;
          return [p.x - ((b.y - a.y) / l) * r, p.y + ((b.x - a.x) / l) * r];
        });
      [...side(1), ...side(-1).reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.fill();
      g.restore();
    }
  };
  const sprite = (img: HTMLImageElement, x: number, y: number, a: number, wide: number, tall: number, ox = 0.5, oy = 0.5) => {
    if (!img.complete || !img.naturalWidth) return;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.drawImage(img, -wide * ox, -tall * oy, wide, tall);
    g.restore();
  };
  const shade = (x: number, wide: number, up: number) => {
    const a = clamp(1 - up / (0.5 * w), 0, 1) * 0.42;
    if (!a) return;
    g.save();
    g.globalAlpha *= a;
    g.fillStyle = "#000";
    g.beginPath();
    g.ellipse(x, floor, wide * 0.56, wide * 0.1, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  /** tre palloni al posto delle stelline */
  const orbit = () => {
    if (!dizzy || !art.ball.complete) return;
    const top = hair + 0.035 * w + sunk();
    const balls = [0, 1, 2].map((i) => {
      const a = clock * 4.2 + (i * Math.PI * 2) / 3;
      return { x: headX + Math.cos(a) * 0.255 * w, y: top + Math.sin(a) * 0.05 * w, z: Math.sin(a), a };
    });
    balls.sort((a, b) => a.z - b.z);
    for (const b of balls) {
      const r = 0.036 * w * (1 + b.z * 0.2) * Math.min(1, dizzy);
      const f = ballFrame(b.a * 150);
      g.save();
      g.globalAlpha *= 0.8 + b.z * 0.2;
      g.drawImage(art.ball, f * 136, 0, 136, 136, b.x - r, b.y - r, r * 2, r * 2);
      g.restore();
    }
  };

  const paint = () => {
    g.clearRect(0, 0, W, H);
    g.globalAlpha = clearing ? clamp(1 - clearing / 0.22, 0, 1) : 1;
    if (phase === "su") drawRope(0, LINKS, 0);
    else {
      if (chain[above - 1].y > -20) {
        drawRope(0, above - 1, 0);
        if (above > 1) fray(chain[above - 1], chain[above - 2]);
      }
      if (above < LINKS) {
        drawRope(above, LINKS, 90);
        fray(chain[above], chain[above + 1]);
      }
    }
    if (body.there) {
      const [k, m] = [chain[LINKS], chain[LINKS + 1]];
      const [x, y, a] = phase === "su" ? [m.x, m.y, -Math.atan2(m.x - k.x, m.y - k.y)] : [body.x, body.y, body.a];
      if (phase !== "su") shade(x, ART.w * s, floor - y - ART.foot * s);
      sprite(art.whole, x, y, a, ART.w * s, ART.h * s, ART.cx / ART.w, ART.cy / ART.h);
    }
    for (const p of pieces) shade(p.x, p.w, floor - p.y - p.h / 2);
    for (const p of pieces) sprite(p.img, p.x, p.y, p.a, p.w, p.h);
    orbit();
    for (const p of puffs) {
      const u = p.age / p.life;
      const r = p.r * (1 + u * 3.6);
      g.save();
      g.globalAlpha *= (1 - u) * 0.7;
      g.drawImage(puff, p.x - r, p.y - r, r * 2, r * 2);
      g.restore();
    }
    g.lineWidth = 1.6;
    for (const f of fibres) {
      g.save();
      g.globalAlpha *= 1 - f.age / 0.7;
      g.strokeStyle = f.c;
      g.beginPath();
      g.moveTo(f.x - Math.cos(f.a) * 5, f.y - Math.sin(f.a) * 5);
      g.lineTo(f.x + Math.cos(f.a) * 5, f.y + Math.sin(f.a) * 5);
      g.stroke();
      g.restore();
    }
    g.globalAlpha = 1;
    streak(trail, 5, 0.95);
    // finché nessuno tocca niente, ogni tanto una luce passa sulla corda: è lì che si taglia
    if (phase === "su" && !touched && !calm && !lift) {
      const u = ((clock - 1.9) % 3.4) / 0.5;
      if (clock > 1.9 && u < 1.5) {
        const mid = Math.max(H * 0.05 + 18, knotY * 0.62);
        const at = (v: number) => ({ x: headX + (v - 0.5) * 0.46 * w, y: mid + (0.5 - v) * 0.13 * w });
        const [a, b] = [clamp(u - 0.5, 0, 1), clamp(u, 0, 1)];
        streak(Array.from({ length: 9 }, (_, i) => at(a + ((b - a) * i) / 8)), 3.2, 0.85);
      }
    }
    const q = squash.x;
    head.style.transform = `rotate(${tilt.x.toFixed(2)}deg) scale(${(1 + (1 - q) * 0.5).toFixed(4)}, ${q.toFixed(4)})`;
    bump.style.transform = `scale(${clamp(0.6 + lump.x * 0.4, 0.6, 1.2).toFixed(3)}, ${Math.max(0, lump.x).toFixed(3)})`;
    frame.style.transform = `translateY(${thump.x.toFixed(2)}px)`;
  };

  // ---- il tempo
  let raf = 0;
  let before = 0;
  let owed = 0;
  let ready = false;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    owed += Math.min(0.05, (now - before) / 1000 || 0);
    before = now;
    if (!ready) {
      if (!art.whole.complete) return;
      ready = true;
      owed = 0;
    }
    for (; owed >= STEP; owed -= STEP) {
      if (freeze > 0) {
        freeze -= STEP;
        continue;
      }
      clock += STEP;
      const due = events.filter((e) => e.at <= clock);
      events = events.filter((e) => e.at > clock);
      due.forEach((e) => e.run());
      if (phase === "su") hanging();
      else falling();
      scatter();
      spring(squash, 1, 420, 13, STEP);
      spring(tilt, 0, 260, 11, STEP);
      spring(thump, 0, 700, 20, STEP);
      if (!calm || lump.goal !== lump.x) spring(lump, lump.goal, 190, 12, STEP);
      if (phase === "colpito" && !calm && !body.there) dizzy = Math.min(1, dizzy + STEP * 2.6);
      if (clearing) {
        clearing += STEP;
        if (clearing > 0.24) hang();
      }
    }
    trail = trail.filter((p) => now - p.t < 150);
    paint();
  };

  measure();
  hang();
  raf = requestAnimationFrame(loop);

  /** il punto della corda più vicino a un tocco */
  const near = (x: number, y: number) => {
    let best = { d: Infinity, i: 0 };
    for (let i = 0; i < LINKS; i++) {
      const [a, b] = [chain[i], chain[i + 1]];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      const d = Math.hypot(a.x + dx * t - x, a.y + dy * t - y);
      if (d < best.d) best = { d, i };
    }
    return best;
  };
  return {
    down(x, y) {
      press = { x, y, far: false };
      const m = chain[LINKS + 1];
      if (phase === "su" && Math.abs(x - m.x) < 0.24 * w && y > chain[LINKS].y + arm * 0.45 && y < m.y + 0.16 * w) {
        hold = { x, y };
        touched = true;
      } else trail = [{ x, y, t: performance.now() }];
    },
    move(x, y) {
      if (!press) return;
      if (hold) {
        hold = { x, y };
        return;
      }
      const last = trail.at(-1) ?? { x: press.x, y: press.y };
      if (Math.hypot(x - press.x, y - press.y) > 8) press.far = true;
      trail.push({ x, y, t: performance.now() });
      if (phase !== "su") return;
      for (let i = 0; i < LINKS; i++) {
        const [a, b] = [chain[i], chain[i + 1]];
        const u = crossing(last.x, last.y, x, y, a.x, a.y, b.x, b.y);
        if (u !== null) return sever(i, a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u);
      }
    },
    up() {
      if (press && !press.far && !hold && phase === "su") {
        const n = near(press.x, press.y);
        if (n.d < 24) sever(n.i, press.x, press.y);
      }
      hold = press = null;
    },
    cut() {
      const i = Math.round(LINKS * 0.72);
      sever(i, chain[i].x, chain[i].y);
    },
    again() {
      if (phase === "su" || phase === "cade" || clearing) return;
      if (calm) {
        lump.x = 0;
        return hang();
      }
      clearing = STEP;
      lump.goal = 0;
      onFace("testa");
    },
    resize() {
      measure();
      squash.x = 1;
      lump.x = 0;
      hang();
      lift = 0;
      chain.forEach((d, i) => {
        d.y = d.py = i <= LINKS ? -30 + link * i : knotY + arm;
      });
    },
    destroy() {
      cancelAnimationFrame(raf);
    },
  };
}
