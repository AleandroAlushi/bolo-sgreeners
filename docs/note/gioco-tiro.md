# Il gioco del tiro ("Solo retina", nome provvisorio)

Parte delle note di lavoro: indice in [NOTE.md](../../NOTE.md). Chiesto dall'utente il 26/12/2026 con una specifica in sette punti. È un gioco nuovo: non c'entra con Head Basket, che resta fuori dal sito ([gioco.md](gioco.md)).

## La specifica, con le parentesi riempite

- **Sito:** bolo-sgreeners.vercel.app, Next.js + Supabase. Pagina del gioco: `/gioco`.
- **Giocatori:** dal database (`getSeasonRoster`): nome, numero, ruolo, mezzo busto `players/figure/<slug>.webp`. Niente copie.
- **Stile:** quello del sito (`docs/DESIGN_SYSTEM.md`): materiali veri, Printoni, Teko, Sofia Sans, verde, arancio e azzurro della divisa. In campo c'è il manichino di legno del banner con la maglia vera, visto di spalle; la foto del giocatore sta nei menu.
- **Lore usata:** il cortile, la palestra di casa (Salvemini), Itaca (l'Odissea di J), i tetti di Bologna, il ponte degli Sgreeners; le paste come monete; gli oggetti delle caricature. Niente rivali.
- **Parola dell'H-O-R-S-E:** BOLO.

Nome, monete, ordine dei campetti, oggetti e prezzi sono **proposte da confermare**: stanno tutti in `src/game/tiro/game-config.json`.

## A che punto siamo

L'utente ha chiesto (notte del 26/12/2026) di andare avanti da soli con tutte le fasi, senza fermarsi. **Merge su main e migration aspettano il suo ok.**

- [x] 1. Tiro e guida
- [ ] 2. Carriera: monete, campetti, miglioramenti
- [ ] 3. Giocatori e stile del sito
- [ ] 4. BOLO (H-O-R-S-E) contro il computer e in locale
- [ ] 5. Sfida a distanza con link e classifica
- [ ] 6. BOLO online, negozio, rifiniture

## Come è fatto

Codice in `src/game/tiro/` (niente librerie: usa `src/components/scene/gl.ts`), interfaccia in `src/components/tiro/`, stile in `src/app/gioco/gioco.css`.

- **`sim.ts`:** funzioni pure, passo fisso 240 Hz, numeri casuali con seme. **Il risultato lo decide solo il tempo**; la fisica (ferro, tabellone, retina, pavimento) lo mette in scena: `plan()` prova lanci veri finché ne trova uno che finisce così. Perfetto = solo retina, sempre; buono = entra sempre; presto = corto, tardi = lungo, non entrano mai.
- **`game.ts`:** posa del manichino, telecamera, rallentatore, fuoco. I comandi hanno l'ora esatta del tocco (`event.timeStamp`), quindi il giudizio non dipende dai fotogrammi al secondo. Un tocco più corto di 0,09 s è una finta.
- **`render.ts`:** la scena 3D. Se il telefono non sta dietro, scende da sola la risoluzione.
- **`net.ts`:** la retina (spago simulato). **`audio.ts`:** suoni fatti sul momento, nessun file; vibrazione su Android, su iPhone un tentativo con un interruttore nascosto (da provare).

### Voci di `game-config.json`

- `distanze`: `metri` dal ferro, `tempo` in secondi dal tocco al momento giusto, `perfetto` e `buono` = quanto si può sbagliare, prima o dopo, in secondi; `angoli` = da dove si tira (0 = di fronte).
- `fuoco`: quanti perfetti di fila lo accendono e quanti secondi dura.

## Prove

`~/.cache/sg-strumenti/gioco.cjs uscita.png distanza(0-3) scarto(ms) [largh] [alt] [perfetti prima]` fotografa un tiro nei momenti scelti (`TEMPI=ms,ms`). Test: `npx vitest run tests/tiro`.
