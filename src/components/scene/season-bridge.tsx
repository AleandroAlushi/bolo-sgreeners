"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createBridge, type Bridge } from "./bridge-gl";
import type { SceneGame } from "./games";
import { lessMotion } from "./use-scene";

/**
 * Il ponte della stagione davanti a Bologna: un'asse di legno per partita giocata, più bassa se
 * persa; dove si deve ancora giocare c'è solo la struttura. All'apertura il pallone rimbalza fino
 * all'ultima partita, poi segue il dito. Tema chiaro: Bologna di giorno; scuro: al tramonto.
 */
export function SeasonBridge({ games, children }: { games: SceneGame[]; children?: ReactNode }) {
  const last = Math.max(0, games.findLastIndex((g) => g.own !== null));
  const [picked, setPicked] = useState(last);
  const stage = useRef<HTMLDivElement>(null);
  const bridge = useRef<Bridge | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    const mood = () => (root.dataset.theme === "light" ? "day" : "dusk");
    const intro = root.dataset.intro !== undefined && performance.now() < 2400;
    // un canvas nuovo ogni volta: un contesto WebGL chiuso non si riapre
    const canvas = document.createElement("canvas");
    stage.current!.append(canvas);
    const top = parseFloat(getComputedStyle(stage.current!).getPropertyValue("--cielo")) || 0;
    let b: Bridge | null = null;
    try {
      b = createBridge(canvas, games, { mood: mood(), top, calm: lessMotion(), wait: intro ? 1900 : 350 });
    } catch (e) {
      // senza 3D restano la foto, i risultati e la scelta con il dito o la tastiera
      console.warn("Ponte 3D non disponibile", e);
    }
    bridge.current = b;
    const seen = new MutationObserver(() => b?.mood(mood()));
    seen.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      seen.disconnect();
      b?.destroy();
      canvas.remove();
      bridge.current = null;
    };
  }, [games]);

  const pick = (i: number) => {
    if (i === picked) return;
    setPicked(i);
    bridge.current?.pick(i);
  };
  const g = games[picked];
  if (!g) return null;
  const done = g.own !== null;
  return (
    <div className="ponte">
      <div className="ponte-vista">
        {children}
      <div
        ref={stage}
          className="ponte-tela"
        role="slider"
        tabIndex={0}
        aria-label="Partite della stagione"
        aria-valuemin={1}
        aria-valuemax={games.length}
        aria-valuenow={picked + 1}
        aria-valuetext={`${g.opponent}, ${g.date}${done ? `, ${g.own} a ${g.opp}` : ""}`}
        onKeyDown={(e) => {
          const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
          if (!d) return;
          e.preventDefault();
          pick(Math.min(games.length - 1, Math.max(0, picked + d)));
        }}
        // il tocco non lascia il riquadro del focus, che serve solo a chi usa la tastiera
        onMouseDown={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pick(bridge.current?.at(e.clientX, e.clientY) ?? picked);
        }}
        onPointerMove={(e) => e.buttons > 0 && pick(bridge.current?.at(e.clientX, e.clientY) ?? picked)}
        />
      </div>
      <Link href={`/partite/${g.id}`} className="ponte-lettura press">
        <span className="ponte-chi">{g.opponent}</span>
        <span>
          {g.date}
          {g.home ? ", in casa" : ", in trasferta"}
        </span>
        <strong className="display tabular-nums">{done ? `${g.own}–${g.opp}` : (g.time ?? "")}</strong>
      </Link>
    </div>
  );
}
