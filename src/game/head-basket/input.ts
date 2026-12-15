/**
 * Comandi: tastiera (anche due giocatori sulla stessa tastiera) e tasti touch.
 * Ogni passo di gioco legge, per ciascun giocatore, i tasti tenuti e quelli appena premuti.
 *
 * Tastiera: giocatore 1 = A/D, W salto, F mano, G scatto, H superpotere, J mossa personale, 1/2/3 cambio.
 *           giocatore 2 = frecce, ↑ salto, K mano, L scatto, M superpotere, N mossa personale, 8/9/0 cambio.
 * Touch: i tasti valgono "al dito più vicino" (un dito tra due tasti preme il più vicino e può
 * scivolare dall'uno all'altro); più dita premono più tasti insieme.
 */
import type { Input } from "./sim/types";

export type Action = "l" | "r" | "j" | "h" | "d" | "p" | "m" | "s0" | "s1" | "s2";
type Source = "k0" | "k1" | "t";

const MAPS: Record<"k0" | "k1", Record<Action, string[]>> = {
  k0: { l: ["KeyA"], r: ["KeyD"], j: ["KeyW"], h: ["KeyF"], d: ["KeyG"], p: ["KeyH"], m: ["KeyJ"], s0: ["Digit1"], s1: ["Digit2"], s2: ["Digit3"] },
  k1: { l: ["ArrowLeft"], r: ["ArrowRight"], j: ["ArrowUp"], h: ["KeyK"], d: ["KeyL"], p: ["KeyM"], m: ["KeyN"], s0: ["Digit8"], s1: ["Digit9"], s2: ["Digit0"] },
};
const ACTIONS: Action[] = ["l", "r", "j", "h", "d", "p", "m", "s0", "s1", "s2"];

export class Controls {
  private held: Record<Source, Set<Action>> = { k0: new Set(), k1: new Set(), t: new Set() };
  private hits: Record<Source, Set<Action>> = { k0: new Set(), k1: new Set(), t: new Set() };
  private fingers = new Map<number, Action | null>();
  private buttons: HTMLElement[] = [];
  private off: (() => void)[] = [];
  /** Esc o P */
  onPause: (() => void) | null = null;
  /** primo tasto o tocco: serve ad accendere l'audio */
  onAny: (() => void) | null = null;

  constructor() {
    const down = (e: KeyboardEvent) => {
      if (e.code === "Escape" || e.code === "KeyP") {
        this.onPause?.();
        return;
      }
      // nei menu Invio e Spazio premono i pulsanti: lì non si intercetta niente
      if (e.target instanceof HTMLElement && e.target.closest("[data-hb-screen]")) return;
      for (const src of ["k0", "k1"] as const)
        for (const a of ACTIONS)
          if (MAPS[src][a].includes(e.code)) {
            e.preventDefault();
            if (!e.repeat) {
              this.held[src].add(a);
              this.hits[src].add(a);
            }
          }
      this.onAny?.();
    };
    const up = (e: KeyboardEvent) => {
      for (const src of ["k0", "k1"] as const) for (const a of ACTIONS) if (MAPS[src][a].includes(e.code)) this.held[src].delete(a);
    };
    const blur = () => this.reset();
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    addEventListener("blur", blur);
    this.off.push(() => removeEventListener("keydown", down), () => removeEventListener("keyup", up), () => removeEventListener("blur", blur));
  }

  /** collega i tasti touch: gli elementi con data-k="l|r|j|h|d|p|m" dentro `pad` */
  attachPad(pad: HTMLElement) {
    this.buttons = [...pad.querySelectorAll<HTMLElement>("[data-k]")];
    const keyAt = (x: number, y: number): Action | null => {
      let best: HTMLElement | null = null;
      let bd = 1e9;
      for (const b of this.buttons) {
        const r = b.getBoundingClientRect();
        if (!r.width) continue;
        const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
        if (d < bd) {
          bd = d;
          best = b;
        }
      }
      return best && bd <= 28 ? (best.dataset.k as Action) : null;
    };
    const sync = () => {
      const now = new Set([...this.fingers.values()].filter((a): a is Action => !!a));
      for (const a of ACTIONS) {
        if (now.has(a) && !this.held.t.has(a)) {
          this.held.t.add(a);
          this.hits.t.add(a);
        }
        if (!now.has(a)) this.held.t.delete(a);
      }
      for (const b of this.buttons) b.toggleAttribute("data-on", now.has(b.dataset.k as Action));
    };
    const pd = (e: PointerEvent) => {
      const k = keyAt(e.clientX, e.clientY);
      if (!k) return;
      e.preventDefault();
      try {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        /* alcuni browser non lo permettono: va bene lo stesso */
      }
      this.fingers.set(e.pointerId, k);
      this.onAny?.();
      sync();
    };
    const pm = (e: PointerEvent) => {
      if (!this.fingers.has(e.pointerId)) return;
      this.fingers.set(e.pointerId, keyAt(e.clientX, e.clientY));
      sync();
    };
    const pu = (e: PointerEvent) => {
      if (this.fingers.delete(e.pointerId)) sync();
    };
    // su iPhone: niente zoom col doppio tocco, lente o menu del tocco lungo sui tasti
    const ts = (e: TouchEvent) => e.preventDefault();
    const ends = ["pointerup", "pointercancel", "lostpointercapture"] as const;
    pad.addEventListener("pointerdown", pd);
    pad.addEventListener("pointermove", pm);
    for (const ev of ends) pad.addEventListener(ev, pu);
    pad.addEventListener("touchstart", ts, { passive: false });
    return () => {
      pad.removeEventListener("pointerdown", pd);
      pad.removeEventListener("pointermove", pm);
      for (const ev of ends) pad.removeEventListener(ev, pu);
      pad.removeEventListener("touchstart", ts);
    };
  }

  /** comandi di un giocatore, da una o più sorgenti; le pressioni "una tantum" vengono consumate */
  read(sources: Source[]): Input {
    const down = (a: Action) => sources.some((s) => this.held[s].has(a));
    const hit = (a: Action) => {
      let h = false;
      for (const s of sources)
        if (this.hits[s].has(a)) {
          h = true;
          this.hits[s].delete(a);
        }
      return h;
    };
    return {
      left: down("l"),
      right: down("r"),
      jump: down("j"),
      jumpPressed: hit("j"),
      handPressed: hit("h"),
      dashPressed: hit("d"),
      powerPressed: hit("p"),
      movePressed: hit("m"),
      subTo: hit("s0") ? 0 : hit("s1") ? 1 : hit("s2") ? 2 : -1,
    };
  }

  reset() {
    for (const s of Object.values(this.held)) s.clear();
    for (const s of Object.values(this.hits)) s.clear();
    this.fingers.clear();
    for (const b of this.buttons) b.removeAttribute("data-on");
  }

  destroy() {
    for (const f of this.off) f();
  }
}

export const SOURCES = { solo: ["k0", "k1", "t"] as Source[], p1: ["k0", "t"] as Source[], p2: ["k1"] as Source[] };
