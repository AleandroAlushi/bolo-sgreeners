import Link from "next/link";
import { cx } from "./ui";

/** Calendario: le nostre partite in ordine di data, oppure tutto il girone giornata per giornata. */
export function CalendarTabs({ season, active }: { season: string; active: "calendario" | "giornate" }) {
  const tabs = [
    { key: "calendario", label: "Le nostre partite", href: `/stagioni/${season}/calendario` },
    { key: "giornate", label: "Giornate del girone", href: `/stagioni/${season}/giornate` },
  ] as const;
  return (
    <nav aria-label="Calendario" className="inline-flex rounded-full border border-border bg-surface p-1">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.key === active ? "page" : undefined}
          className={cx("rounded-full px-3 py-1 text-sm font-semibold", t.key === active ? "bg-primary text-primary-ink" : "text-muted hover:text-text")}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
