import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { THEME_COLORS, themeBootScript } from "@/lib/theme";
import { env } from "@/lib/env";
import { RotateHint } from "@/components/rotate-hint";
import { Intro } from "@/components/scene/intro";
import "./globals.css";
import "./scene.css";

// Font dentro il sito (src/app/fonts, set latino, licenza OFL): la build non dipende più dal
// download da Google Fonts, che a volte falliva e bloccava il deploy.
const body = localFont({ variable: "--font-body", display: "swap", src: "./fonts/SofiaSans-variabile.woff2", weight: "300 800" });
// Teko ha molto spazio sotto le lettere: con queste misure titoli e numeri restano centrati nella riga
const display = localFont({
  variable: "--font-display",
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
  themeColor: THEME_COLORS.dark,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme lo imposta lo script qui sotto prima del primo disegno: per React non è un errore
    <html lang="it" suppressHydrationWarning className={`${body.variable} ${display.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        {/* il logo dell'apertura arriva insieme alla pagina, non dopo */}
        <link rel="preload" href="/brand/logo-160.png" as="image" fetchPriority="high" />
      </head>
      <body className="flex min-h-dvh flex-col">
        {/* i palloni che rimbalzano all'apertura: solo CSS, una volta per visita (themeBootScript) */}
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
