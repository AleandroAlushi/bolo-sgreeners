# Note di lavoro — Bolo Sgreeners

Quello che serve sapere per continuare il progetto e che non si capisce leggendo il codice.
Il README rimanda alla documentazione (`docs/`, `CONTRIBUTING.md`); qui ci sono abitudini, decisioni prese e lavori in corso.

## Come lavoriamo

- Si parla in **italiano**. Ogni modifica va su un ramo, poi PR su GitHub (`AleandroAlushi/bolo-sgreeners`), poi controllo di Vercel, poi **squash merge**. Il merge si fa solo con l'ok dell'utente.
- **`main` è protetto** (dal 23/11/2026): serve una PR con un'approvazione. Le PR aperte dall'account dell'utente le unisce Claude con `gh pr merge <n> --squash --admin --delete-branch`, dopo l'ok in chat (la regola è nelle impostazioni di Claude Code dell'utente).
- **Controlli automatici** (dal 2/1/2027): a ogni PR la GitHub Action "Controlli" lancia tipi, lint e test. Il merge con `--admin` salta anche questi: prima si guarda con `gh pr checks <n>` che siano verdi.
- **Collaboratore:** Federico Hrvatin "Chicco" (`federico53`). Le sue PR le approva l'utente. Regole per chi contribuisce in `CONTRIBUTING.md`.
- Sito: https://bolo-sgreeners.vercel.app. Database: Supabase (piano gratuito).
- Le migration in `supabase/migrations/` partono da sole al merge (GitHub Action "Database Supabase").
- Dopo un merge con migration, controllare che il deploy di Vercel sia riuscito.
  - Se il database è occupato, la build può andare in timeout. Si aspetta qualche minuto e si rifà il deploy con un commit vuoto.
- **Segreti:** la chiave service role di Supabase sta solo in `.env.local` e nei secrets di GitHub, mai su Vercel e mai in chat.
- Le **date di nascita** sono private e stanno in `data/private/`, che non va su GitHub.
- Account veri e login sul sito di produzione non si creano. Per provare l'area admin si usa il database di prova in locale (vedi `docs/note/database-locale.md`).
- Le pagine del sito si aggiornano entro un'ora dopo una modifica fatta direttamente al database. Per vederle subito, si salva un giocatore qualsiasi in *Admin*.

## Dove sono le altre note

Si leggono **solo quando il lavoro riguarda quell'argomento**. Una decisione nuova va nel file giusto, non qui: questo file si legge a ogni sessione e deve restare corto.

| Se si lavora su… | Leggere |
| --- | --- |
| stile nuovo, grafica, animazioni | sezione "Restyling" qui sotto |
| caricature, foto, tondino, video della Squadra | `docs/note/caricature-e-video.md` |
| gioco Head Basket (tolto, come riattivarlo), easter egg (tiri liberi, mattone di Alu), personaggio bloccato | `docs/note/gioco.md` |
| login, profili, cookie, privacy, email | `docs/note/account-e-privacy.md` |
| area squadra, paste, compleanni, staff | `docs/note/squadra.md` |
| admin | `docs/note/admin.md` |
| diretta, chat, statistiche a bordo campo | `docs/note/diretta.md` |
| statistiche, EFF, PER, record | `docs/note/statistiche.md` |
| calendario, classifica, giornate, playoff, Livescore | `docs/note/campionato.md` |
| grafiche Instagram, video promo | `docs/note/grafiche-e-promo.md` |
| database di prova (solo dal Mac) | `docs/note/database-locale.md` |

## Restyling (da fine dicembre 2026)

- **Obiettivo:** un'app curata come quella di uno studio, con un'identità solo degli Sgreeners. Conta soprattutto l'**app sul telefono**.
- **Restano:** i colori degli Sgreeners (verde, giallo, arancio), il logo con il ponte, le funzioni, i testi e gli indirizzi delle pagine.
- **Stile scelto (25/12/2026):** **materiali veri, non disegni piatti** (scelta dell'utente: i disegni piatti sembrano "AI slop"): mattoni, parquet, cuoio, tessuto; fondo verde profondo, una cosa che si muove per pagina e il resto calmo. Immagini in `public/scene/` (licenze in `CREDITI.txt`), generate con `scripts/scene/render.mts` e `menu.mts`. Scene in `src/components/scene/` e `src/app/scene.css`. Menu laterale da sinistra con le illustrazioni; niente pulsante "Altro". Tutte le funzioni e le statistiche restano.
- **Colore a scelta (26/12/2026):** l'utente trovava il sito troppo arancione: il colore degli Sgreeners è il **verde**. Chi visita sceglie fra verde (di partenza), azzurro e arancio, i tre del logo; cambia anche la luce del palazzetto. Regole in `docs/DESIGN_SYSTEM.md`.
- **Carattere (26/12/2026, sera):** quello delle grafiche Instagram: Bebas Neue (titoli, numeri, nomi) e Barlow (testi), **tutto in maiuscolo**. Il Playfair corsivo dei nomi è stato provato e non gli piace. Il carattere "Sgreeners" (dal Dangior) non lo convinceva: non riproporlo.
- **Home (26/12/2026, sera):** via la foto di Bologna, che stonava. C'è un ponte basso e orizzontale con assi di vetro, torri e cavi (senza, "non dà l'idea di ponte"), davanti a lame di vetro inclinate con dentro i giocatori e Cassa; Triso tolto dall'utente. Bisca non ha foto in partita: c'è una sua foto a braccia incrociate. Provati e scartati dall'utente: lame dritte e frontali, ponte verticale (copriva i giocatori), "8 vinte 0 perse" a caratteri enormi o in una riga in alto, risultato slegato dall'asse. Gli piacciono: il risultato scritto sulle assi e le assi che si alzano sotto il dito. Si ottimizza per il telefono: dal computer lo guardano in pochissimi.
- **Apertura (26/12/2026):** buio, tre fasci con i colori del logo, il ponte che si disegna dal basso. Logo rifatto nitido con `scripts/marchio/logo.mts`.
- **Velocità sui telefoni lenti (26/12/2026):** ad alcuni della squadra maglie e ponte andavano a scatti: `scene/pace.ts` e "effetti leggeri".
- **Un luogo solo (25/12/2026):** tutto il sito è il palazzetto degli Sgreeners. Muro, parquet, orizzonte e luce sono in `src/components/scene/room.tsx`, uguali in ogni pagina e fermi nei passaggi; sul muro c'è il titolo, sul parquet una cosa di basket, sotto i pannelli. **Niente metafore fuori dal basket** (l'utente ha trovato incoerenti altalena, mollette e corsie). Fa eccezione il ponte del logo, che è l'ingresso e il simbolo di ogni stagione.
- **Tema solo scuro (25/12/2026):** l'utente ha tolto quello chiaro e il pulsante. Non riproporlo.
- **Un riquadro solo:** `.pannello` (e `.card`, `.foglio`): vetro scuro, dietro si vede la palestra sfocata (`.fondale`). L'utente vuole riquadri eleganti con trasparenze, non la loro assenza.
- **Banner della partita:** un telo simulato, appeso con asta e corda (`banner.tsx`, `cloth.ts`). L'utente vuole oggetti che sembrino fotografati: niente disegni stilizzati e niente testo "appiccicato" sopra.
- **Prima di dire che è finito:** controllare che nei riquadri niente tocchi o superi il bordo, e che nessun testo scenda sotto i 13 pixel, a 320 e 390 px.
- **I contenuti non spariscono scorrendo:** niente entrate legate allo scorrimento su testi e numeri; si muovono solo barre e grafici.
- **Il campo** (`src/components/scene/court.tsx`, `src/lib/domain/lineups.ts`): i top 5 delle cinque statistiche principali (Statistiche e pagina della partita). Il quintetto iniziale è stato tolto dall'utente. I mezzi busti stanno su Supabase (`players/figure/<slug>.webp`), caricati con `scripts/scene/carica-figure.ts`; chi non ce l'ha compare in un tondo con la foto.
- **Squadra (rifatta il 26/12/2026):** si apre sui giocatori, in ordine di numero, ognuno in una lama di vetro con il video e la sua asse con numero e cognome; poi "Staff". Sotto c'è lo **spogliatoio** con le maglie appese che dondolano (piacciono all'utente: non toglierle) e le magliette **bianche** dello staff, viste davanti: logo grande e nome in piccolo. **"Per ruolo" è stata tolta dall'utente**: non riproporla. Non gli piacevano le card staccate dal resto, i numeri verdi appoggiati sulle foto, e niente deve coprire i video: i ragazzi fanno gesti anche in basso e di lato (soprannome inciso nello spessore del vetro, asse sotto).
- **Partita a schede (26/12/2026):** chiesto dall'utente, che non voleva scorrere fino in fondo per box score e statistiche. Schede come assi di vetro sempre in cima (`match-tabs.tsx`). In "Rivivi la partita" i canestri arrivano a raffica: il pallone rimbalza solo da terra e il vento non si somma, se no il telo impazzisce (`tests/banner.test.ts`).
- **Statistiche:** il campo si apre su "I migliori" (il primo di ogni statistica), poi i top 5 una statistica alla volta. Niente scheda del giocatore sotto il campo (tolta dall'utente): toccando un giocatore si apre il profilo.
- **Maglie e banner (25/12/2026):** la maglia nera copia quella vera (foto in `data/private/grafiche/giocatori/foto-partita/`): nome ad arco (dal 26/12/2026 il **soprannome stampato sulla maglia vera**, elenco in `src/components/scene/jersey.tsx`: chi arriva nuovo va aggiunto lì), numero arancio con filo nero e bordo azzurro, fianchi azzurro-verde-arancio, **niente fascia in fondo**. Maglie tutte grandi uguali: le taglie dall'altezza sono state provate e tolte dall'utente. Staff: maglietta bianca con il logo **a colori** a linee piene con una sfumatura sola azzurro-verde-arancio (dal 26/12/2026: senza il filo nero attorno, che lo confondeva), soprannome arancio (il logo pieno di nero non gli piaceva). Il banner si colpisce con il pallone; tre colpi sul chiodo e cade, poi lo rimettono su due della squadra, giocatori o staff, in 3D realistico (dal 28/12/2026: i manichini di legno non gli bastavano; sorpresa, non spiegarla sul sito; le foto a mezzo busto lì non gli piacevano). Dal 28/12/2026 i volti sono **misurati dalle foto** (`volti.py`). **Chi arriva nuovo** va aggiunto in `scripts/scene/persone/tratti.py` e in `data/private/volti/foto.json`, poi `volti.py` e `persone.py` (dati di MakeHuman in `~/.cache/sg-persone/mh/data`): vedi `docs/DESIGN_SYSTEM.md`.
- **Statistiche a gruppi (25/12/2026):** Punti, Rimbalzi, Assist, Difesa, Al tiro, Presenze e minuti, Impatto; il primo di ogni gruppo con il mezzo busto, gli altri solo testo (niente caricature qui). "All time" ha lo stesso campo, con i migliori di sempre.
- **Home e panoramica non si ripetono:** nella Home ci sono ultime cinque e migliori; nella panoramica casa e trasferta (i migliori solo nelle stagioni passate).
- **Tiri liberi (25/12/2026):** il gioco dello staff resta, rifatto nella palestra vera. Head Basket invece resta fuori.
- **La palestra di casa (25/12/2026):** il campo con i giocatori è l'ITCS Salvemini, chiesto dall'utente: mattoni, resina verde, ringhiera rossa, finestre alte (`scripts/scene/palestra.mts`), canestro con gomma e pilone imbottiti di blu (`render.mts`). Il canestro è a strati: il pallone passa fra la retina dietro e quella davanti. Il resto del sito resta sul parquet. Dietro il percorso a rimbalzi del calendario: mattoni e, **con l'arancio, resina verde e riga bianca di fondo campo** come al Salvemini (chiesto dall'utente il 26/12/2026, anche nelle immagini del menu); con verde e azzurro parquet.
- **Area squadra, diretta e admin** hanno lo stesso stile. L'admin sul telefono ha il menu da sinistra come il sito (niente "Altro").
- **Attenzione a `:has()`:** Next tiene nascoste le ultime sezioni visitate, e senza l'esclusione in `scene.css` la stanza spariva dopo essere passati dalla Home. Provare sempre passando da una sezione all'altra.
- **Icone:** oggetti veri con la stessa luce (`src/components/scene/icona.tsx`, `scripts/scene/icons.mts`): campanella, coppa, lucchetto, segnaposto, cronometro, fischietto, cornetto, torta, mattone. Mai le emoji del telefono nell'interfaccia; usarle dove aiutano, senza esagerare.
- **Movimento:** cambiando pagina la vecchia sparisce subito e la nuova entra in un quarto di secondo, nella direzione della sezione toccata (`page-motion.tsx`, attributo `data-verso` sui link); la stanza resta ferma. **Niente `ViewTransition`** (26/12/2026): su iPhone le due pagine restavano una sopra l'altra.
- **Velocità (26/12/2026):** le pagine pubbliche devono restare statiche (○ nella build): niente letture a ogni richiesta, che fanno comparire le barre di caricamento. Le funzioni di Vercel girano a Dublino (`vercel.json`), vicino al database. I video partono solo quando si vedono (`loop-video.tsx`). Il blocco delle statistiche dopo la partita è stato tolto dall'utente: non riproporlo.
- **Regole di aspetto:** riscritte in `docs/DESIGN_SYSTEM.md`.
- **In primo piano** le foto di partita e i video veri; le caricature in profili e sorprese.
- **Chi fa cosa:** Hallmark per lo stile (su misura, non uno dei suoi temi pronti); Emil Kowalski per tocco, gesti e movimenti di ogni giorno; genjutsu `cast` solo per i pochi momenti spettacolari; Hairline per il ponte; unslop-anything per il voto e il controllo finale. Non usare genjutsu `bunshin` (consuma moltissimo). Non usare insieme a Hallmark la skill `frontend-design` (doppione). Le skill stanno in `.claude/skills/` (versioni in `VERSIONI.txt`), solo in locale. Se due skill si contraddicono, vale questa pagina.
- **Stemmi delle squadre (28/12/2026):** riempiono tutto il tondo, senza quadrati dentro cerchi bianchi (chiesto dall'utente). Una squadra nuova va aggiunta in `scripts/stemmi/ritaglia.py`: regole in `docs/DESIGN_SYSTEM.md`.
- **Barra in basso a isola (29/12/2026):** scelta dall'utente da un reel, al posto della barra piena. Provata anche a cinque lame colorate come dietro al ponte: carina ma troppo colorata, scartata. Il pallone rotola insieme alla lente: quello che saltava non gli piaceva. Regole in `docs/DESIGN_SYSTEM.md`.
- **Punteggi nelle righe delle partite (26/12/2026):** verde chi vince, rosso chi perde (`RowScore` in `match.tsx`).
- Il restyling è online dal 26/12/2026 (PR #110).

## Regole che valgono sempre

- **Verticale (deciso di nuovo il 14/12/2026):** il sito si usa quasi solo come app installata (squadra e genitori), quindi sui telefoni in orizzontale resta il blocco "Gira il telefono in verticale" (`src/components/rotate-hint.tsx`), anche se le regole di accessibilità lo sconsigliano. Eccezione: la diretta delle statistiche (`/area-squadra/live`, che si prende dall'iPad in orizzontale; iPad e computer comunque non hanno mai il blocco).
- **Accessibilità (dal 14/12/2026):** regole in `docs/DESIGN_SYSTEM.md`. Le finestre usano `useDialogFocus` (`src/components/use-dialog-focus.ts`): il focus entra, Tab resta dentro, alla chiusura torna al pulsante. I video in loop (`LoopVideo`) si fermano con "riduci movimento" o con il pulsante ❚❚/▶ della pagina Squadra (scelta ricordata sul telefono, `sg-video-fermi`). Le pagine della stagione hanno un h1 nascosto con la sezione ("Classifica, stagione 2026-27").
- **Finestra "Novità" (dal 10/12/2026):** dopo ogni aggiornamento con novità visibili, alla prima apertura del sito compare una finestra con le novità (una volta per telefono, localStorage `sg-novita-vista`; non nella schermata delle statistiche live). **Solo per i cambiamenti grandi si aggiorna `src/lib/whats-new.ts`**: nuovo `id` (la data) e 3-5 voci brevi, senza dettagli tecnici. Per ritocchi come colori, carattere o maglie restano le novità dell'ultimo cambiamento grande (deciso dall'utente il 26/12/2026).
- **Niente note esplicative sul sito pubblico (dall'8/12/2026):** chi visita vede solo cose utili (es. "Tocca una squadra…", legende, regole dei turni). Le spiegazioni su come sono calcolati i dati, da dove arrivano o cosa manca nel database non vanno sul sito: restano nel codice e in queste note.
- **Suono all'apertura dell'app:** provato e tolto, l'utente non lo vuole.
