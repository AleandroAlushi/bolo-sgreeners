"use client";

import { Icona } from "./scene/icona";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useTransition, useState } from "react";
import { releaseStatsForAll, unlockStats, type UnlockState } from "@/lib/live/stats-lock-actions";

/** Lucchetto al posto delle statistiche: con la password si vedono su questo telefono. */
export function StatsUnlockCard({ onUnlocked }: { onUnlocked?: () => void }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(unlockStats, null);
  useEffect(() => {
    if (!state?.ok) return;
    onUnlocked?.();
    router.refresh();
  }, [state, router, onUnlocked]);
  // quando qualcuno le sblocca per tutti, si aprono da sole (controllo ogni 30 secondi, solo con la pagina aperta)
  useEffect(() => {
    const t = setInterval(() => {
      if (!document.hidden) router.refresh();
    }, 30_000);
    return () => clearInterval(t);
  }, [router]);
  return (
    <div className="glow-panel rounded-3xl border border-border p-5 text-center sm:p-6">
      <Icona name="lucchetto" size={76} className="mx-auto" />
      <p className="display mt-2 text-3xl leading-tight">Statistiche bloccate</p>
      <p className="mt-1 text-sm text-text/75">Prima si indovina, poi si guarda. 🍔</p>
      <form action={action} className="mx-auto mt-4 flex max-w-sm gap-2">
        <input
          name="password"
          type="password"
          autoComplete="off"
          autoCapitalize="none"
          placeholder="Password"
          aria-label="Password per sbloccare le statistiche"
          className="min-w-0 flex-1 rounded-full border border-border bg-surface-2 px-4 py-2 text-sm"
        />
        <button type="submit" disabled={pending} className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-ink disabled:opacity-50">
          {pending ? "…" : "Sblocca"}
        </button>
      </form>
      {state && !state.ok && (
        <p role="status" className="mt-2 text-sm text-loss">
          {state.message}
        </p>
      )}
    </div>
  );
}

/** Per chi le vede già (password o account): un tocco e le statistiche si sbloccano per tutti. */
export function ReleaseStatsButton({ onReleased }: { onReleased?: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [state, setState] = useState<UnlockState | null>(null);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/50 bg-gold/10 px-4 py-3">
      <p className="text-sm">
        Le vedi solo tu: per gli altri sono ancora bloccate.
      </p>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await releaseStatsForAll();
            setState(res);
            if (res.ok) {
              onReleased?.();
              router.refresh();
            }
          })
        }
        className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-ink disabled:opacity-50"
      >
        {pending ? "…" : "Mostra le statistiche a tutti"}
      </button>
      {state && !state.ok && <p className="w-full text-sm text-loss">{state.message}</p>}
    </div>
  );
}
