"use client";

import { useColour } from "@/components/colour-switch";

/** Da aumentare quando si rifanno le immagini: i telefoni le tengono una settimana (next.config.ts). */
const VERSION = 2;

export type ArtName = "profilo" | "area" | "archivio" | "giocatori" | "sempre" | "idee" | "squadra" | "calendario" | "classifica";

/** Le immagini delle funzioni (public/scene/menu), composte con gli stessi materiali delle scene, nel colore scelto. */
export function MenuArt({ name, className }: { name: ArtName; className?: string }) {
  const colour = useColour();
  return (
    <span className={`art ${className ?? ""}`} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- immagini già piccole */}
      <img src={`/scene/menu/${name}${colour === "arancio" ? "" : `-${colour}`}.webp?v=${VERSION}`} alt="" width={320} height={240} loading="lazy" draggable={false} />
    </span>
  );
}
