# Database di prova in locale

Parte delle note di lavoro: indice in [NOTE.md](../../NOTE.md).

## Database di prova in locale (senza Docker)

> **Solo dal Mac:** Postgres e PostgREST sono installati lì con Homebrew. Sul server di casa non ci sono.

Serve per provare l'area admin, la diretta e le grafiche senza toccare la produzione. Si usano Postgres 17 di Homebrew, PostgREST e il proxy `scripts/local-db/dev-stack.mjs`. La configurazione di PostgREST è in `scripts/local-db/postgrest.conf`.

```bash
initdb -D <cartella> -U postgres -A trust          # solo la prima volta
pg_ctl -D <cartella> -o "-p 54329 -k /tmp -c listen_addresses=''" -l <log> -w start
PGHOST=/tmp PGPORT=54329 scripts/local-db/reset.sh # crea il DB "bolo" con tutte le migration
postgrest scripts/local-db/postgrest.conf &
node scripts/local-db/dev-stack.mjs &              # proxy su http://127.0.0.1:54321
node scripts/local-db/dev-stack.mjs keys 00000000-0000-4000-8000-000000000001   # chiavi locali
```

- **Dati storici:** `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_SERVICE_ROLE_KEY=<chiave locale> npx tsx scripts/import-historical/index.ts --sources=data/sources/Bolo_Sgreeners_Fonti_Claude --no-storage`.
- **Admin di prova:**
  - inserire l'utente `00000000-0000-4000-8000-000000000001` in `auth.users` e in `user_roles` con ruolo `admin`;
  - login con `admin@sgreeners.local` / `sgreeners`.
- **Sito in locale:** creare `.env.development.local` con l'URL locale e la chiave anon locale, poi `npm run dev`. Alla fine cancellare `.env.development.local`.
