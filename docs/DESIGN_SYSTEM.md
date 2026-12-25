# Design system — Bolo Sgreeners

Come è fatta la grafica del sito e come usarla quando aggiungi una pagina o un componente.

**L'idea:** tutto il sito è un luogo solo, il palazzetto degli Sgreeners. Sul muro di mattoni c'è
scritto dove sei, sul parquet succede qualcosa di basket, sotto ci sono i pannelli con i contenuti.
Materiali veri (mattoni, parquet, cuoio, tessuto), mai disegni piatti, e niente metafore fuori dal
basket. Fa eccezione il ponte su Bologna: è l'ingresso e il simbolo di ogni stagione.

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

Variabili CSS (`--sg-*`) che Tailwind espone come classi (`bg-*`, `text-*`, `border-*`). Il sito ha
**un tema solo, scuro**: quello chiaro è stato tolto (scelta della squadra).

| Nome Tailwind | A cosa serve |
| --- | --- |
| `bg`, `surface`, `surface-2`, `surface-3` | fondo della pagina, pannelli, campi e tasti, passaggio del mouse |
| `text`, `muted` | testo principale e secondario |
| `border` | linee sottili tra le righe |
| `primary` | verde Sgreeners: link, conferme |
| `accent` | arancio: numeri importanti, voce scelta |
| `secondary`, `sky` | azzurro del ponte: avversari nei grafici, dettagli |
| `gold` | finali e premi |
| `win`, `loss`, `warning` | vittoria, sconfitta o errore, attenzione |

Nelle scene ci sono i colori pieni della divisa: `--campo-verde`,
`--campo-arancio`, `--campo-azzurro`.

## Caratteri

- **Teko** (`.display`): titoli e numeri, come sulla maglia. Sempre maiuscolo e grande.
- **Sofia Sans**: tutto il resto. Testo da 15 px in su, mai sotto i 13; niente etichette minuscole in maiuscolo spaziato.

## Componenti

| Componente o classe | Quando |
| --- | --- |
| `PageHeader` | titolo dipinto sul muro; `icon` per un oggetto accanto |
| `SectionTitle` | titolo di sezione, con riga sotto e icona facoltative |
| `.pannello` (`.card` e `.foglio` hanno lo stesso aspetto) | **l'unico riquadro del sito**; mai un pannello dentro l'altro: dentro si usano righe divise da una linea (`.voci`, `.turno`, `.riga-partita`) |
| `.bottone` | azione principale, arancio, una per schermata |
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

### La stoffa

`cloth.ts` simula un telo (punti legati fra loro, peso, vento) e `cloth-gl.ts` lo disegna in WebGL con
trama, orli, asta e corda. Il **banner della partita** (`banner.tsx`) lo usa dal vivo: quello che c'è
scritto è stampato sul telo, quindi prende pieghe e luce. Si ferma da solo quando non si muove più, e
senza WebGL resta il testo. La **maglietta dello staff** è lo stesso telo, reso una volta sola con
`scripts/scene/maglietta.mts`; il nome lo stampa `staff-shirt.tsx`.

### I tiri liberi

`free-throws.tsx`: il gioco della pagina Staff usa la stessa palestra e lo stesso canestro a strati di
`Court`, visti dalla lunetta. Il pallone segue una parabola vera vista in prospettiva; a seconda di
quanto si sbaglia la mira fa solo retina, balla sul ferro ed entra, prende il ferro o è un air ball.

### La stanza

`Room` disegna muro e pavimento una volta sola; l'altezza dell'orizzonte è `--orizzonte`. Le pagine con
i giocatori in campo (`Court`) prendono l'aspetto della palestra di casa: resina verde, ringhiera rossa,
finestre alte.

**Attenzione alle regole `:has()` sulla stanza:** Next tiene nella pagina, nascoste, le ultime sezioni
visitate. Ogni `:has(.qualcosa)` deve escluderle con `:not([style*="display: none"] *)`, altrimenti il
muro sparisce o cambia tornando da un'altra sezione. Si prova **passando da una sezione all'altra**, non
solo aprendo la pagina direttamente.

### Immagini generate

`scripts/scene/`: `render.mts` (pallone, maglia, canestro), `icons.mts` (icone), `menu.mts` (menu),
`palestra.mts` (resina, ringhiera, finestre), `maglietta.mts`, `fondale.mts` (sfondo e grana), `carica-figure.ts` (mezzi busti su Supabase). Licenze in
`public/scene/CREDITI.txt`; l'attribuzione delle foto di Bologna nel piè di pagina è obbligatoria.

## Movimento

- Cambiando pagina la stanza resta ferma e scorre solo il contenuto (`page-motion.tsx`).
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
