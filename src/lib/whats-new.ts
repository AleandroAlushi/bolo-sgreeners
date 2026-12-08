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
  id: "2026-12-10",
  date: "10 dicembre 2026",
  items: [
    {
      emoji: "🏆",
      title: "Tutti i gironi Silver",
      text: "In Classifica scegli il girone dalla tendina o guarda la classifica generale con tutte le 40 squadre.",
      section: "classifica",
    },
    {
      emoji: "🛣️",
      title: "Verso i playoff",
      text: "Il nostro percorso e il tabellone Super Silver come sarebbero se il campionato finisse oggi.",
      section: "classifica",
    },
    {
      emoji: "↕️",
      title: "Classifiche da ordinare",
      text: "Tocca una colonna (punti fatti, sconfitte…) per ordinare; tocca ancora per invertire o tornare alla classifica.",
    },
    {
      emoji: "📈",
      title: "Efficiency, PER e Game Score",
      text: "Le statistiche avanzate dell'NBA per ogni stagione e ogni partita. Tocca la ⓘ accanto alla sigla per sapere cosa vuol dire.",
      section: "statistiche",
    },
    {
      emoji: "📅",
      title: "Calendario più semplice",
      text: "Le partite sono in ordine di data, mese per mese.",
      section: "calendario",
    },
  ],
};
