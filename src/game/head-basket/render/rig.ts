/**
 * Il corpo del giocatore fatto con i pezzi disegnati da Gemini (public/head-basket/corpo/), montati
 * sullo scheletro come una marionetta: ogni pezzo va da un'articolazione all'altra e ruota con lei.
 * Sopra, la testa della caricatura. Gli arti dietro sono un po' più scuri, per dare profondità.
 */
import { headSrc, type Character } from "../characters";
import { BODY, TORSO_POINTS, type Hand, type Limb, type Pose, type V } from "./pose";

type PartName = "busto" | "pantaloncini" | "coscia" | "gamba" | "scarpa" | "braccio" | "avambraccio-aperta" | "avambraccio-coppa" | "avambraccio-pugno";
export type Kit = "nera" | "bianca";

/**
 * Punti delle articolazioni dentro ogni disegno (frazioni di larghezza e altezza): `a` in alto
 * (spalla, anca, gomito, ginocchio, collo), `b` in basso. `thick`: quanto allargare il pezzo
 * rispetto alla lunghezza (corpo tozzo da cartone, testa grande).
 */
const PARTS: Record<PartName, { a: V; b: V; thick: number }> = {
  busto: { a: { x: 0.55, y: 0.06 }, b: { x: 0.5, y: 0.96 }, thick: 1.2 },
  pantaloncini: { a: { x: 0.5, y: 0.1 }, b: { x: 0.46, y: 0.78 }, thick: 1.3 },
  coscia: { a: { x: 0.68, y: 0.08 }, b: { x: 0.42, y: 0.93 }, thick: 1.45 },
  gamba: { a: { x: 0.72, y: 0.09 }, b: { x: 0.38, y: 0.9 }, thick: 1.35 },
  scarpa: { a: { x: 0.27, y: 0.14 }, b: { x: 0.27, y: 0.14 }, thick: 1 },
  braccio: { a: { x: 0.62, y: 0.17 }, b: { x: 0.33, y: 0.9 }, thick: 1.1 },
  "avambraccio-aperta": { a: { x: 0.28, y: 0.06 }, b: { x: 0.62, y: 0.9 }, thick: 1 },
  "avambraccio-coppa": { a: { x: 0.28, y: 0.06 }, b: { x: 0.65, y: 0.9 }, thick: 1 },
  "avambraccio-pugno": { a: { x: 0.3, y: 0.06 }, b: { x: 0.6, y: 0.9 }, thick: 1 },
};

type Sprite = { img: CanvasImageSource; w: number; h: number; ready: boolean };
const cache = new Map<string, { light: Sprite; dark: Sprite }>();
const heads = new Map<string, HTMLImageElement>();

function load(kit: Kit, name: PartName) {
  const key = `${kit}/${name}`;
  let s = cache.get(key);
  if (s) return s;
  const img = new Image();
  const light: Sprite = { img, w: 1, h: 1, ready: false };
  const dark: Sprite = { img, w: 1, h: 1, ready: false };
  s = { light, dark };
  cache.set(key, s);
  img.onload = () => {
    light.w = dark.w = img.naturalWidth;
    light.h = dark.h = img.naturalHeight;
    light.ready = true;
    // versione scura (arti dietro), preparata una volta sola
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const g = c.getContext("2d")!;
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = "rgba(10,14,30,.32)";
    g.fillRect(0, 0, c.width, c.height);
    dark.img = c;
    dark.ready = true;
  };
  img.src = `/head-basket/corpo/${kit}/${name}.webp`;
  return s;
}

export function head(id: string) {
  let i = heads.get(id);
  if (!i) {
    i = new Image();
    i.src = headSrc(id);
    heads.set(id, i);
  }
  return i;
}

export function preloadBody() {
  for (const kit of ["nera", "bianca"] as Kit[]) for (const n of Object.keys(PARTS) as PartName[]) load(kit, n);
}

/** un pezzo tra due articolazioni */
function bone(c: CanvasRenderingContext2D, s: Sprite, name: PartName, A: V, B: V, thick = PARTS[name].thick) {
  if (!s.ready) return;
  const P = PARTS[name];
  const sx0 = P.a.x * s.w;
  const sy0 = P.a.y * s.h;
  const sx1 = P.b.x * s.w;
  const sy1 = P.b.y * s.h;
  const ls = Math.hypot(sx1 - sx0, sy1 - sy0);
  const as = Math.atan2(sy1 - sy0, sx1 - sx0);
  const lw = Math.hypot(B.x - A.x, B.y - A.y);
  const aw = Math.atan2(B.y - A.y, B.x - A.x);
  const k = lw / ls;
  c.save();
  c.translate(A.x, A.y);
  c.rotate(aw);
  c.scale(k, k * thick);
  c.rotate(-as);
  c.drawImage(s.img, -sx0, -sy0, s.w, s.h);
  c.restore();
}

function shoe(c: CanvasRenderingContext2D, s: Sprite, at: V, angle: number) {
  if (!s.ready) return;
  const P = PARTS.scarpa;
  const k = 38 / s.w;
  c.save();
  c.translate(at.x, at.y);
  c.rotate(angle);
  c.scale(k, k);
  c.drawImage(s.img, -P.a.x * s.w, -P.a.y * s.h, s.w, s.h);
  c.restore();
}

function arm(c: CanvasRenderingContext2D, kit: Kit, l: Limb, hand: Hand, dark: boolean) {
  const up = load(kit, "braccio");
  const fore = load(kit, `avambraccio-${hand}` as PartName);
  bone(c, dark ? up.dark : up.light, "braccio", l.root, l.mid);
  bone(c, dark ? fore.dark : fore.light, `avambraccio-${hand}` as PartName, l.mid, l.end);
}

function leg(c: CanvasRenderingContext2D, kit: Kit, l: Limb, foot: number, dark: boolean) {
  const th = load(kit, "coscia");
  const sh = load(kit, "gamba");
  const sc = load(kit, "scarpa");
  bone(c, dark ? sh.dark : sh.light, "gamba", l.mid, l.end);
  shoe(c, dark ? sc.dark : sc.light, l.end, foot);
  bone(c, dark ? th.dark : th.light, "coscia", l.root, l.mid);
}

export interface DrawOpts {
  kit: Kit;
  /** grandezza della testa (1 normale; le mosse personali la cambiano) */
  headScale: number;
  font: string;
  /** palla tenuta: si disegna tra il corpo e il braccio davanti */
  drawBall?: () => void;
  /** testa schiacciata (stordito da un colpo) */
  flat?: boolean;
}

/**
 * Disegna il giocatore nelle coordinate locali (piedi nell'origine, rivolto a destra): chi chiama
 * ha già spostato e, se serve, specchiato il disegno.
 */
export function drawBody(c: CanvasRenderingContext2D, char: Character, pose: Pose, o: DrawOpts) {
  const kit = o.kit;
  c.save();
  // squash & stretch: dal basso, i piedi restano a terra
  c.scale(1 - pose.squash * 0.6, 1 + pose.squash);

  // ordine, dal più lontano: braccio avanti (dietro al busto), gambe, busto, testa, braccio vicino
  arm(c, kit, pose.frontArm, pose.frontHand, true);
  leg(c, kit, pose.frontLeg, pose.frontFoot, true);
  leg(c, kit, pose.backLeg, pose.backFoot, false);
  const torso = load(kit, "busto");
  const hc = { x: pose.neck.x - Math.sin(pose.lean) * TORSO_POINTS.hipCenter.y, y: pose.neck.y + Math.cos(pose.lean) * TORSO_POINTS.hipCenter.y };
  bone(c, torso.light, "busto", pose.neck, hc);
  // numero sul petto
  if (char.num) {
    const cx = pose.hip.x + (pose.neck.x - pose.hip.x) * 0.5 + 5;
    const cy = pose.hip.y + (pose.neck.y - pose.hip.y) * 0.5;
    c.save();
    c.translate(cx, cy);
    c.rotate(pose.lean);
    c.font = `19px ${o.font}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineWidth = 3;
    c.strokeStyle = kit === "nera" ? "#0b0b0b" : "#1c3d5a";
    c.strokeText(char.num, 0, 0);
    c.fillStyle = kit === "nera" ? "#f5a00f" : "#2a8fd8";
    c.fillText(char.num, 0, 0);
    c.restore();
  }
  // braccio vicino alzato (tiro, stoppata, esultanza): passa dietro la testa, non sulla faccia
  const nearUp = pose.backArm.end.y < pose.neck.y - 10;
  if (nearUp) arm(c, kit, pose.backArm, pose.backHand, false);
  // testa (la caricatura)
  const img = head(char.id);
  if (img.complete && img.naturalWidth) {
    const hh = BODY.head * o.headScale;
    let w = (img.naturalWidth * hh) / img.naturalHeight;
    const scale = w > hh * 1.25 ? (hh * 1.25) / w : 1;
    w *= scale;
    c.save();
    c.translate(pose.neck.x, pose.neck.y + 8);
    c.rotate(pose.headTilt);
    if (o.flat) c.scale(1.3, 0.55);
    // le caricature di profilo guardano a sinistra: qui il giocatore guarda a destra
    if (char.profile) c.scale(-1, 1);
    c.drawImage(img, -w / 2, -hh * scale, w, hh * scale);
    c.restore();
  }
  o.drawBall?.();
  if (!nearUp) arm(c, kit, pose.backArm, pose.backHand, false);
  c.restore();
}
