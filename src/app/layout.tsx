import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { THEME_COLOR, bootScript } from "@/lib/theme";
import { env } from "@/lib/env";
import { RotateHint } from "@/components/rotate-hint";
import { Intro } from "@/components/scene/intro";
import "./globals.css";
import "./scene.css";

// Gli stessi caratteri delle grafiche Instagram (src/app/fonts): Bebas Neue per titoli, numeri e nomi, Barlow per i testi.
// Stanno dentro il sito: la build non dipende da download esterni. Il sito è tutto in maiuscolo (globals.css), quindi
// Barlow è un po' ridotto con size-adjust.
const body = localFont({
  variable: "--font-body",
  display: "swap",
  src: [
    { path: "./fonts/Barlow-400.woff2", weight: "300 450" },
    { path: "./fonts/Barlow-500.woff2", weight: "451 550" },
    { path: "./fonts/Barlow-600.woff2", weight: "551 800" },
  ],
  declarations: [{ prop: "size-adjust", value: "91%" }],
});
const titles = localFont({
  variable: "--font-titoli",
  display: "swap",
  src: "./fonts/BebasNeue.woff2",
  // un peso solo, dichiarato per tutti: il browser non deve ingrossarlo da sé
  weight: "300 800",
  adjustFontFallback: false,
  declarations: [
    { prop: "size-adjust", value: "98%" },
    { prop: "ascent-override", value: "93%" },
    { prop: "descent-override", value: "23%" },
    { prop: "line-gap-override", value: "0%" },
  ],
});
// Teko ha molto spazio sotto le lettere: con queste misure titoli e numeri restano centrati nella riga
const kit = localFont({
  variable: "--font-maglia",
  display: "swap",
  src: "./fonts/Teko-variabile.woff2",
  weight: "300 700",
  declarations: [
    { prop: "ascent-override", value: "86%" },
    { prop: "descent-override", value: "28%" },
    { prop: "line-gap-override", value: "0%" },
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
  themeColor: THEME_COLOR,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-intro lo imposta lo script qui sotto prima del primo disegno: per React non è un errore
    <html lang="it" suppressHydrationWarning className={`${body.variable} ${titles.variable} ${kit.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
        {/* il logo dell'apertura arriva insieme alla pagina, non dopo */}
        <link rel="preload" href="/brand/logo-grande.webp" as="image" type="image/webp" fetchPriority="high" />
      </head>
      <body className="flex min-h-dvh flex-col">
        {/* i palloni che rimbalzano all'apertura: solo CSS, una volta per visita (bootScript) */}
        <Intro />
        {/* telefono in orizzontale: il sito è fatto per il verticale, tranne la diretta (data-allow-landscape) */}
        <RotateHint />
        {children}
        {/* visite e velocità, senza cookie e senza riconoscere le persone: non serve il consenso */}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
