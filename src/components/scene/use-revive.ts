"use client";

import { useCallback, useState } from "react";

/**
 * Il telefono può chiudere un disegno WebGL (poca memoria, app a lungo in secondo piano) e la tela resta
 * vuota. `watch` se ne accorge e cambia `life`: l'effetto che ha creato il disegno, con `life` fra le sue
 * dipendenze, si pulisce e lo rifà. Se la chiusura è voluta la tela è già fuori dalla pagina e non succede niente.
 */
export function useRevive() {
  const [life, setLife] = useState(0);
  const watch = useCallback((canvas: HTMLCanvasElement) => {
    canvas.addEventListener("webglcontextlost", (e) => {
      if (!canvas.isConnected) return;
      e.preventDefault();
      const again = () => {
        if (document.visibilityState !== "visible") return;
        document.removeEventListener("visibilitychange", again);
        setLife((n) => n + 1);
      };
      document.addEventListener("visibilitychange", again);
      setTimeout(again, 250);
    });
  }, []);
  return { life, watch };
}
