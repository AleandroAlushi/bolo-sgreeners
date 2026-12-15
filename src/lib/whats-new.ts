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
      text: "Partite da 90 secondi con corpi veri, schiacciate, stoppate e il palazzetto che esulta. Si gioca col telefono in orizzontale.",
      href: "/head-basket",
    },
    {
      emoji: "🔁",
      title: "Squadre da tre e cambi",
      text: "Scegli fino a tre Sgreeners e cambia dopo ogni canestro: chi è in panchina recupera energia.",
      href: "/head-basket",
    },
    {
      emoji: "⚡",
      title: "Superpoteri e mosse personali",
      text: "Gelo, Bomba, Invisibile o Confusione per la squadra, più la mossa speciale di ogni Sgreener quando la stella è piena.",
      href: "/head-basket",
    },
    {
      emoji: "🔗",
      title: "Sfida un amico con un link",
      text: "Crea la sfida, manda il link su WhatsApp e giocate ognuno dal suo telefono.",
      href: "/head-basket",
    },
    {
      emoji: "🎮",
      title: "Contro il computer o in due",
      text: "Tre livelli di difficoltà, oppure due giocatori sulla stessa tastiera. Vinci a Difficile per sbloccare un personaggio segreto.",
      href: "/head-basket",
    },
  ],
};
