/**
 * Il palazzetto degli Sgreeners, disegnato da zero: tribune con il pubblico che si muove, fari,
 * cartelloni luminosi, parquet lucido in prospettiva con l'area verde e il logo al centro,
 * canestri visti di tre quarti. Le parti ferme si preparano una volta su una tela a parte.
 */
import { BALL_R, FLOOR, H, MID, RIM_Y, W } from "../config";
import type { Hoop } from "../sim/court";

/** profondità del parquet: v = 0 sul fondo (contro i cartelloni), 1 in basso sullo schermo */
export const FAR_Y = 400;
export const NEAR_Y = H + 40;
/** profondità dei giocatori (la linea dei piedi) */
export const PLAYER_V = (FLOOR - FAR_Y) / (NEAR_Y - FAR_Y);

/** dal campo (u lungo il campo, v in profondità) allo schermo, in prospettiva */
export function proj(u: number, v: number) {
  const k = 0.84 + 0.36 * v;
  return { x: MID + (u - MID) * k, y: FAR_Y + (NEAR_Y - FAR_Y) * v };
}
/** posizione u sul campo di un punto x alla profondità dei giocatori */
export const uAt = (x: number) => MID + (x - MID) / (0.84 + 0.36 * PLAYER_V);

const GREEN = "#2fbf4a";
const ORANGE = "#f5a00f";

/** parte ferma: soffitto, tribune vuote, parquet, linee e logo */
export function drawStatic(c: CanvasRenderingContext2D, font: string, logo: HTMLImageElement | null, hoops: Hoop[]) {
  // soffitto e fondo del palazzetto
  const sky = c.createLinearGradient(0, 0, 0, FAR_Y);
  sky.addColorStop(0, "#050b14");
  sky.addColorStop(0.55, "#0b1a24");
  sky.addColorStop(1, "#10261d");
  c.fillStyle = sky;
  c.fillRect(0, 0, W, FAR_Y);
  // gradinate (il pubblico si disegna a parte, animato)
  for (let r = 0; r < 7; r++) {
    const y = 96 + r * 40;
    c.fillStyle = r % 2 ? "#0d1d18" : "#10231c";
    c.fillRect(0, y, W, 40);
    c.fillStyle = "rgba(255,255,255,.03)";
    c.fillRect(0, y, W, 2);
  }
  // scalinate
  for (const x of [400, 800, 1200]) {
    c.fillStyle = "#081410";
    c.fillRect(x - 18, 96, 36, 280);
  }

  // parquet in prospettiva
  const top = proj(-300, 0);
  const wood = c.createLinearGradient(0, FAR_Y, 0, H);
  wood.addColorStop(0, "#a8682f");
  wood.addColorStop(0.35, "#c9853f");
  wood.addColorStop(1, "#e0a458");
  c.fillStyle = wood;
  c.fillRect(0, top.y, W, H - top.y);
  // tavole: righe che si allargano verso chi guarda
  for (let v = 0, i = 0; v < 1.05; v += 0.022 + v * 0.03, i++) {
    const y = proj(0, v).y;
    c.fillStyle = i % 2 ? "rgba(70,35,10,.10)" : "rgba(255,230,190,.06)";
    c.fillRect(0, y, W, 1.5 + v * 2);
  }
  for (let i = 0; i < 140; i++) {
    const v = ((i * 37) % 100) / 100;
    const p = proj(((i * 211) % 2200) - 300, v);
    c.fillStyle = "rgba(70,35,10,.13)";
    c.fillRect(p.x, p.y, 18 + v * 30, 1.5);
  }
  // riflessi dei fari sul parquet lucido
  for (const x of [200, 520, 800, 1080, 1400]) {
    const p = proj(x, 0.32);
    const g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, 170);
    g.addColorStop(0, "rgba(255,248,225,.22)");
    g.addColorStop(1, "rgba(255,248,225,0)");
    c.save();
    c.translate(p.x, p.y);
    c.scale(1, 0.35);
    c.translate(-p.x, -p.y);
    c.fillStyle = g;
    c.fillRect(p.x - 170, p.y - 170, 340, 340);
    c.restore();
  }

  // linee del campo
  const line = (pts: { x: number; y: number }[], w = 4, col = "rgba(255,255,255,.88)", close = false) => {
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    if (close) c.closePath();
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  };
  // campo poco profondo: i giocatori stanno a metà tra il fondo e la linea vicina
  const vFar = 0.05;
  const vNear = 0.46;
  const uL = uAt(hoops[0].boardX) - 40;
  const uR = uAt(hoops[1].boardX) + 40;
  // area pitturata verde sotto ogni canestro
  for (const h of hoops) {
    const ub = h.side === 0 ? uL : uR;
    const uf = ub + h.dir * 360;
    const quad = [proj(ub, 0.1), proj(uf, 0.1), proj(uf, 0.4), proj(ub, 0.4)];
    c.beginPath();
    quad.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.closePath();
    c.fillStyle = "rgba(30,120,54,.72)";
    c.fill();
    line(quad, 4, undefined, true);
    // lunetta del tiro libero
    const ctr = proj(uf, 0.25);
    c.save();
    c.translate(ctr.x, ctr.y);
    c.scale(1, 0.32);
    c.beginPath();
    c.arc(0, 0, 105, h.dir > 0 ? -Math.PI / 2 : Math.PI / 2, h.dir > 0 ? Math.PI / 2 : (Math.PI * 3) / 2);
    c.restore();
    c.strokeStyle = "rgba(255,255,255,.88)";
    c.lineWidth = 4;
    c.stroke();
  }
  // perimetro e metà campo (oltre la metà campo, dalla propria parte, si tira da 3)
  line([proj(uL, vFar), proj(uR, vFar), proj(uR, vNear), proj(uL, vNear)], 5, undefined, true);
  line([proj(MID, vFar), proj(MID, vNear)], 5);
  // cerchio di centrocampo con il logo
  const cc = proj(MID, 0.25);
  c.save();
  c.translate(cc.x, cc.y);
  c.scale(1, 0.32);
  c.beginPath();
  c.arc(0, 0, 150, 0, Math.PI * 2);
  c.fillStyle = "rgba(20,60,32,.55)";
  c.fill();
  c.strokeStyle = "rgba(255,255,255,.88)";
  c.lineWidth = 6;
  c.stroke();
  if (logo && logo.complete && logo.naturalWidth) {
    const w = 210;
    const h = (logo.naturalHeight * w) / logo.naturalWidth;
    c.globalAlpha = 0.9;
    c.drawImage(logo, -w / 2, -h / 2, w, h);
    c.globalAlpha = 1;
  }
  c.restore();
  // scritte "DA 3" dietro la metà campo
  c.font = `30px ${font}`;
  c.textAlign = "center";
  c.fillStyle = "rgba(255,255,255,.35)";
  const l3 = proj(MID - 150, 0.42);
  const r3 = proj(MID + 150, 0.42);
  c.fillText("◀ DA 3", l3.x, l3.y);
  c.fillText("DA 3 ▶", r3.x, r3.y);
  // fascia vicina, fuori dal campo (qui stanno i tasti): legno più scuro e la scritta della squadra
  const ap = proj(0, vNear).y + 4;
  const band = c.createLinearGradient(0, ap, 0, H);
  band.addColorStop(0, "rgba(40,18,4,.25)");
  band.addColorStop(1, "rgba(10,6,2,.6)");
  c.fillStyle = band;
  c.fillRect(0, ap, W, H - ap);
  c.save();
  c.font = `46px ${font}`;
  c.textAlign = "center";
  c.fillStyle = "rgba(255,240,210,.16)";
  c.translate(MID, ap + 70);
  c.scale(1, 0.7);
  c.fillText("B O L O   S G R E E N E R S   A R E N A", 0, 0);
  c.restore();
  // ombra del fondo campo
  const sh = c.createLinearGradient(0, FAR_Y, 0, FAR_Y + 40);
  sh.addColorStop(0, "rgba(0,0,0,.45)");
  sh.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = sh;
  c.fillRect(0, FAR_Y, W, 40);
}

/**
 * Pubblico, velo scuro e fari: si prepara una volta in alcune "pose" (tranquillo ed esultante) su
 * tele piccole, poi a ogni fotogramma se ne copia una. Ridisegnare centinaia di tifosi e fari a
 * ogni fotogramma sui telefoni costava troppo.
 */
export function drawCrowdFrame(c: CanvasRenderingContext2D, t: number, excite: number) {
  const shirts = ["#174a2a", "#1f5f36", "#9a5a1c", "#5f6a66", "#123b22", "#7d4a18", "#2a2f38", "#236b39"];
  const skins = ["#b98d6e", "#a2765a", "#7d5236", "#c49c7c"];
  for (let r = 0; r < 7; r++) {
    const y = 128 + r * 40;
    const step = 30;
    for (let x = 6 + (r % 2) * 15, i = 0; x < W; x += step, i++) {
      if ((x > 382 && x < 418) || (x > 782 && x < 818) || (x > 1182 && x < 1218)) continue;
      const seed = (i * 7 + r * 13) % 97;
      // saltano quando c'è un canestro, altrimenti ondeggiano piano
      const jump = Math.max(0, Math.sin(t * 9 + seed)) * 7 * excite;
      const bob = Math.sin(t * 2 + seed) * 1.4 + jump;
      const sz = 0.75 + r * 0.05;
      c.fillStyle = shirts[seed % shirts.length];
      c.fillRect(x - 10 * sz, y - bob, 20 * sz, 24);
      c.fillStyle = skins[seed % skins.length];
      c.beginPath();
      c.arc(x, y - 9 * sz - bob, 8 * sz, 0, Math.PI * 2);
      c.fill();
      // braccia alzate
      if (excite > 0.2 && seed % 3 === 0) {
        c.strokeStyle = skins[seed % skins.length];
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(x - 8, y - bob);
        c.lineTo(x - 12, y - 24 - bob);
        c.moveTo(x + 8, y - bob);
        c.lineTo(x + 12, y - 24 - bob);
        c.stroke();
      }
      // flash dei telefoni
      if ((seed * 31 + Math.floor(t * 3)) % 173 === 0) {
        c.fillStyle = "rgba(255,255,255,.9)";
        c.fillRect(x - 2, y - 30 - bob, 4, 4);
      }
    }
  }
  // velo scuro sulle tribune: il pubblico resta sullo sfondo
  const veil = c.createLinearGradient(0, 80, 0, FAR_Y - 34);
  veil.addColorStop(0, "rgba(4,10,8,.55)");
  veil.addColorStop(1, "rgba(4,10,8,.25)");
  c.fillStyle = veil;
  c.fillRect(0, 80, W, FAR_Y - 34 - 80);
  // fari dal soffitto
  for (let i = 0; i < 6; i++) {
    const x = 140 + i * 264;
    const g = c.createRadialGradient(x, 0, 0, x, 0, 380);
    g.addColorStop(0, "rgba(255,250,225,.20)");
    g.addColorStop(1, "rgba(255,250,225,0)");
    c.fillStyle = g;
    c.fillRect(x - 380, 0, 760, 380);
    c.fillStyle = "rgba(255,252,235,.95)";
    c.beginPath();
    c.ellipse(x, 10, 30, 7, 0, 0, Math.PI * 2);
    c.fill();
  }
}

/** cartelloni luminosi a scorrimento (ogni fotogramma: sono una striscia sottile) */
export function drawLed(c: CanvasRenderingContext2D, t: number, font: string, excite: number) {
  const y0 = FAR_Y - 34;
  c.fillStyle = "#030805";
  c.fillRect(0, y0, W, 34);
  const g = c.createLinearGradient(0, y0, 0, FAR_Y);
  g.addColorStop(0, "rgba(47,191,74,.25)");
  g.addColorStop(1, "rgba(47,191,74,0)");
  c.fillStyle = g;
  c.fillRect(0, y0, W, 34);
  c.fillStyle = GREEN;
  c.fillRect(0, y0, W, 2);
  c.save();
  c.beginPath();
  c.rect(0, y0, W, 34);
  c.clip();
  c.font = `26px ${font}`;
  c.textAlign = "left";
  c.textBaseline = "middle";
  const text = "BOLO SGREENERS  ●  HEAD BASKET  ●  ";
  const tw = c.measureText(text).width;
  const off = -((t * 90) % tw);
  for (let x = off; x < W; x += tw) {
    c.fillStyle = excite > 0.2 && Math.floor(t * 8) % 2 ? ORANGE : "rgba(124,240,106,.9)";
    c.fillText(text, x, y0 + 18);
  }
  c.restore();
}

/** sostegno e tabellone (dietro ai giocatori) */
export function drawBackboard(c: CanvasRenderingContext2D, h: Hoop) {
  const d = h.dir;
  const baseX = h.boardX - d * 150;
  // base imbottita e palo
  c.fillStyle = "#0e3b22";
  c.beginPath();
  c.roundRect(baseX - 40, FAR_Y - 70, 80, 90, 10);
  c.fill();
  c.fillStyle = GREEN;
  c.fillRect(baseX - 40, FAR_Y - 70, 80, 8);
  c.fillStyle = "#26302b";
  c.fillRect(baseX - 9, h.boardTop - 30, 18, FAR_Y - 70 - h.boardTop + 30);
  // braccio fino al tabellone
  c.strokeStyle = "#26302b";
  c.lineWidth = 12;
  c.beginPath();
  c.moveTo(baseX, h.boardTop - 10);
  c.lineTo(h.boardX - d * 18, h.boardTop + 20);
  c.moveTo(baseX, h.boardTop + 40);
  c.lineTo(h.boardX - d * 18, h.boardTop + 30);
  c.stroke();
  // tabellone di vetro, visto di tre quarti
  const t0 = h.boardTop - 18;
  const b0 = h.boardBottom + 4;
  const quad = [
    { x: h.boardX + d * 4, y: t0 },
    { x: h.boardX + d * 4, y: b0 },
    { x: h.boardX - d * 26, y: b0 - 30 },
    { x: h.boardX - d * 26, y: t0 - 30 },
  ];
  c.beginPath();
  quad.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
  c.closePath();
  c.fillStyle = "rgba(190,225,255,.5)";
  c.fill();
  c.strokeStyle = "#1b2420";
  c.lineWidth = 10;
  c.stroke();
  c.strokeStyle = "#f2f6f8";
  c.lineWidth = 6;
  c.stroke();
  // quadrato sopra il ferro
  c.strokeStyle = ORANGE;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(h.boardX + d * 2, RIM_Y - 34);
  c.lineTo(h.boardX - d * 14, RIM_Y - 52);
  c.lineTo(h.boardX - d * 14, RIM_Y - 12);
  c.lineTo(h.boardX + d * 2, RIM_Y + 4);
  c.stroke();
}

/** ferro come un anello in prospettiva: metà dietro (prima della palla) o davanti (dopo) */
export function drawRim(c: CanvasRenderingContext2D, h: Hoop, front: boolean, gold = false) {
  const rx = Math.abs(h.front - h.back) / 2 + 2;
  c.lineCap = "round";
  c.strokeStyle = "#5a1c06";
  c.lineWidth = 9;
  c.beginPath();
  c.ellipse(h.center, RIM_Y, rx, 10, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
  c.stroke();
  c.strokeStyle = gold ? "#ffd700" : "#ff6a1a";
  c.lineWidth = 5.5;
  c.stroke();
  if (!front) {
    // attacco al tabellone
    c.strokeStyle = "#7a2a0a";
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(h.boardX, RIM_Y - 2);
    c.lineTo(h.back, RIM_Y);
    c.stroke();
  }
}

export const RIM_RX = (h: Hoop) => Math.abs(h.front - h.back) / 2 + 2;
export { BALL_R };
