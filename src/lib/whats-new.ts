/**
 * Novità della versione del sito, mostrate una volta sola (per telefono) nella finestra "Novità".
 * Per un aggiornamento nuovo: cambia `id` (es. la data) e la lista. Testi brevi, per chi usa il sito,
 * senza dettagli tecnici. Con `id` uguale la finestra non riappare a chi l'ha già vista.
 */
export interface WhatsNewItem {
  emoji: string;
  title: string;
  text: string;
  /** pagina della stagione in corso da aprire ("classifica" → /stagioni/<stagione>/classifica) */
  section?: "classifica" | "statistiche" | "calendario" | "squadra" | "giornate";
}

export const WHATS_NEW: { id: string; date: string; items: WhatsNewItem[] } = {
  id: "2026-12-12",
  date: "12 dicembre 2026",
  items: [
    {
      emoji: "📅",
      title: "Giornate del girone",
      text: "Nel calendario c'è \"Giornate del girone\": tutti i risultati del nostro girone, giornata per giornata.",
      section: "giornate",
    },
    {
      emoji: "🏀",
      title: "Le partite delle altre squadre",
      text: "Tocca una partita per vedere parziali, classifica delle due squadre e scontri diretti.",
    },
    {
      emoji: "👆",
      title: "Squadre e risultati da toccare",
      text: "Dalla partita tocchi una squadra e apri la sua scheda; dalla scheda tocchi un risultato e apri la partita.",
    },
  ],
};
