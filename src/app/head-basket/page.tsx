import type { Metadata, Viewport } from "next";
import { HeadBasket } from "@/components/head-basket/head-basket";

export const metadata: Metadata = {
  title: { absolute: "Sgreeners Head Basket" },
  description: "Uno contro uno con le caricature degli Sgreeners: schiacciate, stoppate, crossover, mosse speciali, torneo e sfida online con un amico.",
  // si può aggiungere alla schermata Home come app a sé: a tutto schermo, in orizzontale
  manifest: "/head-basket/app.webmanifest",
  appleWebApp: { capable: true, title: "Head Basket", statusBarStyle: "black-translucent" },
  icons: { apple: "/head-basket/icon-180.png" },
};

export const viewport: Viewport = {
  themeColor: "#070907",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function HeadBasketPage() {
  return <HeadBasket />;
}
