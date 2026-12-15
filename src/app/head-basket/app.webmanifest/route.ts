import type { MetadataRoute } from "next";

/**
 * Manifest di Sgreeners Head Basket: aggiunto alla schermata Home diventa un'app a sé,
 * a tutto schermo e in orizzontale (il sito invece è in verticale).
 */
export function GET() {
  const manifest: MetadataRoute.Manifest = {
    id: "/head-basket",
    name: "Sgreeners Head Basket",
    short_name: "Head Basket",
    description: "Uno contro uno con le caricature degli Sgreeners.",
    lang: "it",
    start_url: "/head-basket",
    scope: "/head-basket",
    display: "fullscreen",
    orientation: "landscape",
    background_color: "#070907",
    theme_color: "#070907",
    icons: [
      { src: "/head-basket/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/head-basket/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
  return Response.json(manifest, { headers: { "Content-Type": "application/manifest+json" } });
}
