export type IconaName = "campanella" | "coppa" | "lucchetto" | "segnaposto" | "cronometro" | "fischietto" | "cornetto" | "torta" | "mattone";

/**
 * Icone del palazzetto (public/scene/icone, scripts/scene/icons.mts): oggetti veri con la stessa luce
 * del pallone, al posto delle emoji del telefono. Da usare con misura, dove aiutano a capire.
 */
export function Icona({ name, size = 48, className }: { name: IconaName; size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- immagini da 4 KB
  return <img src={`/scene/icone/${name}.webp`} alt="" width={size} height={size} className={`icona icona-${name} ${className ?? ""}`} draggable={false} />;
}
