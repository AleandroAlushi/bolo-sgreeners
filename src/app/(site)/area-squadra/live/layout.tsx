import type { ReactNode } from "react";

/**
 * Statistiche live: si usano anche in orizzontale (iPad, telefono girato). Il segnale invisibile
 * data-allow-landscape spegne il messaggio "Gira il telefono in verticale" (vedi .rotate-hint).
 */
export default function LiveLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <span data-allow-landscape hidden />
      {children}
    </>
  );
}
