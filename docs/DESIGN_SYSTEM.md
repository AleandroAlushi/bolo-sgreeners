# Design system — Bolo Sgreeners

> **⚠️ Aspetto in rifacimento (dal 25/12/2026).** Questa guida descrive il sito com'è oggi e serve per
> le piccole correzioni. **Per il nuovo stile non vale** ciò che riguarda l'aspetto: colori di fondo,
> sfumature e bagliori, font, sopratitoli `.eyebrow`, forme e card. Restano validi l'accessibilità, i
> due temi, l'uso dei nomi al posto dei colori scritti a mano e la checklist. Verrà riscritta quando
> il nuovo stile sarà scelto (vedi "Restyling" in [NOTE.md](../NOTE.md)).

Come è fatta la grafica del sito e come usarla quando aggiungi una pagina o un componente.
Lo stile nasce dalle grafiche Instagram della squadra e dal logo: fondo nero, sfumature luminose
verde → giallo → arancio con la grana, numeri condensati enormi, corsivo serif per gli accenti.

Tutto parte da un unico file: [`src/app/globals.css`](../src/app/globals.css). I componenti di base
sono in [`src/components/ui.tsx`](../src/components/ui.tsx), le icone in
[`src/components/icons.tsx`](../src/components/icons.tsx).

> **Regola d'oro:** non scrivere mai un colore a mano (`#19d35e`, `text-green-500`…). Usa sempre i
> nomi qui sotto (`text-primary`, `bg-surface`…): così il tema chiaro e quello scuro funzionano da
> soli.

## Colori

I colori sono variabili CSS (`--sg-*`) che Tailwind espone come classi (`bg-*`, `text-*`,
`border-*`). Il valore cambia con il tema: scuro di default, chiaro con il pulsante sole/luna
(`<html data-theme="light">`).

| Nome Tailwind | A cosa serve | Scuro | Chiaro |
| --- | --- | --- | --- |
| `bg` | sfondo della pagina | `#070907` | `#f4f7fb` |
| `surface` | card e pannelli | `#0e120f` | `#ffffff` |
| `surface-2` | righe evidenziate, hover | `#151a16` | `#ecf1f7` |
| `surface-3` | badge neutri, segnaposto | `#1d241e` | `#e0e7f0` |
| `border` | bordi e linee | `#232c25` | `#d2dbe6` |
| `text` | testo principale | `#f3f5ef` | `#0c1a2b` |
| `muted` | testo secondario, etichette | `#8e998f` | `#56677a` |
| `primary` | azione principale, link, "noi" | `#19d35e` verde neon | `#0a6c8a` celeste scuro |
| `primary-ink` | testo **sopra** `bg-primary` | `#03120a` | `#ffffff` |
| `on-accent` | testo sopra `bg-secondary`, `bg-gold`, `bg-win` | `#000000` | `#ffffff` |
| `secondary` | sopratitoli, accenti | `#d9d21c` giallo-lime | `#a8490a` arancione scuro |
| `accent` | terzo accento | `#f2a20c` ambra | `#b45309` |
| `gold` | finali, premi, record | `#d6a840` | `#7a5810` |
| `sky` | azzurro del logo | `#7ec8d9` | `#146e8a` |
| `win` / `loss` | vittoria / sconfitta | `#2fdc6c` / `#ff4d4f` | `#0f7a3b` / `#b91c1c` |
| `warning` | avvisi | `#f2c20c` | `#92400e` |

Regole d'uso:
- Il testo sopra un fondo `bg-primary` è sempre `text-primary-ink`; sopra `bg-secondary`, `bg-gold` o
  `bg-win` è `text-on-accent`. Mai `text-black` o `text-white` scritti a mano: nel tema scuro il testo
  sopra i colori va nero, in quello chiaro bianco.
- Nel tema chiaro i colori sono scuriti apposta (dicembre 2026) per leggersi sul bianco: non
  schiarirli.
- Per un fondo colorato leggero si usa l'opacità: `bg-primary/15 text-primary` (vedi `Badge`).
- `muted` è per etichette e note, non per testo lungo da leggere. Non abbassarlo ancora con
  l'opacità (`text-muted/70`): sotto il contrasto minimo diventa illeggibile (vedi
  [Accessibilità](#accessibilità)).
- I colori dei nomi nella chat della diretta sono `--chat-1…4` (un colore per persona).
- **Pannello "glow"** (`.glow-panel`): ha i suoi colori, sempre scuri anche nel tema chiaro, come le
  grafiche Instagram. Si usa per i riquadri "da copertina" (prossima partita, risultato).

### Sfumature ed effetti

| Classe | Effetto |
| --- | --- |
| `.neon-line` | linea verde → giallo → arancio (sotto i titoli di pagina, `h-[3px] w-24`) |
| `.text-gradient` | testo con la stessa sfumatura |
| `.text-gold-gradient` | testo oro (finali, titoli vinti) |
| `.glow-panel` | pannello scuro con luci colorate sfocate e grana |
| `.logo-chip` | dà al logo al neon il suo fondo nero nel tema chiaro |

La grana "pellicola" su tutta la pagina è automatica (`body::after`), non serve aggiungerla.

## Caratteri (font)

I font sono dentro il sito (`src/app/fonts/`, caricati in `src/app/layout.tsx`): nessuna richiesta
a Google.

| Classe | Font | Quando |
| --- | --- | --- |
| *(default)* | **Barlow** 400–700 | tutto il testo |
| `.display` | **Bebas Neue** (un solo peso) | titoli, punteggi, numeri grandi; sempre maiuscolo |
| `.accent-serif` | **Playfair Display** corsivo | una parola di accento ("*Final*", "*MVP*") |
| `.eyebrow` | Barlow piccolo, spaziato, maiuscolo | sopratitolo sopra un titolo |

- Con `.display` non usare `font-bold` o `italic`: Bebas ha un solo peso e il browser inventerebbe
  un grassetto brutto.
- I numeri hanno tutti la stessa larghezza (`tnum`, già attivo sul `body`): le colonne delle
  tabelle restano allineate.
- Misure tipiche: titolo di pagina `text-5xl sm:text-6xl`, titolo di sezione
  `text-3xl sm:text-4xl`, numero di una statistica `text-[2.6rem]`.

## Spazi e forme

- **Larghezza:** il contenuto sta in `mx-auto max-w-6xl px-4` (già nel layout del sito).
- **Card:** classe `.card` (fondo `surface`, bordo, angoli `rounded-2xl`). Dentro, di solito
  `px-4 py-3`.
- **Pulsanti e schede:** sempre arrotondati del tutto (`rounded-full`).
- **Tra le sezioni:** `space-y-8` o `mt-8`; tra titolo e contenuto `mb-3`.
- **iPhone:** `.pt-safe` e `.pb-safe` tengono il contenuto lontano da notch e barra in basso
  nell'app installata.

## Componenti

### In `src/components/ui.tsx`

| Componente | Uso |
| --- | --- |
| `PageHeader` | titolo della pagina: sopratitolo, titolo `.display`, linea neon, sottotitolo |
| `SectionTitle` | titolo di una sezione, con un'azione a destra (es. `MoreLink`) |
| `Card` | riquadro base (`section`, `div` o `article`) |
| `StatCard` | numero grande con etichetta ("PPG 14.2") |
| `Badge` | etichetta piccola: `neutral`, `primary`, `secondary`, `win`, `loss`, `warning` |
| `ButtonLink` | link a forma di pulsante: `primary` (pieno) o `outline` |
| `MoreLink` | "Vedi tutte ›" |
| `Notice` | riquadro informativo o di avviso |
| `EmptyState` | pagina o sezione senza dati, con icona e pulsanti |
| `cx(...)` | unisce le classi, saltando quelle `false`/`undefined` |

### Pulsanti (quando non è un link)

```tsx
// principale
<button className="press rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-ink disabled:opacity-50">Salva</button>
// secondario
<button className="press rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-surface-2">Annulla</button>
```

`.press` dà il piccolo "schiacciamento" al tocco; `.lift` solleva una card al passaggio del mouse.

### Schede (tab) e scelte a pillola

```tsx
<div className="inline-flex rounded-full border border-border bg-surface p-1">
  <Link className={cx("rounded-full px-4 py-1.5 text-sm font-semibold",
    attiva ? "bg-primary text-primary-ink" : "text-muted hover:text-text")} />
</div>
```

Esempi: `team-tabs.tsx`, `calendar-tabs.tsx`.

### Tabelle delle statistiche

Classe `.stat-table` dentro un contenitore `overflow-x-auto`: prima colonna fissa, intestazioni
piccole maiuscole, la riga dei nostri con `tr.is-own`. Per l'ordinamento toccando l'intestazione
c'è `sortable-table.tsx`. Ordine delle colonne: vedi `docs/note/statistiche.md`.

### Icone

SVG in `icons.tsx`, tratto 1,8, colore del testo (`currentColor`), `size` in pixel (20 di default):

```tsx
<IconCalendar size={16} className="text-muted" />
```

Le icone sono decorative (`aria-hidden`): se un pulsante ha **solo** l'icona, il pulsante deve avere
`aria-label` (es. `aria-label="Chiudi"`). Prima di aggiungerne una nuova, controlla che non ci sia
già.

### Finestre e altro

- Visualizzatore di foto: `photo-viewer.tsx`.
- Finestra "Novità": `whats-new.tsx` (contenuti in `src/lib/whats-new.ts`).
- Spiegazione al tocco (ⓘ): `stat-info.tsx`.

## Movimento

- Entrate brevi e morbide: `.page-enter` (pagine), `.skeleton` (caricamento), animazioni
  `sg-*` in `globals.css`.
- Con "Riduci movimento" attivo sul telefono le animazioni si spengono
  (`@media (prefers-reduced-motion: reduce)`): ogni animazione nuova va aggiunta lì.

## Accessibilità

Il sito deve funzionare per tutti, anche con lo zoom, con la tastiera o con il lettore dello
schermo del telefono (VoiceOver, TalkBack).

- **Contrasto:** testo normale almeno 4,5:1 sul suo sfondo, testo grande e icone almeno 3:1. I
  colori della tabella sopra lo rispettano su `bg` e `surface`; il rischio sono le opacità
  (`text-muted/60`, `opacity-50` su testo da leggere).
- **Immagini:** ogni `<img>`/`<Image>` ha un `alt`. Caricatura o foto di un giocatore → il suo
  nome; immagine solo decorativa (sfondi, sagome ripetute accanto al nome) → `alt=""`.
- **Tastiera:** tutto ciò che si tocca è un `<button>` o un `<Link>`, non un `<div onClick>`. Non
  togliere il contorno di focus senza metterne un altro (`focus-visible:ring-2 ring-primary`).
- **Finestre:** si chiudono con Esc, e il focus va dentro la finestra quando si apre.
- **Form:** ogni campo ha la sua `<label>`.
- **Lingua:** il sito è in italiano (`<html lang="it">`).

## Checklist per una pagina nuova

1. `PageHeader` in cima, sezioni con `SectionTitle`, contenuti in `.card`.
2. Solo colori del design system: prova la pagina **sia nel tema scuro sia in quello chiaro**.
3. Prova al telefono (360 px di larghezza): niente scorrimento laterale della pagina.
4. Immagini con `alt`, pulsanti solo-icona con `aria-label`, tutto usabile con Tab e Invio.
5. Niente note che spiegano come sono calcolati i dati: sul sito pubblico solo cose utili a chi
   guarda.
