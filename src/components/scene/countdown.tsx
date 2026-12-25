"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** Giorni che mancano, contati sul telefono di chi guarda; null finché non si sa. */
export function useDaysTo(date: string | null) {
  return useSyncExternalStore(
    never,
    () => {
      if (!date) return null;
      const now = new Date();
      const [y, m, d] = date.split("-").map(Number);
      return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    },
    () => null,
  );
}

/** "tra 22 giorni", in parole: serve anche al banner, che le stampa una sopra l'altra. */
export const daysWords = (days: number | null) => (days === null || days < 0 ? [] : days === 0 ? ["oggi"] : days === 1 ? ["domani"] : ["tra", String(days), "giorni"]);

export function Countdown({ date }: { date: string }) {
  const words = daysWords(useDaysTo(date));
  return words.length ? <>{words.join(" ")}</> : <>&nbsp;</>;
}
