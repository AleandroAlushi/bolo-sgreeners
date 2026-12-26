import type { NextConfig } from "next";
import { normalizeSupabaseUrl } from "./src/lib/env";

const supabaseUrl = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // in sviluppo l'icona di Next copriva il pulsante del menu
  devIndicators: false,
  // solo per `next dev`: il sito in sviluppo sull'home server si apre dal telefono via Tailscale
  allowedDevOrigins: ["100.111.155.39"],
  images: {
    // stemmi e tondini ridotti da Next (src/components/thumb.tsx): solo i file pubblici del nostro Supabase
    remotePatterns: supabaseUrl ? [new URL(`${supabaseUrl}/storage/v1/object/public/media/**`)] : [],
    // un mese: ogni foto caricata ha un nome nuovo, quindi non resta mai in giro quella vecchia
    minimumCacheTTL: 2678400,
  },
  experimental: {
    // foto dell'admin: ridotte nel browser, ma i loghi PNG partono così come sono
    serverActions: { bodySizeLimit: "4mb" },
    // build più gentile con il database (Supabase gratuito): meno pagine insieme per processo e,
    // se una lettura va in timeout perché il database è occupato, si riprova invece di fallire
    staticGenerationMaxConcurrency: 2,
    staticGenerationRetryCount: 3,
  },
  async headers() {
    // logo e icone dell'app: il telefono li tiene una settimana invece di richiederli a ogni apertura
    const cache = [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }];
    // sicurezza (docs/SECURITY.md): il sito non si apre dentro siti altrui, il browser non "indovina" il
    // tipo dei file, agli altri siti arriva solo il dominio di provenienza, niente fotocamera/microfono/posizione
    const security = [
      { key: "Content-Security-Policy", value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
    ];
    return [
      { source: "/:path*", headers: security },
      { source: "/brand/:file*", headers: cache },
      { source: "/icons/:file*", headers: cache },
      { source: "/scene/:file*", headers: cache },
    ];
  },
  async redirects() {
    // la sezione "Roster" è diventata "Squadra" (roster + staff)
    return [
      { source: "/stagioni/:stagione/roster", destination: "/stagioni/:stagione/squadra", permanent: true },
      // "Per ruolo" è stata tolta: chi ha il vecchio link trova la squadra
      { source: "/stagioni/:stagione/squadra/ruolo", destination: "/stagioni/:stagione/squadra", permanent: false },
      // il gioco Head Basket è stato tolto (docs/note/gioco.md): chi ha ancora il link torna alla home
      { source: "/head-basket/:resto*", destination: "/", permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
