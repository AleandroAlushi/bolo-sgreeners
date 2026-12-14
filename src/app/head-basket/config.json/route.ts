import { env } from "@/lib/env";

/**
 * Configurazione per la sfida online di Sgreeners Head Basket (public/head-basket/).
 * Il gioco è una pagina statica e non legge le variabili d'ambiente: qui gli passiamo l'URL di
 * Supabase e la chiave anon, che sono pubbliche (stanno già nel sito), per usare Realtime.
 */
export function GET() {
  return Response.json({ url: env.supabaseUrl, key: env.supabaseAnonKey });
}
