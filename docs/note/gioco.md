# Head Basket ed easter egg

Parte delle note di lavoro: indice in [NOTE.md](../../NOTE.md).

## Il gioco è stato tolto dal sito (25/12/2026)

L'utente lo ha tolto perché non lo convinceva, ma vuole poterlo riprendere. **L'ultima versione è nell'etichetta git `archivio-head-basket`** (74 file: gioco, pagina, immagini, test, script).

Per rimetterlo:

```bash
git checkout archivio-head-basket -- src/game/head-basket src/components/head-basket src/app/head-basket public/head-basket tests/head-basket scripts/head-basket
```

poi togliere il rinvio `/head-basket` in `next.config.ts` e rimettere la voce nel menu (`src/components/scene/side-menu.tsx`). Le note qui sotto descrivono quella versione.

## Gioco: Sgreeners Head Basket (rifatto a dicembre 2026)

- **Il gioco è dell'utente**, che decide come deve essere: l'idea (partire da Head Soccer e metterlo nell'app) è sua, Bertuz ha fatto la prima versione con Claude.
- Dal 15/12/2026 è rifatto da capo seguendo una specifica dell'utente, sulle **meccaniche** di Basketball Arena (Masomo): partite brevissime, comandi immediati, teste grandi, schiacciate esagerate. Niente nome, grafica, interfaccia o suoni presi dall'originale.
  - Proporzioni e velocità misurate su un video di gameplay mandato dall'utente (ferri al 21% e all'81% della larghezza, giocatore alto circa il 20% dello schermo). Il movimento veloce è voluto: "se è quello di Basketball Arena va bene".
  - La PR #107 (rifacimento con planck.js) è stata chiusa: la specifica vuole fisica scritta a mano e niente motori esterni. Il vecchio gioco statico è stato tolto; `/head-basket/index.html` rimanda a `/head-basket`.
- **Pagina** `/head-basket`: il gioco si scarica solo lì (`next/dynamic`, solo nel browser). Manifest `app.webmanifest` (app a sé, in orizzontale).
- **Codice** in `src/game/head-basket/`:
  - `config.ts`: tutti i numeri del bilanciamento, commentati;
  - `characters.ts`: una riga per personaggio (velocità, salto, energia partono dal ruolo: playmaker veloci, centri che saltano; divisa nera o bianca; mossa personale);
  - `sim/`: la partita senza disegno (passo fisso 60 Hz, comandi come dati, numeri casuali con seme, fisica della palla scritta a mano, computer in `ai.ts` che usa gli stessi comandi di una persona); superpoteri e mosse in `sim/powers.ts`;
  - `render/` (campo, pubblico, retina, corpo a marionetta, effetti), `input.ts`, `audio.ts` (suoni sintetizzati), `game.ts` (ciclo e schermate); la pagina React in `src/components/head-basket/`.
- **Regole principali:** 90 secondi; 3 punti dalla propria metà campo, 2 oltre, schiacciata 2 (conta dove si staccano i piedi); tiro in volo alla sirena valido; parità = golden basket; energia (tiro da 2 = 10, da 3 = 18, schiacciata = 15, scatto = 5; +1/s in campo, +4/s in panchina).
- **Squadre e cambi:** 2 o 3 personaggi, il primo parte in campo. Il cambio si fa solo nei 2 secondi dopo un canestro (riquadro "Cambio?" a sinistra; tasti 1/2/3 e 8/9/0). Il computer cambia chi è stanco.
- **Superpoteri** (uno per squadra, una volta a partita): Gelo 1,5 s, Bomba (sbalza via l'avversario vicino), Invisibile 3 s (il computer non ti vede), Confusione 3 s (sinistra e destra invertite).
- **Mosse personali** (scelta dell'utente: restano, sono le battute della squadra): una per personaggio, si usano quando la stella è piena (si carica in circa 40 s e con canestri subiti, rubate e stoppate).
- **Comandi:** G1 A/D, W salto, F mano (tiro o rubata), G scatto, H superpotere, J mossa; G2 frecce, ↑, K, L, M, N. Schiacciata: scatto e salto, oppure due volte mano vicino al ferro. Sul telefono: frecce a sinistra, scatto · mano · salto a destra, superpotere e stella in mezzo.
- **Modalità:** contro il computer (Facile, Medio, Difficile; la squadra del computer è a caso), due giocatori sulla stessa tastiera, o sfida online con un link. Squadre e poteri scelti restano sul telefono (`hb2_team0/1`, `hb2_power0/1`).
- **Sfida un amico (online, con il link d'invito come nella prima versione):** menu → "Sfida un amico" → squadra → "Crea il link" (Condividi / Copia link). L'amico apre `/head-basket#sfida=<codice>`, sceglie la squadra e la partita parte.
  - Passa da **Supabase Realtime Broadcast** (canale `hb-<codice>`, WebSocket semplice in `src/game/head-basket/online.ts`, chiave anon pubblica): niente database, niente account.
  - Chi crea la sfida fa girare la partita e manda la "fotografia" (`sim/snapshot.ts`) circa 20 volte al secondo (circa 30 KB/s); l'amico manda solo i tasti (circa 6 messaggi al secondo) e disegna quello che riceve, facendo scorrere i movimenti tra una fotografia e l'altra. L'amico gioca a destra.
  - Online la pausa non ferma la partita. Se uno esce o non risponde per 7 secondi, l'altro vede "Partita interrotta". Un terzo che apre lo stesso link riceve "Questa sfida è già cominciata". Rivincita da tutti e due; niente "Cambia squadra" (si rifà il link).
  - Limiti del piano gratuito di Supabase Realtime: per poche partite insieme non ci sono problemi.
- **Personaggi bloccati:** J si sblocca vincendo a Difficile (`hb2_secret`); Cassa evil e Ceso evil con l'easter egg dei tiri liberi della pagina Staff (`sg-staff-evil`).
- **Bilanciamento:** `npx tsx scripts/head-basket/balance.ts [partite] [livello 0-2] [tiri]`. Liberi: circa 75% da 2 e 50% da 3; con energia a 20 circa 45% e 20%. Riporta anche le partite computer contro computer (cambi, poteri, mosse) e la prova "scatto + schiacciata ripetuti" (deve restare battibile: circa 12% contro un difensore attento). Test in `tests/head-basket/`.
- **Corpi:** pezzi disegnati da Gemini (busto, pantaloncini, coscia, gamba col calzino, scarpa, braccio, avambracci) in `public/head-basket/corpo/{nera,bianca}/`, ritagliati da `scripts/head-basket/corpo.ts` dai disegni in `data/private/caricature/corpo/` e animati come una marionetta (perni misurati in `render/rig.ts`). Divisa nera e bianca da trasferta; niente pantaloncini azzurri (scelta dell'utente).
- **In sviluppo:** dalla console `window.__hb` è il gioco (`__hb.fps` = fotogrammi al secondo, `__hb.autoplay = true` fa giocare il computer al posto tuo); `#pose=<id>` nell'indirizzo mostra le pose di un personaggio.
- **Teste:** `public/head-basket/teste/` (fatte con `data/private/caricature/teste-gioco/teste.py` e `staff.py`).

## Easter egg: tiri liberi e versioni evil

- Nella pagina *Staff* 2026-27, alla prima visita si apre un minigioco: due tiri liberi davanti al coach, si ferma il cursore nella zona verde. Dopo la prima volta si riapre dal pallone in fondo alla pagina.
- Basta sbagliarne uno: "Hai fatto arrabbiare il coach!" e si sbloccano le versioni evil di Cassanelli (trapianto di capelli) e Cesare Betti. Restano visibili sotto lo staff, solo su quel telefono (localStorage), e si aprono in grande.
- Le immagini stanno nello storage, in `staff/easter-egg/<slug>-evil.jpg`; gli originali e le figurine in `data/private/caricature/evil/`. Quella del coach era uno screenshot del sito con le frecce del visualizzatore: `pulisci-coach.cjs` le toglie.
- Codice: `src/components/staff-easter-egg.tsx`; le foto e la stagione sono in cima alla pagina Staff.

## Easter egg: il mattone di Alu ("Governo ladro!")

- Idea dell'utente (28/12/2026). Dove la **caricatura di Alu** si apre in grande (Squadra e Staff 2025-26, il suo profilo) c'è un mattone "SGREENERS" appeso a una corda da arrampicata sopra la testa. Si taglia la corda con il dito o con il pulsante: il mattone gli schiaccia la testa e si spacca, spuntano il bernoccolo e i palloni che girano, e lui grida **"Governo ladro!"**. Il mattone si può anche trascinare e far oscillare: se al taglio è troppo di lato, lo manca e si rompe per terra.
- Nelle pagine Squadra e Staff un mattoncino appeso sopra la sua lama lascia intuire la sorpresa. Nella Squadra si tocca quello (la lama porta al profilo). Non spiegarla sul sito.
- Codice: `src/components/scene/brick-game.ts` (corda, caduta, pezzi, disegno), `brick-drop.tsx` (la scena, dentro `PhotoViewer`), `src/lib/domain/brick.ts` (per quale foto vale). Prove in `tests/brick.test.ts`.
- Immagini in `public/scene/mattone`: mattone, metà e schegge con `scripts/scene/mattone.mts`; la caricatura a strati (corpo, testa, tre espressioni, bernoccolo) con `scripts/scene/alu.py`. **Se si cambia la caricatura di Alu** la sorpresa sparisce da sola: vanno rifatti gli strati e aggiornato il nome del file in `brick.ts`.

## Personaggio da sbloccare

- **Giocatore in viaggio, "personaggio da sbloccare":** `season_rosters.away_until` e `away_note`. Fino a quella data, nella pagina Squadra la figurina è la **sagoma nera** della caricatura con il "?" e il lucchetto (sagoma in `media/easter-egg/sagome/<slug>.png`, originale in `data/private/caricature/sagome/`). Toccandola parte il minigioco **"L'Odissea"** (`src/components/odyssey.tsx`): Polifemo (si tira quando chiude l'occhio), le Sirene (si tocca solo il pallone vero), Scilla e Cariddi (si passa nella corsia libera), tiro finale a Bologna. Vinto, la figurina si sblocca su quel telefono (localStorage): caricatura, badge "Sbloccato" e la nota. Dopo la data torna normale da sola. J (Giordani) è a Itaca a studiare: bloccato fino al 28/02/2027 (dal 1° marzo torna normale), "Torno a marzo".
