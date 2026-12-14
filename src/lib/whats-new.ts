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
  // stesso id del primo annuncio del gioco: chi l'ha già visto non la rivede
  id: "2026-12-14",
  date: "14 dicembre 2026",
  items: [
    {
      emoji: "🏀",
      title: "Nuovo gioco: Sgreeners Head Basket",
      text: "Il gioco di Bertuz: uno contro uno con le teste degli Sgreeners. Lo trovi in fondo alla home, si gioca col telefono in orizzontale.",
      href: "/head-basket/index.html",
    },
  ],
};
