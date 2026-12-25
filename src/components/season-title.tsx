"use client";

import { usePathname } from "next/navigation";

const SECTIONS: Record<string, string> = {
  calendario: "Calendario",
  classifica: "Classifica",
  giornate: "Giornate",
  squadra: "Squadra",
  statistiche: "Statistiche",
};

/**
 * Titolo della stagione in cima alle sue pagine. Per il lettore di schermo è il titolo della
 * pagina ("Classifica, stagione 2026-27"); nelle schede di una squadra o di una partita il titolo
 * vero è più sotto, quindi qui diventa un testo normale.
 */
export function SeasonTitle({ slug, className }: { slug: string; className?: string }) {
  const [, , , section, sub] = usePathname().split("/");
  const label = section === "squadra" && sub === "staff" ? "Staff" : section ? SECTIONS[section] : undefined;
  const Tag = (section === "classifica" || section === "giornate") && sub ? "p" : "h1";
  // la scheda di una squadra o di una partita ha la sua insegna: qui resta solo la stagione
  if (Tag === "p") return null;
  return (
    <Tag className={className}>
      {/* la stagione si vede nel selettore accanto */}
      {label ?? "Stagione"}
      <span className="sr-only">{label ? `, stagione ${slug}` : ` ${slug}`}</span>
    </Tag>
  );
}
