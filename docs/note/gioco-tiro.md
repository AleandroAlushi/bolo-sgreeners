# Il gioco del tiro ("Solo retina", nome da confermare)

Parte delle note di lavoro: indice in [NOTE.md](../../NOTE.md). Chiesto dall'utente il 26/12/2026 con una specifica in sette punti. È un gioco nuovo: non c'entra con Head Basket, che resta fuori dal sito ([gioco.md](gioco.md)).

## La specifica, con le parentesi riempite

- **Sito:** bolo-sgreeners.vercel.app, Next.js + Supabase. Pagina del gioco: `/gioco`.
- **Giocatori:** dal database (`getSeasonRoster`): nome, numero, ruolo, mezzo busto `players/figure/<slug>.webp`. Niente copie.
- **Stile:** quello del sito (`docs/DESIGN_SYSTEM.md`): materiali veri, Printoni, Teko, Sofia Sans, verde, arancio e azzurro della divisa. In campo c'è il manichino di legno del banner con la maglia vera, visto di spalle; la foto del giocatore sta nei menu.
- **Lore usata:** il cortile, la palestra di casa (Salvemini), Itaca (l'Odissea di J), i tetti di Bologna, il ponte degli Sgreeners; le paste come monete; gli oggetti delle caricature. Niente rivali.
- **Parola dell'H-O-R-S-E:** BOLO.

Nome, monete, ordine dei campetti, oggetti e prezzi sono **proposte da confermare**: stanno tutti in `src/game/tiro/game-config.json`.

## Seconda versione (26/12/2026): come lo vuole l'utente

Ha provato la prima versione e mandato due video di Basketball Stars: ne vuole la **dinamica** (mai grafica, nomi o suoni). Decisioni sue:

- **Tiro con il dito** verso il canestro: la lunghezza è la forza (verde = retina, viola = tabellone), la direzione conta quanto la forza. Un tiro nel verde ma storto non entra.
- **Uno contro uno**, tutti e due tirano insieme; barra del fuoco, bonus sul tabellone, palla fortunata.
- **Niente manichini** (nemmeno il pubblico) e **niente giocatori della squadra più forti o più scarsi**: tutti partono dallo stesso personaggio, che si migliora.
- Si guadagnano **brioche**; con quelle si aprono **pacchi**: palloni (migliorano le percentuali dei bonus), scarpe, vestiti, le maglie di tutti gli Sgreeners, oggetti della squadra (es. la tuta grigia di King).
- **Cinque campetti veri della comunità**: Romainville a Casalecchio, "Dino" (da capire quale), il Salvemini terzo, poi un palazzetto famoso (Virtus o Fortitudo, o NBA). Manda foto e si ricostruiscono; dove serve, sfondi con Gemini in stile **realistico, non caricatura**.
- Per avere tutto al massimo ci deve volere **circa un mese**.
- Gli piacerebbe il **gioco delle schiacciate** (rincorsa, poi barra da fermare nel verde a mezz'aria).

**Fatto (fase A):** tiro con il dito, partita da 60 secondi contro il computer (tre livelli), bonus, palla fortunata, fuoco, persona realistica in campo e sulle tribune, scelta della maglia. **Da provare e confermare prima di andare avanti.**

**Dopo il suo ok:** B) brioche, pacchi, collezione, miglioramenti; C) i campetti veri; D) schiacciate; E) sfide online e BOLO con il tiro nuovo. Le schermate vecchie (carriera a tempo, BOLO, sfide, negozio) sono nel commit `23be624` e in quelli prima; le regole (`career.ts`, `bolo.ts`, `challenge.ts`) e la migration sono ancora qui ma vanno rifatte sul tiro nuovo: **la PR #113 non si unisce così com'è**.

### La persona

Modello "Man Base Mesh" di Grab3D, **CC0** (pubblico dominio, fatto con l'aiuto dell'AI): originale in `~/.cache/sg-modelli/man/`. `scripts/tiro/persona.mts` riconosce pelle e vestiti dai colori, toglie le maniche, ricava scarpe e calzini, riduce da 262.000 a 15.000 triangoli e scrive `public/gioco/persona.bin` e `pubblico.bin`. Carnagione, capelli, scarpe e maglia si scelgono nel gioco (`people.ts`). Lo scheletro è in `human.ts`: si dice dove vanno mani e piedi, il resto si piega da sé. I movimenti sono in `moves.ts`.

### Il tiro

`aim()` in `sim.ts`: forza = quanto è lungo, gradi = quanto è storto, poi decide la fisica. Due aiuti: verde e dritto è sempre retina, viola e dritto va di sponda. Numeri in `game-config.json` → `gesto`, `partita`, e `forza` di ogni distanza (dove sta il verde sulla barra). `match.ts` ha punti, bonus e fuoco. Chi inizia segna circa 4 tiri su 10, chi è bravo 8.

### Prove del tiro nuovo

`~/.cache/sg-strumenti/uno.cjs` (foto di un momento preciso) e `uno-partita.cjs` (partita intera da sola); i vecchi `gioco-*.cjs` non funzionano più.

## Prima versione: a che punto era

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
