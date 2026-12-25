# Grafiche Instagram e video promo

Parte delle note di lavoro: indice in [NOTE.md](../../NOTE.md).

## Grafiche Instagram (stile Canva, dal 24/11/2026)

- Lo stile è quello delle grafiche Canva dell'utente: sfondi già pronti (basi) con sopra solo scritte e foto.
  - **Sul sito** (*Admin → Grafiche*): basi in `assets/grafiche/`, codice in `src/lib/graphics/social/` (`cards.tsx`; `layout.tsx` posiziona il testo con le misure dei font in `metrics.ts`, perché Satori non le sa calcolare; `photo.ts` colora e sfuma le foto).
  - **Sul server**, per le grafiche fatte a mano: `data/private/grafiche/` (fuori da GitHub). `recap.py <dati.json> <uscita>` fa il carosello; `crea_basi_v3.py` rifà le basi di Box score, Leader e Andamento.
  - Prova senza database: `NODE_OPTIONS=--conditions=react-server npx tsx scripts/graphics-preview.tsx <cartella> data/private/grafiche/giocatori`.
- **Presentazione:** post con due giocatori (primo piano e dietro) colorati con la sfumatura della base, scelti dalla galleria; storia senza foto, orario senza "ORE", palestra su due righe. Sigle "BSG VS ZVC", "AT" in trasferta.
- **Carosello del dopo partita:** finale (noi sempre in alto), MVP, box score, leader.
  - **MVP:** punti, rimbalzi, il migliore fra assist e recuperi, % al tiro; foto in partita a figura intera (la prima della galleria o quella scelta), altrimenti il mezzo busto.
  - **Leader:** ordine assist, punti, recuperi, rimbalzi; **sempre il mezzo busto**, alla stessa scala. **A parità vince chi ha giocato meno minuti**, poi chi ha più punti.
- **Didascalia:** con ogni carosello Claude scrive anche la didascalia (la pubblica l'utente). Stile in `data/private/grafiche/modelli/esempi/didascalia.txt`: tre paragrafi in prima persona plurale (la partita dai parziali; protagonisti, record, career high; prossima partita e "non mancate! 💚"). Niente fatti inventati.
- **Watermark di Canva:** non si toglie. Le basi con il watermark si rifanno da zero (è così che sono nate Box score e Leader).
- **Cartelle sul server** (`data/private/grafiche/`):
  - `modelli/post/` e `modelli/storia/`: le basi; `modelli/esempi/`: le grafiche Canva di riferimento;
  - `giocatori/mezzobusto/<slug>.png`: mezzo busto, tutti alla stessa scala (testa → numero di maglia, `normalizza_mezzobusto.py`); le foto di partenza in `originali-foto/`;
  - `giocatori/foto-partita/<slug>/<slug>-N.png`: foto in partita (`organizza_foto_partita.py`), più `squadra/`;
  - `partite/<data>-<avversario>/`: le grafiche fatte per una partita.
- **Scontorni:** con rembg (`rembg-env/bin/python scontorna_rembg.py <cartella> [--modello birefnet-portrait]`), partendo dalle foto originali o con lo sfondo bianco. **Le foto vanno mandate con `scp`**: dalla chat arrivano senza trasparenza e senza nome.
  - Sul sito: mezzo busto in `season_rosters.cutout_path` (2026-27: 15 giocatori; Peppo arriva a breve con il video, J è via fino a marzo), foto in partita in `media/foto-partita/<slug>/` (44 foto).
- **Numero di maglia vecchio nelle foto:** `cambia_numero_foto.py <in.png> <nuovo> <out.png>` (Teko, colori della maglia). Fatto per Bertuz 13, Sammy 21, Simo 14, Speedy 30.
- **Sigle e loghi degli avversari** in *Admin → Squadre* (Zola Vice: ZVC).
- **Niente tag Instagram** dei giocatori nelle didascalie: scelta dell'utente.

- **Pubblicazione su Instagram:** non è automatica, la fa l'utente (si può programmare con Meta Business Suite).

## Video promo della web app

> **Solo dal Mac:** servono Chrome e Swift, che sul server di casa non ci sono (lì c'è ffmpeg in `~/.local/bin`).

Il video dura 60 secondi, verticale. Mostra home, notifiche, prossima partita con le indicazioni, diretta, box score ordinabile, statistiche e leader, classifica, figurine. I file finiti sono in `data/private/video/`:
- `reel-60s.mp4`: per i Reel e le storie;
- `post-video-4x5.mp4` e `post-copertina.jpg`: post a due slide, con la copertina "Nuova app";
- `reel-60s-alta-qualita.mp4`: piena qualità.

Le registrazioni da cui rifarlo sono in `data/private/video/lavoro/` (`rec`, `rec-live`).

**Per rifarlo** (Chrome installato; script in `scripts/video/`):
1. `node scripts/video/record.cjs`
   - Registra il giro sul sito vero, come da telefono.
   - Le notifiche sono simulate: nessuna iscrizione finisce nel database.
2. Diretta di prova, **solo sul database locale**:
   - `node scripts/video/gen-live.cjs 11`, poi `psql -f data/private/video/lavoro/live.sql` sul DB locale;
   - con il sito locale acceso: `SITE=http://localhost:3000 OUTDIR=rec-live node scripts/video/record-live.cjs`.
3. `NODE_OPTIONS=--conditions=react-server npx tsx scripts/video/overlays.tsx`
   - Crea le scritte, l'apertura e la chiusura.
4. `node scripts/video/compose.cjs`
   - Monta i fotogrammi: taglia i caricamenti e porta il video a 60 secondi.
   - Per cambiare tagli o durata si modificano `segs` e `TARGET`.
5. Esportazione MP4, senza ffmpeg:
   - `swiftc -O scripts/video/encode.swift -o data/private/video/lavoro/encode`
   - `data/private/video/lavoro/encode data/private/video/lavoro/out <uscita.mp4> 30 3200000`
   - L'ultimo numero è il bitrate: con 3,2 Mbit/s il file da 60 secondi resta sotto i 30 MB.
6. Formato post 4:5:
   - `npx tsx scripts/video/post-bg.tsx`, sempre con `NODE_OPTIONS=--conditions=react-server`;
   - `node scripts/video/compose45.cjs` e poi `encode` su `out45`.

La musica si aggiunge su Instagram, dalla sua libreria, così non ci sono problemi di diritti.
