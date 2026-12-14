# Bolo Sgreeners

Web app e archivio dei **Bolo Sgreeners**, squadra di basket CSI di Bologna.
Responsive e installabile sul telefono come app (PWA).

**Sito:** https://bolo-sgreeners.vercel.app

## Cosa c'è sul sito

- **Partite**: calendario per data, risultati, box score (con EFF e Game Score), diretta con chat durante le partite.
- **Classifica**: il nostro girone e gli altri gironi Silver, classifica generale, percorso verso i playoff; tutte le tabelle si ordinano toccando le colonne.
- **Statistiche**: leader, totali e medie, per 30 minuti, record; efficiency e PER per ogni stagione e in carriera.
- **Squadra e giocatori**: figurine con caricature e video, schede giocatore, staff.
- **Area squadra** (riservata): calendario di allenamenti e partite, compleanni, turni delle paste.
- **Admin**: statistiche live a bordo campo, gestione di partite, giocatori, foto e grafiche per Instagram.

I dati del campionato arrivano da soli dal Livescore CSI (GitHub Actions); il resto si gestisce dall'admin.

## Documentazione

| Documento | Cosa trovi |
| --- | --- |
| [CONTRIBUTING.md](CONTRIBUTING.md) | come si lavora: rami, PR, database di prova in locale |
| [docs/FUNZIONALITA.md](docs/FUNZIONALITA.md) | cosa fa il sito, pagina per pagina, e l'area admin |
| [docs/GESTIONE.md](docs/GESTIONE.md) | Supabase, Vercel, variabili d'ambiente, import, Livescore CSI |
| [docs/ARCHITETTURA.md](docs/ARCHITETTURA.md) | database, scelte tecniche, elenco delle pagine |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | colori, font, componenti e accessibilità: da leggere prima di toccare la grafica |
| [docs/DATI_IDENTIFICATI.md](docs/DATI_IDENTIFICATI.md) | report sulle fonti storiche |

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Supabase (PostgreSQL, Auth,
Storage) · vitest · Vercel.

## Avvio rapido

Requisiti: Node.js ≥ 20.9.

```bash
npm install
cp .env.example .env.local   # variabili: vedi docs/GESTIONE.md
npm run dev                  # http://localhost:3000
npm run check                # typecheck + lint + test, prima di ogni PR
```

Senza Supabase l'app parte comunque con stati vuoti. Per lavorare con dati veri senza toccare la
produzione c'è il database di prova in locale ([CONTRIBUTING.md](CONTRIBUTING.md)). Gli altri
comandi (import, Livescore, foto, notifiche) sono in [docs/GESTIONE.md](docs/GESTIONE.md).

## Struttura

```
src/app/(site)/        pagine pubbliche
src/app/admin/         area admin
src/components/        componenti UI
src/lib/data/          letture dal database (con cache)
src/lib/domain/        logica pura: statistiche, classifiche, playoff
supabase/migrations/   migration SQL (partono da sole al merge)
scripts/               Livescore, import, foto, database locale
data/curated/          dati curati a mano
tests/                 test vitest
```

`data/private/` e `data/sources/` contengono dati riservati e fonti originali: non vanno su GitHub.
