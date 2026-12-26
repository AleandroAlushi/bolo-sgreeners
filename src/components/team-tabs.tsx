import Link from "next/link";

/** Schede della Squadra: si apre sempre sui giocatori, poi lo staff. */
export function TeamTabs({ seasonSlug, active }: { seasonSlug: string; active: "roster" | "staff" }) {
  const base = `/stagioni/${seasonSlug}/squadra`;
  return (
    <nav className="linguette squadra-schede" aria-label="Squadra">
      <Link href={base} aria-current={active === "roster" ? "page" : undefined}>
        Giocatori
      </Link>
      <Link href={`${base}/staff`} aria-current={active === "staff" ? "page" : undefined}>
        Staff
      </Link>
    </nav>
  );
}
