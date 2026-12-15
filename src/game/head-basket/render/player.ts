/**
 * Disegno di un giocatore: corpo con la divisa Sgreeners (canotta nera con numero arancione e bordi
 * verde neon, pantaloncini con le bande, scarpe verde neon) e sopra la testa della caricatura.
 * Contorni neri spessi e colori pieni, come le caricature.
 */
import { BALL_R, FLOOR } from "../config";
import type { Pose, V } from "../pose";
import type { CharDef } from "../roster";
import type { PlayerView } from "../view";

const INK = "#0b0d0b";
const NEON = "#7cf06a";
const ORANGE = "#f5a00f";
const SHOE = "#8df02f";

/** schiarisce o scurisce un colore #rrggbb */
export function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 1 ? v * k : v + (255 - v) * (k - 1))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

const lerp = (a: V, b: V, k: number): V => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

/** segmento "a salsicciotto" con il contorno nero */
function bone(c: CanvasRenderingContext2D, a: V, b: V, w: number, color: string) {
  c.lineCap = "round";
  c.strokeStyle = INK;
  c.lineWidth = w + 5;
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.lineTo(b.x, b.y);
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.lineTo(b.x, b.y);
  c.stroke();
}

function shoe(c: CanvasRenderingContext2D, at: V, dir: number, angle: number, dark: boolean) {
  c.save();
  c.translate(at.x, at.y);
  c.scale(dir, 1);
  c.rotate(angle * dir);
  c.fillStyle = dark ? shade(SHOE, 0.78) : SHOE;
  c.strokeStyle = INK;
  c.lineWidth = 3;
  c.beginPath();
  c.roundRect(-11, -11, 31, 15, [7, 10, 4, 4]);
  c.fill();
  c.stroke();
  c.fillStyle = "#f4f6f2";
  c.fillRect(-10, 0, 29, 3.5);
  c.fillStyle = INK;
  c.fillRect(2, -8, 2, 5);
  c.fillRect(7, -8, 2, 5);
  c.restore();
}

function leg(c: CanvasRenderingContext2D, l: Pose["frontLeg"], skin: string, dark: boolean) {
  const col = dark ? shade(skin, 0.8) : skin;
  bone(c, l.root, l.mid, 18, col);
  bone(c, l.mid, l.end, 15, col);
  // calzino
  const sock = lerp(l.mid, l.end, 0.62);
  c.strokeStyle = dark ? "#c9ccc6" : "#f4f6f2";
  c.lineWidth = 15;
  c.beginPath();
  c.moveTo(sock.x, sock.y);
  c.lineTo(l.end.x, l.end.y);
  c.stroke();
}

function arm(c: CanvasRenderingContext2D, a: Pose["frontArm"], skin: string, dark: boolean) {
  const col = dark ? shade(skin, 0.8) : skin;
  bone(c, a.root, a.mid, 14, col);
  bone(c, a.mid, a.end, 13, col);
  c.fillStyle = col;
  c.strokeStyle = INK;
  c.lineWidth = 3;
  c.beginPath();
  c.arc(a.end.x, a.end.y, 9, 0, Math.PI * 2);
  c.fill();
  c.stroke();
}

function shorts(c: CanvasRenderingContext2D, pose: Pose, color: string, dir: number) {
  const thigh = (l: Pose["frontLeg"]) => lerp(l.root, l.mid, 0.62);
  const parts: [V, V][] = [
    [pose.backLeg.root, thigh(pose.backLeg)],
    [pose.frontLeg.root, thigh(pose.frontLeg)],
  ];
  for (const [i, [a, b]] of parts.entries()) {
    bone(c, a, b, 27, i === 0 ? shade(color, 0.85) : color);
    // bande arancio e verde sul lato
    c.lineCap = "butt";
    c.strokeStyle = ORANGE;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(a.x - dir * 3, a.y);
    c.lineTo(b.x - dir * 3, b.y);
    c.stroke();
    c.strokeStyle = NEON;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(a.x - dir * 7, a.y);
    c.lineTo(b.x - dir * 7, b.y);
    c.stroke();
  }
  // vita
  c.fillStyle = color;
  c.strokeStyle = INK;
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(pose.hip.x, pose.hip.y + 2, 21, 11, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
}

function jersey(c: CanvasRenderingContext2D, pose: Pose, num: string, font: string, trim: string) {
  const { hip, neck } = pose;
  const ang = Math.atan2(neck.y - hip.y, neck.x - hip.x) + Math.PI / 2;
  c.save();
  c.translate((hip.x + neck.x) / 2, (hip.y + neck.y) / 2);
  c.rotate(ang);
  const h = Math.hypot(neck.x - hip.x, neck.y - hip.y);
  // canotta: un po' più larga sul petto, con lo scollo e i giri manica
  c.beginPath();
  c.moveTo(-17, -h / 2 - 2);
  c.quadraticCurveTo(0, -h / 2 + 10, 17, -h / 2 - 2);
  c.lineTo(23, -h / 2 + 15);
  c.quadraticCurveTo(18, 0, 21, h / 2 + 7);
  c.lineTo(-21, h / 2 + 7);
  c.quadraticCurveTo(-18, 0, -23, -h / 2 + 15);
  c.closePath();
  c.fillStyle = "#121614";
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 4;
  c.stroke();
  c.strokeStyle = trim;
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-17, -h / 2);
  c.quadraticCurveTo(0, -h / 2 + 11, 17, -h / 2);
  c.moveTo(23, -h / 2 + 16);
  c.quadraticCurveTo(17, -h / 2 + 24, 20, -h / 2 + 34);
  c.moveTo(-23, -h / 2 + 16);
  c.quadraticCurveTo(-17, -h / 2 + 24, -20, -h / 2 + 34);
  c.stroke();
  // numero
  if (num) {
    c.font = `28px ${font}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.strokeText(num, 1, 5);
    c.fillStyle = ORANGE;
    c.fillText(num, 1, 5);
  }
  c.restore();
}

function head(c: CanvasRenderingContext2D, img: HTMLImageElement | undefined, pose: Pose, pv: PlayerView, def: CharDef) {
  const r = pv.headR;
  // collo
  bone(c, pose.neck, { x: pose.neck.x + Math.sin(pose.headAngle) * 10, y: pose.neck.y - 10 }, 12, def.skin);
  c.save();
  c.translate(pose.neck.x, pose.neck.y + 6);
  c.rotate(pose.headAngle);
  if (pv.fx.flat) c.scale(1.3, 0.5);
  if (def.profile && pv.dir > 0) c.scale(-1, 1);
  if (img && img.complete && img.naturalWidth) {
    const hgt = r * 2.3;
    let w = (img.naturalWidth * hgt) / img.naturalHeight;
    const maxW = r * 2.6;
    const k = w > maxW ? maxW / w : 1;
    w *= k;
    c.drawImage(img, -w / 2, -hgt * k, w, hgt * k);
  } else {
    c.fillStyle = def.color;
    c.strokeStyle = INK;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(0, -r, r, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
  c.restore();
}

export interface DrawPlayerOpts {
  font: string;
  img?: HTMLImageElement;
  /** disegna il pallone tenuto (tra corpo e braccio davanti) */
  drawBall?: (front: boolean) => void;
  time: number;
}

/** ombra a terra, sotto tutto */
export function drawShadow(c: CanvasRenderingContext2D, pv: PlayerView) {
  const up = FLOOR - pv.y;
  const k = Math.max(0.3, 1 - up / 420);
  c.fillStyle = `rgba(0,0,0,${0.35 * k})`;
  c.beginPath();
  c.ellipse(pv.x, FLOOR + 4, 34 * k, 8 * k, 0, 0, Math.PI * 2);
  c.fill();
}

export function drawPlayer(c: CanvasRenderingContext2D, pv: PlayerView, def: CharDef, pose: Pose, o: DrawPlayerOpts) {
  const skin = def.skin;
  const trim = def.evil ? "#ff3b3b" : NEON;
  const shortsColor = def.shorts === "blue" ? "#4fb6e8" : "#151917";

  // alone quando corre forte o ha una mossa pronta
  if (pv.fx.rush || pv.fx.speed || pv.fx.bike || pv.armed || pv.fx.big) {
    c.save();
    c.globalAlpha = 0.28 + 0.16 * Math.sin(o.time * 14);
    const g = c.createRadialGradient(pose.hip.x, pose.hip.y - 30, 10, pose.hip.x, pose.hip.y - 30, 120);
    g.addColorStop(0, def.color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(pose.hip.x - 120, pose.hip.y - 150, 240, 240);
    c.restore();
  }

  // bici di Giamma e tavola di Simo: sotto i piedi
  if (pv.fx.bike) drawBike(c, pv);
  if (pv.fx.board) {
    c.fillStyle = "#36c5ff";
    c.strokeStyle = "#ffffff";
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(pv.x, pv.y + 3, 70, 10, -0.05 * pv.dir, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }

  const ballBehind = pv.ballHand === -1 && pv.cross <= 0;
  if (ballBehind) o.drawBall?.(false);
  arm(c, pose.backArm, skin, true);
  leg(c, pose.backLeg, skin, true);
  shoe(c, pose.backLeg.end, pv.dir, pose.backFootAngle, true);
  shorts(c, pose, shortsColor, pv.dir);
  jersey(c, pose, def.num, o.font, trim);
  leg(c, pose.frontLeg, skin, false);
  shoe(c, pose.frontLeg.end, pv.dir, pose.frontFootAngle, false);
  // ri-disegno la parte alta della coscia davanti, coperta dai pantaloncini
  bone(c, pose.frontLeg.root, lerp(pose.frontLeg.root, pose.frontLeg.mid, 0.62), 27, shortsColor);
  head(c, o.img, pose, pv, def);
  if (!ballBehind) o.drawBall?.(true);
  arm(c, pose.frontArm, skin, false);
}

function drawBike(c: CanvasRenderingContext2D, pv: PlayerView) {
  const y = pv.y - 22;
  const spin = pv.x / 24;
  c.strokeStyle = "#e9efe9";
  c.lineWidth = 4;
  for (const wx of [-44, 44]) {
    c.beginPath();
    c.arc(pv.x + wx, y, 23, 0, Math.PI * 2);
    for (let i = 0; i < 3; i++) {
      const q = spin + i * 2.1;
      c.moveTo(pv.x + wx, y);
      c.lineTo(pv.x + wx + Math.cos(q) * 22, y + Math.sin(q) * 22);
    }
    c.stroke();
  }
  c.strokeStyle = SHOE;
  c.lineWidth = 5;
  const d = pv.dir;
  c.beginPath();
  c.moveTo(pv.x - 44, y);
  c.lineTo(pv.x - 4, y);
  c.lineTo(pv.x + 24 * d, y - 34);
  c.lineTo(pv.x - 20 * d, y - 34);
  c.lineTo(pv.x - 4, y);
  c.moveTo(pv.x + 24 * d, y - 34);
  c.lineTo(pv.x + 44 * d, y);
  c.stroke();
}

/** pallone da basket con gli spicchi; il masso di Caro è una pietra */
export function drawBall(c: CanvasRenderingContext2D, x: number, y: number, a: number, rock: boolean) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  if (rock) {
    c.fillStyle = "#7d766f";
    c.strokeStyle = "#2b2825";
    c.lineWidth = 4;
    c.beginPath();
    for (let i = 0; i < 9; i++) {
      const q = (i / 9) * Math.PI * 2;
      const R = 34 * (i % 2 ? 0.88 : 1.08);
      c.lineTo(Math.cos(q) * R, Math.sin(q) * R);
    }
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
    return;
  }
  const R = BALL_R;
  const g = c.createRadialGradient(-R * 0.35, -R * 0.35, 2, 0, 0, R);
  g.addColorStop(0, "#ffa24a");
  g.addColorStop(0.6, "#e8741d");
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
