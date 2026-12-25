"use client";

import { useMemo, useState } from "react";
import type { MatchView } from "@/lib/data/matches";
import { formatMonthYear } from "@/lib/domain/format";
import { MatchRow } from "./match";

/**
 * Calendario della stagione per data, mese per mese. Niente raggruppamento per giornata: con le
 * gare da recuperare (giocate fuori dalla loro giornata) l'ordine per giornata confondeva.
 */
export function CalendarView({ matches, names = {} }: { matches: MatchView[]; names?: Record<string, string> }) {
  const [onlyOwn, setOnlyOwn] = useState(false);
  const hasOthers = matches.some((m) => !m.involves_own_team);
  // con un solo campionato in calendario il suo nome su ogni riga non dice niente
  const phases = new Set(matches.map((m) => m.competition_id)).size > 1 || matches.some((m) => m.round_label && !/giornata/i.test(m.round_label));
  const visible = onlyOwn ? matches.filter((m) => m.involves_own_team) : matches;

  const groups = useMemo(() => {
    const map = new Map<string, { title: string; items: MatchView[] }>();
    const sorted = [...visible].sort(
      (a, b) => (a.match_date ?? "9999").localeCompare(b.match_date ?? "9999") || (a.start_time ?? "").localeCompare(b.start_time ?? ""),
    );
    for (const m of sorted) {
      const key = m.match_date?.slice(0, 7) ?? "senza-data";
      if (!map.has(key)) map.set(key, { title: m.match_date ? formatMonthYear(m.match_date) : "Data da fissare", items: [] });
      map.get(key)!.items.push(m);
    }
    return [...map.values()];
  }, [visible]);

  return (
    <div className="space-y-5">
      {hasOthers && (
        <label className="inline-flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" checked={onlyOwn} onChange={(e) => setOnlyOwn(e.target.checked)} className="accent-[var(--sg-primary)]" />
          Solo Bolo Sgreeners
        </label>
      )}
      {groups.map((g) => (
        <section key={g.title} className="mese">
          <h2 className="display">{g.title}</h2>
          <div className="pannello">
            {g.items.map((m) => (
              <MatchRow key={m.id} match={m} showPhase={phases} name={names[m.opponent_id ?? ""]} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
