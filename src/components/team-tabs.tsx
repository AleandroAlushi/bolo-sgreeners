import Link from "next/link";

type Tab = "roster" | "ruolo" | "staff";

/** Schede della Squadra: si apre sempre sulle figurine, poi il campo ruolo per ruolo e lo staff. */
export function TeamTabs({ seasonSlug, active, roles }: { seasonSlug: string; active: Tab; roles: boolean }) {
  const base = `/stagioni/${seasonSlug}/squadra`;
  const tabs: { key: Tab; href: string; label: string }[] = [
    { key: "roster", href: base, label: "Figurine" },
    ...(roles ? [{ key: "ruolo" as const, href: `${base}/ruolo`, label: "Per ruolo" }] : []),
    { key: "staff", href: `${base}/staff`, label: "Staff" },
  ];
  const at = tabs.findIndex((t) => t.key === active);
  return (
    <nav className="linguette squadra-schede" aria-label="Squadra">
      {tabs.map((t, i) => (
        <Link key={t.key} href={t.href} aria-current={i === at ? "page" : undefined} transitionTypes={i === at ? undefined : [i > at ? "avanti" : "indietro"]}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
