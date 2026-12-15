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
  /** in alternativa, un indirizzo fisso (es. il gioco) */
  href?: string;
}

export const WHATS_NEW: { id: string; date: string; items: WhatsNewItem[] } = {
  id: "2026-12-15",
  date: "15 dicembre 2026",
  items: [
    {
      emoji: "🏀",
      title: "Head Basket rifatto da capo",
      text: "Giocatori interi con le scarpe, schiacciate, stoppate, crossover e step-back, rimbalzi veri sul ferro. Si gioca col telefono in orizzontale.",
      href: "/head-basket",
    },
  ],
};
