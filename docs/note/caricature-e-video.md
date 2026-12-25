# Caricature, tondino e video in loop

Parte delle note di lavoro: indice in [NOTE.md](../../NOTE.md).

## Caricature dei giocatori (stagione 2026-27)

Al posto delle foto, ogni giocatore ha una caricatura in stile figurina del Fantacalcio.

**Dove sta la caricatura** (dal 20/11/2026):
- È la **foto predefinita** di ogni giocatore (`players.photo_path`, con il ritaglio del viso in `players.avatar_crop`) e di ogni membro dello staff (`staff_members.photo_path`). La vedi nel tondino, nelle statistiche e nella leaderboard, nella diretta e nelle grafiche.
- È anche la **foto di stagione 2025-26** di chi era nel roster o nello staff 2025-26. I nuovi arrivi 2026-27 (Simo, Sammy, Chicco, Speedy, Cesare Betti) ce l'hanno solo come predefinita.
- La **2026-27 non ha foto di stagione**: lì arriveranno le GIF.
- Nelle viste, `photo_path` è la foto da mostrare (quella di stagione, se no la predefinita) e `season_photo_path` è solo quella della stagione. Le pagine Squadra e Staff e le foto delle stagioni nel profilo usano `season_photo_path`.
- Le nuove caricature si caricano come predefinite con `carica.ts --predefinita` e, se serve, anche come foto di stagione 2025-26. Il disegno lo fa **Gemini**, perché Claude non genera immagini. Noi lo scontorniamo e lo mettiamo sullo sfondo Sgreeners.

**Fatti** (sul sito come foto predefinite e foto 2025-26; card e disegni originali in `data/private/caricature/`):
- **Federico Hrvatin "Chicco" (#32):** la piovra, con tentacoli viola al posto delle braccia e una tastiera (studia ingegneria informatica). Seconda versione su sfondo verde: pantaloncini neri come gli altri, macchinina arancione con il turbo dietro di lui (richiamo a Rocket League, disegnata originale) e una larva sul tentacolo. Card fatta con `--chiave verde --proteggi` sulle scarpe verde lime, che altrimenti lo scontorno schiariva. Card vecchia: `chicco-hrvatin-v1.jpg`.
- **Luca Biolchini (#15):** studente di medicina e runner. Corre con il camice che svolazza e lo stetoscopio. Nella seconda versione (viso rifatto con foto nuove) è la stella della squadra (stella dorata e bagliore), taglia il nastro del traguardo e ha Sid dell'Era glaciale aggrappato alla schiena: scelta dell'utente, sapendo che è un personaggio protetto. Dopo lo scontorno l'alone del bagliore viene rosa: ricolorato in arancio. Card vecchia: `luca-biolchini-v1.jpg`.
- **Gianmarco Tomba "Giamma" (#18), non "Gemma":** in bici da corsa, con fischietto e lavagnetta tattica, perché allena le giovanili. Nel portaborraccia ha un pallone da basket.
- **Filippo Bertuzzi "il Bertuz" (#13):** versione "Brr Brr Patapim", con corpo d'albero e muschio, zaino da rider turchese tipo Deliveroo, ciondolo con la stella di David e il suo goldendoodle.

- **Matteo Mazzanti "Teo" (#1):** in versione gatto, con orecchie, baffi, coda e zampe nere, in abito nero con risvolti verdi. Salta e prende il topo come un rimbalzo, appena uscito da un canestro. Il canestro tocca i bordi del disegno, quindi la card è fatta con `--ancora`.
- **Andrea Maccaferri "Macca" (#11):** "il cavallo" perché corre tantissimo. È un centauro con le dita a pistola alle tempie, la sua posa tipica. La canotta l'ha disegnata Gemini con il logo del ponte, dopo qualche tentativo.
- **Marcello Lagna "il gorilla" (#3):** esulta battendosi il petto, per questo è "il gorilla". È disegnato con un costume da gorilla stile mascotte e il suo viso umano scoperto: niente viso da scimmia, e si è evitato qualsiasi richiamo al colore della pelle. Lo affiancano una grigliata argentina (asado) e la bandiera dell'Argentina, dove è stato. Il baffetto l'abbiamo tolto: nella foto c'era per caso.
- **Francesco Carini "Caro" (#2):** allenatore di calcio dei bambini ed ex calciatore. Ha i capelli maculati da leopardo, un manubrio in mano perché va in palestra, sciarpa e calzettoni rossoblù del Bologna e una sciarpetta bianconera nascosta, perché da piccolo tifava Juve.
- **Francesco Giordani "J" (#9):** capitano con la fascia "C", molle sotto le scarpe perché salta tantissimo, sci e bastoncini, simboli dell'AI attorno alla testa. Nella seconda versione schiaccia una pozione scudo blu che esplode (al posto del pallone) e ha il badge "CEO" al collo; viso rifatto con le sue foto, più realistico. Dopo lo scontorno i simboli dell'AI diventano grigio-lilla: si ricolorano in neon con `data/private/caricature/card/neon-j.cjs`. La card vecchia, con il pallone, è `francesco-giordani-v1.jpg`.
- **Simone Venturi "Simo" (#14):** primo passo bruciante con scia di fiamme, fumetti, tavola da surf.
- **Tommaso Pedretti "Pony" (#20):** vice capitano con la fascia "VC". Ritardatario in skate, con colbacco, sveglia che suona e attrezzi da grafico. La mazzetta dei colori aveva una striscia rosa diventata marrone, ricolorata in arancio.
- **Samuele Morando "Sammy" (#21):** il pirata, con tricorno, benda, sciabola e pappagallo.
- **Tommaso Biscarini "King" (#23):** corona, pantaloni grigi della tuta portafortuna, telefono da social media manager, rullo da fisioterapista, pallone dei 76ers e cartello "TRUST THE PROCESS".
- **Staff, Pietro Venturi "Peppo":** elicottero coperto di melma ("sticky"), fiorentina in mano e il suo barboncino Maui; divisa nei colori Sgreeners. Caricato con `carica.ts --staff`.
- **Davide Nanni "Dede" (#22):** escursionista con zaino, bastoncini, berretto e cerotti da fisioterapia (kinesio). Viso rifatto con foto nuove (seconda versione); card vecchia: `davide-nanni-v1.jpg`.
- **Filippo Corriere "Speedy" (#30):** corre tra i pacchi e un ghepardo da corsa sfinito non gli sta dietro. Flash e Usain Bolt Gemini non li disegna (personaggio protetto e persona famosa). Il disegno tocca il bordo destro: card fatta con `--ancora-destra`.
- **Simone Trisolini "Triso" (#00):** palloni che volano ovunque (tira da tre da ogni posizione), fischietto e lavagnetta perché allena, bici elettrica e una ciotola di riso.
- **Staff, Francesco Cassanelli "Cassa" (allenatore):** canotta verde "CASSA 8" della Masi, lavagnetta e fischietto, sciarpa rossoblù, soldi ovunque e la sagoma di LeBron con la canotta 23.
- **Staff, Cesare Betti (vice):** altissimo, canotta verde della Masi 21, pallone sul dito, catena e stereo (rap).
- **Staff, Aleandro Alushi (statistiche):** catapulta che lancia il pallone, attrezzatura da arrampicata, pallone da calcio e tablet con i grafici.

**In corso:**

- **Tutta la rosa e lo staff 2026-27 sono fatti.**
- `data/private/caricature/riferimento-caricature.jpg`: tutte le caricature in un'unica immagine, da allegare a Gemini come riferimento quando "dimentica" lo stile. Va rifatta quando se ne aggiungono altre.
- **Gemini:** l'utente ha il piano Plus, con limiti stretti. Si resta sempre nella stessa chat di Gemini: lì ha già le caricature fatte, quindi basta scrivere "stesso stile, stessa divisa e stesso sfondo magenta delle caricature che hai già fatto in questa chat", senza riallegarle. Per correggere un dettaglio, per esempio la canotta, si dice esattamente cosa togliere e cosa tenere ("modifica SOLO la canotta…").

**Procedimento:**
1. **Prompt per Gemini.**
   - Si allegano 2-3 foto vere del giocatore e, come riferimento di stile, una caricatura già fatta, per esempio Giamma.
   - Le foto vere stanno nelle stagioni 2023-24 e 2024-25 della pagina Squadra; quelle dello staff nella pagina Staff. Le figurine 2025-26 erano meme (una battuta interna) e sono state tolte.
   - Struttura del prompt:
     - le foto e la descrizione fisica;
     - "stesso stile dell'immagine di riferimento": contorni neri marcati, colori pieni, testa grande, figura intera, formato 4:5;
     - il dettaglio comico;
     - la divisa: canotta nera con numero arancione e bordi verde neon, pantaloncini neri o azzurri con bande arancio e verde, scarpe verde neon.
   - **Sfondo magenta pieno #FF00FF**, uniforme, senza ombra a terra e senza contorno bianco. Se il personaggio ha rosa o viola, sfondo **verde pieno #00FF00**.
   - Niente scritte, loghi, stemmi o cornici. Per lo scontorno conviene chiedere esplicitamente "niente rosa, viola o magenta nel personaggio".
2. **Card:**
   ```bash
   node scripts/caricature/card.cjs <disegno> data/private/caricature/card/<slug>.jpg [--chiave verde] [--ombra]
   ```
   `--ombra` aggiunge un'ombra a terra, da usare se Gemini non l'ha disegnata. `--migliora` serve per i disegni piccoli o sgranati: li ingrandisce 2x e toglie la grana. `--ancora` serve quando il disegno tocca il bordo sinistro e quello in basso, per esempio un canestro tagliato: lo appoggia a filo dei bordi della card invece di centrarlo. `--ancora-destra` fa lo stesso per il bordo destro. `--proteggi x0,y0,x1,y1` (frazioni del disegno, più zone separate da `;`) tiene pieni i colori vicini allo sfondo in quella zona, per esempio scarpe verde lime su sfondo verde. Il colore esatto dello sfondo lo misura dai bordi, perché Gemini non dà sempre un magenta puro. Lo script crea anche `<slug>-figurina.jpg` a 900×1125.
3. **Sul sito** (poi `npm run photos:avatar` per centrare il viso nel tondino; calcola anche i ritagli delle foto predefinite):
   ```bash
   npx tsx --env-file-if-exists=.env.local scripts/caricature/carica.ts --predefinita <slug> data/private/caricature/card/<slug>-figurina.jpg
npx tsx --env-file-if-exists=.env.local scripts/caricature/carica.ts <slug> data/private/caricature/card/<slug>-figurina.jpg 2025-26   # se era nella 2025-26
   ```
   Per lo staff si aggiunge `--staff` con lo slug del membro dello staff.

## Tondino del giocatore (avatar)

- Il tondino mostra il viso: ogni foto di stagione ha un ritaglio, `season_rosters.avatar_crop`, che lo script trova con il rilevamento del viso. Funziona anche sulle caricature.
- Quando cambia una foto il ritaglio torna vuoto: va rilanciato `npm run photos:avatar`, che completa solo quelli mancanti. Finché manca, il tondino mostra la parte alta della foto.
- Nel profilo del giocatore il tondino e le foto delle stagioni si aprono in grande toccandole. Nella pagina Staff si aprono toccando la figurina.

## Video in loop della stagione 2026-27

- Nella 2026-27, al posto della foto, ogni figurina delle pagine Squadra e Staff ha un breve video: senza audio, parte da solo e gira in loop come una GIF.
- **Si usa il video, non la GIF:** una GIF da 3 secondi pesava 2-8 MB, il video 720×900 ne pesa circa 0,3. Scelta dell'utente.
- Nella pagina Squadra il pulsante **↻** fa ripartire tutti i video insieme. Li avvia anche quando il telefono, in risparmio energetico, non li fa partire da soli.
- Colonne `season_rosters.video_path` e `season_staff.video_path`; nelle viste si chiamano `season_video_path`. La copertina sta accanto al video, con lo stesso nome e l'estensione `.jpg`.
- I video originali stanno in `data/private/gif/video/<slug>.mov`, i file pronti in `data/private/gif/out/`.
- Per caricarne uno (ffmpeg è in `~/.local/bin`):
  ```bash
  npx tsx --env-file-if-exists=.env.local scripts/video-loop/carica.ts [--staff] <slug> data/private/gif/video/<slug>.mov [--da=1 --durata=3 --alto=0.6] [--prova]
  ```
  - Con `--prova` prepara solo i file, senza caricare niente.
  - `--alto` decide dove tagliare in verticale per il formato 4:5: 0 è in alto, 1 in basso.
- Il tondino, le statistiche e il resto continuano a usare la caricatura.
- **Numero di maglia sbagliato** (riprese fatte prima delle divise nuove): `data/private/gif/cambia-numero.cjs <in.mp4> <vecchio> <nuovo> <out.mp4>`.
  - Segue il numero, anche tramite i loghi bianchi sulle spalle quando le mani lo coprono, e lo ridisegna con il font Teko.
  - Usa opentype.js e @fontsource/teko, che vanno installati accanto allo script.
  - Fatto per Simo (9 → 14), Bertuz (8 → 13) e Speedy (22 → 30).
  - Il video finito si carica con `carica.ts --pronto`.
- **Teo:** versione intera, con la camera che sale dalle gambe; copertina al secondo 3,5 (`--copertina=3.5`).
- **Senza video:** J (Giordani) e Peppo (Pietro Venturi) non c'erano alle riprese. Nella 2026-27 hanno la caricatura come foto di stagione (migration `20261120000300`).
- **Triso e King (Biscarini):** video aggiunti il 24/11/2026, girati dopo e arrivati da WhatsApp (576×1024, qualità più bassa degli altri in 4K).
  - Erano più lontani e più in basso nell'inquadratura: ritaglio fatto a mano con ffmpeg (`crop=440:550:82:310` per Triso, `crop=440:550:90:280` per King, poi come in `carica.ts`), confrontando la grandezza del viso con le altre GIF. Caricati con `carica.ts --pronto`.
  - La caricatura come foto di stagione 2026-27 è rimasta: dove c'è il video il sito mostra il video.

## Ritagli già corretti

- **Video ritagliati di nuovo:** Dede con `--alto=0.85`, Caro con `--alto=0.65`.
- **Federico Rossi:** la mano "mistero" è una gag voluta.
