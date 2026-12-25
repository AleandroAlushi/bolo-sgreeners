"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { IconArchive, IconMessage } from "./icons";
import { NavBridge, NavHoop, NavJersey, NavPodium, NavShots } from "./nav-icons";
import { Ball } from "./scene/ball";
import { cx } from "./ui";

const SEASON_SECTIONS = ["calendario", "classifica", "squadra", "statistiche"] as const;

/**
 * Stagione a cui puntano i menu: quella della pagina aperta (/stagioni/<stagione>/…), così dopo
 * averne scelta una dal selettore i link restano su quell'anno; altrimenti quella in evidenza.
 */
function seasonBase(pathname: string, fallback: string | null) {
  const fromPath = pathname.match(/^\/stagioni\/([^/]+)/)?.[1];
  const slug = fromPath ?? fallback;
  return slug ? `/stagioni/${slug}` : "/stagioni";
}

const subscribePath = (onChange: () => void) => {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
};

const subscribeNothing = () => () => {};

/**
 * Percorso della pagina per evidenziare il tasto giusto. Il server non lo conosce (la barra arriva
 * con tutti i tasti spenti) e React, idratando, non corregge le classi già nell'HTML: per questo
 * durante l'idratazione si usa "" come sul server e subito dopo si ridisegna con il percorso vero
 * (da usePathname o, per i *View usati come fallback, dall'indirizzo). Così la Home risulta attiva
 * anche all'apertura dell'app.
 */
function useKnownPath(pathname: string) {
  const hydrated = useSyncExternalStore(subscribeNothing, () => true, () => false);
  const fromBrowser = useSyncExternalStore(subscribePath, () => window.location.pathname, () => "");
  if (!hydrated) return "";
  return pathname || fromBrowser;
}

/**
 * I componenti *View non leggono l'URL: sono usati anche come fallback di <Suspense>,
 * perché con Cache Components usePathname sospende sulle route con parametri dinamici.
 */
export function BottomNav({ seasonSlug }: { seasonSlug: string | null }) {
  return <BottomNavView seasonSlug={seasonSlug} pathname={usePathname()} />;
}

/** Barra di navigazione inferiore (mobile). */
export function BottomNavView({ seasonSlug, pathname: given }: { seasonSlug: string | null; pathname: string }) {
  const pathname = useKnownPath(given);
  const base = seasonBase(pathname, seasonSlug);
  const items: { href: string; label: string; icon: ReactNode; match: (p: string) => boolean }[] = [
    { href: "/", label: "Home", icon: <NavBridge />, match: (p) => p === "/" },
    { href: `${base}/calendario`, label: "Partite", icon: <NavHoop />, match: (p) => p.endsWith("/calendario") || p.includes("/giornate") || p.startsWith("/partite") },
    { href: `${base}/classifica`, label: "Classifica", icon: <NavPodium />, match: (p) => p.includes("/classifica") },
    { href: `${base}/statistiche`, label: "Stats", icon: <NavShots />, match: (p) => p.endsWith("/statistiche") },
    { href: `${base}/squadra`, label: "Squadra", icon: <NavJersey />, match: (p) => p.startsWith("/giocatori") || p.includes("/squadra") },
  ];
  const active = items.findIndex((it) => it.match(pathname));
  return (
    <nav aria-label="Navigazione principale" className="barra pb-safe md:hidden">
      <ul>
        {/* il pallone salta sulla sezione aperta: "key" fa ripartire il salto a ogni cambio */}
        {active >= 0 && (
          <li aria-hidden className="barra-palla" style={{ transform: `translateX(${active * 100}%)` }}>
            <span key={active}>
              <Ball size={14} />
            </span>
          </li>
        )}
        {items.map((it, i) => (
          <li key={it.label}>
            <Link href={it.href} aria-current={i === active ? "page" : undefined} transitionTypes={active < 0 || i === active ? undefined : [i > active ? "avanti" : "indietro"]}>
              {it.icon}
              {it.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function TopNavLinks({ seasonSlug }: { seasonSlug: string | null }) {
  return <TopNavLinksView seasonSlug={seasonSlug} pathname={usePathname()} />;
}

/** Link del menu in alto (desktop): sono anche le sezioni della stagione scelta. */
export function TopNavLinksView({ seasonSlug, pathname: given }: { seasonSlug: string | null; pathname: string }) {
  const pathname = useKnownPath(given);
  const base = seasonBase(pathname, seasonSlug);
  const items = [
    { href: base, label: "Panoramica" },
    { href: `${base}/calendario`, label: "Calendario" },
    { href: `${base}/classifica`, label: "Classifica" },
    { href: `${base}/squadra`, label: "Squadra" },
    { href: `${base}/statistiche`, label: "Statistiche" },
    { href: "/stagioni", label: "Archivio", icon: <IconArchive size={16} /> },
  ];
  return (
    <nav aria-label="Sezioni della stagione" className="hidden md:block">
      <ul className="flex items-center gap-1">
        {items.map((it) => {
          const active =
            pathname === it.href ||
            (it.href.endsWith("/squadra") && (pathname.startsWith(it.href) || pathname.startsWith("/giocatori"))) ||
            (it.href.endsWith("/statistiche") && pathname === "/statistiche") ||
            (it.href.endsWith("/classifica") && pathname.startsWith(it.href)) ||
            (it.href.endsWith("/calendario") && (pathname.startsWith("/partite") || pathname.includes("/giornate")));
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-sm font-semibold transition-colors lg:px-3",
                  active ? "bg-primary text-primary-ink" : "text-muted hover:bg-surface-2 hover:text-text",
                )}
              >
                {it.icon}
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function FeedbackLink() {
  return <FeedbackLinkView pathname={usePathname()} />;
}

/** Link ai feedback (idee e segnalazioni): porta con sé la pagina da cui si parte. */
export function FeedbackLinkView({ pathname }: { pathname: string }) {
  const from = pathname && pathname !== "/feedback" ? `?da=${encodeURIComponent(pathname)}` : "";
  return (
    <Link
      href={`/feedback${from}`}
      title="Feedback: idee e segnalazioni"
      aria-label="Feedback: idee e segnalazioni"
      aria-current={pathname === "/feedback" ? "page" : undefined}
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-sm sm:px-3 font-semibold transition-colors hover:bg-surface-2 hover:text-text",
        pathname === "/feedback" ? "text-primary" : "text-muted",
      )}
    >
      <IconMessage size={16} />
      <span className="hidden lg:inline">Feedback</span>
    </Link>
  );
}

export const ALL_TIME = "all-time";

/**
 * Selettore di stagione: cambia stagione mantenendo la sezione corrente. Nelle statistiche
 * c'è anche "All time" (tutte le stagioni insieme, pagina /statistiche).
 */
export function SeasonSelector({ seasons, current }: { seasons: { slug: string; label: string }[]; current: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const section = SEASON_SECTIONS.find((s) => pathname.endsWith(`/${s}`));
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">Stagione</span>
      <select
        value={current}
        onChange={(e) =>
          router.push(e.target.value === ALL_TIME ? "/statistiche" : `/stagioni/${e.target.value}${section ? `/${section}` : ""}`)
        }
        className="display appearance-none border-b-[3px] border-accent bg-transparent py-1 pl-1 pr-7 text-3xl leading-none text-text focus:border-primary focus:outline-none"
      >
        {seasons.map((s) => (
          <option key={s.slug} value={s.slug}>
            {s.slug}
          </option>
        ))}
        {section === "statistiche" && <option value={ALL_TIME}>All time</option>}
      </select>
      <span aria-hidden className="pointer-events-none absolute right-1 text-accent">
        ▾
      </span>
    </label>
  );
}
