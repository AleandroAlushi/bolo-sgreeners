import type { ArtName } from "@/components/scene/menu-art";

/**
 * Novità della versione del sito, mostrate una volta sola (per telefono) nella finestra "Novità".
 * Per un aggiornamento nuovo: cambia `id` (es. la data) e la lista. Testi brevi, per chi usa il sito,
 * senza dettagli tecnici. Con `id` uguale la finestra non riappare a chi l'ha già vista.
 */
export interface WhatsNewItem {
  /** illustrazione accanto alla voce (components/scene/menu-art.tsx) */
  art: ArtName;
  title: string;
  text: string;
  /** pagina della stagione in corso da aprire ("classifica" → /stagioni/<stagione>/classifica) */
  section?: "classifica" | "statistiche" | "calendario" | "squadra" | "giornate";
  /** in alternativa, un indirizzo fisso (es. il gioco) */
  href?: string;
}

export const WHATS_NEW: { id: string; date: string; items: WhatsNewItem[] } = {
  id: "2026-12-25",
  date: "25 dicembre 2026",
  items: [
    { art: "archivio", title: "Benvenuti nel palazzetto", text: "Il sito è tutto nuovo. Nella home la stagione è un ponte: trascina il dito e il pallone salta da una partita all'altra." },
    { art: "sempre", title: "I top 5 in campo", text: "Punti, rimbalzi, assist, recuperi e stoppate: i migliori cinque nella nostra palestra, per la stagione e per ogni partita.", section: "statistiche" },
    { art: "squadra", title: "La squadra per ruolo", text: "Dai playmaker ai centri, tutti ai loro posti, e sotto lo spogliatoio con le maglie.", section: "squadra" },
    { art: "calendario", title: "Calendario e tabellone", text: "Più alto il rimbalzo, più largo lo scarto. E nelle partite puoi rivivere tutti i canestri.", section: "calendario" },
    { art: "area", title: "Un menu nuovo", text: "In alto a sinistra: profilo, area squadra, archivio e segnalazioni." },
  ],
};
