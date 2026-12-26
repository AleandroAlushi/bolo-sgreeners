"use client";

import { useEffect, useRef, useState } from "react";
import { Icona } from "@/components/scene/icona";
import { shopReady } from "@/game/tiro/career";
import { CONFIG, PLACES, byId } from "@/game/tiro/config";
import { useSave, useTiro, type Screen } from "./context";
import { Paste, Photo } from "./parts";

/** L'orologio del negozio: basta guardarlo ogni tanto. */
export function useNow(every = 5000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(id);
  }, [every]);
  return now;
}

/** la voce da cui si è usciti: tornando, chi usa la tastiera riparte da lì */
let door: Screen | null = null;

export function Menu() {
  const { player, go: leave } = useTiro();
  const panel = useRef<HTMLDivElement>(null);
  const go = (s: Screen) => {
    door = s;
    leave(s);
  };
  useEffect(() => {
    if (door) panel.current?.querySelector<HTMLElement>(`[data-porta="${door}"]`)?.focus({ preventScroll: true });
  }, []);
  const save = useSave();
  const now = useNow();
  const place = byId(PLACES, save.campetto);
  const waiting = shopReady(save, now);
  const record = save.numeri.record[place.id];
  const doors: { to: Screen; name: string; note: string }[] = [
    { to: "migliora", name: "Migliora", note: "Tiro e campetto" },
    { to: "campetti", name: "Campetti", note: `${save.aperti.length} su ${PLACES.length}` },
    { to: "spogliatoio", name: "Spogliatoio", note: "Palloni, scarpe, cappelli" },
    { to: "negozio", name: "Negozio", note: waiting > 0 ? "C'è da incassare" : "Guadagna anche da chiuso" },
  ];
  return (
    <>
      <div className="tiro-insegna">
        <h1 className="display murale">{CONFIG.nome}</h1>
        <p>{place.nome}</p>
      </div>
      <section className="tiro-menu" aria-label="Menu del gioco">
        <div ref={panel} className="tiro-chi pannello">
          <button type="button" data-porta="giocatore" className="tiro-scelto press" onClick={() => go("giocatore")} aria-label={`Tira ${player!.name}. Cambia giocatore`}>
            <Photo player={player!} />
            <span>
              <b className="display">
                {player!.name} <i>{player!.number}</i>
              </b>
              <small>Cambia giocatore</small>
            </span>
          </button>
          <button type="button" data-porta="carriera" className="bottone" onClick={() => go("carriera")}>
            Gioca
          </button>
          {record ? (
            <p className="tiro-record">
              Il tuo record qui: <Paste n={record} size={20} />
            </p>
          ) : null}
          <ul className="tiro-porte">
            {doors.map((d) => (
              <li key={d.to}>
                <button type="button" data-porta={d.to} onClick={() => go(d.to)} data-avviso={d.to === "negozio" && waiting > 0 ? "" : undefined}>
                  <b>{d.name}</b>
                  <small>{d.note}</small>
                </button>
              </li>
            ))}
          </ul>
          <div className="tiro-amici">
            <button type="button" data-porta="sfida" onClick={() => go("sfida")}>
              <Icona name="fischietto" size={38} />
              <b>Sfida un amico</b>
            </button>
            <button type="button" data-porta="bolo" onClick={() => go("bolo")}>
              <Icona name="mattone" size={38} />
              <b>Gara a {CONFIG.bolo.parola}</b>
            </button>
            <button type="button" data-porta="classifica" onClick={() => go("classifica")}>
              <Icona name="coppa" size={38} />
              <b>Classifica</b>
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
