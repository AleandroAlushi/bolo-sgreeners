"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createBridge, plankColour, type Bridge } from "./bridge-gl";
import type { SceneGame } from "./games";
import { lightEffects } from "./pace";
import { TEAM_BLADES } from "./team-blades";
import { useRevive } from "./use-revive";
import { lessMotion } from "./use-scene";

const NONE: string[] = [];

/**
 * Il ponte della stagione: un'asse di vetro per partita, retta dalle lame con i giocatori. Il pallone rimbalza fino
 * all'ultima giocata, poi segue il dito; l'etichetta sotto è legata all'asse scelta.
 */
export function SeasonBridge({ games, words, team = false }: { games: SceneGame[]; /** scritte sul nastro del ponte, la prima in bianco */ words: string[]; /** con i giocatori di oggi nelle lame */ team?: boolean }) {
  const last = Math.max(0, games.findLastIndex((g) => g.own !== null));
  const [picked, setPicked] = useState(last);
  const stage = useRef<HTMLDivElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const bridge = useRef<Bridge | null>(null);
  /** dove sta il dito: se la vista scorre sotto un dito fermo, cambia anche l'asse */
  const finger = useRef<number | null>(null);
  const { life, watch } = useRevive();
  const line = words.join("|");

  const pick = (i: number) => {
    if (i === picked) return;
    setPicked(i);
    bridge.current?.pick(i);
  };
  const pickRef = useRef(pick);
  useEffect(() => {
    pickRef.current = pick;
  });

  useEffect(() => {
    const root = document.documentElement;
    const intro = root.dataset.intro !== undefined && performance.now() < 2400;
    // un canvas nuovo ogni volta: un contesto WebGL chiuso non si riapre
    const canvas = document.createElement("canvas");
    stage.current!.append(canvas);
    watch(canvas);
    let b: Bridge | null = null;
    try {
      b = createBridge(canvas, games, {
        players: team ? TEAM_BLADES : NONE,
        words: line.split("|"),
        calm: lessMotion() || lightEffects(),
        wait: intro ? 1900 : 350,
        onMove: (x, up) => {
          tag.current?.style.setProperty("--x", `${x.toFixed(1)}px`);
          tag.current?.style.setProperty("--su", `${up.toFixed(1)}px`);
          if (finger.current !== null) pickRef.current(b!.at(finger.current));
        },
      });
    } catch (e) {
      // senza 3D restano i risultati e la scelta con il dito o la tastiera
      console.warn("Ponte 3D non disponibile", e);
    }
    bridge.current = b;
    return () => {
      b?.destroy();
      canvas.remove();
      bridge.current = null;
    };
  }, [games, life, watch, team, line]);

  const drop = () => {
    finger.current = null;
    bridge.current?.hold(false);
  };
  const g = games[picked];
  if (!g) return null;
  const done = g.own !== null;
  return (
    <div className="ponte">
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
          finger.current = e.clientX;
          bridge.current?.hold(true);
          pick(bridge.current?.at(e.clientX) ?? picked);
        }}
        onPointerMove={(e) => {
          if (finger.current === null) return;
          finger.current = e.clientX;
          pick(bridge.current?.at(e.clientX) ?? picked);
        }}
        onPointerUp={drop}
        onPointerCancel={drop}
      />
      <div ref={tag} className="ponte-filo" style={{ ["--asse" as string]: plankColour(games, picked) }}>
        <Link href={`/partite/${g.id}`} className="ponte-targa press">
          <span className="display">{g.opponent}</span>
          <strong className="display tabular-nums" data-esito={done ? (g.own! > g.opp! ? "W" : "L") : undefined}>
            {done ? `${g.own}–${g.opp}` : (g.time ?? "")}
          </strong>
          <small>
            <span className="ponte-giorno">{g.date.split(" ")[0]} </span>
            {g.date.split(" ").slice(1).join(" ")}, {g.home ? "in casa" : "in trasferta"}
          </small>
        </Link>
      </div>
    </div>
  );
}
