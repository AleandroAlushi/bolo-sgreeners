/**
 * Comandi: tastiera (due giocatori sulla stessa tastiera) e tasti touch. Il doppio tocco su ◀ o ▶
 * (o A/D, frecce) fa lo scatto: crossover, step-back o scivolamento in difesa.
 * I tasti touch valgono "al dito più vicino": un dito tra due tasti preme il più vicino e può
 * scivolare da un tasto all'altro; più dita premono più tasti insieme.
 */
import type { Intent } from "./player";

export type Action = "l" | "r" | "j" | "k" | "s";
type Source = "k0" | "k1" | "t";

const MAPS: Record<"k0" | "k1", Record<Action, string[]>> = {
  k0: { l: ["KeyA"], r: ["KeyD"], j: ["KeyW"], k: ["Space"], s: ["KeyS"] },
  k1: { l: ["ArrowLeft"], r: ["ArrowRight"], j: ["ArrowUp"], k: ["Enter", "KeyM", "NumpadEnter"], s: ["ArrowDown"] },
};
const ACTIONS: Action[] = ["l", "r", "j", "k", "s"];
const DOUBLE_TAP = 0.28;

export class Controls {
  private held: Record<Source, Set<Action>> = { k0: new Set(), k1: new Set(), t: new Set() };
  private hits: Record<Source, Set<Action>> = { k0: new Set(), k1: new Set(), t: new Set() };
  private dashes: Record<Source, -1 | 0 | 1> = { k0: 0, k1: 0, t: 0 };
  private lastTap: Record<Source, { l: number; r: number }> = { k0: { l: -9, r: -9 }, k1: { l: -9, r: -9 }, t: { l: -9, r: -9 } };
  private fingers = new Map<number, Action | null>();
  private buttons: HTMLElement[] = [];
  /** tasto Esc o P */
  onPause: (() => void) | null = null;
  /** qualsiasi tasto o tocco: serve per accendere l'audio */
  onAny: (() => void) | null = null;
  private off: (() => void)[] = [];

  constructor() {
    const down = (e: KeyboardEvent) => {
      if (e.code === "Escape" || e.code === "KeyP") {
        this.onPause?.();
        return;
      }
      for (const src of ["k0", "k1"] as const)
        for (const a of ACTIONS)
          if (MAPS[src][a].includes(e.code)) {
            if (e.target instanceof HTMLElement && e.target.closest("[data-hb-screen]")) return; // nei menu Invio e Spazio premono i pulsanti
            e.preventDefault();
            if (!e.repeat) this.press(src, a);
          }
      this.onAny?.();
    };
    const up = (e: KeyboardEvent) => {
      for (const src of ["k0", "k1"] as const) for (const a of ACTIONS) if (MAPS[src][a].includes(e.code)) this.held[src].delete(a);
    };
    const blur = () => {
      for (const s of Object.values(this.held)) s.clear();
      this.fingers.clear();
      this.syncButtons();
    };
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    addEventListener("blur", blur);
    this.off.push(() => removeEventListener("keydown", down), () => removeEventListener("keyup", up), () => removeEventListener("blur", blur));
  }

  private press(src: Source, a: Action) {
    this.held[src].add(a);
    this.hits[src].add(a);
    if (a === "l" || a === "r") {
      const now = performance.now() / 1000;
      if (now - this.lastTap[src][a] < DOUBLE_TAP) {
        this.dashes[src] = a === "l" ? -1 : 1;
        this.lastTap[src][a] = -9;
      } else this.lastTap[src][a] = now;
    }
  }

  /** collega i tasti touch (i bottoni con data-k="l|r|j|k|s" dentro `pad`) */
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
      return best && bd <= 26 ? (best.dataset.k as Action) : null;
    };
    const sync = () => {
      const now = new Set([...this.fingers.values()].filter((a): a is Action => !!a));
      for (const a of ACTIONS) {
        if (now.has(a) && !this.held.t.has(a)) this.press("t", a);
        if (!now.has(a)) this.held.t.delete(a);
      }
      this.syncButtons();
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
    pad.addEventListener("pointerdown", pd);
    pad.addEventListener("pointermove", pm);
    for (const ev of ["pointerup", "pointercancel", "lostpointercapture"] as const) pad.addEventListener(ev, pu);
    pad.addEventListener("touchstart", ts, { passive: false });
    return () => {
      pad.removeEventListener("pointerdown", pd);
      pad.removeEventListener("pointermove", pm);
      for (const ev of ["pointerup", "pointercancel", "lostpointercapture"] as const) pad.removeEventListener(ev, pu);
      pad.removeEventListener("touchstart", ts);
    };
  }

  private syncButtons() {
    const on = new Set(this.fingers.values());
    for (const b of this.buttons) b.toggleAttribute("data-on", on.has(b.dataset.k as Action));
  }

  /**
   * Comandi di un giocatore. `sources`: da dove li prende (in "2 sulla tastiera" ognuno ha i suoi;
   * da soli valgono tutte e due le tastiere e il touch).
   */
  intent(sources: Source[]): Intent {
    const down = (a: Action) => sources.some((s) => this.held[s].has(a));
    const hit = (a: Action) => sources.some((s) => this.hits[s].has(a));
    let dash: -1 | 0 | 1 = 0;
    for (const s of sources) if (this.dashes[s]) dash = this.dashes[s];
    return { left: down("l"), right: down("r"), jump: down("j"), shoot: hit("k"), special: hit("s"), dash };
  }

  /** dopo ogni passo di gioco: le pressioni "una tantum" sono state usate */
  endStep() {
    for (const s of Object.values(this.hits)) s.clear();
    this.dashes = { k0: 0, k1: 0, t: 0 };
  }

  reset() {
    for (const s of Object.values(this.held)) s.clear();
    this.endStep();
    this.fingers.clear();
    this.syncButtons();
  }

  destroy() {
    for (const f of this.off) f();
  }
}

export const SOURCES = { all: ["k0", "k1", "t"] as Source[], p1: ["k0"] as Source[], p2: ["k1"] as Source[] };
