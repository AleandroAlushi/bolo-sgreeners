/**
 * Il passo del telefono. Le scene 3D (ponte, maglie, banner) misurano i propri fotogrammi mentre si muovono: se non
 * stanno dietro scendono di risoluzione, e se non basta il sito passa agli effetti leggeri: stesse immagini, ferme.
 * La scelta resta sul telefono; chi vuole la cambia dal menu ("Effetti").
 */
export const EFFECTS_KEY = "sg-effetti";
const EVENT = "sg-effetti";

export const lightEffects = () => typeof document !== "undefined" && document.documentElement.dataset.effetti === "leggeri";

/** by: "chi" l'ha scelto a mano, o "da solo" il telefono che fatica (mai contro una scelta fatta a mano) */
export function setEffects(light: boolean, by: "mano" | "solo" = "mano") {
  try {
    if (by === "solo" && localStorage.getItem(EFFECTS_KEY) === "pieni") return;
    localStorage.setItem(EFFECTS_KEY, light ? (by === "mano" ? "leggeri" : "leggeri-solo") : "pieni");
  } catch {
    /* navigazione privata: vale per questa visita */
  }
  if (light) document.documentElement.dataset.effetti = "leggeri";
  else delete document.documentElement.dataset.effetti;
  window.dispatchEvent(new Event(EVENT));
}
export function onEffects(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

const WINDOW = 30;
/**
 * Da chiamare a ogni fotogramma di una scena che si muove. Dà quanti pixel disegnare per ogni pixel dello schermo.
 * Un telefono in risparmio energetico va a 30 al secondo ma regolare: non è fatica. Lo è andare a scatti, o molto piano.
 */
export class Pace {
  private last = 0;
  private times: number[] = [];
  private level = 0;
  constructor(
    private readonly levels: number[],
    /** la risoluzione è cambiata; done = si è già al minimo e non basta */
    private readonly change: (done: boolean) => void,
  ) {}
  get ratio() {
    return Math.min(this.levels[this.level], window.devicePixelRatio || 1);
  }
  /** finora il telefono sta dietro senza fatica */
  get easy() {
    return this.level === 0;
  }
  /** la scena si è fermata: il tempo da fermi non conta */
  rest() {
    this.last = 0;
  }
  tick(now: number) {
    const d = now - this.last;
    const first = !this.last;
    this.last = now;
    if (first || d > 400) return;
    this.times.push(d);
    if (this.times.length < WINDOW) return;
    const t = this.times.sort((a, b) => a - b);
    const [mid, high] = [t[WINDOW >> 1], t[Math.floor(WINDOW * 0.85)]];
    this.times = [];
    if (mid < 42 && !(mid > 19 && high - mid > 12)) return;
    const done = this.level === this.levels.length - 1;
    if (!done) this.level++;
    this.change(done);
  }
}
