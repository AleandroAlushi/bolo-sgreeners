"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDialogFocus } from "../use-dialog-focus";
import { Ball, ballFrame } from "./ball";
import { Icona } from "./icona";
import { Room } from "./room";
import { lessMotion } from "./use-scene";

/*
 * Due tiri liberi nella palestra di casa: stessi materiali e stesso canestro a strati del campo
 * (court.tsx, scene.css), visti dalla lunetta. Misure in "metri" (--m), con lo zero al centro della
 * linea di fondo: x verso destra, y verso il basso.
 */
export interface EvilPhoto {
  firstName: string;
  lastName: string;
  url: string;
}

/** quanto è larga la zona buona e ogni quanto il pallone torna indietro */
const ZONE = 0.15;
const PERIOD = 1350;
/** il pallone in mano (vicino, grande) e al ferro (lontano, piccolo) */
const HAND = { x: 0, y: 4.75 };
const RIM = { x: 0, y: -3.44, s: 0.41 };
const NET = 1.75;
const FLOOR = 0.4;
const G = 17;
/** occhio di chi tira e quanto è alta la parabola */
const EYE = -2;
const ARC = 11.2;
const FLIGHT = 1.02;

type Outcome = "ciuff" | "ferro-dentro" | "ferro" | "aria";
type Phase = "aim" | "flight" | "shot" | "end";
interface Pose {
  x: number;
  y: number;
  s: number;
  /** passa fra la retina dietro e quella davanti */
  inside?: boolean;
  /** dove cade l'ombra e quanto si vede */
  floor: number;
  shade: number;
  o?: number;
}

/** Dalle mani al ferro: velocità costante in profondità, parabola vera in altezza, vista in prospettiva. */
function flight(t: number, endX: number, short = 0): Pose {
  const s = 1 / (1 + (1 / RIM.s - 1) * t);
  const k0 = EYE - HAND.y;
  const k1 = (EYE - RIM.y - short) / RIM.s;
  const up = k0 + (k1 - k0) * t + 4 * ARC * t * (1 - t);
  return { x: (endX / RIM.s) * t * s, y: EYE - up * s, s, floor: 5.75 + (FLOOR - 5.75) * Math.min(1, t * s * 2.44), shade: 0.75 - 0.5 * Math.sin(Math.PI * Math.min(1, t)) };
}

/** Cade da un'altezza con una velocità iniziale e rimbalza sul pavimento sempre meno. */
function falling(y0: number, v0: number, ground: number, s: number, h0: number) {
  const fall = (Math.sqrt(v0 * v0 + 2 * G * (ground - y0)) - v0) / G;
  if (s < fall) return y0 + v0 * s + (G / 2) * s * s;
  let h = h0;
  let k = s - fall;
  let span = 2 * Math.sqrt((2 * h) / G);
  while (k > span && h > 0.06) {
    k -= span;
    h *= 0.38;
    span = 2 * Math.sqrt((2 * h) / G);
  }
  return ground - (h > 0.06 ? 4 * h * (k / span) * (1 - k / span) : 0);
}

const LINES: Record<Outcome, string> = {
  ciuff: "Ciuff! Solo retina.",
  "ferro-dentro": "Balla sul ferro… dentro!",
  ferro: "Ferro. Il coach ti fissa.",
  aria: "Air ball. Il coach guarda per terra.",
};

export function FreeThrows({
  evil,
  alreadyUnlocked,
  onMiss,
  onClose,
  onShowEvil,
}: {
  evil: EvilPhoto[];
  alreadyUnlocked: boolean;
  onMiss: () => void;
  onClose: () => void;
  onShowEvil: () => void;
}) {
  const [phase, setPhase] = useState<Phase>("aim");
  const [shots, setShots] = useState<Outcome[]>([]);
  const [zone, setZone] = useState(() => 0.28 + Math.random() * 0.44);
  const dialog = useDialogFocus<HTMLDivElement>();
  const ball = useRef<HTMLSpanElement>(null);
  const shadow = useRef<HTMLSpanElement>(null);
  const hoop = useRef<HTMLDivElement>(null);
  const metre = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  const aim = useRef(0);
  // due orologi separati: quando si smette di mirare si ferma la guida, non il tiro
  const aiming = useRef(0);
  const flying = useRef(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      cancelAnimationFrame(aiming.current);
      cancelAnimationFrame(flying.current);
    };
  }, [onClose]);

  const draw = useCallback((p: Pose, deg: number) => {
    const el = ball.current;
    const sh = shadow.current;
    if (!el || !sh || !metre.current) return;
    const m = metre.current.offsetHeight || 40;
    el.style.transform = `translate(${(p.x * m).toFixed(1)}px, ${(p.y * m).toFixed(1)}px) scale(${p.s.toFixed(3)})`;
    el.style.zIndex = p.inside ? "2" : "6";
    el.style.opacity = String(p.o ?? 1);
    (el.firstElementChild as HTMLElement).style.setProperty("--f", String(ballFrame(deg)));
    sh.style.transform = `translate(${(p.x * m).toFixed(1)}px, ${(p.floor * m).toFixed(1)}px) scale(${p.s.toFixed(3)})`;
    sh.style.opacity = String(p.shade * (p.o ?? 1));
  }, []);

  // mentre si mira il pallone sta in mano e quello piccolo rotola avanti e indietro sulla guida
  useEffect(() => {
    if (phase !== "aim") return;
    draw(flight(0, 0), 40);
    let t0 = 0;
    const tick = (now: number) => {
      t0 ||= now;
      const v = (1 - Math.cos(((now - t0) / PERIOD) * 2 * Math.PI)) / 2;
      aim.current = v;
      const c = cursor.current;
      if (c) {
        c.style.left = `calc(${v.toFixed(4)} * (100% - 28px))`;
        (c.firstElementChild as HTMLElement).style.setProperty("--f", String(ballFrame(v * 900)));
      }
      aiming.current = requestAnimationFrame(tick);
    };
    aiming.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(aiming.current);
  }, [phase, draw]);

  const swish = () =>
    hoop.current?.querySelectorAll(".campo-retina").forEach((n) =>
      n.animate(
        [{ transform: "none" }, { transform: "scale(1.09, 1.03)", offset: 0.2 }, { transform: "scale(.9, 1.17)", offset: 0.42 }, { transform: "scale(1.06, .8)", offset: 0.62 }, { transform: "scale(.98, 1.07)", offset: 0.82 }, { transform: "none" }],
        { duration: 760, easing: "ease-out" },
      ),
    );
  /** il ferro trema quando il pallone lo tocca */
  const rattle = (side: number, hard: number) =>
    hoop.current?.querySelectorAll(".campo-canestro, .campo-retina, .campo-ferro").forEach((n) =>
      n.animate(
        [0, 1, -0.7, 0.45, -0.25, 0.1, 0].map((k) => ({ transform: `translate(${k * side * 2 * hard}px, ${Math.abs(k) * 2.5 * hard}px)` })),
        { duration: 420, easing: "ease-out" },
      ),
    );

  const shoot = () => {
    if (phase !== "aim") return;
    cancelAnimationFrame(aiming.current);
    const off = aim.current - zone;
    const side = off < 0 ? -1 : 1;
    const far = Math.abs(off) / (ZONE / 2);
    const outcome: Outcome = far <= 0.6 ? "ciuff" : far <= 1 ? "ferro-dentro" : far <= 4.2 ? "ferro" : "aria";
    const made = outcome === "ciuff" || outcome === "ferro-dentro";
    const endX = { ciuff: 0, "ferro-dentro": side * 0.62, ferro: side * 0.86, aria: side * 1.85 }[outcome];
    // dentro il ferro, un saltello e giù; fuori, schizza di lato verso chi guarda
    const HOP = outcome === "ferro-dentro" ? 0.44 : 0;
    const speed = side * Math.min(3.4, 1.5 + far * 0.45);
    const end = outcome === "ciuff" || outcome === "aria" ? 1.5 : 1.75;
    setPhase("flight");
    let t0 = 0;
    let deg = 40;
    let before = 0;
    let touched = false;
    let dropped = false;
    const calm = lessMotion();
    const tick = (now: number) => {
      t0 ||= now;
      const t = calm ? FLIGHT + end : (now - t0) / 1000;
      const dt = before ? (now - before) / 1000 : 0.016;
      before = now;
      if (t < FLIGHT) {
        // in aria il pallone gira all'indietro, come in un tiro vero
        deg -= 420 * dt;
        const p = flight(t / FLIGHT, endX);
        draw({ ...p, inside: made && t / FLIGHT > 0.8 }, deg);
      } else {
        const s = t - FLIGHT;
        if (!touched) {
          touched = true;
          if (outcome === "ciuff") swish();
          if (outcome === "ferro" || outcome === "ferro-dentro") rattle(side, outcome === "ferro" ? 1 : 0.6);
        }
        if (made) {
          if (s < HOP) {
            const u = s / HOP;
            draw({ x: endX * (1 - u), y: RIM.y - 4 * 0.95 * u * (1 - u), s: RIM.s, inside: true, floor: FLOOR, shade: 0.3 }, deg - s * 200);
          } else {
            const q = s - HOP;
            if (HOP && !dropped) {
              dropped = true;
              swish();
            }
            const INSIDE = 0.24;
            const out = Math.max(0, q - INSIDE);
            const y = out > 0 ? falling(RIM.y + NET, 3.2, FLOOR, out, 1.5) : RIM.y + NET * (q / INSIDE);
            draw({ x: Math.min(0.5, out * 0.3), y, s: RIM.s, inside: true, floor: FLOOR + 0.34, shade: 0.35 + 0.4 * Math.min(1, out * 3) }, deg + out * 160);
          }
        } else {
          // più viene avanti più è grande, e il pavimento sotto è più basso
          const near = Math.min(1, s / 1.3);
          const scale = RIM.s + 0.26 * near * (outcome === "ferro" ? 1 : 0.2);
          const ground = FLOOR + 2.6 * near * (outcome === "ferro" ? 1 : 0.15);
          const y = falling(RIM.y, outcome === "ferro" ? -5.2 : 6, ground, s, 1.7);
          draw({ x: endX + speed * s * (outcome === "ferro" ? 1 : 0.35), y, s: scale, floor: ground + 0.4, shade: 0.3 + 0.35 * near, o: Math.min(1, (end - s) / 0.35) }, deg + side * s * 320);
        }
        if (s >= end) {
          const next = [...shots, outcome];
          setShots(next);
          if (!made) onMiss();
          setPhase(next.length >= 2 ? "end" : "shot");
          return;
        }
      }
      flying.current = requestAnimationFrame(tick);
    };
    flying.current = requestAnimationFrame(tick);
  };

  const next = () => {
    setZone(0.28 + Math.random() * 0.44);
    setPhase("aim");
  };
  const good = (o: Outcome) => o === "ciuff" || o === "ferro-dentro";
  const missed = shots.some((o) => !good(o));
  const last = shots.at(-1);
  const act = phase === "shot" ? next : shoot;

  return (
    <div className="lunetta-velo" onClick={onClose}>
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby="lunetta-titolo" className="lunetta finestra" onClick={(e) => e.stopPropagation()}>
        <Room />
        <header className="lunetta-testa">
          <div>
            <h2 id="lunetta-titolo" className="display murale">
              Tiri liberi
            </h2>
            <p aria-live="polite">{phase === "aim" && !last ? "Il coach ti guarda. Fai 2 su 2." : last && phase !== "flight" ? (phase === "aim" ? "Ultimo tiro." : LINES[last]) : "\u00a0"}</p>
          </div>
          <button type="button" aria-label="Chiudi" onClick={onClose} className="lunetta-chiudi">
            ×
          </button>
        </header>
        {/* tutta la palestra è il pulsante; per tastiera e lettori di schermo c'è quello vero sotto */}
        <div className="campo" onClick={phase === "aim" ? shoot : undefined}>
          <div className="campo-vista" aria-hidden>
            <div className="campo-finestre" />
            <div className="campo-ringhiera" />
            <div className="campo-parquet">
              <div>
                <svg viewBox="0 0 15 14">
                  <path className="campo-area" d="M5.05 0h4.9v5.8h-4.9z" />
                  <g className="campo-linee">
                    <path d="M0 .04H15" />
                    <path d="M5.05 0V5.8H9.95V0" />
                    <path d="M5.7 5.8a1.8 1.8 0 0 0 3.6 0" />
                    <path d="M.9 0V2.99A6.75 6.75 0 0 0 14.1 2.99V0" />
                    <path d="M6.25 1.2V1.575a1.25 1.25 0 0 0 2.5 0V1.2" />
                  </g>
                </svg>
              </div>
            </div>
            <div ref={hoop}>
              <span className="campo-pilone" />
              <span className="campo-canestro" />
              <span className="campo-retina" />
              <span className="campo-retina campo-retina-davanti" />
              <span className="campo-ferro" />
            </div>
            <div ref={metre} className="campo-metro" />
            <span ref={shadow} className="lunetta-ombra ombra" />
            <span ref={ball} className="lunetta-palla">
              <Ball size={92} />
            </span>
          </div>
        </div>
        {phase !== "end" ? (
          <div className="lunetta-comandi">
            <div className="lunetta-tiri" role="img" aria-label={`Tiri fatti: ${shots.length} di 2, segnati ${shots.filter(good).length}`}>
              {[0, 1].map((i) => (
                <span key={i} data-esito={shots[i] === undefined ? undefined : good(shots[i]) ? "dentro" : "fuori"}>
                  {shots[i] !== undefined && <Ball size={26} />}
                </span>
              ))}
            </div>
            <div className="mira" aria-hidden>
              <i style={{ left: `calc(14px + ${(zone - ZONE / 2).toFixed(4)} * (100% - 28px))`, width: `calc(${ZONE} * (100% - 28px))` }} />
              <span ref={cursor}>
                <Ball size={28} />
              </span>
            </div>
            <button type="button" onClick={act} disabled={phase === "flight"} className="bottone">
              {phase === "shot" ? "Ultimo tiro" : "Tira"}
            </button>
          </div>
        ) : (
          <div className="lunetta-fine foglio">
            {missed ? (
              <>
                <h3 className="display">Hai fatto arrabbiare il coach</h3>
                <p>{alreadyUnlocked && !shots.some(good) ? "Di nuovo, e zero su due. " : ""}Hai sbloccato le versioni evil di Cassa e Cesare.</p>
                <div className="lunetta-evil">
                  {evil.map((e) => (
                    // eslint-disable-next-line @next/next/no-img-element -- foto su Supabase Storage
                    <img key={e.url} src={e.url} alt={`${e.firstName} ${e.lastName}, versione evil`} />
                  ))}
                </div>
                <button type="button" onClick={onShowEvil} className="bottone">
                  Guardale
                </button>
              </>
            ) : (
              <>
                <Icona name="coppa" size={92} />
                <h3 className="display">2 su 2</h3>
                <p>Il coach è fiero di te. Ma qualcosa resta nascosto a chi non sbaglia mai…</p>
                <button
                  type="button"
                  onClick={() => {
                    setShots([]);
                    next();
                  }}
                  className="bottone"
                >
                  Riprova
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
