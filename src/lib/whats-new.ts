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
  id: "2026-12-26",
  date: "26 dicembre 2026",
  items: [
    { art: "archivio", title: "Benvenuti nel palazzetto", text: "Il sito è tutto nuovo, con lo stile delle nostre grafiche. Nella home la stagione è un ponte di vetro retto dai giocatori: passa il dito sulle assi e il pallone salta da una partita all'altra." },
    { art: "classifica", title: "Più veloce", text: "Giocatori, classifica e calendario si aprono prima, anche con poca rete." },
    { art: "sempre", title: "I migliori in campo", text: "Il primo di ogni statistica nella nostra palestra, poi i top 5. Anche di tutte le stagioni insieme.", section: "statistiche" },
    { art: "squadra", title: "La squadra e lo spogliatoio", text: "Ogni giocatore nella sua lama di vetro, con il video che si muove, e le maglie appese in stoffa vera: scorrile e dondolano.", section: "squadra" },
    { art: "calendario", title: "Il banner della partita", text: "Un telo vero con risultato o conto alla rovescia: scaglia il pallone e guarda come si piega. Prima di giocare trovi le due squadre a confronto e i precedenti, dopo puoi rivivere tutti i canestri.", section: "calendario" },
    { art: "area", title: "Un menu nuovo", text: "In alto a sinistra: profilo, area squadra, archivio e segnalazioni." },
  ],
};
