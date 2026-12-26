export type ArtName = "profilo" | "area" | "archivio" | "giocatori" | "sempre" | "idee" | "squadra" | "calendario" | "classifica" | "gioco";

/** Le immagini delle funzioni (public/scene/menu), composte con gli stessi materiali delle scene. */
export function MenuArt({ name, className }: { name: ArtName; className?: string }) {
  return (
    <span className={`art ${className ?? ""}`} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element -- immagini già piccole */}
      <img src={`/scene/menu/${name}.webp`} alt="" width={320} height={240} loading="lazy" draggable={false} />
    </span>
  );
}
