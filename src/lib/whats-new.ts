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
  id: "2026-12-27",
  date: "27 dicembre 2026",
  items: [
    { art: "gioco", title: "Arriva Solo retina", text: "Il gioco degli Sgreeners: scegli un giocatore, tieni premuto e lascia sul verde. Si parte dal cortile e si arriva al ponte.", href: "/gioco" },
    { art: "calendario", title: "Sfida un amico", text: "Dieci tiri, poi mandi il link: chi lo apre tira dagli stessi posti. Ogni lunedì riparte la classifica.", href: "/gioco" },
    { art: "squadra", title: "Una partita a BOLO", text: "Chi segna obbliga l'altro a rifare lo stesso tiro. Contro il computer, passandosi il telefono o con un link.", href: "/gioco" },
  ],
};
