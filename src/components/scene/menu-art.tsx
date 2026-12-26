"use client";

import { useColour } from "@/components/colour-switch";

export type ArtName = "profilo" | "area" | "archivio" | "giocatori" | "sempre" | "idee" | "squadra" | "calendario" | "classifica";

/** Le immagini delle funzioni (public/scene/menu), composte con gli stessi materiali delle scene, nel colore scelto. */
export function MenuArt({ name, className }: { name: ArtName; className?: string }) {
  const colour = useColour();
  return (
    <span className={`art ${className ?? ""}`} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- immagini già piccole */}
      <img src={`/scene/menu/${name}${colour === "arancio" ? "" : `-${colour}`}.webp`} alt="" width={320} height={240} loading="lazy" draggable={false} />
    </span>
  );
}
