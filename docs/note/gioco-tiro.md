# Il gioco del tiro ("Solo retina", nome da confermare)

Parte delle note di lavoro: indice in [NOTE.md](../../NOTE.md). Chiesto dall'utente il 26/12/2026 con una specifica in sette punti. È un gioco nuovo: non c'entra con Head Basket, che resta fuori dal sito ([gioco.md](gioco.md)).

## La specifica, con le parentesi riempite

- **Sito:** bolo-sgreeners.vercel.app, Next.js + Supabase. Pagina del gioco: `/gioco`.
- **Giocatori:** dal database (`getSeasonRoster`): nome, numero, ruolo, mezzo busto `players/figure/<slug>.webp`. Niente copie.
- **Stile:** quello del sito (`docs/DESIGN_SYSTEM.md`): materiali veri, Printoni, Teko, Sofia Sans, verde, arancio e azzurro della divisa. In campo c'è il manichino di legno del banner con la maglia vera, visto di spalle; la foto del giocatore sta nei menu.
- **Lore usata:** il cortile, la palestra di casa (Salvemini), Itaca (l'Odissea di J), i tetti di Bologna, il ponte degli Sgreeners; le paste come monete; gli oggetti delle caricature. Niente rivali.
- **Parola dell'H-O-R-S-E:** BOLO.

Nome, monete, ordine dei campetti, oggetti e prezzi sono **proposte da confermare**: stanno tutti in `src/game/tiro/game-config.json`.

## A che punto siamo

L'utente ha chiesto (notte del 26/12/2026) di andare avanti da soli con tutte le fasi, senza fermarsi. Le sei fasi sono fatte e provate sul server; **merge e migration aspettano il suo ok**. Da provare su un telefono vero: sensazione del tiro, suoni, vibrazione, fluidità.

- [x] 1. Tiro e guida
- [x] 2. Carriera: paste, cinque campetti, miglioramenti
- [x] 3. Giocatori veri (maglia, foto, doti dalle statistiche) e stile del sito
- [x] 4. BOLO contro il computer e passandosi il telefono
- [x] 5. Sfida a distanza con link e classifica della settimana
- [x] 6. BOLO online a turni, negozio, spogliatoio, esultanze

Da confermare con l'utente: nome del gioco, paste come monete, ordine dei campetti, oggetti e prezzi, manichino in campo (la foto sta nei menu), voce nel menu laterale. Per Head Basket aveva detto di non volere classifiche e potenziamenti: qui li chiede la sua specifica.

## Come è fatto

Codice in `src/game/tiro/` (nessuna libreria: usa `src/components/scene/gl.ts`), interfaccia in `src/components/tiro/`, stile in `src/app/gioco/gioco.css`, giocatori da `src/lib/data/tiro.ts`, chiamate online in `src/lib/tiro/online.ts`.

- **`sim.ts`:** funzioni pure, passo fisso 240 Hz, numeri casuali con seme. **Il risultato lo decide solo il tempo**, in millisecondi interi (in decimali, sul filo, gioco e database dicevano cose diverse); la fisica lo mette in scena: `plan()` prova lanci veri finché ne trova uno che finisce così. Perfetto = solo retina; buono = entra sempre; presto = corto, tardi = lungo, mai dentro.
- **`game.ts`:** posa, telecamera, rallentatore, fuoco. I comandi hanno l'ora esatta del tocco, quindi il giudizio non dipende dai fotogrammi al secondo. Sotto 0,09 s è una finta.
- **`render.ts`, `shaders.ts`, `scenery.ts`:** la scena 3D e i cinque campetti; il pubblico sono manichini disegnati in un colpo solo. Se il telefono non sta dietro, scende da sola la risoluzione.
- **`career.ts`:** paste, miglioramenti, negozio, doti. **`save.ts`:** salvataggio sul telefono (`sg-tiro`); quello rovinato si ripara, non blocca.
- **`bolo.ts`, `challenge.ts`:** regole di BOLO e sfida, le stesse che il database rifà in SQL.
- **`audio.ts`:** suoni fatti sul momento, nessun file. Vibrazione su Android; su iPhone un tentativo con un interruttore nascosto.
- **Doti (1-5):** precisione dal tiro da due, raggio dal tiro da tre, fuoco dai punti a partita, ricarica da rimbalzi, assist e recuperi. Contano poco: i miglioramenti contano di più. Chi è lontano (`away_until`) si sblocca con l'Odissea della pagina Squadra.
- **Sfida e BOLO:** regole uguali per tutti, senza miglioramenti né varianti del campetto.

## Database (`supabase/migrations/20261227000100_gioco_tiro.sql`)

- Tabelle `tiro_sfide`, `tiro_prove`, `tiro_bolo`: chiuse a tutti, ci si passa solo dalle funzioni `tiro_*`. Il browser manda i millisecondi tenuti premuti, **mai il punteggio**.
- Niente account: codice a caso del telefono (`sg-tiro-id`) più un nome, con il filtro delle parolacce della chat. "Squadra" in classifica è chi è entrato con un account della squadra.
- Controlli: risultati troppo veloci o precisi al millesimo rifiutati, limiti per telefono e per minuto, un tentativo per sfida, tiro del BOLO inviato al rilascio. È una protezione di base: chi ricarica la pagina a metà sfida può ricominciarla.
- Si cancellano da sole: sfide dopo 60 giorni, BOLO dopo 30 senza mosse. "Togli il mio nome" è in fondo alla classifica.
- **Se si cambiano distanze, tempi, finestre, valori o parole in `game-config.json` serve una migration nuova** con gli stessi numeri: `tests/tiro/sql.test.ts` lo controlla.
- Finché la migration non c'è, sfide e classifica dicono "non sono ancora attive"; carriera e BOLO in locale funzionano.

## Voci di `game-config.json`

- `distanze`: `metri` dal ferro, `tempo` in secondi dal tocco al momento giusto, `perfetto` e `buono` = quanto si può sbagliare, prima o dopo, in secondi; `valore` in paste o punti; `angoli` = da dove si tira (0 = di fronte), sempre cinque.
- `campetti`: `prezzo`, `moltiplica` (paste) e `variante`: `buono`/`perfetto` allargano o stringono le zone, `vento` sposta il momento giusto, `buio` nasconde il pallone della guida da quel punto, `oscilla` muove le zone.
- `campetto` (miglioramenti a livelli), `abilita`, `oggetti`, `negozio` (`ora` = paste all'ora, `oreMassime`), `bolo.computer` (`errore` = di quanto sbaglia, in secondi).
- Bilanciamento: `npx tsx scripts/tiro/bilancia.ts`. Oggi il ponte si apre dopo circa 40 partite per chi è bravo, 55 per chi è normale, 90 per chi inizia.

## Prove

- `npx vitest run tests/tiro`.
- **Database usa e getta:** contenitori Docker `sg-tiro-db` (Postgres, solo in memoria) e `sg-tiro-rest` (PostgREST), visibili solo dal server. `~/.cache/sg-strumenti/tiro-db.sh` lo ricrea; poi `PSQL="docker exec -i sg-tiro-db psql -U postgres -d bolo" npx tsx scripts/tiro/prova-db.ts` fa giocare la stessa partita a gioco e database.
- **Da provare sul telefono prima del merge:** `gioco-prova.sh` e `gioco-servi.sh` (stessa cartella) aprono la build vera su http://100.111.155.39:3030/gioco, con sfide e BOLO online sul database di prova.
- Foto: `gioco-giro.cjs` (schermate), `gioco-riga.cjs` (un tiro on fire), `gioco-partita.cjs` (gioca da solo), `gioco-online.cjs` (due telefoni). L'uso è in cima a ogni file.
