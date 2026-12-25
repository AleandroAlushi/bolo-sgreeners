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

// Font dentro il sito (src/app/fonts, set latino, licenza OFL): la build non dipende più dal
// download da Google Fonts, che a volte falliva e bloccava il deploy.
const body = localFont({ variable: "--font-body", display: "swap", src: "./fonts/SofiaSans-variabile.woff2", weight: "300 800" });
// Titoli: Printoni, disegnato da Tommaso Pedretti (fonts/LICENSE-Printoni.txt), solo le lettere maiuscole. Numeri, accenti e segni restano nel carattere della divisa
// (Teko): lì lo zero di Printoni è larghissimo e i numeri non si incolonnano. I due stanno insieme in
// --font-display (@theme in globals.css); size-adjust porta le maiuscole alla stessa altezza di quelle di Teko.
const titles = localFont({
  variable: "--font-titoli",
  display: "swap",
  src: "./fonts/Printoni-Regular.otf",
  // un peso solo, dichiarato per tutti: il browser non deve ingrossarlo da sé
  weight: "300 800",
  adjustFontFallback: false,
  declarations: [
    { prop: "unicode-range", value: "U+0021, U+003F, U+0041-005A" },
    { prop: "size-adjust", value: "88.6%" },
    { prop: "ascent-override", value: "97.1%" },
    { prop: "descent-override", value: "31.6%" },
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
        <link rel="preload" href="/brand/logo-160.png" as="image" fetchPriority="high" />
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
