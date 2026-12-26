"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { rampColour } from "./scene/ramp";

export interface MatchTab {
  id: string;
  label: string;
  body: ReactNode;
}

const EVENT = "sg-scheda";
const listen = (cb: () => void) => {
  for (const e of [EVENT, "hashchange", "popstate"]) window.addEventListener(e, cb);
  return () => {
    for (const e of [EVENT, "hashchange", "popstate"]) window.removeEventListener(e, cb);
  };
};

/**
 * Le schede della partita: assi di vetro come quelle del ponte, ferme in cima mentre si scorre. La prima ha il banner; nelle
 * altre al suo posto c'è il risultato in piccolo (`score`), così il contenuto comincia subito. La scheda aperta sta
 * nell'indirizzo (#box-score): si può mandare a qualcuno, e tornando indietro la si ritrova.
 */
export function MatchTabs({ tabs, score }: { tabs: MatchTab[]; score: ReactNode }) {
  const hash = useSyncExternalStore(
    listen,
    () => window.location.hash.slice(1),
    () => "",
  );
  const at = Math.max(0, tabs.findIndex((t) => t.id === hash));
  const [seen, setSeen] = useState<string[]>([]);
  const [way, setWay] = useState(1);
  const top = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  // quando le assi si fermano sotto la testata, dietro ci va un po' di buio
  useEffect(() => {
    const mark = top.current;
    if (!mark) return;
    const io = new IntersectionObserver(([e]) => bar.current?.toggleAttribute("data-ferme", !e.isIntersecting && e.boundingClientRect.top < 200), { rootMargin: "-60px 0px 0px" });
    io.observe(mark);
    return () => io.disconnect();
  }, []);

  const open = useCallback(
    (i: number) => {
      if (i === at) return;
      setWay(i > at ? 1 : -1);
      // chi è già stato aperto resta pronto; gli altri si preparano al primo tocco
      setSeen((s) => [...new Set([...s, tabs[at].id, tabs[i].id])]);
      window.history.replaceState(null, "", i === 0 ? window.location.pathname + window.location.search : `#${tabs[i].id}`);
      window.dispatchEvent(new Event(EVENT));
      // se si era in fondo, la scheda nuova comincia dall'inizio
      const y = top.current!.getBoundingClientRect().top - 56;
      if (y < 0) window.scrollTo({ top: window.scrollY + y, behavior: "instant" });
    },
    [at, tabs],
  );
  const keys = (e: KeyboardEvent) => {
    const to = { ArrowRight: (at + 1) % tabs.length, ArrowLeft: (at + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    open(to);
    (bar.current!.children[to] as HTMLElement).focus();
  };

  if (tabs.length < 2) return tabs[0]?.body ?? null;
  return (
    <>
      <div ref={top} />
      <div ref={bar} role="tablist" aria-label="Sezioni della partita" className="schede-assi" onKeyDown={keys}>
        {tabs.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`scheda-${t.id}`}
            aria-selected={i === at}
            aria-controls={`corpo-${t.id}`}
            tabIndex={i === at ? 0 : -1}
            className="display"
            style={{ ["--asse" as string]: rampColour(i / (tabs.length - 1)) }}
            onClick={() => open(i)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {at > 0 && score}
      {tabs.map(
        (t, i) =>
          (i === 0 || i === at || seen.includes(t.id)) && (
            <div
              key={t.id}
              role="tabpanel"
              id={`corpo-${t.id}`}
              aria-labelledby={`scheda-${t.id}`}
              className="scheda"
              data-verso={way < 0 ? "indietro" : undefined}
              // scritto nello stile e non con "hidden": le regole della stanza (scene.css) guardano display: none
              style={i === at ? undefined : { display: "none" }}
            >
              {t.body}
            </div>
          ),
      )}
    </>
  );
}
