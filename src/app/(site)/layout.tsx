import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { AccountLink, AccountLinkView, TeamAreaLink, TeamAreaLinkView } from "@/components/account/account-link";
import { CookieConsent, CookiePreferencesLink } from "@/components/cookie-consent";
import { ThemeToggle } from "@/components/theme-toggle";
import { WhatsNew } from "@/components/whats-new";
import { BottomNav, BottomNavView, FeedbackLink, FeedbackLinkView, TopNavLinks, TopNavLinksView } from "@/components/navigation";
import { getFeaturedSeason } from "@/lib/data/seasons";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const { featured } = await getFeaturedSeason();
  const seasonSlug = featured?.slug ?? null;
  return (
    <>
      {/* barra piena, senza sfocatura: su alcuni telefoni il blur sotto la barra di stato sfocava la parte alta */}
      <header className="pt-safe sticky top-0 z-30 border-b border-border bg-bg">
        {/* per chi usa la tastiera: salta il menu e va dritto al contenuto (compare solo con Tab) */}
        <a
          href="#contenuto"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[400] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-ink"
        >
          Vai al contenuto
        </a>
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/" className="group flex min-w-0 items-center gap-2 min-[390px]:gap-2.5" aria-label="Bolo Sgreeners — home">
            <Image src="/brand/logo-160.png" alt="" width={160} height={118} priority className="logo-chip h-9 w-auto" />
            <span className="display whitespace-nowrap pt-0.5 text-xl leading-none tracking-wide min-[390px]:text-2xl">
              Bolo <span className="text-gradient">Sgreeners</span>
            </span>
          </Link>
          <div className="flex items-center gap-0.5 sm:gap-1">
            <Suspense fallback={<TopNavLinksView seasonSlug={seasonSlug} pathname="" />}>
              <TopNavLinks seasonSlug={seasonSlug} />
            </Suspense>
            <ThemeToggle />
            <Suspense fallback={<FeedbackLinkView pathname="" />}>
              <FeedbackLink />
            </Suspense>
            <Suspense fallback={<AccountLinkView pathname="" />}>
              <AccountLink />
            </Suspense>
            <Suspense fallback={<TeamAreaLinkView pathname="" />}>
              <TeamAreaLink />
            </Suspense>
          </div>
        </div>
      </header>
      <main id="contenuto" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 pb-8 pt-6 outline-none md:pb-16">{children}</main>
      <footer className="border-t border-border pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 md:py-8">
        <div className="mx-auto hidden max-w-6xl items-center justify-between gap-6 px-4 text-sm text-muted md:flex">
          <span className="flex items-center gap-2.5">
            <Image src="/brand/logo-160.png" alt="" width={160} height={118} className="logo-chip h-7 w-auto" />
            <span>
              <span className="display text-lg leading-none text-text">Bolo Sgreeners</span>
              <span className="block text-xs">basket CSI · Bologna</span>
            </span>
          </span>
          <nav aria-label="Link utili" className="flex flex-wrap gap-x-5 gap-y-1">
            {[
              { href: "/stagioni", label: "Archivio stagioni" },
              { href: "/giocatori", label: "Giocatori" },
              { href: "/statistiche", label: "Statistiche all time" },
              { href: "/feedback", label: "Idee e segnalazioni" },
            ].map((l) => (
              <Link key={l.href} href={l.href} className="transition-colors hover:text-text">
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <p className="mx-auto mt-4 hidden max-w-6xl px-4 text-xs text-muted md:block">Dati da box score, Excel storici e Livescore CSI Bologna.</p>
        <div className="mx-auto flex max-w-6xl flex-wrap gap-x-4 gap-y-1 px-4 text-xs text-muted md:mt-2">
          <Link href="/privacy" className="hover:text-text">
            Privacy e cookie
          </Link>
          <CookiePreferencesLink className="hover:text-text" />
        </div>
      </footer>
      <Suspense fallback={<BottomNavView seasonSlug={seasonSlug} pathname="" />}>
        <BottomNav seasonSlug={seasonSlug} />
      </Suspense>
      <Suspense fallback={null}>
        <WhatsNew seasonSlug={seasonSlug} />
      </Suspense>
      <Suspense fallback={null}>
        <CookieConsent />
      </Suspense>
    </>
  );
}
