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
  section?: "classifica" | "statistiche" | "calendario" | "squadra";
}

export const WHATS_NEW: { id: string; date: string; items: WhatsNewItem[] } = {
  id: "2026-12-11-2",
  date: "11 dicembre 2026",
  items: [
    {
      emoji: "🔒",
      title: "Statistiche a sorpresa",
      text: "Dopo la partita le statistiche dei giocatori restano nascoste finché il coach non le sblocca: prima si indovina chi ha fatto di più, poi si guarda.",
    },
    {
      emoji: "✏️",
      title: "Correzioni in diretta",
      text: "Per chi prende le statistiche: tocca un'azione del registro per cambiarla (es. rimbalzo → tiro) o per cambiare giocatore.",
    },
    {
      emoji: "⏱️",
      title: "Orologio a mano",
      text: "Per chi prende le statistiche: con la ✎ accanto all'orologio fermo scrivi direttamente minuti e secondi.",
    },
  ],
};

