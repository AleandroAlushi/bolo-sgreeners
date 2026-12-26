"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Ball, ballFrame } from "@/components/scene/ball";
import { shirtArt } from "@/components/scene/shirt-art";
import { lessMotion } from "@/components/scene/use-scene";
import { CONFIG, DISTANCES, METER, type Distance } from "@/game/tiro/config";
import { Game, type Hud, type MeterView } from "@/game/tiro/game";
import type { Grade } from "@/game/tiro/sim";

export interface Shooter {
  name: string;
  number: string | null;
}

/** la guida: un arco che sale accanto a chi tira. Raggio, apertura e misure del disegno, in pixel */
const R = 128;
const OPEN = 104;
const [W, H] = [96, 236];
const point = (u: number) => {
  const a = ((OPEN / 2 - u * OPEN) * Math.PI) / 180;
  return [W - 30 - R + Math.cos(a) * R, H / 2 + Math.sin(a) * R];
};
const arc = (a: number, b: number) => {
  const [p, q] = [point(a), point(b)];
  return `M${p[0].toFixed(2)} ${p[1].toFixed(2)}A${R} ${R} 0 0 0 ${q[0].toFixed(2)} ${q[1].toFixed(2)}`;
};

function Meter({ d }: { d: Distance }) {
  const full = d.tempo * METER;
  const zone = (half: number) => arc((d.tempo - half) / full, Math.min(1, (d.tempo + half) / full));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H}>
      <path className="tiro-canale" d={arc(0, 1)} />
      <path className="tiro-fondo" d={arc(0, 1)} />
      <path className="tiro-buono" d={zone(d.buono)} />
      <path className="tiro-perfetto" d={zone(d.perfetto)} />
    </svg>
  );
}

export function TiroCourt({ shooter }: { shooter: Shooter }) {
  const stage = useRef<HTMLDivElement>(null);
  const meter = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  const flame = useRef<HTMLSpanElement>(null);
  const game = useRef<Game | null>(null);
  const [state, setState] = useState<"carica" | "pronto" | "niente">("carica");
  const [hud, setHud] = useState<Hud>({ shots: 0, made: 0, streak: 0, hot: 0, onFire: false });
  const [word, setWord] = useState<{ grade: Grade; n: number } | null>(null);
  const [distance, setDistance] = useState<Distance>(DISTANCES[1]);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const box = stage.current!;
    // un foglio nuovo ogni volta: uno già chiuso non si può riaprire
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    box.prepend(canvas);
    let n = 0;
    let gone = false;
    const g = Game.create(
      canvas,
      {
        hud: setHud,
        shot: (grade) => setWord({ grade, n: ++n }),
        result: () => {},
        distance: setDistance,
        meter: (m: MeterView) => {
          const [el, c] = [meter.current, cursor.current];
          if (!el || !c) return;
          el.dataset.vista = m.show ? "si" : "no";
          el.dataset.esito = m.grade ?? "";
          // sempre dentro lo schermo
          const x = Math.min(window.innerWidth - W - 4, Math.max(4, m.x));
          el.style.transform = `translate(${x.toFixed(1)}px, ${(m.y - H / 2).toFixed(1)}px)`;
          const [px, py] = point(m.u);
          c.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
          (c.firstElementChild as HTMLElement).style.setProperty("--f", String(ballFrame(m.u * 420)));
        },
        fire: (left) => flame.current?.style.setProperty("--resta", left.toFixed(3)),
      },
      lessMotion(),
    );
    const ready = async () => {
      if (!g) return setState("niente");
      game.current = g;
      setMuted(g.sound.muted);
      const [back, front] = await Promise.all([shirtArt({ kind: "canotta", name: shooter.name, number: shooter.number }), shirtArt({ kind: "canotta", name: "", number: null })]);
      if (gone) return;
      await g.dress(back, front);
      if (gone) return;
      g.start();
      setState("pronto");
      if (process.env.NODE_ENV === "development") (window as unknown as { __tiro: Game }).__tiro = g;
    };
    void ready();

    const isSpace = (e: KeyboardEvent) => e.code === "Space" && !(e.target as HTMLElement).closest?.("a, .tiro-comandi, .tiro-testa");
    const down = (e: KeyboardEvent) => {
      if (!isSpace(e)) return;
      e.preventDefault();
      if (!e.repeat) g?.press(e.timeStamp);
    };
    const up = (e: KeyboardEvent) => {
      if (!isSpace(e)) return;
      e.preventDefault();
      g?.release(e.timeStamp);
    };
    const pause = () => {
      if (document.hidden) g?.stop();
      else if (game.current) g?.start();
    };
    const leave = () => g?.cancel();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", leave);
    document.addEventListener("visibilitychange", pause);
    return () => {
      gone = true;
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", leave);
      document.removeEventListener("visibilitychange", pause);
      game.current = null;
      g?.destroy();
      canvas.remove();
    };
  }, [shooter.name, shooter.number]);

  const T = CONFIG.testi;
  return (
    <main className="tiro" data-fuoco={hud.onFire ? "" : undefined}>
      <div ref={stage} className="tiro-scena" data-stato={state} />
      {/* tutta la palestra è il pulsante */}
      <button
        type="button"
        className="tiro-tocco"
        aria-label={`${T.aiuto}. Da tastiera, tieni premuta la barra spaziatrice.`}
        disabled={state !== "pronto"}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          game.current?.press(e.timeStamp);
        }}
        onPointerUp={(e) => e.isPrimary && game.current?.release(e.timeStamp)}
        onPointerCancel={() => game.current?.cancel()}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div ref={meter} className="tiro-guida" data-vista="no" aria-hidden>
        <Meter d={distance} />
        <span ref={cursor}>
          <Ball size={30} />
        </span>
      </div>

      <header className="tiro-testa">
        <Link href="/" aria-label="Esci dal gioco" className="tiro-tasto press">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </Link>
        <dl className="tiro-punti">
          <div>
            <dt>Canestri</dt>
            <dd className="display">
              {hud.made}
              <small>/{hud.shots}</small>
            </dd>
          </div>
          <div>
            <dt>Di fila</dt>
            <dd className="display">{hud.streak}</dd>
          </div>
          <div className="tiro-perfetti" data-acceso={hud.onFire ? "" : undefined}>
            <dt>{hud.onFire ? T.fuoco : "Perfetti"}</dt>
            <dd>
              {hud.onFire ? (
                <span ref={flame} className="tiro-miccia" />
              ) : (
                <span className="tiro-tacche" role="img" aria-label={`${hud.hot} di ${CONFIG.fuoco.perfettiDiFila} per andare on fire`}>
                  {Array.from({ length: CONFIG.fuoco.perfettiDiFila }, (_, i) => (
                    <i key={i} data-piena={i < hud.hot ? "" : undefined} />
                  ))}
                </span>
              )}
            </dd>
          </div>
        </dl>
        <button
          type="button"
          className="tiro-tasto press"
          aria-pressed={!muted}
          aria-label="Suoni"
          onClick={() => {
            game.current?.sound.mute(!muted);
            setMuted(!muted);
          }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
            {muted ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.5a8 8 0 0 1 0 11" />}
          </svg>
        </button>
      </header>

      <p className="tiro-parola display" aria-live="polite">
        {word && (
          <span key={word.n} data-esito={word.grade}>
            {T[word.grade]}
          </span>
        )}
      </p>
      {state === "carica" && <p className="tiro-attesa">Si accendono le luci…</p>}
      {state === "niente" && <p className="tiro-attesa">Questo telefono non riesce ad aprire la palestra in 3D.</p>}

      <div className="tiro-comandi">
        {state === "pronto" && hud.made === 0 && <p>{T.aiuto}</p>}
        <div className="linguette" role="group" aria-label="Da dove tiri">
          {DISTANCES.map((d) => (
            <button key={d.id} type="button" aria-pressed={d.id === distance.id} onClick={() => game.current?.go(d)}>
              {d.nome}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
