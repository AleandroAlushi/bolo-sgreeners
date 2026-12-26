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
  date: "26 dicembre 2026",
  items: [
    { art: "archivio", title: "Scegli il tuo colore", text: "Verde, azzurro o arancio, come nel logo: cambia tutto il palazzetto. Tocca i tre pallini in alto, o aprili dal menu." },
    { art: "squadra", title: "Un carattere tutto nostro", text: "Titoli, numeri e testi hanno un carattere nuovo, nato da quello disegnato da Tommaso Pedretti." },
    { art: "giocatori", title: "I soprannomi sulle maglie", text: "Nello spogliatoio ogni maglia ha il nome vero, quello stampato dietro.", section: "squadra" },
    { art: "classifica", title: "Più veloce", text: "Maglie e ponte sono più leggeri. Se il tuo telefono va ancora a scatti, spegni il movimento dal menu." },
  ],
};
