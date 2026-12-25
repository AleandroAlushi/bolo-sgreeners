"use client";

import { useSyncExternalStore } from "react";

const never = () => () => {};

/** Quanto manca alla partita, contato sul telefono di chi guarda. */
export function Countdown({ date }: { date: string }) {
  const days = useSyncExternalStore(
    never,
    () => {
      const now = new Date();
      const [y, m, d] = date.split("-").map(Number);
      return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    },
    () => null,
  );
  if (days === null || days < 0) return <>&nbsp;</>;
  return <>{days === 0 ? "oggi" : days === 1 ? "domani" : `tra ${days} giorni`}</>;
}
