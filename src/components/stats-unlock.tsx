"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { unlockStats } from "@/lib/live/stats-lock-actions";
import { lockTime } from "@/lib/live/stats-lock-shared";

/** Lucchetto al posto delle statistiche: password per sbloccarle, e si riaprono da sole allo scadere. */
export function StatsUnlockCard({ until, onUnlocked }: { until: number; onUnlocked?: () => void }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(unlockStats, null);
  useEffect(() => {
    if (!state?.ok) return;
    onUnlocked?.();
    router.refresh();
  }, [state, router, onUnlocked]);
  useEffect(() => {
    const wait = until - Date.now() + 1500;
    if (wait <= 0) return;
    const t = setTimeout(() => router.refresh(), wait);
    return () => clearTimeout(t);
  }, [until, router]);
  return (
    <div className="glow-panel rounded-3xl border border-border p-5 text-center sm:p-6">
      <p className="text-4xl" aria-hidden>
        🔒
      </p>
      <p className="display mt-2 text-3xl leading-tight">Statistiche bloccate fino alle {lockTime(until)}</p>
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
