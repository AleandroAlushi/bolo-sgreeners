import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { THEME_COLORS, themeBootScript } from "@/lib/theme";
import { env } from "@/lib/env";
import "./globals.css";

// Font dentro il sito (src/app/fonts, set latino, licenza OFL): la build non dipende più dal
// download da Google Fonts, che a volte falliva e bloccava il deploy.
const body = localFont({
  variable: "--font-body",
  display: "swap",
  src: [
    { path: "./fonts/Barlow-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/Barlow-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/Barlow-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/Barlow-700.woff2", weight: "700", style: "normal" },
  ],
});
const display = localFont({ variable: "--font-display", display: "swap", src: [{ path: "./fonts/BebasNeue-400.woff2", weight: "400", style: "normal" }] });
const accent = localFont({
  variable: "--font-accent",
  display: "swap",
  src: [
    { path: "./fonts/PlayfairDisplay-500-italic.woff2", weight: "500", style: "italic" },
    { path: "./fonts/PlayfairDisplay-700-italic.woff2", weight: "700", style: "italic" },
  ],
});

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: { default: "Bolo Sgreeners", template: "%s · Bolo Sgreeners" },
  description: "Archivio ufficiale dei Bolo Sgreeners, squadra di basket CSI di Bologna: stagioni, partite, statistiche, classifiche e giocatori.",
  applicationName: "Bolo Sgreeners",
  appleWebApp: { capable: true, title: "Sgreeners", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  openGraph: {
    type: "website",
    locale: "it_IT",
    siteName: "Bolo Sgreeners",
    title: "Bolo Sgreeners",
    description: "Stagioni, partite, statistiche e storia dei Bolo Sgreeners — basket CSI Bologna.",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: THEME_COLORS.dark,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme lo imposta lo script qui sotto prima del primo disegno: per React non è un errore
    <html lang="it" suppressHydrationWarning className={`${body.variable} ${display.variable} ${accent.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        {/* il logo dell'apertura arriva insieme alla pagina, non dopo */}
        <link rel="preload" href="/brand/logo-160.png" as="image" fetchPriority="high" />
      </head>
      <body className="flex min-h-dvh flex-col">
        {/* solo nell'app installata (display-mode: standalone), vedi .app-splash in globals.css */}
        <div className="app-splash" aria-hidden>
          <div className="app-splash__stage">
            <span className="app-splash__glow" />
            <span className="app-splash__mark">
              {/* l'arco del tiro che si disegna attorno al logo */}
              <svg className="app-splash__arc" viewBox="0 0 100 100">
                <defs>
                  <linearGradient id="sg-splash-arc" x1="0" y1="1" x2="1" y2="0">
                    <stop offset="0" stopColor="#19d35e" />
                    <stop offset="0.5" stopColor="#d9d21c" />
                    <stop offset="1" stopColor="#f2a20c" />
                  </linearGradient>
                </defs>
                <circle cx="50" cy="50" r="47" pathLength={1} stroke="url(#sg-splash-arc)" transform="rotate(130 50 50)" />
              </svg>
              {/* eslint-disable-next-line @next/next/no-img-element -- splash statico, prima di tutto il resto */}
              <img src="/brand/logo-160.png" alt="" width={160} height={118} decoding="sync" />
            </span>
            <p className="app-splash__name">
              Bolo <span>Sgreeners</span>
            </p>
          </div>
        </div>
        {/* telefono in orizzontale: il sito è fatto per il verticale (iPhone non permette di bloccare la rotazione), vedi .rotate-hint */}
        <div className="rotate-hint" role="alert">
          <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="7" y="2.5" width="10" height="19" rx="2" />
            <path d="M11 18.5h2" />
            <path d="M3.5 9a8 8 0 0 1 3-4.5M3 5.5l.5 3.5 3.3-1" />
          </svg>
          <p>Gira il telefono in verticale</p>
        </div>
        {children}
        {/* visite e velocità, senza cookie e senza riconoscere le persone: non serve il consenso */}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
