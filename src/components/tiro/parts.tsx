"use client";

import type { ReactNode } from "react";
import { Figure } from "@/components/scene/figure";
import { Icona } from "@/components/scene/icona";
import { useDialogFocus } from "@/components/use-dialog-focus";
import type { Player } from "@/game/tiro/career";
import { CONFIG, METER, type Distance } from "@/game/tiro/config";
import { useTiro } from "./context";

export const num = (n: number) => n.toLocaleString("it-IT");
/** tante paste, con il cornetto accanto */
export function Paste({ n, size = 26, plus = false }: { n: number; size?: number; plus?: boolean }) {
  return (
    <span className="tiro-paste display" role="img" aria-label={`${num(n)} ${n === 1 ? CONFIG.moneta.una : CONFIG.moneta.tante}`}>
      <Icona name="cornetto" size={size} />
      <span aria-hidden>
        {plus ? "+" : ""}
        {num(n)}
      </span>
    </span>
  );
}

export function Photo({ player, className }: { player: Player; className?: string }) {
  return (
    <span className={`tiro-foto ${className ?? ""}`}>
      <Figure slug={player.slug} name={player.name} photo={null} />
    </span>
  );
}

/** chi è lontano si sblocca vincendo l'Odissea nella pagina Squadra (odyssey.tsx) */
export function lockedAway(p: Player) {
  if (!p.away || new Date().toISOString().slice(0, 10) > p.away) return false;
  try {
    return localStorage.getItem(`sg-sbloccato-${p.slug}`) !== "1";
  } catch {
    return true;
  }
}

/** Un foglio in basso: sopra si continua a vedere il campo. */
export function Sheet({ title, children, back = "menu", tall = false }: { title: string; children: ReactNode; back?: Parameters<ReturnType<typeof useTiro>["go"]>[0] | null; tall?: boolean }) {
  const { go } = useTiro();
  const ref = useDialogFocus<HTMLElement>();
  return (
    <section ref={ref} className="tiro-foglio pannello" data-alto={tall ? "" : undefined} aria-label={title} onKeyDown={(e) => e.key === "Escape" && back && go(back)}>
      <header>
        <h2 className="display">{title}</h2>
        {back && (
          <button type="button" className="tasto-piccolo press" onClick={() => go(back)}>
            Indietro
          </button>
        )}
      </header>
      <div className="tiro-foglio-corpo">{children}</div>
    </section>
  );
}

export function Pips({ n, of, label }: { n: number; of: number; label: string }) {
  return (
    <span className="tiro-tacche" role="img" aria-label={`${label}: ${n} su ${of}`}>
      {Array.from({ length: of }, (_, i) => (
        <i key={i} data-piena={i < n ? "" : undefined} />
      ))}
    </span>
  );
}

/** la guida: un arco che sale accanto a chi tira. Raggio, apertura e misure del disegno, in pixel */
const R = 128;
const OPEN = 104;
export const [METER_W, METER_H] = [96, 236];
const CENTRE = [METER_W - 30 - R, METER_H / 2];
export const meterPoint = (u: number) => {
  const a = ((OPEN / 2 - u * OPEN) * Math.PI) / 180;
  return [CENTRE[0] + Math.cos(a) * R, CENTRE[1] + Math.sin(a) * R];
};
/** le zone si spostano (vento, ponte che oscilla) girando attorno al centro dell'arco */
export const meterTurn = (shift: number) => `rotate(${(-shift * OPEN).toFixed(2)} ${CENTRE[0]} ${CENTRE[1]})`;
const arc = (a: number, b: number) => {
  const [p, q] = [meterPoint(a), meterPoint(b)];
  return `M${p[0].toFixed(2)} ${p[1].toFixed(2)}A${R} ${R} 0 0 0 ${q[0].toFixed(2)} ${q[1].toFixed(2)}`;
};
export function Meter({ d }: { d: Distance }) {
  const full = d.tempo * METER;
  const zone = (half: number) => arc((d.tempo - half) / full, (d.tempo + half) / full);
  return (
    <svg viewBox={`0 0 ${METER_W} ${METER_H}`} width={METER_W} height={METER_H}>
      <path className="tiro-canale" d={arc(0, 1)} />
      <path className="tiro-fondo" d={arc(0, 1)} />
      <g>
        <path className="tiro-buono" d={zone(d.buono)} />
        <path className="tiro-perfetto" d={zone(d.perfetto)} />
      </g>
    </svg>
  );
}
