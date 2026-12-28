/**
 * Il volo di una foto dal suo posto nella pagina allo schermo intero, e il dito che la trascina: geometria e molle, senza
 * React. Tutto dipende da un solo numero (0 = al suo posto, 1 = aperta), così si può fermare e invertire a metà.
 */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** da dove parte: dove cadrebbe la foto intera, e la finestra da cui la si vede (la figurina taglia i bordi) */
export interface Origin {
  photo: Box;
  window: Box;
  /** angoli tondi della finestra, in pixel; metà del lato = un cerchio */
  round: number;
  /** le lame di vetro pendono: di quanto il lato alto sta più a destra di quello basso */
  lean: number;
}

const box = (r: DOMRect): Box => ({ x: r.left, y: r.top, w: r.width, h: r.height });
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Il riquadro più grande con queste proporzioni (larghezza / altezza) dentro uno spazio, centrato. */
export function contain(ratio: number, into: Box): Box {
  const w = Math.min(into.w, into.h * ratio);
  const h = w / ratio;
  return { x: into.x + (into.w - w) / 2, y: into.y + (into.h - h) / 2, w, h };
}

/** Come object-fit: cover: dove cade tutta la foto quando riempie un riquadro. ox, oy: object-position, 0…1. */
export function cover(ratio: number, into: Box, ox = 0.5, oy = 0.5): Box {
  const w = Math.max(into.w, into.h * ratio);
  const h = w / ratio;
  return { x: into.x + (into.w - w) * ox, y: into.y + (into.h - h) * oy, w, h };
}

/** Oltre l'ultima foto il dito tira un elastico: segue sempre meno, e non supera mai lo spazio dato. */
export const rubber = (d: number, room: number) => (Math.sign(d) * room * 0.55 * Math.abs(d)) / (room + 0.55 * Math.abs(d));

/** Dopo aver lasciato: si cambia foto se si è andati abbastanza in là, o se il gesto era svelto. v in pixel al millisecondo. */
export function flick(d: number, v: number, room: number): -1 | 0 | 1 {
  if (Math.abs(v) > 0.35 && Math.sign(v) === Math.sign(d) && Math.abs(d) > 12) return Math.sign(d) as -1 | 1;
  return Math.abs(d) > room * 0.4 && Math.sign(v) * Math.sign(d) >= 0 ? (Math.sign(d) as -1 | 1) : 0;
}

/** Una molla che si può riprendere al volo: tiene la velocità quando cambia meta. */
export class Spring {
  v = 0;
  to: number;
  constructor(
    public x: number,
    /** secondi, e quanto rimbalza (0 = niente) */
    private readonly time: number,
    private readonly bounce = 0,
  ) {
    this.to = x;
  }
  /** true finché si muove; near: quanto vicino basta */
  step(dt: number, near: number) {
    const k = (2 * Math.PI) / this.time;
    const c = 2 * k * (1 - this.bounce);
    for (let left = dt; left > 1e-6; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240);
      this.v += (-k * k * (this.x - this.to) - c * this.v) * h;
      this.x += this.v * h;
    }
    if (Math.abs(this.x - this.to) > near || Math.abs(this.v) > near * 12) return true;
    this.set(this.to);
    return false;
  }
  set(x: number) {
    this.x = this.to = x;
    this.v = 0;
  }
}

/** Come disegnare la foto aperta (riquadro `open`) a metà del volo: posizione, scala e ritaglio. dy, shrink: il dito che la tira giù. */
export function fly(open: Box, from: Origin | null, t: number, dy = 0, shrink = 1): { transform: string; clip: string; opacity: number } {
  if (!from) {
    // da dove viene non si vede più: si avvicina appena, sfumando
    return { transform: `translate3d(0, ${dy.toFixed(2)}px, 0) scale(${(mix(0.94, 1, t) * shrink).toFixed(4)})`, clip: "none", opacity: clamp(t, 0, 1) };
  }
  const k = from.photo.w / open.w;
  const s = mix(k, shrink, t);
  const x = mix(from.photo.x + from.photo.w / 2 - (open.x + open.w / 2), 0, t);
  const y = mix(from.photo.y + from.photo.h / 2 - (open.y + open.h / 2), dy, t);
  // il ritaglio è nelle misure della foto aperta, prima della scala
  const u = 1 - clamp(t, 0, 1);
  const [p, w] = [from.photo, from.window];
  const [top, right, bottom, left] = [w.y - p.y, p.x + p.w - w.x - w.w, p.y + p.h - w.y - w.h, w.x - p.x].map((v) => Math.max(0, v / k) * u);
  const lean = (from.lean / k) * u;
  const px = (v: number) => `${v.toFixed(1)}px`;
  const clip = lean
    ? `polygon(${px(left + lean)} ${px(top)}, ${px(open.w - right)} ${px(top)}, ${px(open.w - right - lean)} ${px(open.h - bottom)}, ${px(left)} ${px(open.h - bottom)})`
    : `inset(${px(top)} ${px(right)} ${px(bottom)} ${px(left)} round ${px(mix(16, from.round / k, u))})`;
  return { transform: `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${s.toFixed(4)})`, clip, opacity: 1 };
}

/** proporzioni di una foto o di un video già nella pagina; 4:5 è quella delle figurine */
export function ratioOf(el: Element | null | undefined): number | null {
  if (el instanceof HTMLImageElement && el.naturalWidth) return el.naturalWidth / el.naturalHeight;
  if (el instanceof HTMLVideoElement && el.videoWidth) return el.videoWidth / el.videoHeight;
  return null;
}

/** La foto che un pulsante apre: dentro di lui, o nella lama di vetro su cui è appoggiato. */
export const pictureOf = (button: Element): HTMLElement | null =>
  button.querySelector<HTMLElement>("img, video") ?? button.closest(".lama")?.querySelector<HTMLElement>(".vetro-dentro :is(img, video)") ?? null;

/** Dov'è adesso nella pagina; null se è uscita dallo schermo (o è nascosta). */
export function originOf(picture: HTMLElement): Origin | null {
  const r = box(picture.getBoundingClientRect());
  if (!r.w || !r.h) return null;
  const ratio = ratioOf(picture) ?? 0.8;
  const css = getComputedStyle(picture);
  const [ox, oy] = css.objectPosition.split(" ").map((v) => (v.endsWith("%") ? parseFloat(v) / 100 : 0.5));
  // la finestra: il primo contenitore che taglia i bordi
  let frame: Element | null = picture;
  let edge = css;
  while (frame && frame !== document.body) {
    edge = getComputedStyle(frame);
    if (frame !== picture && edge.overflow !== "visible") break;
    frame = frame.parentElement;
  }
  const glass = picture.closest(".vetro-quadro");
  const seen = glass ?? (frame && frame !== document.body ? frame : picture);
  const w = box(seen.getBoundingClientRect());
  if (w.x + w.w < 8 || w.y + w.h < 8 || w.x > window.innerWidth - 8 || w.y > window.innerHeight - 8) return null;
  const corner = getComputedStyle(seen).borderTopLeftRadius;
  const round = corner.endsWith("%") ? (parseFloat(corner) / 100) * w.w : Math.min(parseFloat(corner) || 0, w.w / 2);
  const photo = css.objectFit === "cover" ? cover(ratio, r, ox, oy) : r;
  // il vetro è inclinato di 5 gradi (.vetro in scene.css)
  return { photo, window: w, round, lean: glass ? w.h * Math.tan((5 * Math.PI) / 180) : 0 };
}
