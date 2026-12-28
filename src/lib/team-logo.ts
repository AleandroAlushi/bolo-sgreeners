import { publicMediaUrl } from "./media";
import ready from "./stemmi.json";

const READY: Record<string, string> = ready;
const FOLDER = "/scene/stemmi/";

/**
 * Lo stemma di una squadra, dal percorso nel bucket "media" (o da un indirizzo già pronto). Se è stato ritagliato
 * (scripts/stemmi/ritaglia.py) è un tondo già pieno, da mostrare a tutta grandezza; se no è l'originale, di qualunque forma.
 */
export function teamLogo(path: string | null | undefined): { src: string; round: boolean } | null {
  if (!path) return null;
  if (path.startsWith(FOLDER)) return { src: path, round: true };
  // l'impronta dell'originale in fondo al nome: uno stemma nuovo ne ha un'altra, e non prende il ritaglio vecchio
  const name = READY[/-([0-9a-f]{8})\.\w+$/.exec(path)?.[1] ?? ""];
  return name ? { src: `${FOLDER}${name}.webp`, round: true } : { src: publicMediaUrl(path)!, round: false };
}
