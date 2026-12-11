import { Suspense, type ReactNode } from "react";
import { LoadingBlock } from "@/components/loading";
import { getStatsLock, isStatsUnlocked } from "@/lib/live/stats-lock";
import { StatsUnlockCard } from "./stats-unlock";

/**
 * Statistiche dei giocatori, nascoste per un'ora dopo la partita (vedi lib/live/stats-lock.ts).
 * Si decide a ogni richiesta e sul server: finché sono bloccate, i numeri non arrivano proprio al telefono.
 * - `matchId`: blocca solo nella pagina di quella partita (altrove si blocca sempre, durante l'ora).
 * - `quiet`: niente lucchetto, la sezione sparisce (quando sulla stessa pagina c'è già un lucchetto).
 */
export function StatsGate({ children, matchId, quiet }: { children: ReactNode; matchId?: string; quiet?: boolean }) {
  return (
    <Suspense fallback={quiet ? null : <LoadingBlock rows={3} />}>
      <Gate matchId={matchId} quiet={quiet}>
        {children}
      </Gate>
    </Suspense>
  );
}

async function Gate({ children, matchId, quiet }: { children: ReactNode; matchId?: string; quiet?: boolean }) {
  const lock = await getStatsLock();
  if (!lock || (matchId && lock.matchId !== matchId) || (await isStatsUnlocked())) return <>{children}</>;
  return quiet ? null : <StatsUnlockCard until={lock.until} />;
}
