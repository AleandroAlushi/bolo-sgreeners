"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Look } from "./scene/bridge-gl";

/* SOLO PER LA PROVA (non va online): carattere e apertura si cambiano dal pannello in basso. */
const F = [["ora", "Com'è ora"], ["a", "Instagram A"], ["b", "Instagram B"]] as const;
const A = [["foto", "Com'è ora"], ["luci", "Luci"], ["palestra", "Palestra"], ["buio", "Buio"]] as const;
const read = (k: string, d: string) => (typeof window === "undefined" ? d : (localStorage.getItem(k) ?? d));
const sub = (cb: () => void) => {
  window.addEventListener("sg-prova", cb);
  return () => window.removeEventListener("sg-prova", cb);
};
export function useProva() {
  const font = useSyncExternalStore(sub, () => read("sg-prova-font", "b"), () => "b");
  const apertura = useSyncExternalStore(sub, () => read("sg-prova-apertura", "palestra"), () => "palestra") as Look;
  return { font, apertura };
}
const set = (k: string, v: string) => {
  localStorage.setItem(k, v);
  window.dispatchEvent(new Event("sg-prova"));
};

export function Prova() {
  const { font, apertura } = useProva();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    document.documentElement.dataset.font = font;
    document.documentElement.dataset.apertura = apertura;
  }, [font, apertura]);
  return (
    <div className="prova" data-open={open ? "" : undefined}>
      {open && (
        <div>
          <p>Carattere</p>
          <div>{F.map(([k, n]) => <button key={k} type="button" aria-pressed={k === font} onClick={() => set("sg-prova-font", k)}>{n}</button>)}</div>
          <p>Apertura (Home)</p>
          <div>{A.map(([k, n]) => <button key={k} type="button" aria-pressed={k === apertura} onClick={() => set("sg-prova-apertura", k)}>{n}</button>)}</div>
        </div>
      )}
      <button type="button" className="prova-apri" onClick={() => setOpen(!open)}>{open ? "Chiudi" : "Prova"}</button>
    </div>
  );
}
