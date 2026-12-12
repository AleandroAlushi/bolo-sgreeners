/** Nome e chiave della giornata di una partita del girone (Livescore CSI). */
type RoundInfo = { round_label: string | null; round_number: number | null };

export const roundLabel = (r: RoundInfo) => r.round_label ?? (r.round_number ? `${r.round_number}ª giornata` : "Altre partite");

/** Chiave breve per l'indirizzo (#5, #quarti-gara-1). */
export const roundKey = (r: RoundInfo) =>
  r.round_label
    ? r.round_label
        .toLowerCase()
        .replace(/ª\s*giornata$/, "")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    : r.round_number
      ? String(r.round_number)
      : "altre";
