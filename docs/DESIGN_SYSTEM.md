# Design system — Bolo Sgreeners

Come è fatta la grafica del sito e come usarla quando aggiungi una pagina o un componente.

**L'idea:** tutto il sito è un luogo solo, il palazzetto degli Sgreeners. Sul muro di mattoni c'è
scritto dove sei, sul parquet succede qualcosa di basket, sotto ci sono i pannelli con i contenuti.
Materiali veri (mattoni, parquet, cuoio, tessuto), mai disegni piatti, e niente metafore fuori dal
basket. Fa eccezione il ponte del logo: è l'ingresso e il simbolo di ogni stagione, davanti alle lame di luce
delle grafiche Instagram.

| File | Cosa contiene |
| --- | --- |
| [`src/app/globals.css`](../src/app/globals.css) | colori, font, tabelle, animazioni di base |
| [`src/app/scene.css`](../src/app/scene.css) | stanza, pannelli, scene, tasti, movimento |
| [`src/components/ui.tsx`](../src/components/ui.tsx) | titoli, avvisi, stati vuoti, numeri |
| [`src/components/scene/`](../src/components/scene) | stanza, ponte, campo, maglie, icone, menu |

> **Regola d'oro:** nei componenti non scrivere un colore a mano (`#19d35e`, `text-green-500`…). Usa i
> nomi qui sotto (`text-primary`, `bg-surface`…). Fanno eccezione i materiali e le scritte sopra le
> scene, che stanno in `scene.css`.

## Colori

**Chi visita sceglie il colore del sito** fra i tre del logo: **verde** (quello di partenza), azzurro, arancio. Si cambia dai
tre pallini in alto o dal menu (`src/components/colour-switch.tsx`) e resta sul telefono (`sg-colore`). Il fondo è
sempre scuro. Ogni colore cambia scritte, numeri, pulsanti **e la luce del palazzetto**: muro, parquet, cuoio e
sfondo (`scripts/marchio/atmosfere.mts` prepara le immagini, `globals.css` le sceglie).

| Variabile | A cosa serve |
| --- | --- |
| `--tinta` | scritte e numeri (è anche `text-accent` e `text-primary`) |
| `--tinta-piena`, `--tinta-ink` | pulsanti e barre, e il testo che ci sta sopra |
| `--tinta-fonda` | ombre delle barre e dei pannelli di cuoio |
| `--altra` | il secondo colore, avversari nei grafici (`text-secondary`): sempre diverso dalla tinta |
| `--calce`, `--faro`, `--penombra`, `--buio` | scritte sul muro, luce e ombre della stanza |

Non cambiano mai: vittoria e sconfitta (`win`, `loss`), oro, le fasce dei playoff e le tre strisce del logo (`--campo-*`).

Nomi Tailwind (classi `bg-*`, `text-*`, `border-*`):

| Nome Tailwind | A cosa serve |
| --- | --- |
| `bg`, `surface`, `surface-2`, `surface-3` | fondo della pagina, pannelli, campi e tasti, passaggio del mouse |
| `text`, `muted` | testo principale e secondario |
| `border` | linee sottili tra le righe |
| `primary`, `accent` | il colore scelto |
| `secondary`, `sky` | il secondo colore; azzurro fisso |
| `gold` | finali e premi |
| `win`, `loss`, `warning` | vittoria, sconfitta o errore, attenzione |

Nelle scene ci sono i colori pieni della divisa: `--campo-verde`,
`--campo-arancio`, `--campo-azzurro`.

## Caratteri

**Gli stessi delle grafiche Instagram** (`src/app/layout.tsx`, file in `src/app/fonts`), e il sito pubblico è **tutto in maiuscolo**.

- `.display` (`--font-display`): **Bebas Neue** per titoli, numeri e nomi delle persone.
- Il resto (`--font-body`): **Barlow** per testi, etichette, tabelle. Le cifre sono tutte larghe uguale, quindi le colonne restano in riga.
- **Teko** (`--font-maglia`) solo sulle maglie, come sulla divisa vera.
- Il maiuscolo lo mette `body` in `globals.css`. Con la classe **`.testo`** resta com'è scritto: messaggi della chat, privacy, admin
  (e i campi da compilare). Sulla stoffa e sulle assi, disegnate in un canvas, va messo a mano.
- Testo da 15 px in su, mai sotto i 13. Il maiuscolo è più largo: controllare sempre a 320 px.

## Componenti

| Componente o classe | Quando |
| --- | --- |
| `PageHeader` | titolo dipinto sul muro; `icon` per un oggetto accanto |
| `SectionTitle` | titolo di sezione, con riga sotto e icona facoltative |
| `.pannello` (`.card` e `.foglio` hanno lo stesso aspetto) | **l'unico riquadro del sito**; mai un pannello dentro l'altro: dentro si usano righe divise da una linea (`.voci`, `.turno`, `.riga-partita`) |
| `.bottone` | azione principale, arancio, una per schermata; con `.bottone-corto` è largo quanto la scritta |
| `.tasto-piccolo` | azioni secondarie |
| `.tasto` | tasti grandi della diretta a bordo campo |
| `.linguette` | scelta tra sezioni; la voce attiva ha `aria-current="page"` o `aria-pressed` |
| `.stat-table` | tabelle: prima colonna fissa, `tr.is-own` per la nostra riga, dentro un contenitore `overflow-x-auto` |
| `Duel` | due colonne di numeri a confronto con le barre dal centro (partita da giocare, scheda avversaria, casa e trasferta) |
| `LeaderList` | classifiche dei giocatori; con `busts` le prime righe hanno il mezzo busto grande e le altre solo il testo |
| `ScrollX` | tabelle che scorrono di lato: il bordo destro sfuma finché c'è altro da vedere |
| `BridgeStill` | il ponte vero di una stagione, fermo (archivio) |
| `Icona` | oggetti 3D al posto delle emoji: campanella, coppa, lucchetto, segnaposto, cronometro, fischietto, cornetto, torta, mattone. Con misura |
| `icons.tsx` | icone a tratto per barra, menu e pulsanti |
| `Notice`, `EmptyState` | avvisi e sezioni senza dati |
| `Drawer` | cassetto da sinistra (menu del sito e dell'admin) |

### Il vetro

I pannelli sono di vetro scuro: lasciano vedere `.fondale`, la palestra fuori fuoco ferma dietro a tutto.
L'immagine è **già sfocata** (`scripts/scene/fondale.mts`), quindi non serve `backdrop-filter`, che su
molti telefoni fa scattare lo scorrimento. Il filo di luce sul bordo e la grana sono in `.pannello`.
I pannelli con una tabella hanno il fondo pieno, perché la prima colonna resta ferma sopra le altre.
L'unica eccezione è la barra in basso, piccola e con la pagina che le scorre dietro: lì la sfocatura è vera.

### La barra in basso

`Bar` in `bar.tsx`, la stessa per sito e admin (dal 29/12/2026, dal reel sulle barre "a isola"): staccata dal fondo, un vetro solo.

- **Il vetro è scuro quanto basta** perché scritte e icone si leggano anche con una foto bianca dietro (almeno 4,5:1): non schiarirlo.
- **Un movimento solo per volta.** Scendendo nella pagina si fa piccola e restano le icone; risalendo o toccandola si apre, una volta, e resta
  aperta. Le scritte **non cambiano mai misura**: compaiono quando il vetro è già largo. Prima si vedevano piccole e poi crescevano, e
  l'utente l'ha notato subito.
- **Lente e pallone vanno insieme:** stessa molla, il pallone rotola sull'orlo, un giro per sezione. Il pallone che saltava è stato tolto.
  La molla supera appena il punto d'arrivo: di più, la lente uscirebbe dal vetro.
- Il dito può scorrere sulla barra e scegliere alzandolo; allontanandolo si annulla, in su e in giù scorre la pagina. Si apre sempre la
  sezione che si vede accesa. I tocchi appena sotto o di fianco al vetro non aprono quello che c'è dietro.
- Con gli effetti leggeri è lo stesso vetro, senza sfocatura e quasi pieno.
- Quello che sta fermo in basso (banner dei cookie) parte da 6rem più l'area sicura.

### Il ponte e le lame

Una scena sola in WebGL (`season-bridge.tsx`, `bridge-gl.ts`), tutta dello stesso vetro illuminato dal bordo:

- **Assi**: una per partita, in fila da sinistra a destra, dall'azzurro all'arancio, grigie se perse, scure con la data se da giocare.
  Il risultato è inciso. L'asse sotto il dito si alza e si accende, le vicine la seguono; vicino al bordo dello schermo la vista scorre.
- **Lame**: stanno dietro le assi, inclinate e di traverso, con una persona ciascuna. Si dividono la lunghezza del ponte, così ognuno a un
  certo punto si vede intero. Le figure le prepara `scripts/scene/lame.py` dagli scontorni in `data/private`: **chi arriva nuovo va
  aggiunto lì e in `team-blades.ts`**. Solo foto vere della persona, mai un viso montato sul corpo di un altro. Il personaggio da
  sbloccare non ci va. Le stagioni passate e l'archivio hanno lame di sola luce.
- **Torri, cavi e tiranti**: ad A come nel logo, inclinate come le lame e **negli spazi fra una e l'altra**, per non coprire nessuno.
  Il cavo davanti resta sopra le cifre, i tiranti sono solo dietro, il piede davanti è trasparente.
- **Nastro** sul bordo del ponte, come nei palazzetti: "Primi in classifica", vinte e perse (`seasonWords` in `games.ts`).
- **Targa**: un pezzo del ponte, della tinta dell'asse scelta (`plankColour`) e appesa al suo bordo con un filo di luce. Sotto serve spazio:
  non deve sembrare parte della prossima partita.

### La squadra

- **Lame** (`Blade` in `player.tsx`, classi `.lama*` e `.vetro*`): ogni giocatore, e ogni persona dello staff, sta in un vetro inclinato
  con il video dentro; davanti ha la sua asse di vetro con numero, cognome e ruolo, come i risultati sul ponte. Le tinte vanno
  dall'azzurro all'arancio lungo la rosa (`rampColour` in `scene/ramp.ts`). Il soprannome è inciso nello spessore
  del vetro (`.vetro-costa`), a sinistra del video.
- **Il video si vede intero**: il vetro è 1:1,4 proprio perché ci stia un video 4:5, e niente lo copre (asse sotto, segni come
  "Capitano" a cavallo del bordo). I ragazzi fanno gesti e smorfie anche in basso e di lato.
- I mattoni arancioni dei video sono smorzati da una luce fredda in `multiply`; al centro i colori dei visi restano veri.
- **Spogliatoio**: da un bordo all'altro dello schermo, senza riquadro. Sul telefono le maglie sono più piccole, se ne vedono tre.
  Rete traspirante e pieghe della canotta sono nello shader (`uMaglia` in `cloth-gl.ts`): senza, da vicino sembra plastica.

### Le tabelle

`table-cells.tsx`, usate da tutte le tabelle di statistiche. L'utente guarda molto gli allineamenti: **ogni tabella nuova passa da qui**.

- `Lead`: numero di maglia o posizione nella loro corsia; il nome comincia sempre nello stesso punto, **intestazione compresa**.
- `Figure` con `fitColumn`: la colonna sta centrata sotto la sua intestazione, ma dentro le cifre sono in fila (a destra; 7/12 e 4/13 con le
  barre una sotto l'altra). La misura la danno solo le righe che si vedono, non il totale.
- Righe da una riga sola: tutto sulla stessa linea di base (`.tabellino`, `.una-riga`). Con il nome su due righe, cifre a metà altezza.
- Box score (`best`): il migliore di ogni colonna acceso, zeri spenti, orlo a tre colori sotto l'intestazione.

### La partita a schede

`match-tabs.tsx`: in cima ci sono assi di vetro come quelle del ponte, che restano ferme mentre si scorre; la scelta si alza e si accende.
**Partita** (banner, MVP, data e palestra, diretta), **Andamento** (parziali e grafico), **Top 5**, **Box score**, **Confronto**. Prima di
giocare: Partita, Confronto, Precedenti. Compaiono solo quelle che hanno dei dati; con una sola non c'è nessuna fascia.

- Fuori dalla prima scheda il banner lascia il posto a `ScoreLine`, il risultato in una riga: il contenuto comincia subito.
- La scheda aperta sta nell'indirizzo (`#box-score`): si può mandare a qualcuno.
- Il chiodo del banner deve restare libero: la fascia non prende i tocchi fra un'asse e l'altra.

### La stoffa

`cloth.ts` simula un telo (punti legati fra loro, peso, vento) e `cloth-gl.ts` lo disegna in WebGL con
trama, orli, asta e corda. Quello che c'è scritto è stampato sulla stoffa, quindi prende pieghe e luce.
Tutto si ferma da solo quando non si muove più, e senza WebGL resta il testo.

- **Banner della partita** (`banner.tsx`, fisica in `banner-game.ts`): il pallone si trascina e si
  scaglia, o si tocca il punto da colpire. Il telo si piega, l'asta oscilla. Tre colpi sul chiodo e il
  banner cade ripiegandosi a fisarmonica; due della squadra a caso, giocatori o staff, entrano, lo tirano su
  con le corde, esultano verso chi guarda ed escono. È una sorpresa: non scriverla sul sito.
- **Le persone del banner** (`people.ts` il disegno, `people-rig.ts` lo scheletro, `scripts/scene/persone` chi le
  genera): personaggi 3D, **non** foto incollate su corpi che si muovono. **Il viso è misurato, non regolato a occhio**
  (dal 28/12/2026: quelli a occhio "non sembravano minimamente loro"): `volti.py` trova 478 punti su una foto frontale e
  deforma la testa finché i suoi punti cadono negli stessi posti (scarto medio circa 1 mm); poi dipinge la tavola del viso
  (`<slug>.webp`: pelle, sopracciglia, barba, labbra) togliendo luce, brufoli e pori. Dalla stessa foto vengono sagoma,
  frangia, attaccatura e colore dei capelli (`Sagoma` in `capelli.py`). In `tratti.py` restano statura, corporatura,
  direzione e ricci dei capelli, scarpe. Se una foto sola inganna (selfie ravvicinato, smorfie) se ne misurano più
  insieme (`altre` in `foto.json`; le regolazioni sono spiegate in cima a `volti.py`). Chi arriva nuovo: una foto frontale, sguardo in camera e bocca chiusa, in
  `data/private/volti/foto.json`, una riga in `tratti.py`, poi `volti.py` e `persone.py`. Gli
  abiti cadono addosso con una simulazione di stoffa e portano gli stessi disegni di `shirt-art.ts`. I file
  (`public/scene/persone`) si scaricano solo al primo colpo sul chiodo. Chi non ha il modello non viene
  scelto, e nemmeno chi è in viaggio (`away_until`). **Applauso:** le mani hanno una posa loro (`clap` e `clapHands` in
  `people-rig.ts`), palmo contro palmo; un test controlla che non si tocchino i dorsi.
- **Spogliatoio** (`jersey-line.tsx`, `cloth-line.ts`): tutte le maglie in un solo disegno WebGL. Il
  disegno della maglia è in `shirt-art.ts`, copiato dalla divisa vera: nome piccolo ad arco,
  numero alto e stretto della stessa altezza per tutti. Le maglie sono **tutte grandi uguali** (taglie provate
  e tolte). Lo staff ha la maglietta bianca con il logo a colori (solo un filo
  nero attorno alle linee), il cognome arancio come sulle maglie dei giocatori e il ruolo.
- I numeri e i nomi sulle maglie restano in Teko (`--font-maglia`), qualunque sia il font dei titoli.

### I tiri liberi

`free-throws.tsx`: il gioco della pagina Staff usa la stessa palestra e lo stesso canestro a strati di
`Court`, visti dalla lunetta. Il pallone segue una parabola vera vista in prospettiva; a seconda di
quanto si sbaglia la mira fa solo retina, balla sul ferro ed entra, prende il ferro o è un air ball.

### Se il telefono fatica

`scene/pace.ts` misura i fotogrammi di ponte, maglie e banner mentre si muovono: se non bastano scende la risoluzione, e poi il sito
passa da solo agli **effetti leggeri** (ponte fermo, maglie sostituite dalle loro foto: a vedersi sono uguali). Si sceglie anche a
mano dal menu, "Ponte e maglie in movimento" (`sg-effetti`). Una scena 3D nuova deve usare `Pace` e rispettare `lightEffects()`.

### La stanza

`Room` disegna muro e pavimento una volta sola; l'altezza dell'orizzonte è `--orizzonte`. Le pagine con
i giocatori in campo (`Court`) prendono l'aspetto della palestra di casa: resina verde, ringhiera rossa,
finestre alte.

**Attenzione alle regole `:has()` sulla stanza:** Next tiene nella pagina, nascoste, le ultime sezioni
visitate. Ogni `:has(.qualcosa)` deve escluderle con `:not([style*="display: none"] *)`, altrimenti il
muro sparisce o cambia tornando da un'altra sezione. Si prova **passando da una sezione all'altra**, non
solo aprendo la pagina direttamente.

### Gli stemmi delle squadre

`TeamBadge` in `match.tsx` e `teamLogo` in `src/lib/team-logo.ts`. **Ogni stemma riempie il suo tondo**: quelli rotondi sono tagliati sul
loro bordo, gli altri sono grandi al massimo senza tagliarli, sul colore che hanno già dietro (nero, rosso, bianco per le scritte).
Mai un quadrato dentro un cerchio bianco. I ritagli sono in `public/scene/stemmi`, fatti con `scripts/stemmi/ritaglia.py`, dove ogni
stemma ha la sua riga; gli originali su Supabase non si toccano (li usano le grafiche Instagram). **Una squadra nuova, o che cambia stemma,**
si vede intera su bianco finché non si aggiunge la sua riga e si rilancia lo script.

### Foto in grande, conferme, zone da toccare

Dal reel dei dieci consigli scelto dall'utente (28/12/2026).

- **Foto a schermo intero** (`photo-viewer.tsx`, geometria e molle in `photo-flight.ts`): la foto parte dal suo posto nella pagina,
  anche da un tondino o da una lama inclinata, e ci torna. Finché il dito è giù lo segue esattamente; quando si alza finisce una
  molla con la sua velocità. Di lato si cambia foto, all'ultima tira l'elastico; in giù si chiude. Tutto dipende da un numero solo
  (0 = al suo posto, 1 = aperta), quindi si può riprendere a metà. **Niente `ViewTransition`** e niente `overflow: hidden` su `body`
  (faceva sparire la barra in alto).
- **`DoneButton`** (`done-button.tsx`) per le azioni di ogni tanto: copiare, condividere, salvare, attivare. La scritta cambia, la
  spunta si disegna, il pulsante pulsa una volta. Non usarlo per quello che si tocca di continuo. `SwapIcon` fa sfumare
  un'icona nell'altra (ferma e avvia i video).
- **Almeno 44 pixel da toccare:** se il comando deve restare piccolo c'è la classe `.tocco`, che allarga la zona senza spostare niente.

### Immagini generate

`scripts/scene/`: `render.mts` (pallone, maglia, canestro), `icons.mts` (icone), `menu.mts` (menu),
`palestra.mts` (resina, ringhiera, finestre), `maglia.mts` (la maglia ferma, per menu e telefoni senza WebGL), `fondale.mts` (sfondo e grana), `mattone.mts` e `alu.py` (il mattone di Alu, vedi `docs/note/gioco.md`), `carica-figure.ts` (mezzi busti su Supabase). Licenze in
`public/scene/CREDITI.txt`; l'attribuzione delle foto di Bologna nel piè di pagina è obbligatoria.

## Movimento

- Cambiando pagina la stanza resta ferma: la pagina vecchia sparisce, quella nuova entra (`page-motion.tsx`). La direzione è `data-verso="avanti"` o `"indietro"` sul link.
- Si animano solo `transform` e `opacity`. Una cosa che si muove per pagina, il resto calmo.
- **Testi e numeri non spariscono mai scorrendo**: allo scorrimento si muovono solo barre e grafici.
- Con "Riduci movimento" le animazioni si spengono: ogni animazione nuova va aggiunta in fondo a `scene.css`.

## Accessibilità

Il sito deve funzionare per tutti, anche con lo zoom, con la tastiera o con il lettore dello
schermo del telefono (VoiceOver, TalkBack).

- **Contrasto:** testo normale almeno 4,5:1 sul suo sfondo, testo grande e icone almeno 3:1. I
  colori qui sopra lo rispettano su `bg` e `surface`; il rischio sono le opacità
  (`text-muted/60`, `opacity-50` su testo da leggere).
- **Immagini:** ogni `<img>`/`<Image>` ha un `alt`. Caricatura o foto di un giocatore → il suo
  nome; immagine solo decorativa (sfondi, sagome ripetute accanto al nome) → `alt=""`.
- **Foto e stemmi in piccolo** (tondini, loghi delle squadre): sempre con `Thumb` (`src/components/thumb.tsx`),
  che li scarica già ridotti e solo quando servono. Gli originali su Supabase pesano fino a 480 KB.
- **Tastiera:** tutto ciò che si tocca è un `<button>` o un `<Link>`, non un `<div onClick>`. Non
  togliere il contorno di focus senza metterne un altro (`focus-visible:ring-2 ring-primary`).
- **Finestre:** si chiudono con Esc, e il focus va dentro la finestra quando si apre.
- **Form:** ogni campo ha la sua `<label>`.
- **Lingua:** il sito è in italiano (`<html lang="it">`).

## Checklist per una pagina nuova

1. `PageHeader` in cima, sezioni con `SectionTitle`, contenuti in `.pannello`.
2. Prova al telefono (320 e 390 px di larghezza): niente scorrimento laterale della pagina.
3. Arrivaci dalla Home e da un'altra sezione, non solo con l'indirizzo diretto.
4. Immagini con `alt`, pulsanti solo-icona con `aria-label`, tutto usabile con Tab e Invio.
5. Per le avversarie il **nome breve** (`teamShortNames`), lo stesso in ogni pagina, senza sponsor.
6. Niente note che spiegano come sono calcolati i dati: sul sito pubblico solo cose utili a chi
   guarda.
