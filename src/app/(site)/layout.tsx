import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { AccountLink, AccountLinkView, TeamAreaLink, TeamAreaLinkView } from "@/components/account/account-link";
import { ColourButton, ColourPicker, EffectsSwitch } from "@/components/colour-switch";
import { CookieConsent, CookiePreferencesLink } from "@/components/cookie-consent";
import { Room } from "@/components/scene/room";
import { SideMenu } from "@/components/scene/side-menu";
import { WhatsNew } from "@/components/whats-new";
import { BottomNav, BottomNavView, FeedbackLink, FeedbackLinkView, TopNavLinks, TopNavLinksView } from "@/components/navigation";
import { getFeaturedSeason } from "@/lib/data/seasons";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const { featured } = await getFeaturedSeason();
  const seasonSlug = featured?.slug ?? null;
  return (
    <>
      {/* barra piena, senza sfocatura: su alcuni telefoni il blur sotto la barra di stato sfocava la parte alta */}
      <header className="testata pt-safe sticky top-0 z-30">
        {/* per chi usa la tastiera: salta il menu e va dritto al contenuto (compare solo con Tab) */}
        <a
          href="#contenuto"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[400] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-ink"
        >
          Vai al contenuto
        </a>
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-1 px-4">
          <div className="flex shrink-0 items-center gap-1.5">
          <SideMenu seasonSlug={seasonSlug} />
          <Link href="/" className="press flex min-w-0 items-center gap-2" aria-label="Bolo Sgreeners — home">
            <Image src="/brand/logo-320.webp" alt="" width={320} height={238} priority className="logo-chip h-7 w-auto max-w-none shrink-0 min-[360px]:h-9" />
            <span className="display whitespace-nowrap pt-0.5 text-[1.15rem] leading-none min-[360px]:text-[1.35rem] min-[390px]:text-2xl md:hidden xl:inline">
              Bolo <span className="text-gradient">Sgreeners</span>
            </span>
          </Link>
          </div>
          <div className="flex items-center gap-0.5 sm:gap-1">
            <Suspense fallback={<TopNavLinksView seasonSlug={seasonSlug} pathname="" />}>
              <TopNavLinks seasonSlug={seasonSlug} />
            </Suspense>
            <ColourButton />
            {/* su telefono feedback e area squadra stanno nel menu laterale */}
            <span className="hidden md:contents">
              <Suspense fallback={<FeedbackLinkView pathname="" />}>
                <FeedbackLink />
              </Suspense>
            </span>
            <Suspense fallback={<AccountLinkView pathname="" />}>
              <AccountLink />
            </Suspense>
            <span className="hidden md:contents">
              <Suspense fallback={<TeamAreaLinkView pathname="" />}>
                <TeamAreaLink />
              </Suspense>
            </span>
          </div>
        </div>
      </header>
      <div className="palazzetto">
        <div className="fondale" aria-hidden />
        <Room />
        <main id="contenuto" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 pb-8 pt-6 outline-none md:pb-16">
          {children}
        </main>
      </div>
      {/* relative: senza, lo sfondo fisso del palazzetto (.fondale) lo copre */}
      <footer className="relative border-t border-border pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 md:py-8">
        <div className="mx-auto hidden max-w-6xl items-center justify-between gap-6 px-4 text-sm text-muted md:flex">
          <span className="flex items-center gap-2.5">
            <Image src="/brand/logo-320.webp" alt="" width={320} height={238} className="logo-chip h-7 w-auto" />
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
        {/* da computer e iPad il menu laterale non c'è: le stesse scelte stanno qui */}
        <div className="piede-scelte mx-auto hidden max-w-6xl px-4 md:grid">
          <ColourPicker />
          <EffectsSwitch />
        </div>
        <div className="mx-auto flex max-w-6xl flex-wrap gap-x-4 gap-y-1 px-4 text-xs text-muted md:mt-2">
          <Link href="/privacy" className="hover:text-text">
            Privacy e cookie
          </Link>
          <CookiePreferencesLink className="hover:text-text" />
          <span>
            Carattere dei titoli: dal{" "}
            <Link href="/giocatori/tommaso-pedretti" className="hover:text-text">
              Dangior di Tommaso Pedretti
            </Link>
          </span>
          {/* attribuzione richiesta dalla licenza CC BY 2.0 (public/scene/CREDITI.txt) */}
          <span>
            Foto di Bologna:{" "}
            <a href="https://www.flickr.com/photos/93953376@N05/30229941274" className="hover:text-text" rel="noreferrer" target="_blank">
              alexpapad
            </a>
            ,{" "}
            <a href="https://creativecommons.org/licenses/by/2.0/deed.it" className="hover:text-text" rel="noreferrer" target="_blank">
              CC BY 2.0
            </a>
          </span>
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
