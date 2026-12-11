import { Suspense, type ReactNode } from "react";
import { LoadingBlock } from "@/components/loading";
import { getStatsLock, isStatsUnlocked } from "@/lib/live/stats-lock";
import { ReleaseStatsButton, StatsUnlockCard } from "./stats-unlock";

/**
 * Statistiche dei giocatori, nascoste dopo la partita finché non si sbloccano per tutti (vedi lib/live/stats-lock.ts).
 * Si decide a ogni richiesta e sul server: finché sono bloccate, i numeri non arrivano proprio al telefono.
 * - `matchId`: blocca solo nella pagina di quella partita (altrove si blocca sempre, finché dura il blocco).
 * - `quiet`: niente lucchetto né pulsante, la sezione sparisce (quando sulla stessa pagina c'è già un lucchetto).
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
  if (!lock || (matchId && lock.matchId !== matchId)) return <>{children}</>;
  if (await isStatsUnlocked()) {
    // chi le vede già (password o account) può sbloccarle per tutti
    return quiet ? (
      <>{children}</>
    ) : (
      <div className="space-y-4">
        <ReleaseStatsButton />
        {children}
      </div>
    );
  }
  return quiet ? null : <StatsUnlockCard />;
}
