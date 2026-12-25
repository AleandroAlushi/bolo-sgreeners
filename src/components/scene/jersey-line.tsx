"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";
import { hangShirts, type Line } from "./cloth-line";
import { useRevive } from "./use-revive";
import { lessMotion } from "./use-scene";

export interface HungJersey {
  id: string;
  href: string;
  name: string;
  number?: string;
  /** maglietta dello staff: il ruolo in una parola */
  staff?: string;
}

/** pixel per un'unità di stoffa; quanto sono larghe canotta e maglietta (il busto è uguale, la maglietta ha le maniche) */
const UNIT = 96;
const WIDTH = { canotta: 1.8, maglietta: 2.7 };
const HEIGHT = 348;
const TOP = 34;
const DIP = 20;
const GAP = 14;

/**
 * Lo spogliatoio: le maglie appese a una corda, in stoffa simulata (cloth-line.ts). Scorrendo restano
 * indietro e dondolano, a toccarle si muovono; un tocco apre il profilo.
 */
export function JerseyLine({ jerseys }: { jerseys: HungJersey[] }) {
  const road = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const line = useRef<Line | null>(null);
  const { life, watch } = useRevive();

  const { spots, width, hooks } = useMemo(() => {
    const wides = jerseys.map((j) => WIDTH[j.staff ? "maglietta" : "canotta"] * UNIT);
    const spots = wides.map((wide, i) => ({ wide, x: 26 + wides.slice(0, i).reduce((s, w) => s + w + GAP, 0) + wide / 2 }));
    const at = 26 + wides.reduce((s, w) => s + w + GAP, 0);
    // un gancio ogni quattro maglie, nello spazio fra l'una e l'altra
    const hooks = [-6, ...spots.flatMap((s, i) => (i % 4 === 3 && i < spots.length - 1 ? [s.x + s.wide / 2 + GAP / 2] : [])), at + 18];
    return { spots, width: at + 12, hooks };
  }, [jerseys]);

  useEffect(() => {
    const el = road.current!;
    // un canvas nuovo ogni volta: un contesto WebGL chiuso non si riapre
    const c = document.createElement("canvas");
    stage.current!.append(c);
    watch(c);
    const rope = (x: number) => {
      const i = Math.max(0, Math.min(hooks.length - 2, hooks.findLastIndex((h) => h <= x)));
      const u = (x - hooks[i]) / (hooks[i + 1] - hooks[i]);
      return TOP + 4 * DIP * u * (1 - u);
    };
    let l: Line | null = null;
    try {
      l = hangShirts(
        c,
        jerseys.map((j, i) => ({
          x: spots[i].x,
          print: { kind: j.staff ? "maglietta" : "canotta", name: j.name, number: j.number, role: j.staff },
        })),
        { unit: UNIT, rope, span: [hooks[0] - 60, hooks[hooks.length - 1] + 60], hooks, calm: lessMotion() },
      );
    } catch (e) {
      console.warn("Maglie 3D non disponibili", e);
    }
    line.current = l;
    if (l) el.dataset.tela = "";
    const move = () => l?.scroll(el.scrollLeft);
    move();
    el.addEventListener("scroll", move, { passive: true });
    return () => {
      el.removeEventListener("scroll", move);
      delete el.dataset.tela;
      l?.destroy();
      c.remove();
      line.current = null;
    };
  }, [jerseys, spots, hooks, life, watch]);

  return (
    <div className="scena filo">
      <div ref={stage} className="filo-tela" style={{ height: HEIGHT }} aria-hidden />
      <div
        ref={road}
        className="strada"
        tabIndex={0}
        role="group"
        aria-label="Le maglie: scorri e tocca per aprire il profilo"
        onPointerDown={(e) => line.current?.touch(e.clientX, e.clientY)}
        onPointerMove={(e) => line.current?.touch(e.clientX, e.clientY)}
      >
        <ul style={{ width, height: HEIGHT }}>
          {jerseys.map((j, i) => (
            <li key={j.id} data-staff={j.staff ? "" : undefined} style={{ left: spots[i].x - spots[i].wide / 2, width: spots[i].wide }}>
              <Link href={j.href} aria-label={`${j.number ?? j.staff}, ${j.name}`} draggable={false}>
                {/* si vede solo dove il 3D non c'è */}
                <span className="display">
                  {j.number ?? j.staff}
                  <small>{j.name}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
