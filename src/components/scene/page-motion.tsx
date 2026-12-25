import { ViewTransition, type ReactNode } from "react";

/*
 * Il passaggio fra le pagine. "avanti" e "indietro" li decide la barra in basso (sezione a destra o
 * a sinistra di quella aperta); tutto il resto entra dal basso. Gli stili sono in scene.css (.via-*).
 */
const ENTRA = { avanti: "via-avanti", indietro: "via-indietro", default: "via-pagina" };

export function PageMotion({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter={ENTRA} exit={ENTRA} default="none">
      <div className="page-enter">{children}</div>
    </ViewTransition>
  );
}
