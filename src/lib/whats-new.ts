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
  id: "2026-12-14-staff",
  date: "14 dicembre 2026",
  items: [
    {
      emoji: "🏀",
      title: "Head Basket: arriva lo staff",
      text: "Nel gioco di Bertuz ora puoi giocare anche con Cassa, Ceso, Peppo (con Maui!) e Aleandro. E c'è chi è più cattivo: trovali.",
      href: "/head-basket/index.html",
    },
    {
      emoji: "📱",
      title: "Il gioco su iPhone",
      text: "Campo più grande, niente più Dynamic Island sopra e tasti più precisi. Puoi anche metterlo nella schermata Home come app.",
    },
    {
      emoji: "⏸️",
      title: "Video della squadra in pausa",
      text: "Nella pagina Squadra puoi fermare i video delle figurine; il telefono si ricorda la scelta.",
      section: "squadra",
    },
  ],
};
