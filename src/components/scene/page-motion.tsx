"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { lessMotion } from "./use-scene";

/*
 * Il passaggio fra le pagine: quella vecchia sparisce subito, quella nuova entra con un movimento breve.
 * La direzione è sul link toccato, data-verso="avanti" o "indietro" (la barra in basso: sezione a destra
 * o a sinistra di quella aperta); senza, la pagina sale dal basso.
 * Niente ViewTransition: su iPhone le due pagine restavano ferme una sopra l'altra per mezzo secondo
 * (26/12/2026), e fotografarle intere costa memoria.
 */
const FROM: Record<string, string> = { avanti: "translateX(1.75rem)", indietro: "translateX(-1.75rem)" };

/**
 * Da dove entra la prossima pagina. La decide il link toccato e vale una volta sola: aprendo il sito o
 * tornando indietro (dove il browser fa già il suo movimento) è null e non si muove niente.
 */
let from: string | null = null;

if (typeof document !== "undefined") {
  document.addEventListener(
    "click",
    (e) => {
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      if (a) from = FROM[a.dataset.verso ?? ""] ?? "translateY(1rem)";
    },
    true,
  );
}

export function PageMotion({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // gira anche quando Next rimostra una pagina già visitata, che teneva nascosta
  useLayoutEffect(() => {
    // dalla Home a una stagione le cornici sono due, una dentro l'altra: si muove solo quella interna, la prima
    const start = from;
    from = null;
    if (!start || lessMotion()) return;
    const move = ref.current?.animate(
      [
        { opacity: 0.2, transform: start },
        { opacity: 1, transform: "none" },
      ],
      { duration: 260, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
    );
    return () => move?.cancel();
  }, []);
  return <div ref={ref}>{children}</div>;
}
