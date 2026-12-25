# Statistiche e record

Parte delle note di lavoro: indice in [NOTE.md](../../NOTE.md).

## Statistiche

- **Statistiche:** ordine delle colonne MIN · PTS · TIRI · TIRI% · 3P · 3P% · TL · TL% · RO · RD · AST · REC · STP · PP · F · +/- · EFF (nei totali anche EFF/G). Le tabelle si ordinano toccando l'intestazione. Nei totali MIN sono i minuti totali e MPG la media a partita, come PTS e PPG.
- **Pagine delle statistiche:** tre schede, *Leader*, *Totali e medie* e *Record*. Il filtro per fase vale per le prime due; la scelta "Per 30 minuti" sta solo dentro *Totali e medie* e cambia la tabella, non i leader.
- **Efficiency (dal 10/12/2026):** formula NBA, punti + rimbalzi + assist + recuperi + stoppate − tiri dal campo sbagliati − liberi sbagliati − perse. Calcolata partita per partita nelle view dei totali (`eff`, `eff_games`, `eff_on_min`, `eff_min`), conta solo le partite con tutte le voci (alcuni box score 2023-24 e 2025-26 sono parziali). Nel catalogo: EFF, EFF/G (almeno 2 partite), EFF/30.
- **PER Sgreeners e Game Score (dal 10/12/2026):** il PER (formula di Hollinger) usa la nostra squadra come "lega": pesi dai totali di stagione, 15 = media degli Sgreeners pesata sui minuti, solo partite con i minuti, nullo sotto i 60 minuti; in carriera media delle stagioni pesata sui minuti. Lo calcola il sito (`src/lib/domain/advanced.ts`, `getPerBySeason`), non il database; nel catalogo c'è la voce `per` per i Leader. Il Game Score (Hollinger) è nel box score di ogni partita. Accanto a EFF, EFF/G, EFF/30, PER e GmSc c'è una ⓘ che apre la spiegazione (scelta dell'utente: spiegazioni solo al tocco, mai note fisse).
- **Record:** quelli personali sono nella scheda del giocatore, di sempre o di una stagione (PTS, RT, AST, REC, STP in una partita). Quelli di squadra stanno nelle statistiche, nella scheda *Record*: in quelle di stagione i record della stagione, in *All time* quelli di sempre con il selettore delle stagioni. Mostrano le 3 migliori prestazioni per statistica e i record delle partite (più punti, vittoria più larga, meno punti subiti).
- **Pagina della partita giocata:** sotto i Parziali c'è l'**Andamento** (dalla diretta del sito, solo per le partite seguite con le statistiche live): si ingrandisce, si scorre e toccando si vede il punteggio di ogni momento. Calcolo in `src/lib/live/flow.ts`.
