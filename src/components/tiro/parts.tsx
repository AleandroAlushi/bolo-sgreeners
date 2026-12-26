"use client";

import type { ReactNode } from "react";
import { useDialogFocus } from "@/components/use-dialog-focus";
import { CONFIG, type Distance } from "@/game/tiro/config";

/** Un foglio in basso: sopra si continua a vedere il campo. */
export function Sheet({ title, children, onBack }: { title: string; children: ReactNode; onBack?: () => void }) {
  const ref = useDialogFocus<HTMLElement>();
  return (
    <section ref={ref} className="tiro-foglio pannello" aria-label={title} onKeyDown={(e) => e.key === "Escape" && onBack?.()}>
      <header>
        <h2 className="display">{title}</h2>
        {onBack && (
          <button type="button" className="tasto-piccolo press" onClick={onBack}>
            Indietro
          </button>
        )}
      </header>
      <div className="tiro-foglio-corpo">{children}</div>
    </section>
  );
}

/** la barra della forza: sale con il dito. Verde = retina, viola = tabellone */
export function Force({ d, bonus }: { d: Distance; bonus: number }) {
  const { verde, viola } = CONFIG.gesto;
  const band = (mid: number, half: number) => ({ bottom: `${((mid - half) * 100).toFixed(2)}%`, height: `${(half * 200).toFixed(2)}%` });
  return (
    <>
      <span className="tiro-forza-canale">
        <i className="tiro-forza-piena" />
        <i className="tiro-forza-verde" style={band(d.forza, verde)} />
        <i className="tiro-forza-viola" style={band(d.forza + viola.sopra, viola.mezza)} />
      </span>
      <b className="tiro-forza-segno" />
      <em style={{ bottom: `${d.forza * 100}%` }} data-colore="verde">
        Perfetto
      </em>
      <em style={{ bottom: `${(d.forza + viola.sopra) * 100}%` }} data-colore="viola" data-acceso={bonus ? "" : undefined}>
        {bonus ? `Tabellone +${bonus}` : "Tabellone"}
      </em>
    </>
  );
}
