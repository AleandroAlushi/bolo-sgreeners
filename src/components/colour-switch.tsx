"use client";

import { useSyncExternalStore } from "react";
import { lightEffects, onEffects, setEffects } from "@/components/scene/pace";
import { COLOURS, COLOUR_KEY, type Colour } from "@/lib/theme";

const EVENT = "sg-colore";
const read = (): Colour => (document.documentElement.dataset.colore as Colour | undefined) ?? "verde";
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
};
function choose(c: Colour) {
  const { dataset } = document.documentElement;
  if (c === "verde") delete dataset.colore;
  else dataset.colore = c;
  try {
    localStorage.setItem(COLOUR_KEY, c);
  } catch {
    /* navigazione privata: vale per questa visita */
  }
  window.dispatchEvent(new Event(EVENT));
}
/** Il colore del sito: uno dei tre del logo, scelto da chi visita e ricordato sul telefono. */
export const useColour = () => useSyncExternalStore(subscribe, read, () => "verde" as Colour);

/** In alto: un tocco passa al colore dopo. */
export function ColourButton() {
  const now = useColour();
  const next = COLOURS[(COLOURS.findIndex((c) => c.id === now) + 1) % COLOURS.length];
  return (
    <>
    <button type="button" className="colore-tasto press" aria-label={`Colore del sito: ${now}. Passa ${next.id[0] === "a" ? "ad" : "a"} ${next.id}`} onClick={() => choose(next.id)}>
      <span aria-hidden>
        {COLOURS.map((c) => (
          <i key={c.id} data-scelto={c.id === now ? "" : undefined} style={{ background: c.dot }} />
        ))}
      </span>
    </button>
    <span className="sr-only" role="status">
      Colore {now}
    </span>
    </>
  );
}

/** Nel menu: ponte e maglie si muovono, oppure restano ferme (per i telefoni che faticano). */
export function EffectsSwitch() {
  const light = useSyncExternalStore(onEffects, lightEffects, () => false);
  return (
    <button type="button" className="effetti-tasto press" role="switch" aria-checked={!light} onClick={() => setEffects(!light)}>
      <span>
        <strong>Ponte e maglie in movimento</strong>
        {light ? "Spento: il sito è più leggero" : "Spegnilo se il telefono va a scatti"}
      </span>
      <i aria-hidden />
    </button>
  );
}

/** Nel menu: i tre colori, con il nome. */
export function ColourPicker() {
  const now = useColour();
  return (
    <div className="colore-scelta" role="group" aria-label="Colore del sito">
      {COLOURS.map((c) => (
        <button key={c.id} type="button" className="press" aria-pressed={c.id === now} onClick={() => choose(c.id)}>
          <i aria-hidden style={{ background: c.dot }} />
          {c.name}
        </button>
      ))}
    </div>
  );
}
