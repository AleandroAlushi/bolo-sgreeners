"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import { takesBrick } from "@/lib/domain/brick";
import { Spring, contain, flick, fly, originOf, pictureOf, ratioOf, rubber, type Origin } from "./photo-flight";
import { lessMotion } from "./scene/use-scene";
import { useDialogFocus } from "./use-dialog-focus";

export interface ViewerPhoto {
  url: string;
  caption: string;
  /** video in loop della stagione (senza audio) al posto della foto */
  video?: boolean;
}

/** la sorpresa della caricatura di Alu: si scarica solo aprendo quella foto */
const BrickDrop = dynamic(() => import("./scene/brick-drop").then((m) => m.BrickDrop), { ssr: false });

interface Album {
  open: (index: number, from: HTMLElement) => void;
  /** i pulsanti nella pagina: chiudendo, la foto torna al suo */
  hang: (index: number, button: HTMLElement) => () => void;
  buttons: ReadonlyMap<HTMLElement, number>;
}
const Ctx = createContext<Album>({ open: () => {}, hang: () => () => {}, buttons: new Map() });

const GAP = 24;
const isBrick = (p: ViewerPhoto) => !p.video && takesBrick(p.url);

/**
 * Foto a schermo intero: le foto dentro il provider, avvolte in <PhotoButton>, si aprono in grande con un tocco. La foto
 * parte dal suo posto nella pagina e ci torna; con il dito si scorre da una all'altra (all'ultima tira l'elastico) e
 * tirandola giù si chiude. Ci sono anche le frecce, da tastiera pure; Esc o un tocco fuori dalla foto per chiudere.
 */
export function PhotoViewer({ photos, children }: { photos: ViewerPhoto[]; children: ReactNode }) {
  const [open, setOpen] = useState<{ index: number; from: HTMLElement } | null>(null);
  const album = useMemo<Album>(() => {
    const buttons = new Map<HTMLElement, number>();
    return {
      buttons,
      open: (index, from) => setOpen({ index, from }),
      hang: (index, button) => {
        buttons.set(button, index);
        return () => void buttons.delete(button);
      },
    };
  }, []);
  return (
    <Ctx.Provider value={album}>
      {children}
      {/* in un portal su body: il contenitore della pagina crea un suo livello e terrebbe la foto sotto la barra in basso */}
      {open && createPortal(<Viewer photos={photos} first={open.index} from={open.from} buttons={album.buttons} onClose={() => setOpen(null)} />, document.body)}
    </Ctx.Provider>
  );
}

function Viewer({ photos, first, from, buttons, onClose }: { photos: ViewerPhoto[]; first: number; from: HTMLElement; buttons: Album["buttons"]; onClose: () => void }) {
  const [index, setIndex] = useState(first);
  const [room, setRoom] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  /** il pulsante di una foto: quello toccato, o il primo che si vede */
  const buttonOf = useCallback(
    (i: number) => {
      if (i === first) return from;
      const all = [...buttons].filter(([, n]) => n === i).map(([b]) => b);
      return all.find((b) => { const p = pictureOf(b); return p && originOf(p); }) ?? all[0] ?? null;
    },
    [buttons, first, from],
  );
  // le proporzioni si sanno già dalla foto piccola nella pagina: quella grande ha subito la sua misura
  const [ratios, setRatios] = useState<Record<number, number>>(() => Object.fromEntries(photos.map((_, i) => { const b = buttonOf(i); return [i, (b && ratioOf(pictureOf(b))) ?? 0.8]; })));
  const dialog = useDialogFocus<HTMLDivElement>();
  const veil = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const shown = useRef<HTMLDivElement>(null);
  const calm = lessMotion();
  const s = useRef({ p: new Spring(0, 0.38), x: new Spring(0, 0.42, 0.08), y: new Spring(0, 0.4, 0.08), origin: null as Origin | null, hidden: null as HTMLElement | null, raf: 0, before: 0, index: first, closing: false });
  const g = useRef({ id: -1, x: 0, y: 0, baseX: 0, baseY: 0, axis: "" as "" | "x" | "y", lastX: 0, lastY: 0, t: 0, vx: 0, vy: 0, dragged: false });

  const stride = room.w + GAP;
  const space = useMemo(() => ({ x: 16, y: room.h * 0.08, w: room.w - 32, h: room.h * 0.8 }), [room]);
  const place = useCallback((i: number) => contain(ratios[i] ?? 0.8, space), [ratios, space]);

  const paint = useCallback(() => {
    const q = s.current;
    const t = q.p.x;
    const pull = Math.min(1, Math.max(0, q.y.x) / (room.h * 0.5));
    if (track.current) track.current.style.transform = `translate3d(${q.x.x.toFixed(2)}px, 0, 0)`;
    if (shown.current) {
      const look = fly(place(q.index), q.origin, t, q.y.x, 1 - 0.18 * pull);
      Object.assign(shown.current.style, { transform: look.transform, clipPath: look.clip, opacity: String(look.opacity) });
    }
    // sfondo e comandi seguono la foto: a metà gesto sono a metà anche loro
    if (veil.current) veil.current.style.opacity = String(Math.max(0, Math.min(1, t)) * (1 - 0.75 * pull));
    if (tools.current) tools.current.style.opacity = String(Math.max(0, Math.min(1, (t - 0.6) / 0.4)) * (1 - Math.min(1, pull * 3)));
  }, [place, room.h]);

  /** la foto nella pagina sparisce mentre è in volo: è la stessa, non una copia */
  const hide = useCallback((el: HTMLElement | null) => {
    const q = s.current;
    if (q.hidden) q.hidden.style.visibility = "";
    q.hidden = el;
    if (el) el.style.visibility = "hidden";
  }, []);

  const frame = useRef<(now: number) => void>(() => {});
  const wake = useCallback(() => {
    const q = s.current;
    if (q.raf) return;
    q.before = 0;
    q.raf = requestAnimationFrame((n) => frame.current(n));
  }, []);
  useEffect(() => {
    frame.current = (now) => {
      const q = s.current;
      const dt = q.before ? Math.min(0.04, (now - q.before) / 1000) : 1 / 60;
      q.before = now;
      const held = g.current.axis !== "";
      const busy = [q.p.step(dt, 0.0015), !held && q.x.step(dt, 0.3), !held && q.y.step(dt, 0.3)].some(Boolean);
      paint();
      if (busy || held) {
        q.raf = requestAnimationFrame((n) => frame.current(n));
        return;
      }
      q.raf = 0;
      if (q.closing) {
        hide(null);
        onClose();
      }
    };
  }, [paint, hide, onClose]);

  // ---- apertura: prima del primo disegno la foto è già dov'era nella pagina
  useLayoutEffect(() => {
    const q = s.current;
    const picture = pictureOf(from);
    q.origin = calm || isBrick(photos[first]) || !picture ? null : originOf(picture);
    if (q.origin) hide(picture);
    q.p.to = 1;
    if (calm) q.p.x = 0.6;
    paint();
    wake();
    // la pagina dietro resta ferma. Non con overflow: hidden su body, che fa sparire la barra in alto
    const el = dialog.current!;
    const stay = (e: Event) => {
      if (!("touches" in e && (e as TouchEvent).touches.length > 1) && e.cancelable) e.preventDefault();
    };
    el.addEventListener("wheel", stay, { passive: false });
    el.addEventListener("touchmove", stay, { passive: false });
    const resize = () => setRoom({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", resize);
    return () => {
      el.removeEventListener("wheel", stay);
      el.removeEventListener("touchmove", stay);
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(q.raf);
      q.raf = 0;
      hide(null);
    };
    // solo all'apertura: il resto lo fanno i gesti
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // cambiata la misura dello schermo o arrivate le proporzioni vere
  useLayoutEffect(() => paint(), [paint]);

  const close = useCallback(() => {
    const q = s.current;
    if (q.closing) return;
    q.closing = true;
    // torna al suo posto, se nella pagina si vede ancora
    const b = buttonOf(q.index);
    const picture = b && pictureOf(b);
    if (q.hidden && q.hidden !== picture) hide(null);
    if (picture) picture.style.visibility = "";
    q.origin = calm || isBrick(photos[q.index]) || !picture ? null : originOf(picture);
    if (q.origin) hide(picture);
    q.p.to = 0;
    q.x.to = 0;
    wake();
  }, [buttonOf, calm, hide, photos, wake]);

  /** passa a un'altra foto; slide: scorre, se no cambia subito (tastiera) */
  const step = useCallback(
    (d: number, slide = true) => {
      const q = s.current;
      const next = q.index + d;
      if (q.closing || next < 0 || next >= photos.length) return;
      q.index = next;
      // la fila si sposta di una foto e la molla la rimette al suo posto: si può scorrere ancora prima che si fermi
      q.x.x += d * stride;
      q.x.to = 0;
      if (!slide || calm) q.x.set(0);
      q.y.to = 0;
      q.p.set(1);
      hide(null);
      q.origin = null;
      setIndex(next);
    },
    [calm, hide, photos.length, stride],
  );
  useLayoutEffect(() => {
    paint();
    wake();
  }, [index, paint, wake]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1, false);
      if (e.key === "ArrowLeft") step(-1, false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, step]);

  // ---- il dito: finché è giù la foto lo segue esattamente
  const down = (e: PointerEvent) => {
    const q = s.current;
    const t = g.current;
    // con due dita si ingrandisce: lì non si trascina
    if (t.id !== -1) return void (t.axis === "" && (t.id = -2));
    if (e.button !== 0 || isBrick(photos[q.index]) || (e.target as Element).closest("button")) return;
    // ripresa al volo mentre si chiudeva
    if (q.closing) {
      q.closing = false;
      q.p.to = 1;
      wake();
    }
    Object.assign(t, { id: e.pointerId, x: e.clientX, y: e.clientY, baseX: q.x.x, baseY: q.y.x, axis: "", lastX: e.clientX, lastY: e.clientY, t: performance.now(), vx: 0, vy: 0, dragged: false });
  };
  const move = (e: PointerEvent) => {
    const q = s.current;
    const t = g.current;
    if (t.id !== e.pointerId) return;
    const [dx, dy] = [e.clientX - t.x, e.clientY - t.y];
    if (!t.axis) {
      if (Math.hypot(dx, dy) < 8) return;
      t.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      t.dragged = true;
      // il gesto comincia da qui: niente scatto degli 8 pixel
      Object.assign(t, { x: e.clientX, y: e.clientY, baseX: q.x.x, baseY: q.y.x });
      q.x.v = q.y.v = 0;
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    const now = performance.now();
    const dt = Math.max(1, now - t.t);
    t.vx = t.vx * 0.4 + ((e.clientX - t.lastX) / dt) * 0.6;
    t.vy = t.vy * 0.4 + ((e.clientY - t.lastY) / dt) * 0.6;
    Object.assign(t, { lastX: e.clientX, lastY: e.clientY, t: now });
    if (t.axis === "x") {
      const x = t.baseX + dx;
      const edge = (x > 0 && q.index === 0) || (x < 0 && q.index === photos.length - 1);
      q.x.x = q.x.to = edge ? rubber(x, room.w) : x;
    } else {
      const y = t.baseY + dy;
      q.y.x = q.y.to = y > 0 ? y : rubber(y, room.h * 0.4);
    }
    wake();
  };
  const up = (e: PointerEvent) => {
    const q = s.current;
    const t = g.current;
    if (t.id === -2) return void (t.id = -1);
    if (t.id !== e.pointerId) return;
    t.id = -1;
    const { axis } = t;
    t.axis = "";
    if (!axis) return;
    // fermo da un po' prima di lasciare: niente lancio
    const still = performance.now() - t.t > 80 || e.type === "pointercancel";
    const [vx, vy] = still ? [0, 0] : [t.vx, t.vy];
    if (axis === "x") {
      q.x.to = 0;
      q.x.v = vx * 1000;
      const d = flick(q.x.x, vx, room.w);
      if (d) step(-d);
    } else {
      q.y.v = vy * 1000;
      if (flick(q.y.x, vy, room.h * 0.36) === 1) {
        // resta dov'è il dito e da lì torna al suo posto
        q.y.to = q.y.x;
        q.y.v = 0;
        close();
      } else q.y.to = 0;
    }
    wake();
  };

  const photo = photos[index];
  const brick = isBrick(photo);
  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label={photo.caption}
      className="visore"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onClick={(e) => {
        // dopo un trascinamento il tocco non vale; fuori dalla foto chiude
        if (g.current.dragged) return void (g.current.dragged = false);
        if (!(e.target as Element).closest(".visore-foto, button")) close();
      }}
    >
      <div ref={veil} className="visore-velo" />
      <div ref={track} className="visore-fila">
        {photos.map((p, i) => {
          if (Math.abs(i - index) > 1) return null;
          const b = place(i);
          const now = i === index;
          if (now && brick) return null;
          const small = pictureOf(buttonOf(i) ?? from);
          const style = { left: b.x, top: b.y, width: b.w, height: b.h };
          // finché quella grande non è arrivata, sotto c'è quella piccola già in memoria
          const under = small instanceof HTMLImageElement ? small.currentSrc : small instanceof HTMLVideoElement ? small.poster : "";
          const measure = (el: Element) => {
            const r = ratioOf(el);
            if (r && Math.abs(r - (ratios[i] ?? 0)) > 0.005) setRatios((all) => ({ ...all, [i]: r }));
          };
          return (
            <div key={i} className="visore-posto" style={{ left: (i - index) * stride }} aria-hidden={now ? undefined : true}>
              <div ref={now ? shown : undefined} className="visore-foto" style={style}>
                {p.video ? (
                  <video key={p.url} src={p.url} poster={under || undefined} autoPlay={now} muted loop playsInline preload={now ? "auto" : "metadata"} aria-label={p.caption} onLoadedMetadata={(e) => measure(e.currentTarget)} />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- foto su Supabase Storage
                  <img src={p.url} alt={p.caption} draggable={false} style={under ? { backgroundImage: `url("${under}")` } : undefined} onLoad={(e) => measure(e.currentTarget)} />
                )}
              </div>
            </div>
          );
        })}
      </div>
      {brick && (
        <div ref={shown} className="visore-mattone">
          <BrickDrop caption={photo.caption} />
        </div>
      )}
      <div ref={tools} className="visore-comandi">
        {!brick && (
          <p style={{ top: place(index).y + place(index).h }}>{photo.caption}</p>
        )}
        <button type="button" aria-label="Chiudi" onClick={close} className="visore-chiudi">
          <svg viewBox="0 0 24 24" aria-hidden><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
        {photos.length > 1 && (
          <>
            <button type="button" aria-label="Foto precedente" disabled={index === 0} onClick={() => step(-1)} className="visore-prima">
              <svg viewBox="0 0 24 24" aria-hidden><path d="m14.5 5-7 7 7 7" /></svg>
            </button>
            <button type="button" aria-label="Foto successiva" disabled={index === photos.length - 1} onClick={() => step(1)} className="visore-dopo">
              <svg viewBox="0 0 24 24" aria-hidden><path d="m9.5 5 7 7-7 7" /></svg>
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** Rende apribile in grande ciò che contiene (la foto numero `index` del PhotoViewer). */
export function PhotoButton({ index, label, className, children }: { index: number; label: string; className?: string; children?: ReactNode }) {
  const album = useContext(Ctx);
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => album.hang(index, ref.current!), [album, index]);
  return (
    <button ref={ref} type="button" aria-label={label} onClick={(e) => album.open(index, e.currentTarget)} className={className ?? "shrink-0 cursor-zoom-in"}>
      {children}
    </button>
  );
}
